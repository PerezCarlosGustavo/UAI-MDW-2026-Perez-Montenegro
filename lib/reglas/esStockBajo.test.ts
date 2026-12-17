import { describe, expect, it } from "vitest";
import { esStockBajo } from "./esStockBajo";

// Spec §6, alerta de stock mínimo.
describe("esStockBajo", () => {
  it.each([
    { caso: "por encima del mínimo", stockactual: 6, stockminimo: 5, esperado: false },
    { caso: "justo en el mínimo", stockactual: 5, stockminimo: 5, esperado: true },
    { caso: "por debajo del mínimo", stockactual: 4, stockminimo: 5, esperado: true },
    { caso: "stock negativo", stockactual: -1, stockminimo: 0, esperado: true },
    { caso: "mínimo cero y sin unidades", stockactual: 0, stockminimo: 0, esperado: true },
    { caso: "sin mínimo cargado", stockactual: 0, stockminimo: null, esperado: false },
  ])("$caso → $esperado", ({ stockactual, stockminimo, esperado }) => {
    expect(esStockBajo({ activo: true, permitestock: true, stockactual, stockminimo })).toBe(esperado);
  });

  it("un producto que no gestiona stock nunca avisa", () => {
    expect(esStockBajo({ activo: true, permitestock: false, stockactual: 0, stockminimo: 5 })).toBe(false);
  });

  it("un producto dado de baja nunca avisa", () => {
    expect(esStockBajo({ activo: false, permitestock: true, stockactual: 0, stockminimo: 5 })).toBe(false);
  });
});
