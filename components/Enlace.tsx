import Link from "next/link";
import AvisoDeNavegacion from "@/components/AvisoDeNavegacion";

/**
 * El <Link> de Next más el aviso de que la pantalla está cargando. Adentro de
 * la app se usa siempre este.
 *
 * Reemplaza a `app/(app)/loading.tsx`: con ese archivo algunos clics no
 * cambiaban de pantalla aunque la respuesta llegara (e2e/navegacion.spec.ts).
 */
export default function Enlace({ children, ...props }: React.ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <AvisoDeNavegacion />
    </Link>
  );
}
