import { createClient } from "npm:@supabase/supabase-js@2";
import { audioScanStatus, confirmVerifiedAudio, listPendingAudio, listVerifiedAudio, markAudioUnavailable, resetUnavailableAudio } from "./verifiedAudio.ts";
import { mediaObjectPath, readSavedMedia, saveRecoveredMedia, validatedMedia } from "./mediaPersistence.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { isArchiveServiceRequest } from "../_shared/archiveImport.ts";
import { conversationRequestSchema } from "./requestSchema.ts";
import { listArchivedImages, searchArchivedMessages } from "./archiveSearch.ts";
import { archivedChat, deleteArchivedMessage, listActiveChats, listDeletedMessages, restoreArchivedMessage } from "./archiveManagement.ts";
import { readStoredMedia, downloadStoredMedia } from "./storedMedia.ts";
import { downloadAndDecryptWhatsAppMedia, extractSavedThumbnail, whatsappMediaDescriptor } from "./whatsappMedia.ts";
import { canReadConversations, messageRecord, messageRecords, readMedia, recoverableMediaError, EvolutionRequestError, providerMediaFailure, conversationRecord, mergeConversation, collectionRecords, hasNextMessagePage, messageSearchPattern, profilePictureFromRecord } from "./helpers.ts";
import { applyConversationLabel, loadConversationLabels, saveConversationLabel } from "./conversationLabels.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) return json({ error: "Serviço indisponível" }, 503);
    const auth = req.headers.get("Authorization");
    const db = createClient(url, service);
    const mediaStorage = createClient(url, service, { global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) } }).storage;
    const cronToken = req.headers.get("x-cron-secret");
    const cronCheck = cronToken ? await db.rpc("verify_cron_secret", { _token: cronToken }) : { data: false, error: null };
    const serviceCaller = !cronCheck.error && cronCheck.data === true;
    if (!serviceCaller) {
      if (!auth?.startsWith("Bearer ")) return json({ error: "Entre novamente" }, 401);
      const { data: { user }, error: authError } = await createClient(url, anon).auth.getUser(auth.slice(7));
      if (authError || !user) return json({ error: "Entre novamente" }, 401);
      const { data: roles, error: roleError } = await db.from("user_roles").select("role").eq("user_id", user.id);
      if (roleError || !canReadConversations(user.id, (roles || []).map(r => r.role))) {
        return json({ error: "Área exclusiva do administrador Walliston" }, 403);
      }
    }
    const parsed = conversationRequestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      const fields = [...new Set(parsed.error.issues.map(issue => issue.path.join(".") || "action"))];
      // Log only field names, never conversation identifiers or message content.
      console.warn("Evolution conversations invalid request fields", fields.join(","));
      return json({ error: `Solicitação inválida: confira ${fields.join(", ")}. Atualize a página e tente novamente.` }, 400);
    }
    const input = parsed.data;
    if (serviceCaller && !isArchiveServiceRequest(true, input.action)) return json({ error: "Ação não autorizada" }, 403);
    const { data: settings, error: configError } = await db.from("payment_settings").select("key,value")
      .in("key", ["evolution_api_url", "evolution_api_key", "evolution_instance_name"]);
    if (configError) return json({ error: "Não foi possível ler a conexão" }, 503);
    const cfg = Object.fromEntries((settings || []).map(r => [r.key, r.value]));
    const { data: connections, error: connectionError } = await db.from("evolution_instances").select("name,api_url,api_key,instance_name");
    const { data: archives, error: archiveError } = await db.rpc("list_evolution_archive_instances");
    if (connectionError || archiveError) return json({ error: "Não foi possível consultar as instâncias" }, 503);
    const sources = new Map<string, { key: string; name: string; base: string; apiKey: string }>();
    const addSource = (url: string, name: string, apiKey = "") => {
      if (!url || !name) return;
      const base = url.replace(/\/+$/, "");
      const key = `${base}|${name}`;
      if (!sources.has(key) || apiKey) sources.set(key, { key, name, base, apiKey });
    };
    addSource(cfg.evolution_api_url, cfg.evolution_instance_name, cfg.evolution_api_key);
    for (const row of connections || []) addSource(row.api_url, row.instance_name, row.api_key);
    for (const row of archives || []) {
      const separator = row.instance.lastIndexOf("|");
      if (separator > 0) addSource(row.instance.slice(0, separator), row.instance.slice(separator + 1));
    }
    const defaultKey = `${(cfg.evolution_api_url || "").replace(/\/+$/, "")}|${cfg.evolution_instance_name || ""}`;
    const source = sources.get(input.instance || defaultKey) || (!input.instance ? sources.values().next().value : undefined);
    if (!source) return json({ error: "Instância não encontrada. Selecione uma instância salva." }, 400);
    const base = source.base;
    const instance = encodeURIComponent(source.name);
    const deadline = input.action === "media" ? Date.now() + 85_000 : Infinity;
    const call = async (path: string, body: object) => {
      if (!source.apiKey) throw new Error("Histórico preservado. Esta instância não tem conexão configurada para consultar o Evolution.");
      if (Date.now() >= deadline) throw new DOMException("Tempo de recuperação esgotado", "TimeoutError");
      const response = await fetch(`${base}/${path}/${instance}`, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(Math.min(input.action === "media" ? 20000 : 30000, Math.max(1, deadline - Date.now()))),
        headers: { apikey: source.apiKey, "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const text = await response.text();
      if (!response.ok) {
        // Do not log conversation content, credentials or raw provider payloads.
        const reason = providerMediaFailure(text);
        console.error("Evolution conversations request failed", path, response.status, reason);
        throw new EvolutionRequestError(response.status, reason);
      }
      try { return JSON.parse(text); } catch { throw new EvolutionRequestError(502, "invalid_response"); }
    };
    const archiveInstance = source.key;
    // Master-only display aliases. Reading them never rewrites archived content.
    const labelFor = async (jid: string) => (await loadConversationLabels(db, archiveInstance, [jid])).get(jid) || null;
    const saveChats = async (raw: any[], isMessage = false) => {
      const merged = new Map<string, NonNullable<ReturnType<typeof conversationRecord>>>();
      for (const item of raw) {
        const chat = conversationRecord(item, isMessage);
        if (chat) merged.set(chat.jid, mergeConversation(chat, merged.get(chat.jid)));
      }
      const entries = [...merged.values()];
      for (let start = 0; start < entries.length; start += 200) {
        const batch = entries.slice(start, start + 200);
        const { data: existing, error: readError } = await db.from("evolution_chat_archive").select("*")
          .eq("instance", archiveInstance).in("jid", batch.map(c => c.jid));
        if (readError) throw new Error("Não foi possível consultar o arquivo de conversas");
        const previous = new Map((existing || []).map(c => [c.jid, c]));
        const { error } = await db.from("evolution_chat_archive").upsert(batch.map(c => ({
          ...mergeConversation(c, previous.get(c.jid)), instance: archiveInstance,
          phone_verified: Boolean(c.phone || previous.get(c.jid)?.phone_verified),
        })), { onConflict: "instance,jid" });
        if (error) throw new Error("Não foi possível salvar as conversas");
      }
    };
    const saveMessages = async (raw: any[]) => {
      const rows = new Map<string, any>();
      for (const record of raw) {
        const chat = conversationRecord(record, true);
        const content = messageRecord(record);
        if (!chat || !content.id) continue;
        rows.set(`${chat.jid}|${content.id}`, { instance: archiveInstance, jid: chat.jid,
          message_id: content.id, content, message_timestamp: content.timestamp });
      }
      if (rows.size) {
        const { error } = await db.from("evolution_message_archive").upsert([...rows.values()], { onConflict: "instance,jid,message_id" });
        if (error) throw new Error("Não foi possível salvar as mensagens");
      }
      await saveChats(raw, true);
      return rows.size;
    };
    if (input.action === "sync") {
      let warning = "";
      if (input.page === 1) {
        try { await saveChats(collectionRecords(await call("chat/findChats", {}), "chats")); }
        catch (e) { if (!(e instanceof EvolutionRequestError)) throw e; warning = "Lista de chats indisponível; buscando pelo histórico de mensagens."; }
      }
      // Global history discovers chats absent from findChats. Each request saves one page
      // so large histories do not hit the function execution timeout.
      const payload = await call("chat/findMessages", { where: {}, page: input.page, offset: 200 });
      const saved = await saveMessages(messageRecords(payload));
      const hasMore = hasNextMessagePage(payload, input.page, 200);
      // Do not import the phone's contact directory: profiles are resolved only
      // for JIDs with an archived conversation, on demand in the visible list.
      return json({ saved, hasMore, nextPage: input.page + 1, warning });
    }
    if (input.action === "chats") {
      const listed = await listActiveChats(db, archiveInstance, input.search, input.page);
      const labels = await loadConversationLabels(db, archiveInstance, listed.chats.map((chat: any) => chat.jid));
      return json({ ...listed,
        chats: listed.chats.map((chat: any) => applyConversationLabel(chat, labels.get(chat.jid))),
        instance: source.name, instanceKey: source.key,
        instances: [...sources.values()].map(s => ({ key: s.key, name: s.name, connected: Boolean(s.apiKey) })) });
    }
    if (input.action === "delete_message") {
      return json(await deleteArchivedMessage(db, archiveInstance, input.jid, input.id));
    }
    if (input.action === "deleted_messages") {
      return json(await listDeletedMessages(db, archiveInstance, input.page));
    }
    if (input.action === "restore_message") {
      return json(await restoreArchivedMessage(db, archiveInstance, input.jid, input.id));
    }
    if (input.action === "profile") {
      const { data: existing, error: profileError } = await db.from("evolution_active_conversations").select("*")
        .eq("instance", archiveInstance).eq("jid", input.jid).maybeSingle();
      if (profileError) throw new Error("Não foi possível consultar o perfil");
      if (!existing) return json({ error: "Este contato não tem conversa salva nesta instância" }, 404);
      let chat = archivedChat(existing);
      if (!source.apiKey) return json({ chat: applyConversationLabel(chat, await labelFor(input.jid)) });
      try {
        const contacts = collectionRecords(await call("chat/findContacts", { where: { remoteJid: input.jid } }), "contacts");
        const contact = contacts.map(c => conversationRecord(c)).find(c => c?.jid === input.jid);
        if (contact) chat = { ...chat, name: contact.name || chat.name,
          phone: contact.phone || chat.phone, avatar_url: contact.avatar_url || chat.avatar_url };
      } catch { /* Missing contact/profile must never hide the saved conversation. */ }
      if (!chat.avatar_url) {
        try {
          const result = await call("chat/fetchProfilePictureUrl", { number: chat.phone || input.jid });
          chat.avatar_url = profilePictureFromRecord(result?.data || result);
        } catch { /* WhatsApp profile privacy can make the photo unavailable. */ }
      }
      const { error: saveError } = await db.from("evolution_chat_archive").update({
        name: chat.name, phone: chat.phone, avatar_url: chat.avatar_url, phone_verified: Boolean(chat.phone),
      }).eq("instance", archiveInstance).eq("jid", input.jid);
      if (saveError) throw new Error("Não foi possível salvar a identificação do contato");
      return json({ chat: applyConversationLabel(chat, await labelFor(input.jid)) });
    }
    if (input.action === "global_search") {
      const found = await searchArchivedMessages(db, archiveInstance, input.search, input.page);
      const labels = await loadConversationLabels(db, archiveInstance, found.results.map((item: any) => item.chat.jid));
      return json({ ...found, results: found.results.map((item: any) => ({ ...item, chat: applyConversationLabel(item.chat, labels.get(item.chat.jid)) })) });
    }
    if (input.action === "set_conversation_label") {
      const saved = await saveConversationLabel(db, archiveInstance, input.jid, input);
      // Only whether an identification was kept or cleared; never the names themselves.
      console.info("Evolution conversation label saved", { removed: saved.removed });
      return json(saved);
    }
    if (input.action === "images") {
      return json(await listArchivedImages(db, archiveInstance, input.page));
    }
    if (input.action === "audios") {
      const batch = await listPendingAudio(db, archiveInstance, input.cursor ?? null);
      console.info("Audio scan batch", { cursor: Boolean(input.cursor), page: input.page, results: batch.results.length, more: Boolean(batch.next) });
      return json(batch);
    }
    if (input.action === "audio_scan_status") return json(await audioScanStatus(db, archiveInstance));
    if (input.action === "mark_audio_unavailable") {
      const marked = await markAudioUnavailable(db, archiveInstance, input.jid, input.id);
      console.info("Audio scan mark", { saved: marked.saved });
      return json(marked);
    }
    if (input.action === "reset_unavailable_audios") return json(await resetUnavailableAudio(db, archiveInstance));
    if (input.action === "verified_audios") return json(await listVerifiedAudio(db, archiveInstance, input.page));
    if (input.action === "confirm_audio") return json(await confirmVerifiedAudio(db, mediaStorage, archiveInstance, input.jid, input.id, input.convert));
    if (input.action === "messages") {
      let query = db.from("evolution_message_archive").select("content", { count: "exact" })
        .eq("instance", archiveInstance).eq("jid", input.jid).is("deleted_at", null);
      // Subject search runs over the stored folded text, so accents and capital letters
      // never hide a message and the match count covers the whole conversation.
      const pattern = messageSearchPattern(input.search);
      if (pattern) query = query.ilike("search_text", pattern);
      const { data, count, error } = await query.order("message_timestamp", { ascending: false }).order("message_id")
        .range((input.page - 1) * 50, input.page * 50 - 1);
      if (error) throw new Error("Não foi possível abrir as mensagens salvas");
      const label = await labelFor(input.jid);
      // The stored content keeps its own sender; only the delivered copy is relabeled.
      const messages = (data || []).map(r => r.content).sort((a: any, b: any) => a.timestamp - b.timestamp)
        .map((message: any) => ({ ...message, sender: message.fromMe ? (label?.outgoing_name || message.sender) : (label?.incoming_name || message.sender) }));
      return json({ messages, hasMore: input.page * 50 < (count || 0), total: count || 0, searching: Boolean(pattern), label });
    }
    const { data: ownedMessage, error: ownedError } = await db.from("evolution_message_archive").select("message_id,content")
      .eq("instance", archiveInstance).eq("jid", input.jid).eq("message_id", input.id).is("deleted_at", null).maybeSingle();
    if (ownedError || !ownedMessage) return json({ error: "Mensagem não encontrada nesta instância e conversa" }, 404);
    const diag: string[] = [];
    const started = Date.now();
    const kind = String(ownedMessage.content?.kind || "");
    if (!["audio", "image", "video", "sticker", "document"].includes(kind)) return json({ error: "Esta mensagem não contém um arquivo" }, 400);
    const originalPath = await mediaObjectPath(archiveInstance, input.jid, input.id);
    const browserPath = await mediaObjectPath(archiveInstance, input.jid, input.id, true);
    const wantsConversion = input.action === "media" && input.convert && kind === "audio";
    const saved = await readSavedMedia(mediaStorage, wantsConversion ? browserPath : originalPath, kind, diag);
    if (saved) return json({ available: true, mime: saved.mimetype, base64: saved.base64, persisted: true });
    const original = wantsConversion ? await readSavedMedia(mediaStorage, originalPath, kind, diag) : null;
    // Use only server-owned keys, never keys supplied by the browser. A missing
    // provider record must still permit Evolution's key-only recovery attempt.
    let record: any = { key: { id: input.id, remoteJid: input.jid, fromMe: ownedMessage.content?.fromMe === true }, message: {} };
    try {
      const payload = await call("chat/findMessages", { where: { key: { remoteJid: input.jid, id: input.id } }, page: 1, offset: 1 });
      const found = messageRecords(payload).find(r => r.key?.id === input.id && r.key?.remoteJid === input.jid);
      if (found) record = { ...found, key: { ...record.key, ...found.key } };
      else diag.push("lookup:message_missing");
    } catch (error) { if (!recoverableMediaError(error, "lookup", diag)) throw error; }
    diag.push(`key:id=${Boolean(record.key.id)},jid=${Boolean(record.key.remoteJid)},fromMe=${typeof record.key.fromMe === "boolean"},mediaKey=${Boolean(whatsappMediaDescriptor(record)?.mediaKey)}`);
    const resolve = async (host: string) => {
      const results = await Promise.allSettled([Deno.resolveDns(host, "A"), Deno.resolveDns(host, "AAAA")]);
      const ips = results.flatMap(result => result.status === "fulfilled" ? result.value : []);
      if (ips.length) return ips;
      // Fallback to DNS-over-HTTPS when the edge runtime blocks direct UDP DNS.
      try {
        const doh = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`, {
          headers: { Accept: "application/dns-json" },
          signal: AbortSignal.timeout(5000),
        });
        if (!doh.ok) return [];
        const body = await doh.json();
        return Array.isArray(body?.Answer) ? body.Answer.filter((a: any) => a?.type === 1 && typeof a?.data === "string").map((a: any) => a.data) : [];
      } catch {
        return [];
      }
    };
    // Prefer Evolution's stored full-size file. Its WhatsApp URL may expire even
    // while the copy saved in Evolution/MinIO is still available.
    const stage = async (name: string, work: () => Promise<any>) => {
      try { return await work(); }
      catch (error) { if (!recoverableMediaError(error, name, diag)) throw error; return null; }
    };
    const accept = (media: any) => media && validatedMedia(media, kind);
    const boundedDownload: typeof fetch = (input, init) => Date.now() >= deadline
      ? Promise.reject(new DOMException("Tempo de recuperação esgotado", "TimeoutError"))
      : fetch(input, { ...init, signal: AbortSignal.timeout(Math.min(15000, Math.max(1, deadline - Date.now()))) });
    const stored = original || accept(await stage("storage", () => readStoredMedia(record, call, (url, mime) => downloadStoredMedia(url, mime, resolve, boundedDownload), diag)));
    const direct = stored ? null : accept(await stage("cdn", () => downloadAndDecryptWhatsAppMedia(record, resolve, boundedDownload, diag)));
    const decoded = stored || direct ? null : accept(await stage("decoder", () => readMedia(record, body => call("chat/getBase64FromMediaMessage", body), diag)));
    let full = stored || direct || decoded;
    let persisted = full ? await saveRecoveredMedia(mediaStorage, originalPath, full, kind, diag) : false;
    // Save the original before requesting conversion. Conversion never replaces it.
    if (wantsConversion && full) {
      const converted = accept(await stage("conversion", () => readMedia(record, body => call("chat/getBase64FromMediaMessage", body), diag, true)));
      if (converted && ["audio/mp4", "audio/mpeg", "audio/wav"].includes(converted.mimetype)) {
        persisted = await saveRecoveredMedia(mediaStorage, browserPath, converted, kind, diag);
        full = converted;
      } else diag.push("conversion:unavailable");
    }
    const thumb = full ? null : extractSavedThumbnail(record);
    const media = full || thumb;
    // Fixed diagnostic labels only: no phone, key material, base64, URL or content.
    console.info("Evolution media recovery", JSON.stringify({ kind, elapsedMs: Date.now() - started, available: Boolean(media), persisted, stages: diag }));
    if (!media) {
      const temporary = diag.some(label => /TimeoutError|AbortError|TypeError|provider_network_failed|fetch_err|dns_empty|:5\d\d/.test(label));
      return json({ available: false, temporary, error: temporary
        ? "A recuperação demorou demais ou a conexão com o Evolution falhou. Tente novamente; a mensagem continua salva."
        : "A mídia original não está mais disponível nas fontes consultadas do Evolution e WhatsApp. A mensagem continua salva, mas não foi possível recuperar o arquivo. Peça o reenvio do áudio ou da imagem." });
    }
    const mime = String(media.mimetype || media.mimeType || "").split(";")[0].trim().toLowerCase();
    const allowedMime = kind === "image" || kind === "sticker" ? /^image\/(jpeg|png|webp|gif)$/
      : kind === "video" ? /^video\/(mp4|webm|quicktime)$/
      : kind === "document" ? /^(application\/(pdf|msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation)|vnd\.ms-(excel|powerpoint))|text\/plain)$/
      : /^audio\/(ogg|mpeg|mp4|aac|wav|webm|opus)$/;
    const base64 = String(media.base64 || "").replace(/^data:[^;]+;base64,/, "");
    if (!allowedMime.test(mime) || !base64 || !/^[A-Za-z0-9+/=\r\n]+$/.test(base64)) return json({ error: "Mídia indisponível ou formato não suportado" }, 422);
    if (base64.length > 28_000_000) return json({ error: "Arquivo muito grande para abrir no painel" }, 413);
    return json({ available: true, mime, base64, isThumbnail: Boolean(thumb), persisted, warning: full && !persisted ? "Arquivo recuperado, mas não foi possível guardar a cópia permanente. Tente novamente." : wantsConversion && diag.includes("conversion:unavailable") ? "Não foi possível converter o áudio; o original foi preservado e pode ser baixado." : undefined });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Não foi possível abrir as conversas" }, 502);
  }
});