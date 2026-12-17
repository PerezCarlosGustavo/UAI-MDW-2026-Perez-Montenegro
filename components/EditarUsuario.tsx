"use client";

// Client Component porque tiene estado (lo que se eligió, si está guardando,
// el error) y responde a eventos del navegador. La lista en sí se arma en el
// servidor; esto es solo el control de cada fila.

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNativo } from "@/components/ui/select-nativo";
import { ROLES, type ActualizarUsuarioInput } from "@/lib/schemas/usuario";
import { actualizarUsuarioAction } from "@/app/(app)/usuarios/acciones";

const NOMBRE_ROL: Record<(typeof ROLES)[number], string> = {
  ADMIN: "Administrador",
  VENDEDOR: "Vendedor",
  PENDIENTE: "Pendiente",
};

type Props = {
  id: number;
  nombre: string;
  email: string;
  rol: (typeof ROLES)[number];
  activo: boolean;
  esUnoMismo: boolean;
};

export default function EditarUsuario({ id, nombre, email, rol, activo, esUnoMismo }: Props) {
  const router = useRouter();
  const [nombreEscrito, setNombreEscrito] = useState(nombre);
  const [rolElegido, setRolElegido] = useState(rol);
  const [activoElegido, setActivoElegido] = useState(activo);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Va solo lo que cambió: una cuenta de Google sin nombre se tiene que poder
  // aprobar sin obligar a escribirle uno.
  const cambios: ActualizarUsuarioInput = {
    ...(nombreEscrito.trim() !== nombre ? { nombre: nombreEscrito.trim() } : {}),
    ...(rolElegido !== rol ? { rol: rolElegido } : {}),
    ...(activoElegido !== activo ? { activo: activoElegido } : {}),
  };
  const huboCambios = Object.keys(cambios).length > 0;

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGuardando(true);
    setError(null);

    try {
      const respuesta = await actualizarUsuarioAction(id, cambios);

      if (!respuesta.ok) {
        throw new Error(respuesta.mensaje);
      }

      // Vuelve a pedir la página al servidor para que la lista quede al día.
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} noValidate aria-label={`Editar ${email}`} className="flex flex-wrap items-center gap-3">
      <label className="w-full text-sm sm:w-64">
        <span className="sr-only">Nombre</span>
        <Input
          value={nombreEscrito}
          onChange={(evento) => setNombreEscrito(evento.target.value)}
          placeholder="Nombre"
          maxLength={150}
          autoComplete="off"
          disabled={guardando}
        />
      </label>

      <label className="text-sm">
        <span className="sr-only">Rol</span>
        <SelectNativo
          value={rolElegido}
          onChange={(evento) => setRolElegido(evento.target.value as Props["rol"])}
          disabled={esUnoMismo || guardando}
          className="w-auto"
        >
          {ROLES.map((opcion) => (
            <option key={opcion} value={opcion}>
              {NOMBRE_ROL[opcion]}
            </option>
          ))}
        </SelectNativo>
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={activoElegido}
          onChange={(evento) => setActivoElegido(evento.target.checked)}
          disabled={esUnoMismo || guardando}
          className="size-4 accent-primary"
        />
        Activo
      </label>

      <Button type="submit" size="sm" disabled={!huboCambios || guardando}>
        {guardando ? "Guardando…" : "Guardar"}
      </Button>

      {esUnoMismo ? <span className="text-xs text-muted-foreground">(sos vos)</span> : null}
      {error ? (
        <p role="alert" className="w-full text-sm text-destructive">
          Error: {error}
        </p>
      ) : null}
    </form>
  );
}
