export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isAuthorized = await isAdmin();

  if (!isAuthorized) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  console.log(`[ADMIN_TRACE]
user_id=${data?.user?.id}
is_admin=true
timestamp=${new Date().toISOString()}`);

  return (
    <AdminShell email={data?.user?.email}>
      {children}
    </AdminShell>
  );
}

