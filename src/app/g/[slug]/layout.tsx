import { NavBar } from "./nav-bar";
import { fetchNavState } from "./nav-state";

// La barra de pestañas vive aquí (no en cada página) para que se quede en su sitio
// mientras carga la pantalla siguiente. En la pantalla de ingreso no se muestra.
export default async function GameLayout({ children, params }: LayoutProps<"/g/[slug]">) {
  const { slug } = await params;
  const initial = await fetchNavState(slug);
  return (
    <>
      {children}
      <NavBar slug={slug} initial={initial} />
    </>
  );
}
