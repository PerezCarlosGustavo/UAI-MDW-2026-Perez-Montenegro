import Enlace from "@/components/Enlace";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function AvisoStockBajo({ cantidad }: { cantidad: number }) {
  if (cantidad === 0) return null;

  return (
    <Alert className="mt-6">
      <AlertTitle>
        {cantidad === 1 ? "Hay 1 producto para reponer" : `Hay ${cantidad} productos para reponer`}
      </AlertTitle>
      <AlertDescription>
        <Enlace href="/productos?stock=bajo" className="font-medium text-primary underline underline-offset-4">
          Ver los productos con stock bajo
        </Enlace>
      </AlertDescription>
    </Alert>
  );
}
