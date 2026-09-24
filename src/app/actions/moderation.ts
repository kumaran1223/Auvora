"use server";

import { getAdminSupabaseClient, isAdmin } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function toggleUserStatus(userId: string, currentStatus: string) {
  const isAuthorized = await isAdmin();
  if (!isAuthorized) {
    throw new Error("Unauthorized");
  }

  const adminClient = getAdminSupabaseClient();
  if (!adminClient) throw new Error("Server error");
  
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const newStatus = currentStatus === 'blocked' ? 'active' : 'blocked';
  
  const { error } = await adminClient.from('profiles').update({
    account_status: newStatus,
    blocked_at: newStatus === 'blocked' ? new Date().toISOString() : null,
    blocked_by: newStatus === 'blocked' ? user?.id : null
  }).eq('id', userId);
  
  if (error) throw new Error("Failed to update status");
  
  // also log
  await adminClient.from('admin_audit_logs').insert({
    admin_id: user?.id,
    target_user_id: userId,
    action: newStatus,
    reason: "Admin panel toggle"
  });
  
  revalidatePath('/admin/users');
}

