import { claimWhatsappSend, normalizeBrPhone } from "../_shared/whatsappDedup.ts";

export const JAQUELINE_ID = "bf3d1422-298f-421e-a0e7-55a63e18c6ce";
export const WALLISTON_ID = "4649913b-f48b-470e-b407-251803756157";

// Called only after server-side password authentication, never from a client claim.
export async function notifyMasterOfLogin(
  db: { from: (table: string) => any; rpc: (fn: string, params: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }> },
  userId: string,
  role: string,
  loginId: string,
  now = new Date(),
  send: typeof fetch = fetch,
): Promise<string> {
  if (userId !== JAQUELINE_ID || role !== "admin") return "not-target";
  const { data: masterRole, error: roleError } = await db.from("user_roles").select("user_id")
    .eq("user_id", WALLISTON_ID).eq("role", "admin").maybeSingle();
  if (roleError || !masterRole) return "no-master";
  if (!loginId || !(await claimWhatsappSend(db, `staff-login:${loginId}:${WALLISTON_ID}`, "staff-login"))) return "duplicate";
  const when = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short",
  }).format(now);
  // Persist first: disabled integration, disconnected instance, timeout or failure
  // leaves the notice pending for the master's next login.
  const { error: noticeError } = await db.from("internal_notices").upsert({
    id: loginId,
    recipient_user_id: WALLISTON_ID,
    created_by: WALLISTON_ID,
    title: "Jaqueline entrou no app",
    message: `Jaqueline Barreto entrou no app em ${when} (horário de Brasília). O aviso não foi confirmado pelo WhatsApp. Este registro informa a entrada, não que ela continua online.`,
    frequency: "once",
    is_active: true,
  }, { onConflict: "id", ignoreDuplicates: true });
  if (noticeError) console.warn("staff-login notice: could not save in-app fallback");
  const { data: master, error: profileError } = await db.from("profiles").select("phone")
    .eq("user_id", WALLISTON_ID).maybeSingle();
  const number = normalizeBrPhone(master?.phone);
  if (profileError || !number) return "no-phone";
  const { data: rows, error: settingsError } = await db.from("payment_settings").select("key, value")
    .in("key", ["evolution_enabled", "evolution_api_url", "evolution_api_key", "evolution_instance_name"]);
  const cfg: Record<string, string> = Object.fromEntries((rows ?? []).map((r: { key: string; value: string }) => [r.key, r.value]));
  if (settingsError || cfg.evolution_enabled !== "true") return "disabled";
  const url = cfg.evolution_api_url?.replace(/\/+$/, "");
  if (!url || !cfg.evolution_api_key || !cfg.evolution_instance_name) return "unconfigured";
  try {
  const response = await send(`${url}/message/sendText/${encodeURIComponent(cfg.evolution_instance_name)}`, {
    method: "POST",
    headers: { apikey: cfg.evolution_api_key, "Content-Type": "application/json" },
    body: JSON.stringify({ number, text: `🔔 *Aviso de acesso — Rosa de Lis*\n\nJaqueline Barreto entrou no app.\n🕒 ${when} (horário de Brasília)\n\nEste aviso registra o login; não indica que ela continua online.` }),
    signal: AbortSignal.timeout(8000),
  });
  await response.body?.cancel();
  if (!response.ok) return "send-failed";
  // Successful WhatsApp delivery submission suppresses the fallback in the app.
  const { error: updateError } = await db.from("internal_notices").update({ is_active: false }).eq("id", loginId);
  if (updateError) console.warn("staff-login notice: could not suppress delivered fallback");
  return "sent";
  } catch {
    return "send-failed";
  }
}