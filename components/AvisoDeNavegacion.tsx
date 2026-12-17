"use client";

// Client Component: useLinkStatus avisa, desde adentro de un <Link>, si ese
// enlace está esperando la pantalla nueva. El portal saca el aviso del enlace,
// para que no quede dentro de su texto ni de su recuadro.

import { useLinkStatus } from "next/link";
import { createPortal } from "react-dom";
import PantallaCargando from "@/components/PantallaCargando";

export default function AvisoDeNavegacion() {
  const { pending } = useLinkStatus();

  return pending ? createPortal(<PantallaCargando />, document.body) : null;
}
