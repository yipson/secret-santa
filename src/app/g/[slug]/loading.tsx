import { Spinner } from "@/components/spinner";

// Se muestra al instante mientras carga la pantalla siguiente. La barra de pestañas
// vive en el layout, así que se queda en su sitio.
export default function Loading() {
  return (
    <main className="flex min-h-[60dvh] items-center justify-center px-4">
      <Spinner />
    </main>
  );
}
