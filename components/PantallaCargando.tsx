import CodigoDeBarras from "@/components/CodigoDeBarras";

/**
 * Aparece recién a los 200 ms: si la pantalla llega antes, no parpadea. Deja
 * pasar los clics, para que la espera no bloquee la barra de navegación.
 */
export default function PantallaCargando() {
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-0 z-50 flex animate-aparecer items-center justify-center bg-background/60"
    >
      <div className="flex flex-col items-center gap-4 rounded-xl border bg-card px-10 py-7 text-card-foreground shadow-lg">
        <CodigoDeBarras />
        <p className="text-sm font-medium">Cargando…</p>
      </div>
    </div>
  );
}
