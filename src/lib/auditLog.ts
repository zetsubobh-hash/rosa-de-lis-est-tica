import { supabase } from "@/integrations/supabase/client";

export type AuditAction =
  | "login"
  | "logout"
  | "navigate_tab"
  | "create_appointment"
  | "update_appointment"
  | "reschedule_appointment"
  | "cancel_appointment"
  | "complete_appointment"
  | "open_client_record"
  | "open_anamnesis"
  | "create_partner"
  | "update_partner"
  | "delete_user"
  | "update_user_credentials"
  | "counter_sale"
  | "create_plan"
  | "update_plan"
  | "update_service"
  | "update_pricing"
  | "update_branding"
  | "update_site_settings"
  | "update_payment_settings"
  | "send_whatsapp_test"
  | "other";

interface AuditPayload {
  action: AuditAction;
  details?: Record<string, unknown>;
}

// Partners are not always registered in `profiles`, so the audit would show
// "Desconhecido" for the people the master wants to follow. Fall back to the
// partner registry before giving up on a name.
const resolveUserName = async (userId: string): Promise<string> => {
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("user_id", userId)
    .maybeSingle();

  if (profile?.full_name) return profile.full_name;

  const { data: partner } = await supabase
    .from("partners")
    .select("full_name")
    .eq("user_id", userId)
    .maybeSingle();

  return partner?.full_name || "Desconhecido";
};

export const logAudit = async ({ action, details = {} }: AuditPayload) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Get profile name and role
    const [userName, roleRes] = await Promise.all([
      resolveUserName(user.id),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);

    const roles = roleRes.data?.map((r: any) => r.role) || [];
    const userRole = roles.includes("admin") ? "admin" : roles.includes("partner") ? "partner" : "user";

    await supabase.from("audit_logs" as any).insert({
      user_id: user.id,
      user_name: userName,
      user_role: userRole,
      action,
      details,
    } as any);
  } catch (e) {
    // Silent fail – audit should never break the app
    console.error("[audit]", e);
  }
};
