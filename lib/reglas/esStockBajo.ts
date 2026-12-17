/**
 * Hay que reponer cuando el stock llegó al mínimo o lo pasó (spec §6). De
 * baja, sin control de stock o sin un mínimo cargado no hay nada que avisar.
 *
 * `stockBajo` en lib/db/productos.ts es esta misma regla escrita para la base.
 */
export function esStockBajo(producto: {
  activo: boolean;
  permitestock: boolean;
  stockactual: number;
  stockminimo: number | null;
}) {
  return (
    producto.activo &&
    producto.permitestock &&
    producto.stockminimo !== null &&
    producto.stockactual <= producto.stockminimo
  );
}
