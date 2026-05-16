import { createFileRoute, redirect } from "@tanstack/react-router";

// Rota legada — login agora é universal em /login.
export const Route = createFileRoute("/entrar")({
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
  component: () => null,
});