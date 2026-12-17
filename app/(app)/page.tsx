import Enlace from "@/components/Enlace";
import AvisoStockBajo from "@/components/AvisoStockBajo";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requerirUsuario } from "@/lib/auth";
import { contarProductosConStockBajo } from "@/lib/db/productos";

export const dynamic = "force-dynamic";

// requerirUsuario y no obtenerUsuario: el layout de (app) ya mandó al login a
// quien no tiene sesión, así que llegar acá sin usuario es un error, y lo
// recibe error.tsx.
export default async function Inicio() {
  const usuario = await requerirUsuario();

  // Un PENDIENTE tiene sesión pero ningún permiso: no ve datos del sistema.
  if (usuario.rol === "PENDIENTE") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-400">
          Cuenta pendiente
        </p>
        <h1 className="mt-1 text-3xl font-semibold">Esperando aprobación</h1>
        <p className="mt-3 text-muted-foreground">
          Ya estás registrado. Un administrador tiene que asignarte un rol antes de que puedas
          usar el sistema.
        </p>
      </main>
    );
  }

  const paraReponer = await contarProductosConStockBajo();

  const accesos = [
    {
      href: "/ventas/nueva",
      titulo: "Registrar una venta",
      descripcion: "Contado o cuenta corriente. El precio sale del catálogo.",
    },
    {
      href: "/ventas",
      titulo: "Ventas",
      descripcion: "Consultar las ventas registradas.",
    },
    {
      href: "/productos",
      titulo: "Productos",
      descripcion: "Buscar en el catálogo. El administrador carga y actualiza precios.",
    },
    {
      href: "/clientes",
      titulo: "Cuentas corrientes",
      descripcion: "Consultar la deuda de un cliente y registrar un cobro.",
    },
    ...(usuario.rol === "ADMIN"
      ? [
          { href: "/reportes/fiado", titulo: "Reporte de fiado", descripcion: "Quién debe, cuánto al precio de hoy y desde cuándo." },
          { href: "/usuarios", titulo: "Usuarios", descripcion: "Aprobar cuentas nuevas y asignar roles." },
        ]
      : []),
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Inicio</p>
      <h1 className="mt-1 text-3xl font-semibold">Hola, {usuario.nombre || usuario.email}</h1>
      <p className="mt-2 text-muted-foreground">¿Qué querés hacer?</p>

      <AvisoStockBajo cantidad={paraReponer} />

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accesos.map((acceso) => (
          <li key={acceso.href}>
            <Enlace
              href={acceso.href}
              className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Card className="h-full transition-colors group-hover:border-primary">
                <CardHeader>
                  <CardTitle>{acceso.titulo}</CardTitle>
                  <CardDescription>{acceso.descripcion}</CardDescription>
                </CardHeader>
              </Card>
            </Enlace>
          </li>
        ))}
      </ul>
    </main>
  );
}
