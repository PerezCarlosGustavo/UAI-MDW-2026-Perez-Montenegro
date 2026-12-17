import { notFound } from "next/navigation";
import Enlace from "@/components/Enlace";
import SinDatos from "@/components/SinDatos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requerirUsuario } from "@/lib/auth";
import { PERMISOS } from "@/lib/auth/permisos";
import { obtenerReporteFiado } from "@/lib/db/cuentacorriente";
import { listarCuentaCorrienteQuerySchema } from "@/lib/schemas/cuentacorriente";
import { formatearPesos } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ pagina?: string }> };

const formatoFecha = new Intl.DateTimeFormat("es-AR", { dateStyle: "medium" });

export default async function ReporteFiadoPage({ searchParams }: Props) {
  const usuario = await requerirUsuario();

  // Para quien no puede ver reportes, esta pantalla no existe.
  if (!PERMISOS.reporte.ver.includes(usuario.rol)) notFound();

  const consulta = listarCuentaCorrienteQuerySchema.safeParse(await searchParams);
  if (!consulta.success) notFound();

  const { deudores, totalDeudores, totalDeuda, pagina, totalPaginas } = await obtenerReporteFiado(consulta.data.pagina);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Reportes</p>
      <h1 className="mt-1 text-3xl font-semibold">Fiado</h1>
      <p className="mt-2 text-muted-foreground">Quién debe y desde cuándo, al precio de hoy.</p>

      <dl className="mt-6 grid gap-4 rounded-md border p-4 sm:grid-cols-2">
        <div><dt>Total fiado</dt><dd className="text-xl font-semibold">{formatearPesos(totalDeuda)}</dd></div>
        <div><dt>Clientes que deben</dt><dd className="text-xl font-semibold">{totalDeudores}</dd></div>
      </dl>

      {deudores.length === 0 ? (
        <SinDatos className="mt-6" titulo={totalDeudores === 0 ? "Nadie debe nada" : "No hay clientes en esta página"} />
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Clientes que deben, de mayor a menor deuda</caption>
            <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">Cliente</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Deuda</th>
                <th scope="col" className="px-3 py-2 font-medium">Debe desde</th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">Saldo a favor</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {deudores.map((deudor) => (
                <tr key={deudor.clienteid}>
                  <td className="py-3 pr-3 font-medium">
                    <Enlace href={`/clientes/${deudor.clienteid}`} className="underline underline-offset-4">
                      {deudor.nombre}
                    </Enlace>
                    {!deudor.activo ? <Badge variant="secondary" className="ml-2">Inactivo</Badge> : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">{formatearPesos(deudor.deuda)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{formatoFecha.format(deudor.debeDesde)}</td>
                  <td className="whitespace-nowrap py-3 pl-3 text-right">{formatearPesos(deudor.saldoAFavor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPaginas > 1 || pagina > 1 ? (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-end gap-3">
          <span className="text-sm text-muted-foreground">Página {pagina} de {totalPaginas || 1}</span>
          {pagina > 1 ? <Button asChild variant="outline" size="sm"><Enlace href={`/reportes/fiado?pagina=${pagina - 1}`}>Anterior</Enlace></Button> : null}
          {pagina < totalPaginas ? <Button asChild variant="outline" size="sm"><Enlace href={`/reportes/fiado?pagina=${pagina + 1}`}>Siguiente</Enlace></Button> : null}
        </nav>
      ) : null}
    </main>
  );
}
