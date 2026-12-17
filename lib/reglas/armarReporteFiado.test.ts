import { describe, expect, it } from "vitest";
import { armarReporteFiado } from "./armarReporteFiado";

const dia = (numero: number) => new Date(2026, 11, numero);

const cuenta = (clienteid: number, pendientes: [cantidad: number, preciounitario: number, fecha: Date][], saldoAFavor = 0) => ({
  clienteid,
  nombre: `Cliente ${clienteid}`,
  activo: true,
  saldoAFavor,
  pendientes: pendientes.map(([cantidad, preciounitario, fecha]) => ({ cantidad, preciounitario, fecha })),
});

describe("armarReporteFiado", () => {
  it("pone primero al que más debe", () => {
    const { deudores } = armarReporteFiado([
      cuenta(1, [[1, 500, dia(1)]]),
      cuenta(2, [[2, 800, dia(5)]]),
      cuenta(3, [[1, 900, dia(3)]]),
    ]);

    expect(deudores.map((deudor) => [deudor.clienteid, deudor.deuda])).toEqual([[2, 1600], [3, 900], [1, 500]]);
  });

  it("si deben lo mismo, va primero el que debe hace más tiempo", () => {
    const { deudores } = armarReporteFiado([cuenta(1, [[1, 500, dia(9)]]), cuenta(2, [[1, 500, dia(2)]])]);

    expect(deudores.map((deudor) => deudor.clienteid)).toEqual([2, 1]);
  });

  it("muestra la fecha del producto impago más viejo", () => {
    const { deudores } = armarReporteFiado([cuenta(1, [[1, 500, dia(8)], [1, 500, dia(4)], [1, 500, dia(6)]])]);

    expect(deudores[0]?.debeDesde).toEqual(dia(4));
  });

  it("no incluye a quien no tiene productos pendientes, aunque tenga saldo a favor", () => {
    expect(armarReporteFiado([cuenta(1, [], 1000)])).toEqual({ deudores: [], totalDeuda: 0 });
  });

  it("informa el saldo a favor sin restarlo de la deuda", () => {
    const { deudores, totalDeuda } = armarReporteFiado([cuenta(1, [[2, 800, dia(1)]], 1000)]);

    expect(deudores[0]).toMatchObject({ deuda: 1600, saldoAFavor: 1000 });
    expect(totalDeuda).toBe(1600);
  });

  it("suma el total de todos, con centavos y productos pesables", () => {
    const { totalDeuda } = armarReporteFiado([cuenta(1, [[0.35, 1000.1, dia(1)]]), cuenta(2, [[3, 0.1, dia(1)]])]);

    expect(totalDeuda).toBe(350.34);
  });
});
