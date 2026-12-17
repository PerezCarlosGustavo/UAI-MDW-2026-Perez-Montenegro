import { calcularDeuda } from "./calcularDeuda";

type CuentaConPendientes = {
  clienteid: number;
  nombre: string;
  activo: boolean;
  saldoAFavor: number;
  pendientes: { cantidad: number; preciounitario: number; fecha: Date }[];
};

/**
 * Quién debe, cuánto al precio de hoy y desde cuándo (spec, sección 6).
 *
 * Primero el que más debe; si deben lo mismo, el que debe hace más tiempo. El
 * saldo a favor va aparte y no se resta: recién se usa en el próximo cobro.
 */
export function armarReporteFiado(cuentas: CuentaConPendientes[]) {
  const deudores = cuentas
    .filter((cuenta) => cuenta.pendientes.length > 0)
    .map(({ pendientes, ...cuenta }) => ({
      ...cuenta,
      deuda: calcularDeuda(pendientes),
      debeDesde: pendientes.reduce(
        (masVieja, { fecha }) => (fecha < masVieja ? fecha : masVieja),
        pendientes[0]!.fecha
      ),
    }))
    .sort((a, b) => b.deuda - a.deuda || a.debeDesde.getTime() - b.debeDesde.getTime());

  const totalDeuda = deudores.reduce((suma, deudor) => suma + deudor.deuda, 0);

  return { deudores, totalDeuda: Math.round(totalDeuda * 100) / 100 };
}
