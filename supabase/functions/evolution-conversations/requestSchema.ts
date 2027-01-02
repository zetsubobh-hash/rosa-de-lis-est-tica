import { z } from "npm:zod@3";

const page = z.number().int().min(1).max(100000).default(1);
const jid = z.string().regex(/^[\w.+:-]+@(s\.whatsapp\.net|g\.us|lid|broadcast)$/).max(160);
const instance = z.string().min(1).max(500).optional();
export const conversationRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sync"), instance, page }),
  z.object({ action: z.literal("chats"), instance, search: z.string().max(100).default(""), page }),
  z.object({ action: z.literal("global_search"), instance, search: z.string().min(1).max(100), page }),
  z.object({ action: z.literal("images"), instance, page }),
  z.object({ action: z.literal("audios"), instance: z.string().min(1).max(500), page, cursor: z.object({ ts: z.number().int(), jid, id: z.string().min(1).max(200) }).nullable().optional() }),
  z.object({ action: z.literal("audio_scan_status"), instance: z.string().min(1).max(500) }),
  z.object({ action: z.literal("mark_audio_unavailable"), instance: z.string().min(1).max(500), jid, id: z.string().min(1).max(200) }),
  z.object({ action: z.literal("reset_unavailable_audios"), instance: z.string().min(1).max(500), confirm: z.literal(true) }),
  z.object({ action: z.literal("verified_audios"), instance: z.string().min(1).max(500), page }),
  z.object({ action: z.literal("confirm_audio"), instance: z.string().min(1).max(500), jid, id: z.string().min(1).max(200), convert: z.boolean().default(false) }),
  z.object({ action: z.literal("messages"), instance, jid, page, search: z.string().max(100).default("") }),
  z.object({ action: z.literal("media"), instance, jid, id: z.string().min(1).max(200), convert: z.boolean().default(false) }),
  z.object({ action: z.literal("profile"), instance, jid }),
  z.object({ action: z.literal("delete_message"), instance: z.string().min(1).max(500), jid, id: z.string().min(1).max(200), confirm: z.literal(true) }),
  z.object({ action: z.literal("deleted_messages"), instance: z.string().min(1).max(500), page }),
  z.object({ action: z.literal("restore_message"), instance: z.string().min(1).max(500), jid, id: z.string().min(1).max(200), confirm: z.literal(true) }),
  z.object({ action: z.literal("set_conversation_label"), instance: z.string().min(1).max(500), jid,
    display_name: z.string().max(80).default(""), display_phone: z.string().max(40).default(""),
    incoming_name: z.string().max(80).default(""), outgoing_name: z.string().max(80).default("") }),
]);