import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { AdminProvider, useAdmin } from "@/contexts/AdminContext";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { requireTenantAndRole } from "@/lib/tenant-guard";

export const Route = createFileRoute("/$slug/admin")({
  beforeLoad: async ({ params, location }) => {
    // /$slug/admin/login não passa pelo guard
    if (location.pathname.endsWith("/admin/login")) return;
    await requireTenantAndRole(params.slug, ["admin"]);
  },
  component: AdminLayout,
});

function AdminLayout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  if (path.endsWith("/admin/login")) return <Outlet />;
  return (
    <AdminProvider>
      <AdminShell />
    </AdminProvider>
  );
}

function AdminShell() {
  const { loading, tenant } = useAdmin();
  const path = useRouterState({ select: (r) => r.location.pathname });

  return (
    <div className="min-h-screen bg-canvas text-foreground">
      <AdminSidebar />
      <div className="pl-60">
        <AdminTopbar pathname={path} />
        <main className="px-8 py-6">
          {loading || !tenant ? (
            <div className="flex items-center justify-center py-32 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando…
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
