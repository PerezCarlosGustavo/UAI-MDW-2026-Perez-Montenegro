const formatoPesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
});

// Fija y no la del servidor: Vercel corre en UTC y mostraba todo 3 horas
// adelantado. La base sigue guardando en UTC; esto es solo cómo se muestra.
const ZONA_HORARIA = "America/Argentina/Buenos_Aires";

const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeZone: ZONA_HORARIA,
});

const formatoFechaHora = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: ZONA_HORARIA,
});

/** 2500 → "$ 2.500,00". Un solo formato de plata para todas las pantallas. */
export function formatearPesos(importe: number) {
  return formatoPesos.format(importe);
}

/** Solo la fecha, ej. "26 oct 2026". */
export function formatearFecha(fecha: Date | string) {
  return formatoFecha.format(new Date(fecha));
}

/** Fecha y hora en formato argentino, ej. "26 oct 2026, 18:30". */
export function formatearFechaHora(fecha: Date | string) {
  return formatoFechaHora.format(new Date(fecha));
}

/** Responde un PDF descargable. Son datos de una sesión: sin caché. */
export function responderPdf(pdf: Buffer, nombre: string) {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/**
 * Responde JSON sabiendo convertir BigInt.
 *
 * Los ids del schema son BigInt, y `Response.json()` usa JSON.stringify, que
 * lanza "Do not know how to serialize a BigInt". Sin esto, el endpoint escribe
 * en la base y después responde 500. Los ids se devuelven como number, que es
 * lo que ya espera el frontend.
 */
export function responderJson(data: unknown, status: number = 200) {
  const body = JSON.stringify(data, (_clave, valor) =>
    typeof valor === "bigint" ? Number(valor) : valor
  );

  return new Response(body, {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
