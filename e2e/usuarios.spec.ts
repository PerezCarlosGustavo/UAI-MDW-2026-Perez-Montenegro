/** Un ADMIN le cambia el nombre a un usuario (spec H1). */
import { expect, test } from "@playwright/test";
import { SESION } from "./sesiones";

test.use({ storageState: SESION.admin });

test("el ADMIN cambia un nombre y el usuario lo ve sin volver a entrar", async ({ page, browser, baseURL }) => {
  const nombre = `Manolito ${Date.now()}`;
  const tarjeta = page.getByRole("form", { name: "Editar otro-vendedor@e2e.test" });

  await page.goto("/usuarios");

  // Un nombre vacío se rechaza y avisa, sin guardar nada.
  await tarjeta.getByLabel("Nombre").fill("   ");
  await tarjeta.getByRole("button", { name: "Guardar" }).click();
  await expect(tarjeta.getByRole("alert")).toContainText("El nombre es obligatorio");

  await tarjeta.getByLabel("Nombre").fill(nombre);
  await tarjeta.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("main").getByText(nombre, { exact: true })).toBeVisible();
  await expect(tarjeta.getByRole("alert")).toHaveCount(0);

  // Solo cambió el nombre: sigue siendo vendedor y sigue activo.
  await expect(tarjeta.getByLabel("Rol")).toHaveValue("VENDEDOR");
  await expect(tarjeta.getByLabel("Activo")).toBeChecked();

  const contexto = await browser.newContext({ baseURL, storageState: SESION.otroVendedor });
  try {
    const suPantalla = await contexto.newPage();
    await suPantalla.goto("/");
    await expect(suPantalla.getByRole("heading", { name: `Hola, ${nombre}` })).toBeVisible();
  } finally {
    await contexto.close();
  }
});
