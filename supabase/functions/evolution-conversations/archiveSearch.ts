import { messageSearchPattern } from "./helpers.ts";
import { archivedChat, listActiveChats, phoneSearchVariants } from "./archiveManagement.ts";

// Call only after the shared JWT/account/role authorization in index.ts.
export async function searchArchivedMessages(db: any, instance: string, search: string, page: number) {
  if (phoneSearchVariants(search).length) {
    const result = await listActiveChats(db, instance, search, page);
    return { results: result.chats.map((chat: ReturnType<typeof archivedChat>) => ({ chat, message: chat.last })), total: result.total, pages: result.pages, mode: "phone" };
  }
  const pattern = messageSearchPattern(search);
  if (!pattern) return { results: [], total: 0, pages: 1 };
  const { data, count, error } = await db.from("evolution_message_archive")
    .select("jid,content", { count: "exact" }).eq("instance", instance).is("deleted_at", null)
    .ilike("search_text", pattern).order("message_timestamp", { ascending: false }).order("jid").order("message_id")
    .range((page - 1) * 50, page * 50 - 1);
  if (error) throw new Error("Não foi possível buscar no histórico salvo");
  const jids = [...new Set((data || []).map((row: any) => row.jid))];
  const contacts = jids.length ? await db.from("evolution_chat_archive")
    .select("jid,name,phone,unread,avatar_url,phone_verified").eq("instance", instance).in("jid", jids) : { data: [], error: null };
  if (contacts.error) throw new Error("Não foi possível identificar os contatos encontrados");
  const chats = new Map((contacts.data || []).map((chat: any) => [chat.jid, chat]));
  return {
    results: (data || []).map((row: any) => ({ message: row.content,
      chat: archivedChat(chats.get(row.jid) || { jid: row.jid, name: "Contato sem nome", phone: null, unread: 0 }) })),
    total: count || 0, pages: Math.max(1, Math.ceil((count || 0) / 50)),
  };
}

// Lists archived image messages for the configured instance, newest first,
// resolving contact metadata only for the JIDs returned on the requested page.
export async function listArchivedImages(db: any, instance: string, page: number) {
  return listArchivedMedia(db, instance, page, "image");
}

// Candidates only: browser decoding determines actual audio playability.
export async function listArchivedMedia(db: any, instance: string, page: number, kind: "image" | "audio") {
  const pageSize = 24;
  const { data, count, error } = await db.from("evolution_message_archive")
    .select("jid,content", { count: "exact" }).eq("instance", instance).is("deleted_at", null)
    .eq("content->>kind", kind)
    .order("message_timestamp", { ascending: false }).order("jid").order("message_id")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new Error("Não foi possível carregar as mídias salvas");
  const jids = [...new Set((data || []).map((row: any) => row.jid))];
  const contacts = jids.length ? await db.from("evolution_chat_archive")
    .select("jid,name,phone,unread,avatar_url,phone_verified").eq("instance", instance).in("jid", jids) : { data: [], error: null };
  if (contacts.error) throw new Error("Não foi possível identificar os contatos das mídias");
  const chats = new Map((contacts.data || []).map((chat: any) => [chat.jid, chat]));
  return {
    results: (data || []).map((row: any) => ({
      message: row.content,
      chat: archivedChat(chats.get(row.jid) || { jid: row.jid, name: "Contato sem nome", phone: null, unread: 0 }),
    })),
    total: count || 0,
    pages: Math.max(1, Math.ceil((count || 0) / pageSize)),
  };
}