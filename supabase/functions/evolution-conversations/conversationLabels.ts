// Master-only display aliases for a conversation. Archived messages, chat rows and
// tombstones are never rewritten: labels are applied to the response only, so the
// same conversation can be relabeled or cleared at any time without touching history.

export type ConversationLabel = {
  display_name: string;
  display_phone: string;
  incoming_name: string;
  outgoing_name: string;
};

export const EMPTY_LABEL: ConversationLabel = { display_name: "", display_phone: "", incoming_name: "", outgoing_name: "" };

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function normalizeLabel(input: Partial<ConversationLabel> | null | undefined): ConversationLabel {
  return {
    display_name: text(input?.display_name, 80),
    display_phone: text(input?.display_phone, 40),
    incoming_name: text(input?.incoming_name, 80),
    outgoing_name: text(input?.outgoing_name, 80),
  };
}

export function isBlankLabel(label: ConversationLabel) {
  return !label.display_name && !label.display_phone && !label.incoming_name && !label.outgoing_name;
}

// Read labels only for the JIDs already returned by the page being rendered.
export async function loadConversationLabels(db: any, instance: string, jids: string[]): Promise<Map<string, ConversationLabel>> {
  const unique = [...new Set(jids.filter(Boolean))];
  if (!unique.length) return new Map();
  const { data, error } = await db.from("evolution_conversation_labels")
    .select("jid,display_name,display_phone,incoming_name,outgoing_name")
    .eq("instance", instance).in("jid", unique);
  if (error) throw new Error("Não foi possível ler as identificações das conversas");
  return new Map((data || []).map((row: any) => [row.jid, normalizeLabel(row)]));
}

type LabelableChat = { jid: string; name: string; phone: string | null };

export function applyConversationLabel<T extends LabelableChat>(chat: T, label: ConversationLabel | null | undefined) {
  const clean = normalizeLabel(label);
  return { ...chat,
    label: clean,
    name: clean.display_name || chat.name,
    phone_label: clean.display_phone || null };
}

export async function saveConversationLabel(db: any, instance: string, jid: string, input: Partial<ConversationLabel>) {
  const label = normalizeLabel(input);
  if (isBlankLabel(label)) {
    const { error } = await db.from("evolution_conversation_labels").delete().eq("instance", instance).eq("jid", jid);
    if (error) throw new Error("Não foi possível remover a identificação da conversa");
    return { label: EMPTY_LABEL, removed: true };
  }
  const { data, error } = await db.from("evolution_conversation_labels")
    .upsert({ instance, jid, ...label }, { onConflict: "instance,jid" })
    .select("display_name,display_phone,incoming_name,outgoing_name").maybeSingle();
  if (error || !data) throw new Error("Não foi possível salvar a identificação da conversa");
  return { label: normalizeLabel(data), removed: false };
}
