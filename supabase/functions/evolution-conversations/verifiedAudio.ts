import { archivedChat } from "./archiveManagement.ts";
import { mediaObjectPath, readSavedMedia } from "./mediaPersistence.ts";

// Shared authorization runs before these helpers. Never trust client file paths/bytes.
export async function confirmVerifiedAudio(db: any, storage: any, instance: string, jid: string, id: string, converted: boolean) {
  const { data: message, error } = await db.from("evolution_message_archive").select("content")
    .eq("instance", instance).eq("jid", jid).eq("message_id", id).is("deleted_at", null).maybeSingle();
  if (error || message?.content?.kind !== "audio") throw new Error("Áudio não encontrado nesta conversa.");
  const media = await readSavedMedia(storage, await mediaObjectPath(instance, jid, id, converted), "audio", []);
  if (!media) throw new Error("O áudio ainda não foi guardado permanentemente. Tente verificar novamente.");
  const { data: saved, error: saveError } = await db.from("evolution_verified_audio").upsert({
    instance, jid, message_id: id, converted, verified_at: new Date().toISOString(),
  }, { onConflict: "instance,jid,message_id" }).select("message_id").single();
  if (saveError || saved?.message_id !== id) throw new Error("Não foi possível confirmar o salvamento do áudio.");
  return { saved: true, id };
}

export async function listVerifiedAudio(db: any, instance: string, page: number) {
  const { data, count, error } = await db.from("evolution_verified_audio")
    .select("jid,message_id,converted,evolution_message_archive!inner(content,deleted_at)", { count: "exact" })
    .eq("instance", instance).is("evolution_message_archive.deleted_at", null)
    .order("verified_at", { ascending: false }).order("jid").order("message_id").range((page - 1) * 100, page * 100 - 1);
  if (error) throw new Error("Não foi possível carregar os áudios salvos.");
  const jids = [...new Set((data || []).map((row: any) => row.jid))];
  const contacts = jids.length ? await db.from("evolution_chat_archive").select("*").eq("instance", instance).in("jid", jids) : { data: [], error: null };
  if (contacts.error) throw new Error("Não foi possível identificar os contatos dos áudios.");
  const chats = new Map((contacts.data || []).map((row: any) => [row.jid, row]));
  return { results: (data || []).map((row: any) => ({
    message: row.evolution_message_archive.content, converted: row.converted,
    chat: archivedChat(chats.get(row.jid) || { jid: row.jid, name: "Contato sem nome", phone: null, unread: 0 }),
  })), pages: Math.max(1, Math.ceil((count || 0) / 100)), total: count || 0 };
}