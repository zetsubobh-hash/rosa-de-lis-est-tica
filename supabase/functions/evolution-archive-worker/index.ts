import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { archiveSourceKey, importArchivePages } from "../_shared/archiveImport.ts";

const schema = z.object({ instance: z.string().min(1).max(500).optional() });
const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
declare const EdgeRuntime: { waitUntil: (task: Promise<unknown>) => void };
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return json({ error: "Serviço indisponível" }, 503);
  const db = createClient(url, service);
  const cronToken = req.headers.get("x-cron-secret") || "";
  const { data: authorized, error: authError } = await db.rpc("verify_cron_secret", { _token: cronToken });
  if (authError || authorized !== true) return json({ error: "Não autorizado" }, 401);
  const input = schema.safeParse(await req.json().catch(() => null));
  if (!input.success) return json({ error: "Solicitação inválida" }, 400);
  const run = async () => { try {
    const [{ data: rows, error: rowsError }, { data: settings, error: settingsError }] = await Promise.all([
      db.from("evolution_instances").select("api_url,api_key,instance_name,is_active"),
      db.from("payment_settings").select("key,value").in("key", ["evolution_enabled", "evolution_api_url", "evolution_api_key", "evolution_instance_name"]),
    ]);
    if (rowsError || settingsError) throw new Error("Configuration unavailable");
    const cfg = Object.fromEntries((settings || []).map(row => [row.key, row.value]));
    const sources = new Map<string, { base: string; name: string; key: string; enabled: boolean }>();
    const add = (base: string, name: string, key: string, enabled: boolean) => {
      if (base && name && key) sources.set(archiveSourceKey(base, name), { base: base.replace(/\/+$/, ""), name, key, enabled });
    };
    add(cfg.evolution_api_url, cfg.evolution_instance_name, cfg.evolution_api_key, cfg.evolution_enabled === "true");
    for (const row of rows || []) add(row.api_url, row.instance_name, row.api_key, row.is_active);
    const { data: pendingJobs } = await db.from("evolution_archive_import_jobs").select("instance").neq("status", "complete");
    for (const job of pendingJobs || []) {
      if (!sources.has(job.instance)) await db.from("evolution_archive_import_jobs").update({ status: "complete", lock_until: null, lock_token: null }).eq("instance", job.instance);
    }
    const selected = [...sources].filter(([key]) => !input.data.instance || key === input.data.instance);
    const results: string[] = [];
    let importing = false, waiting = false;
    for (const [instance, source] of selected) {
      if (!source.enabled) {
        await db.from("evolution_archive_import_jobs").update({ connected: false, status: "complete", lock_until: null, lock_token: null }).eq("instance", instance);
        continue;
      }
      let connected = false;
      if (source.enabled) {
        try {
          const state = await fetch(`${source.base}/instance/connectionState/${encodeURIComponent(source.name)}`, {
            headers: { apikey: source.key }, redirect: "error", signal: AbortSignal.timeout(5000),
          });
          if (!state.ok) continue;
          const payload = await state.json();
          connected = (payload?.instance?.state || payload?.state) === "open";
        } catch { continue; }
      }
      const { data: jobs, error: claimError } = await db.rpc("claim_evolution_archive_import", { p_instance: instance, p_connected: connected });
      if (claimError) throw new Error("Archive lease unavailable");
      const job = jobs?.[0];
      if (!job) {
        if (!connected) waiting = true;
        continue;
      }
      importing = true;
      await db.rpc("arm_evolution_archive_retry", { p_fast: true });
      const deadline = Date.now() + 35000;
      let saved = job.saved_count;
      try {
        await importArchivePages(job.next_page, async page => {
          const response = await fetch(`${url}/functions/v1/evolution-conversations`, {
            method: "POST", headers: { "x-cron-secret": cronToken, "Content-Type": "application/json" },
            body: JSON.stringify({ action: "sync", instance, page }), signal: AbortSignal.timeout(40000),
          });
          if (!response.ok) throw new Error("Archive page unavailable");
          return await response.json();
        }, async (page, count, complete) => {
          saved += count;
          const { data, error } = await db.from("evolution_archive_import_jobs").update({
            next_page: page, saved_count: saved, status: complete ? "complete" : "running", updated_at: new Date().toISOString(), last_error: null,
          }).eq("instance", instance).eq("lock_token", job.lock_token).select("instance");
          if (error || !data?.length) throw new Error("Archive lease lost");
        }, () => Date.now() < deadline);
        results.push("processed");
      } catch {
        await db.from("evolution_archive_import_jobs").update({ last_error: "Importação interrompida; retomada automática agendada." })
          .eq("instance", instance).eq("lock_token", job.lock_token);
        results.push("retry");
      } finally {
        await db.from("evolution_archive_import_jobs").update({ lock_until: null, lock_token: null })
          .eq("instance", instance).eq("lock_token", job.lock_token);
      }
    }
    // Disconnected instances are polled slowly; the fast pace is only for an import in progress.
    if (importing || waiting) await db.rpc("arm_evolution_archive_retry", { p_fast: importing });
    await db.rpc("stop_evolution_archive_retry_if_drained");
    return json({ processed: results.length });
  } catch {
    console.warn("Evolution automatic archive import unavailable");
    return json({ error: "Importação temporariamente indisponível" }, 503);
  } };
  const task = run();
  if (typeof EdgeRuntime !== "undefined") {
    EdgeRuntime.waitUntil(task);
    return json({ queued: true }, 202);
  }
  return await task;
});