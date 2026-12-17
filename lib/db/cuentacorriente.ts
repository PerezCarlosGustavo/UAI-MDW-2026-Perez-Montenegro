import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import {
  calcularFIFO,
  reconstruirPendientes,
  type MovimientoCuentaCorriente,
  type PendienteValorizado,
} from "@/lib/reglas/calcularFIFO";
import { armarComprobanteCobro } from "@/lib/reglas/armarComprobanteCobro";
import { armarReporteFiado } from "@/lib/reglas/armarReporteFiado";
import { calcularDeuda } from "@/lib/reglas/calcularDeuda";
import { calcularSaldoAFavor } from "@/lib/reglas/calcularSaldoAFavor";
import { TIPO_MOVIMIENTO_CC } from "@/lib/reglas/tiposMovimientoCuentaCorriente";

const MOVIMIENTOS_POR_PAGINA = 500;
const PENDIENTES_POR_PAGINA = 50;
const DEUDORES_POR_PAGINA = 20;

/** Los movimientos de una cuenta o, para el reporte, los de todas. */
async function listarMovimientos(
  tx: Prisma.TransactionClient,
  cuentacorrienteid: bigint | "todas"
) {
  const movimientos: (MovimientoCuentaCorriente & { cuentacorrienteid: number })[] = [];
  let ultimoId: bigint | undefined;

  while (true) {
    const pagina = await tx.cuentacorrientemovimiento.findMany({
      where: {
        ...(cuentacorrienteid === "todas" ? {} : { cuentacorrienteid }),
        ...(ultimoId === undefined ? {} : { id: { gt: ultimoId } }),
      },
      orderBy: { id: "asc" },
      take: MOVIMIENTOS_POR_PAGINA,
      select: {
        id: true,
        cuentacorrienteid: true,
        ventaid: true,
        productoid: true,
        tipo: true,
        cantidad: true,
        importe: true,
        fecha: true,
      },
    });

    movimientos.push(...pagina.map((movimiento) => ({
      id: Number(movimiento.id),
      cuentacorrienteid: Number(movimiento.cuentacorrienteid),
      ventaid: movimiento.ventaid === null ? null : Number(movimiento.ventaid),
      productoid: movimiento.productoid === null ? null : Number(movimiento.productoid),
      tipo: movimiento.tipo,
      cantidad: movimiento.cantidad === null ? null : Number(movimiento.cantidad),
      importe: Number(movimiento.importe),
      fecha: movimiento.fecha,
    })));

    if (pagina.length < MOVIMIENTOS_POR_PAGINA) break;
    const ultimoMovimiento = pagina[pagina.length - 1];
    if (!ultimoMovimiento) break;
    ultimoId = ultimoMovimiento.id;
  }

  return movimientos;
}

async function listarProductos(
  tx: Prisma.TransactionClient,
  ids: number[]
) {
  const productos: { id: number; nombre: string; preciolista: number }[] = [];
  const idsUnicos = [...new Set(ids)];

  for (let inicio = 0; inicio < idsUnicos.length; inicio += MOVIMIENTOS_POR_PAGINA) {
    const pagina = await tx.producto.findMany({
      where: { id: { in: idsUnicos.slice(inicio, inicio + MOVIMIENTOS_POR_PAGINA).map(BigInt) } },
      take: MOVIMIENTOS_POR_PAGINA,
      select: { id: true, nombre: true, preciolista: true },
    });
    productos.push(...pagina.map((producto) => ({
      id: Number(producto.id),
      nombre: producto.nombre,
      preciolista: Number(producto.preciolista),
    })));
  }

  return productos;
}

function valorizarPendientes(
  pendientes: ReturnType<typeof reconstruirPendientes>,
  productos: { id: number; nombre: string; preciolista: number }[]
): PendienteValorizado[] {
  const productoPorId = new Map(productos.map((producto) => [producto.id, producto]));

  return pendientes.map((pendiente) => {
    const producto = productoPorId.get(pendiente.productoid);
    if (!producto) throw new Error(`No se encontró el producto ${pendiente.productoid} de una deuda pendiente`);

    return {
      ...pendiente,
      nombre: producto.nombre,
      preciounitario: producto.preciolista,
    };
  });
}

function redondearImporte(importe: number) {
  return Math.round(importe * 100) / 100;
}

