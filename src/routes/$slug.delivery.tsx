import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/$slug/delivery")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/$slug",
      params: { slug: params.slug },
      search: { modo: "delivery" } as Record<string, string>,
    });
  },
});
