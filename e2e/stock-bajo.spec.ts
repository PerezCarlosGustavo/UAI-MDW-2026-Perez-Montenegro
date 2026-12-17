/**
 * Alerta de stock mínimo (spec H2 y §6): el aviso del Inicio lleva al catálogo
 * filtrado, y el filtro sigue la misma regla que la marca "Stock bajo".
 */
import { expect, test } from "@playwright/test";
import { crearProductoSchema } from "../lib/schemas/producto";
import { SESION } from "./sesiones";

test.use({ storageState: SESION.vendedor });

test("el inicio avisa qué reponer y el catálogo filtra solo el stock bajo", async ({ page, playwright, baseURL }) => {
  const marca = `REPONER ${Date.now()}`;
  const admin = await playwright.request.newContext({ baseURL, storageState: SESION.admin });

  try {
    const listado = await admin.get("/api/productos");
    const [referencia] = crearProductoSchema.pick({ categoriaid: true }).array().parse(await listado.json());

    for (const producto of [
      { nombre: `${marca} justo`, stockactual: 5, stockminimo: 5 },
      { nombre: `${marca} sobra`, stockactual: 6, stockminimo: 5 },
      { nombre: `${marca} sin minimo`, stockactual: 0, stockminimo: null },
      { nombre: `${marca} de baja`, stockactual: 0, stockminimo: 5, activo: false },
    ]) {
      const creado = await admin.post("/api/productos", {
        data: { categoriaid: referencia!.categoriaid, preciolista: 100, permitestock: true, ...producto },
      });
      expect(creado.status()).toBe(201);
    }
  } finally {
    await admin.dispose();
  }

  await page.goto("/");
  await expect(page.getByText(/Hay \d+ productos? para reponer/)).toBeVisible();
  await page.getByRole("link", { name: "Ver los productos con stock bajo" }).click();
  await expect(page).toHaveURL(/\/productos\?stock=bajo$/);
  await expect(page.getByLabel("Solo stock bajo")).toBeChecked();

  // Buscar no apaga el filtro.
  await page.getByLabel("Buscar por nombre o código de barras").fill(marca);
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText("1 producto con stock bajo")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(`${marca} justo`) }).getByText("Stock bajo")).toBeVisible();

  // Y apagarlo no borra la búsqueda: el vendedor no ve el que está de baja.
  await page.getByLabel("Solo stock bajo").uncheck();
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText("3 productos", { exact: true })).toBeVisible();
});

test("un PENDIENTE no ve el aviso de reposición", async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ baseURL, storageState: SESION.pendiente });
  try {
    const page = await contexto.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Esperando aprobación" })).toBeVisible();
    await expect(page.getByText(/para reponer/)).toHaveCount(0);
  } finally {
    await contexto.close();
  }
});
