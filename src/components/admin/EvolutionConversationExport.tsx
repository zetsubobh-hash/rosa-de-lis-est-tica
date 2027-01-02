import { useEffect, useRef, useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { collectConversation, conversationHtml, deliverConversationFile, type ConversationRequest, type ExportChat, type ExportMedia, type ExportNames } from "@/lib/whatsappConversationExport";

export default function EvolutionConversationExport({ chat, instance, instanceName, request, names, compactOnMobile = false }: { chat: ExportChat; instance: string; instanceName: string; request: ConversationRequest; names?: ExportNames; compactOnMobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const [includeMedia, setIncludeMedia] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [file, setFile] = useState<Blob | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => { controller.current?.abort(); }, []);
  const close = (value: boolean) => { if (!value) controller.current?.abort(); setOpen(value); };
  const prepare = async () => {
    const run = new AbortController(); controller.current = run;
    setBusy(true); setFile(null); setError(""); setStatus("Carregando histórico completo…");
    try {
      const messages = await collectConversation(request, instance, chat.jid, run.signal, setStatus);
      const media = new Map<string, ExportMedia>();
      if (includeMedia) {
        const attachments = messages.filter(message => message.kind !== "text");
        let next = 0; let done = 0; let bytes = 0;
        await Promise.all(Array.from({ length: Math.min(2, attachments.length) }, async () => {
          while (next < attachments.length && !run.signal.aborted) {
            const message = attachments[next++];
            try {
              const result = await request<ExportMedia>({ action: "media", instance, jid: chat.jid, id: message.id, ...(message.kind === "audio" ? { convert: true } : {}) });
              if (run.signal.aborted) return;
              bytes += result.base64?.length || 0;
              if (bytes > 100 * 1024 * 1024) { run.abort(); throw new Error("As mídias excedem 100 MB. Exporte sem arquivos para evitar travar o aparelho."); }
              media.set(message.id, result);
            } catch (e) {
              if (run.signal.aborted) throw e;
              media.set(message.id, { available: false });
            }
            setStatus(`Preparando arquivos · ${++done} de ${attachments.length}`);
          }
        }));
      }
      if (run.signal.aborted) return;
      setFile(new Blob([conversationHtml(chat, instanceName, messages, media, includeMedia, names)], { type: "text/html;charset=utf-8" }));
      setStatus(`${messages.length} mensagens prontas para baixar.`);
    } catch (e) { if ((e as DOMException).name !== "AbortError") setError(e instanceof Error ? e.message : "Não foi possível exportar a conversa."); }
    finally { if (controller.current === run) setBusy(false); }
  };
  const download = async () => {
    if (!file) return;
    const name = chat.name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 70) || "contato";
    try { await deliverConversationFile(file, `conversa-${name}.html`); }
    catch { setError("Não foi possível baixar. Tente novamente."); }
  };
  return <>
    <Button aria-label="Exportar conversa" className={compactOnMobile ? "shrink-0 h-10 px-2 md:px-3" : undefined} variant="outline" size="sm" disabled={!instance} onClick={() => { setFile(null); setError(""); setStatus(""); setOpen(true); }}><FileDown className={compactOnMobile ? "h-4 w-4 md:mr-2" : "mr-2 h-4 w-4"} /><span className={compactOnMobile ? "hidden md:inline" : undefined}>Exportar conversa</span></Button>
    <Dialog open={open} onOpenChange={close}><DialogContent className="max-h-[90vh] overflow-y-auto" onMouseDown={event => { if (event.target === event.currentTarget) close(false); }}>
      <DialogHeader><DialogTitle>Exportar conversa de {chat.name}</DialogTitle><DialogDescription>Baixe um arquivo HTML para abrir no navegador, com balões, remetentes, datas e horários como no WhatsApp. Inclui todas as mensagens salvas desta conversa, mesmo as que ainda não carregaram na tela, sem o filtro de busca.</DialogDescription></DialogHeader>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeMedia} disabled={busy} onChange={event => { setIncludeMedia(event.target.checked); setFile(null); }} />Incluir imagens, áudios e arquivos disponíveis</label>
      <p className="text-xs text-muted-foreground">Incluir arquivos pode demorar. Mídias indisponíveis ficam identificadas; nada será apagado. A cópia baixada contém dados privados: guarde e compartilhe com cuidado.</p>
      {status && <p role="status" className="text-sm">{status}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={() => close(false)}>{busy ? "Cancelar" : "Fechar"}</Button>{file ? <Button onClick={() => void download()}><FileDown className="h-4 w-4 mr-2" />Baixar conversa</Button> : <Button disabled={busy} onClick={() => void prepare()}>{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}{busy ? "Preparando…" : "Preparar exportação"}</Button>}</div>
    </DialogContent></Dialog>
  </>;
}