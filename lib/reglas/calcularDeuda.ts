/** Lo que se debe hoy: unidades pendientes por el precio actual del catálogo. */
export function calcularDeuda(pendientes: { cantidad: number; preciounitario: number }[]) {
  const total = pendientes.reduce(
    (suma, pendiente) => suma + pendiente.cantidad * pendiente.preciounitario,
    0
  );

  return Math.round(total * 100) / 100;
}