export async function obtenerEstadoCuentaCorriente(clienteid: number, pagina: number) {
  return prisma.$transaction(async (tx) => {
    const cliente = await tx.cliente.findUnique({
      where: { id: BigInt(clienteid) },
      select: { id: true },
    });
    if (!cliente) return null;

    const cuenta = await tx.cuentacorriente.findUnique({
      where: { clienteid: cliente.id },
      select: { id: true },
    });
    if (!cuenta) {
      return {
        clienteid,
        pendientes: [],
        totalPendientes: 0,
        totalDeuda: 0,
        saldoAFavor: 0,
        pagina,
        porPagina: PENDIENTES_POR_PAGINA,
        totalPaginas: 0,
      };
    }

    const movimientos = await listarMovimientos(tx, cuenta.id);
    const pendientes = reconstruirPendientes(movimientos);
    const productos = await listarProductos(tx, pendientes.map((pendiente) => pendiente.productoid));
    const valorizados = valorizarPendientes(pendientes, productos);
    const totalDeuda = calcularDeuda(valorizados);
    const inicio = (pagina - 1) * PENDIENTES_POR_PAGINA;

    return {
      clienteid,
      pendientes: valorizados.slice(inicio, inicio + PENDIENTES_POR_PAGINA).map((pendiente) => ({
        movimientoid: pendiente.movimientoid,
        ventaid: pendiente.ventaid,
        productoid: pendiente.productoid,
        nombre: pendiente.nombre,
        cantidad: pendiente.cantidad,
        fecha: pendiente.fecha,
        precioUnitario: pendiente.preciounitario,
        subtotalActual: redondearImporte(pendiente.cantidad * pendiente.preciounitario),
      })),
      totalPendientes: valorizados.length,
      totalDeuda,
      saldoAFavor: calcularSaldoAFavor(movimientos).saldo,
      pagina,
      porPagina: PENDIENTES_POR_PAGINA,
      totalPaginas: Math.ceil(valorizados.length / PENDIENTES_POR_PAGINA),
    };
  }, {
    maxWait: 10_000,
    timeout: 30_000,
    isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  });
}

async function listarTitulares(tx: Prisma.TransactionClient, ids: number[]) {
  const titulares = new Map<number, { clienteid: number; nombre: string; activo: boolean }>();

  for (let inicio = 0; inicio < ids.length; inicio += MOVIMIENTOS_POR_PAGINA) {
    const pagina = await tx.cuentacorriente.findMany({
      where: { id: { in: ids.slice(inicio, inicio + MOVIMIENTOS_POR_PAGINA).map(BigInt) } },
      take: MOVIMIENTOS_POR_PAGINA,
      select: { id: true, cliente: { select: { id: true, nombre: true, activo: true } } },
    });
    for (const { id, cliente } of pagina) {
      titulares.set(Number(id), { clienteid: Number(cliente.id), nombre: cliente.nombre, activo: cliente.activo });
    }
  }

  return titulares;
}

/**
 * Los clientes que deben, de mayor a menor deuda (spec H7).
 *
 * El orden depende del precio de hoy, así que hay que calcular todas las deudas
 * antes de cortar la página. Se leen todas las cuentas de una pasada, y no una
 * consulta por cliente.
 */
export async function obtenerReporteFiado(pagina: number) {
  return prisma.$transaction(async (tx) => {
    const movimientosPorCuenta = new Map<number, MovimientoCuentaCorriente[]>();
    for (const movimiento of await listarMovimientos(tx, "todas")) {
      const deLaCuenta = movimientosPorCuenta.get(movimiento.cuentacorrienteid);
      if (deLaCuenta) deLaCuenta.push(movimiento);
      else movimientosPorCuenta.set(movimiento.cuentacorrienteid, [movimiento]);
    }

    const cuentas = [...movimientosPorCuenta]
      .map(([id, movimientos]) => ({
        id,
        pendientes: reconstruirPendientes(movimientos),
        saldoAFavor: calcularSaldoAFavor(movimientos).saldo,
      }))
      .filter((cuenta) => cuenta.pendientes.length > 0);

    const productos = await listarProductos(
      tx,
      cuentas.flatMap((cuenta) => cuenta.pendientes.map((pendiente) => pendiente.productoid))
    );
    const titulares = await listarTitulares(tx, cuentas.map((cuenta) => cuenta.id));

    const { deudores, totalDeuda } = armarReporteFiado(cuentas.map(({ id, pendientes, saldoAFavor }) => {
      const titular = titulares.get(id);
      if (!titular) throw new Error(`No se encontró el cliente de la cuenta corriente ${id}`);

      return { ...titular, saldoAFavor, pendientes: valorizarPendientes(pendientes, productos) };
    }));
    const inicio = (pagina - 1) * DEUDORES_POR_PAGINA;

    return {
      deudores: deudores.slice(inicio, inicio + DEUDORES_POR_PAGINA),
      totalDeudores: deudores.length,
      totalDeuda,
      pagina,
      totalPaginas: Math.ceil(deudores.length / DEUDORES_POR_PAGINA),
    };
  }, {
    maxWait: 10_000,
    timeout: 30_000,
    isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  });
}

