import { cn } from "@/lib/cn";

const ANCHOS = [3, 1, 2, 1, 4, 1, 1, 3, 2, 1, 4, 2, 1, 1, 3, 1, 2, 4, 1, 3];

/** Un código de barras con el lector pasando por encima. Es decorativo. */
export default function CodigoDeBarras({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative h-14 w-28", className)}>
      <div className="flex h-full items-stretch justify-between">
        {ANCHOS.map((ancho, posicion) => (
          <span key={posicion} className="bg-foreground" style={{ width: `${ancho}px` }} />
        ))}
      </div>
      <span className="absolute inset-x-[-8px] top-0 h-0.5 animate-lector rounded-full bg-red-500 shadow-[0_0_8px_2px] shadow-red-500/60 motion-reduce:top-1/2 motion-reduce:animate-none" />
    </div>
  );
}
