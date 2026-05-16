import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * /mesa/12 -> redireciona para /?mesa=12
 * O cardápio público em / lê o parâmetro mesa e abre no modo "mesa".
 */
export const Route = createFileRoute("/$slug/mesa/$numero")({
  beforeLoad: ({ params }) => {
    const numero = params.numero.replace(/[^0-9]/g, "");
    throw redirect({
      to: "/$slug",
      params: { slug: params.slug },
      search: { mesa: numero || params.numero } as Record<string, string>,
    });
  },
});