export async function registrarCobranza(clienteid: number, monto: number) {
  return prisma.$transaction(async (tx) => {
    const cliente = await tx.cliente.findUnique({
      where: { id: BigInt(clienteid) },
      select: { id: true },
    });
    if (!cliente) return null;

    const cuenta = await tx.cuentacorriente.upsert({
      where: { clienteid: cliente.id },
      update: {},
      create: { clienteid: cliente.id },
      select: { id: true },
    });

    await tx.$queryRaw<Array<{ id: bigint }>>(Prisma.sql`
      SELECT "id" FROM "cuentacorriente"
      WHERE "id" = ${cuenta.id}
      FOR UPDATE
    `);

    const movimientos = await listarMovimientos(tx, cuenta.id);
    const pendientes = reconstruirPendientes(movimientos);
    const productos = await listarProductos(tx, pendientes.map((pendiente) => pendiente.productoid));
    const valorizados = valorizarPendientes(pendientes, productos);
    const saldoInicial = calcularSaldoAFavor(movimientos).saldo;
    const resultado = calcularFIFO(valorizados, monto, saldoInicial);
    // El pago va primero y aparte: su id es el número del cobro, y sus movimientos
    // son los que le siguen (armarComprobanteCobro).
    const pago = await tx.cuentacorrientemovimiento.create({
      data: {
        cuentacorrienteid: cuenta.id,
        tipo: TIPO_MOVIMIENTO_CC.PAGO_RECIBIDO,
        importe: monto,
      },
      select: { id: true },
    });
    const nuevosMovimientos: Prisma.cuentacorrientemovimientoCreateManyInput[] = [];

    if (resultado.saldoAFavorUsado > 0) {
      nuevosMovimientos.push({
        cuentacorrienteid: cuenta.id,
        tipo: TIPO_MOVIMIENTO_CC.SALDO_A_FAVOR_UTILIZADO,
        importe: resultado.saldoAFavorUsado,
      });
    }

    for (const pagado of resultado.pagados) {
      nuevosMovimientos.push({
        cuentacorrienteid: cuenta.id,
        ventaid: BigInt(pagado.ventaid),
        productoid: BigInt(pagado.productoid),
        tipo: TIPO_MOVIMIENTO_CC.PRODUCTO_LIQUIDADO,
        cantidad: pagado.cantidad,
        importe: pagado.importe,
      });
    }

    if (resultado.saldoAFavorGenerado > 0) {
      nuevosMovimientos.push({
        cuentacorrienteid: cuenta.id,
        tipo: TIPO_MOVIMIENTO_CC.SALDO_A_FAVOR,
        importe: resultado.saldoAFavorGenerado,
      });
    }

    if (nuevosMovimientos.length > 0) {
      await tx.cuentacorrientemovimiento.createMany({ data: nuevosMovimientos });
    }

    const deudaAntes = calcularDeuda(valorizados);

    return {
      cobranzaid: Number(pago.id),
      clienteid,
      montoRecibido: monto,
      pagados: resultado.pagados.map((pagado) => ({
        ventaid: pagado.ventaid,
        productoid: pagado.productoid,
        nombre: pagado.nombre,
        cantidad: pagado.cantidad,
        precioPagado: pagado.preciounitario,
        importe: pagado.importe,
      })),
      deudaAntes,
      deudaRestante: redondearImporte(deudaAntes - resultado.importeLiquidado),
      saldoAFavorUsado: resultado.saldoAFavorUsado,
      saldoAFavorGenerado: resultado.saldoAFavorGenerado,
      saldoAFavor: resultado.saldoAFavor,
    };
  }, { maxWait: 10_000, timeout: 30_000 });
}

/** Los datos del comprobante de un cobro, por el id de su pago. `null` → 404. */
export async function obtenerComprobanteCobro(pagoid: number) {
  return prisma.$transaction(async (tx) => {
    const pago = await tx.cuentacorrientemovimiento.findFirst({
      where: { id: BigInt(pagoid), tipo: TIPO_MOVIMIENTO_CC.PAGO_RECIBIDO },
      select: {
        cuentacorrienteid: true,
        cuentacorriente: { select: { cliente: { select: { nombre: true } } } },
      },
    });
    if (!pago) return null;

    const comprobante = armarComprobanteCobro(await listarMovimientos(tx, pago.cuentacorrienteid), pagoid);
    if (!comprobante) return null;

    const ids = comprobante.liquidados.flatMap((liquidado) => liquidado.productoid ?? []);
    const productos = new Map((await listarProductos(tx, ids)).map((producto) => [producto.id, producto.nombre]));

    return {
      ...comprobante,
      cliente: pago.cuentacorriente.cliente.nombre,
      liquidados: comprobante.liquidados.map((liquidado) => ({
        nombre: productos.get(liquidado.productoid ?? 0) ?? "Producto",
        cantidad: liquidado.cantidad,
        importe: liquidado.importe,
      })),
    };
  }, { maxWait: 10_000, timeout: 30_000 });
}
