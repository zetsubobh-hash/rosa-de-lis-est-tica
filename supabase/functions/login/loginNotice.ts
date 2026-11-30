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
  if (!loginId || !(await claimWhatsappSend(db, `staff-login:${loginId}:${WALLISTON_ID}`, "staff-login"))) return "duplicate";
  const when = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short",
  }).format(now);
  const response = await send(`${url}/message/sendText/${encodeURIComponent(cfg.evolution_instance_name)}`, {
    method: "POST",
    headers: { apikey: cfg.evolution_api_key, "Content-Type": "application/json" },
    body: JSON.stringify({ number, text: `🔔 *Aviso de acesso — Rosa de Lis*\n\nJaqueline Barreto entrou no app.\n🕒 ${when} (horário de Brasília)\n\nEste aviso registra o login; não indica que ela continua online.` }),
    signal: AbortSignal.timeout(8000),
  });
  await response.body?.cancel();
  return response.ok ? "sent" : "send-failed";
}