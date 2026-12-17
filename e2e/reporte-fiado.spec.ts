/** El reporte de fiado: quién debe, cuánto al precio de hoy y desde cuándo (spec H7). */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { SESION } from "./sesiones";

async function crear(api: APIRequestContext, url: string, data: object): Promise<number> {
  const respuesta = await api.post(url, { data });
  expect(respuesta.status()).toBe(201);
  return (await respuesta.json()).id;
}

test.describe("ADMIN", () => {
  test.use({ storageState: SESION.admin });

  test("ordena por deuda al precio de hoy y saca a quien salda", async ({ page, request }) => {
    const marca = crypto.randomUUID();
    const debeMas = `Debe más ${marca}`;
    const debeMenos = `Debe menos ${marca}`;
    const fila = (cliente: string) => page.getByRole("row").filter({ hasText: cliente });

    // Importes altos para que queden en la primera página.
    const [referencia] = await (await request.get("/api/productos")).json();
    const producto = await crear(request, "/api/productos", {
      nombre: `Fiado ${marca}`, categoriaid: referencia.categoriaid, preciolista: 700_000, permitestock: false,
    });
    const idMenos = await crear(request, "/api/clientes", { nombre: debeMenos });
    const idMas = await crear(request, "/api/clientes", { nombre: debeMas });
    await crear(request, "/api/ventas", { tipopago: 1, clienteid: idMenos, detalles: [{ productoid: producto, cantidad: 1 }] });
    await crear(request, "/api/ventas", { tipopago: 1, clienteid: idMas, detalles: [{ productoid: producto, cantidad: 2 }] });

    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name: /Reporte de fiado/ }).click();
    await expect(page.getByRole("heading", { name: "Fiado", exact: true })).toBeVisible();
    await expect(fila(debeMas)).toContainText("1.400.000,00");
    await expect(fila(debeMenos)).toContainText("700.000,00");

    const filas = await page.getByRole("row").allInnerTexts();
    const posicion = (cliente: string) => filas.findIndex((texto) => texto.includes(cliente));
    expect(posicion(debeMas)).toBeLessThan(posicion(debeMenos));

    // Sube el precio: sube la deuda, sin tocar la venta.
    expect((await request.put(`/api/productos/${producto}`, { data: { preciolista: 800_000 } })).status()).toBe(200);
    await page.reload();
    await expect(fila(debeMas)).toContainText("1.600.000,00");

    // Un pago que no alcanza no baja la deuda: queda como saldo a favor.
    expect((await request.post("/api/cobranza", { data: { clienteid: idMenos, monto: 1000 } })).ok()).toBe(true);
    await page.reload();
    await expect(fila(debeMenos)).toContainText("800.000,00");
    await expect(fila(debeMenos)).toContainText("1.000,00");

    expect((await request.post("/api/cobranza", { data: { clienteid: idMenos, monto: 799_000 } })).ok()).toBe(true);
    await page.reload();
    await expect(fila(debeMas)).toBeVisible();
    await expect(fila(debeMenos)).toHaveCount(0);

    // El nombre lleva a la cuenta del cliente, que muestra la misma deuda.
    await page.getByRole("link", { name: debeMas }).click();
    await expect(page.getByRole("heading", { name: debeMas })).toBeVisible();
    await expect(page.getByText("Deuda actual").locator("..")).toContainText("1.600.000,00");

    expect((await request.post("/api/cobranza", { data: { clienteid: idMas, monto: 1_600_000 } })).ok()).toBe(true);
  });
});

test.describe("VENDEDOR", () => {
  test.use({ storageState: SESION.vendedor });

  test("no ve el acceso y la dirección le da 404", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("main").getByRole("link", { name: /Registrar una venta/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Fiado/i })).toHaveCount(0);

    expect((await page.goto("/reportes/fiado"))?.status()).toBe(404);
    await expect(page.getByText("Total fiado")).toHaveCount(0);
  });
});

test.describe("PENDIENTE", () => {
  test.use({ storageState: SESION.pendiente });

  test("la dirección le da 404", async ({ page }) => {
    expect((await page.goto("/reportes/fiado"))?.status()).toBe(404);
  });
});
