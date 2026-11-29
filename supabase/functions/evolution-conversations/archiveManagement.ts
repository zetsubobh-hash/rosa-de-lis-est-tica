import { phoneFromRecord, profilePictureFromRecord } from "./helpers.ts";

// Every caller must first pass the Walliston JWT + role gate in index.ts.
export function archivedChat(row: any) {
  return { jid: row.jid, name: row.name, phone: phoneFromRecord({ remoteJid: row.jid, phone: row.phone_verified ? row.phone : null }),
    avatar_url: profilePictureFromRecord(row), unread: row.unread, last: row.last_message };
}

export async function listActiveChats(db: any, instance: string, search: string, page: number) {
  let query = db.from("evolution_active_conversations").select("*", { count: "exact" }).eq("instance", instance);
  const term = search.trim().replace(/[%_*,().\\]/g, " ").trim();
  const digits = search.replace(/\D/g, "");
  if (term) query = query.or(`name.ilike.%${term}%,phone.ilike.%${digits || term}%`);
  const { data, count, error } = await query.order("last_timestamp", { ascending: false }).order("jid")
    .range((page - 1) * 50, page * 50 - 1);
  if (error) throw new Error("Não foi possível abrir as conversas salvas");
  return { chats: (data || []).map(archivedChat), total: count || 0, pages: Math.max(1, Math.ceil((count || 0) / 50)) };
}

export async function deleteArchivedMessage(db: any, instance: string, jid: string, id: string) {
  // Keep a tombstone so manual imports cannot resurrect a removed message.
  // Never send a delete/revoke request to Evolution or WhatsApp.
  const { data, error } = await db.from("evolution_message_archive").update({ deleted_at: new Date().toISOString() })
    .eq("instance", instance).eq("jid", jid).eq("message_id", id).is("deleted_at", null).select("message_id");
  if (error) throw new Error("Não foi possível excluir a mensagem");
  if (!data?.some((row: any) => row.message_id === id)) throw new Error("Mensagem não encontrada nesta instância e conversa");
  return { deleted: true, id };
}

export async function restoreArchivedMessage(db: any, instance: string, jid: string, id: string) {
  // Restore only the chosen tombstone; no provider mutation or bulk resurrection.
  const { data, error } = await db.from("evolution_message_archive").update({ deleted_at: null })
    .eq("instance", instance).eq("jid", jid).eq("message_id", id).not("deleted_at", "is", null).select("message_id");
  if (error) throw new Error("Não foi possível restaurar a mensagem");
  if (!data?.some((row: any) => row.message_id === id)) throw new Error("Mensagem excluída não encontrada nesta instância e conversa");
  return { restored: true, id };
}

export async function listDeletedMessages(db: any, instance: string, page: number) {
  const { data, count, error } = await db.from("evolution_message_archive")
    .select("jid,content,deleted_at", { count: "exact" }).eq("instance", instance).not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false }).order("jid").order("message_id")
    .range((page - 1) * 20, page * 20 - 1);
  if (error) throw new Error("Não foi possível abrir as mensagens excluídas");
  const jids = [...new Set((data || []).map((row: any) => row.jid))];
  const contacts = jids.length ? await db.from("evolution_chat_archive")
    .select("jid,name,phone,phone_verified").eq("instance", instance).in("jid", jids) : { data: [], error: null };
  if (contacts.error) throw new Error("Não foi possível identificar as conversas excluídas");
  const chats = new Map((contacts.data || []).map((chat: any) => [chat.jid, chat]));
  return { results: (data || []).map((row: any) => ({ message: row.content, deletedAt: row.deleted_at,
    chat: archivedChat(chats.get(row.jid) || { jid: row.jid, name: "Contato sem nome" }) })),
    total: count || 0, pages: Math.max(1, Math.ceil((count || 0) / 20)) };
}