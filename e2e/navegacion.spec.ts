/**
 * Un clic en un enlace siempre tiene que terminar en la otra pantalla.
 *
 * Con un `loading.tsx` en `app/(app)` la respuesta llegaba pero la pantalla a
 * veces no cambiaba. Como no pasaba siempre, cada recorrido se repite.
 */
import { expect, test } from "@playwright/test";
import { SESION } from "./sesiones";

test.use({ storageState: SESION.vendedor });

const VECES = 8;

for (const { nombre, desde, enlace, hasta } of [
  { nombre: "de nueva venta al listado", desde: "/ventas/nueva", enlace: "Ver todas las ventas", hasta: /\/ventas$/ },
  { nombre: "del listado a nueva venta", desde: "/ventas", enlace: "Nueva venta", hasta: /\/ventas\/nueva$/ },
  { nombre: "de productos a clientes", desde: "/productos", enlace: "Clientes", hasta: /\/clientes$/ },
]) {
  test(`el enlace siempre navega: ${nombre}`, async ({ page }) => {
    test.setTimeout(120_000);

    for (let vez = 1; vez <= VECES; vez++) {
      await page.goto(desde);
      await page.getByRole("link", { name: enlace, exact: true }).click();
      await expect(page, `vez ${vez} de ${VECES}`).toHaveURL(hasta);
    }
  });
}

test("mientras la pantalla nueva no llega, se avisa que está cargando", async ({ page }) => {
  await page.goto("/productos");

  // Un servidor lento: la respuesta espera hasta que la prueba la suelta.
  let soltar = () => {};
  const espera = new Promise<void>((resolve) => (soltar = resolve));
  await page.route(/\/clientes\?_rsc=/, async (ruta) => {
    await espera;
    await ruta.continue();
  });

  const cargando = page.getByRole("status").filter({ hasText: "Cargando" });
  await page.getByRole("link", { name: "Clientes", exact: true }).click();
  await expect(cargando).toBeVisible();

  soltar();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(cargando).toHaveCount(0);
});
