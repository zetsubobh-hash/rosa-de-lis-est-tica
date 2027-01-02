export type ExportMessage = {
  id: string; fromMe: boolean; timestamp: number; sender: string;
  kind: "text" | "image" | "audio" | "video" | "sticker" | "document";
  text: string; seconds: number;
};
export type ExportChat = { jid: string; name: string; phone: string | null; phone_label?: string | null };
// Names the master chose for each side of the conversation; empty keeps the default.
export type ExportNames = { incoming?: string | null; outgoing?: string | null };
export type ConversationRequest = <T>(body: object) => Promise<T>;
export type ExportMedia = { available: boolean; mime?: string; base64?: string; isThumbnail?: boolean };
const escape = (text: string) => String(text ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const labels = { image: "Imagem", sticker: "Figurinha", audio: "Áudio", video: "Vídeo", document: "Documento", text: "Texto" };
const checkCancelled = (signal: AbortSignal) => { if (signal.aborted) throw new DOMException("Exportação cancelada", "AbortError"); };

export async function collectConversation(request: ConversationRequest, instance: string, jid: string, signal: AbortSignal, progress: (text: string) => void) {
  if (!instance || !jid) throw new Error("Selecione a instância e a conversa antes de exportar.");
  const messages = new Map<string, ExportMessage>();
  for (let page = 1; ; page++) {
    checkCancelled(signal);
    const data = await request<{ messages: ExportMessage[]; hasMore: boolean; total: number }>({ action: "messages", instance, jid, page, search: "" });
    checkCancelled(signal);
    if (!Array.isArray(data.messages) || (data.hasMore && !data.messages.length)) throw new Error("O histórico não avançou. Tente preparar a exportação novamente.");
    let added = 0;
    data.messages.forEach(message => { if (!messages.has(message.id)) added++; messages.set(message.id, message); });
    progress(`${messages.size} mensagens carregadas${data.total ? ` de ${data.total}` : ""}`);
    if (!data.hasMore) break;
    if (!added) throw new Error("O histórico não avançou. Tente preparar a exportação novamente.");
  }
  return [...messages.values()].sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));
}

export function conversationHtml(chat: ExportChat, instanceName: string, messages: ExportMessage[], media: Map<string, ExportMedia>, includeMedia: boolean, names: ExportNames = {}) {
  const incomingName = names.incoming?.trim(); const outgoingName = names.outgoing?.trim();
  let previousDay = "";
  const content = messages.map(message => {
    const date = message.timestamp ? new Date(message.timestamp * 1000) : null;
    const day = date ? date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Data não informada";
    const separator = day !== previousDay ? `<div class="day"><span>${escape(day)}</span></div>` : "";
    previousDay = day;
    const sender = message.fromMe ? outgoingName || instanceName : incomingName || (chat.jid.endsWith("@g.us") ? message.sender || chat.name : chat.name);
    const file = media.get(message.id);
    // Never emit external URLs, active content, or untrusted MIME/data values.
    const valid = file?.available && /^(image\/(png|jpeg|webp|gif)|audio\/(mpeg|mp4|ogg|wav|webm|x-wav)|video\/(mp4|webm)|application\/pdf)$/.test(file.mime || "") && /^[A-Za-z0-9+/=\r\n]+$/.test(file.base64 || "");
    let attachment = "";
    if (message.kind !== "text") {
      if (valid) {
        const src = `data:${file!.mime};base64,${file!.base64!.replace(/[\r\n]/g, "")}`;
        attachment = message.kind === "image" || message.kind === "sticker" ? `<img src="${src}" alt="${labels[message.kind]}" loading="lazy">${file!.isThumbnail ? '<small>Prévia disponível; original indisponível.</small>' : ""}`
          : message.kind === "audio" ? `<audio controls preload="none" src="${src}"></audio>`
          : message.kind === "video" ? `<video controls preload="none" src="${src}"></video>`
          : `<a href="${src}" download="documento-${escape(message.id)}">Baixar documento</a>`;
      } else attachment = `<div class="attachment">${labels[message.kind]}${message.seconds ? ` · ${message.seconds}s` : ""} — ${includeMedia ? "arquivo indisponível para exportação" : "arquivo não incluído"}</div>`;
    }
    const time = date ? date.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }) : "";
    return `${separator}<article class="bubble ${message.fromMe ? "sent" : "received"}"><div class="sender">${escape(sender)}</div>${attachment}${message.text ? `<div class="text">${escape(message.text)}</div>` : ""}<div class="time">${escape(time)}</div></article>`;
  }).join("\n");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src data:; base-uri 'none'; form-action 'none'"><title>Conversa — ${escape(chat.name)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#efeae2;color:#111b21;font:15px Arial,sans-serif}.header{background:#075e54;color:white;padding:20px;position:relative}.header h1{font-size:20px;margin:0 0 6px}.header p{margin:4px 0;font-size:13px}.conversation{max-width:900px;margin:auto;padding:16px;display:flex;flex-direction:column;gap:8px}.day{text-align:center;margin:12px 0}.day span{background:#fff;padding:6px 12px;border-radius:8px;font-size:12px}.bubble{max-width:85%;min-width:100px;padding:10px 12px;border-radius:8px;box-shadow:0 1px 1px #0002;break-inside:avoid}.sent{align-self:flex-end;background:#d9fdd3;border-top-right-radius:0}.received{align-self:flex-start;background:white;border-top-left-radius:0}.sender{font-size:12px;font-weight:bold;color:#075e54;margin-bottom:5px}.text{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}.time{text-align:right;color:#667781;font-size:11px;margin-top:5px}.attachment,small{display:block;font-size:13px;color:#667781;margin:6px 0}img,video{display:block;max-width:100%;max-height:420px;border-radius:6px}audio{width:300px;max-width:100%}a{color:#075e54}footer{text-align:center;font-size:12px;color:#667781;padding:20px}@media(max-width:600px){.conversation{padding:10px}.bubble{max-width:94%}}@media print{.header{position:static}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><header class="header"><h1>${escape(chat.name)}</h1><p>${escape(chat.phone_label ? chat.phone_label : chat.phone ? `+${chat.phone}` : chat.jid.endsWith("@g.us") ? "Grupo" : "Celular não informado")}</p><p>${escape(instanceName)} · ${messages.length} mensagens · horários de Brasília</p></header><main class="conversation">${content || '<p>Nenhuma mensagem salva nesta conversa.</p>'}</main><footer>Cópia privada do histórico salvo no app. As mensagens originais foram preservadas.</footer></body></html>`;
}

export async function deliverConversationFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Conversa WhatsApp" }); return; }
    catch (error) { if ((error as DOMException).name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}