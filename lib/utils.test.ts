import { afterEach, describe, expect, it, vi } from "vitest";
import { formatearFecha, formatearFechaHora, responderPdf } from "./utils";

describe("fechas en hora de Argentina", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("muestra la hora de Argentina y no la UTC en que se guarda", () => {
    const venta = new Date("2026-12-17T16:14:00Z");

    expect(formatearFechaHora(venta)).toContain("17 dic 2026");
    expect(formatearFechaHora(venta)).toMatch(/\b0?1:14/);
  });

  it("una venta de las 22:30 queda en su día y no en el siguiente", () => {
    const venta = "2026-12-18T01:30:00Z";

    expect(formatearFecha(venta)).toBe("17 dic 2026");
    expect(formatearFechaHora(venta)).toContain("17 dic 2026");
  });

  it("no depende de la zona horaria del servidor", async () => {
    vi.stubEnv("TZ", "UTC");
    vi.resetModules();
    const utils = await import("./utils");

    expect(utils.formatearFecha("2026-12-18T01:30:00Z")).toBe("17 dic 2026");
    expect(utils.formatearFechaHora("2026-12-17T16:14:00Z")).toMatch(/\b0?1:14/);
  });
});

describe("responderPdf", () => {
  it("entrega el comprobante como archivo descargable", async () => {
    const pdf = Buffer.from("%PDF-prueba");
    const respuesta = responderPdf(pdf, "ticket-venta-12.pdf");

    expect(respuesta.headers.get("Content-Type")).toBe("application/pdf");
    expect(respuesta.headers.get("Content-Disposition")).toBe('attachment; filename="ticket-venta-12.pdf"');
    expect(respuesta.headers.get("Cache-Control")).toBe("private, no-store");
    expect(Buffer.from(await respuesta.arrayBuffer())).toEqual(pdf);
  });
});
