import { useEffect, useState } from "react";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type DeletedMessage = {
  message: { id: string; kind: string; text: string; timestamp: number };
  chat: { jid: string; name: string; phone: string | null };
  deletedAt: string;
};
type Result = { results: DeletedMessage[]; total: number; pages: number };
const mediaLabels: Record<string, string> = { image: "Imagem", audio: "Áudio", video: "Vídeo", sticker: "Figurinha", document: "Documento" };

export default function EvolutionDeletedMessages({ instance, request, onRestored, revision }: {
  instance: string;
  request: <T>(body: object) => Promise<T>;
  onRestored: () => void;
  revision: number;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Result>({ results: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!open || !instance) return;
    let active = true;
    setLoading(true); setError("");
    request<Result>({ action: "deleted_messages", instance, page })
      .then(result => {
        if (!active) return;
        if (page > result.pages) { setPage(result.pages); return; }
        setData(result);
      })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : "Não foi possível abrir as mensagens excluídas"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, instance, page, request, refresh, revision]);
  const restore = async (item: DeletedMessage) => {
    if (restoring) return;
    const key = `${item.chat.jid}|${item.message.id}`;
    setRestoring(key); setError(""); setNotice("");
    try {
      const result = await request<{ restored: boolean; id: string }>({ action: "restore_message", instance,
        jid: item.chat.jid, id: item.message.id, confirm: true });
      if (!result.restored || result.id !== item.message.id) throw new Error("Não foi possível confirmar a restauração");
      setData(current => ({ ...current, results: current.results.filter(row => `${row.chat.jid}|${row.message.id}` !== key) }));
      setNotice(`Mensagem de ${item.chat.name} restaurada na conversa.`);
      setRefresh(value => value + 1); onRestored();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível restaurar a mensagem"); }
    finally { setRestoring(""); }
  };
  return <section className="space-y-3">
    <Button variant="outline" size="sm" disabled={!instance} aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <Trash2 className="h-4 w-4 mr-2" />{open ? "Fechar mensagens excluídas" : "Mensagens excluídas"}
    </Button>
    {open && <div className="border-y border-border py-3 space-y-3" aria-label="Mensagens excluídas">
      <h3 className="text-sm font-semibold">Mensagens excluídas · {data.total}</h3>
      {notice && <p role="status" className="text-sm text-primary">{notice}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {loading ? <p role="status" className="text-sm text-muted-foreground">Carregando mensagens excluídas…</p> : !error && data.results.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma mensagem excluída nesta instância.</p> : null}
      {!loading && <div className="max-h-[50vh] overflow-y-auto divide-y divide-border">{data.results.map(item => <article key={`${item.chat.jid}|${item.message.id}`} className="py-3 space-y-2 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0"><h4 className="text-sm font-semibold break-words">{item.chat.name}</h4>
            <p className="text-xs text-muted-foreground break-words">{item.chat.phone ? `+${item.chat.phone}` : "Celular não informado pelo WhatsApp"}</p>
            <p className="text-xs text-muted-foreground">Excluída em {new Date(item.deletedAt).toLocaleString("pt-BR")}</p></div>
          <Button variant="outline" size="sm" disabled={Boolean(restoring)} onClick={() => void restore(item)}>
            {restoring === `${item.chat.jid}|${item.message.id}` ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RotateCcw className="h-4 w-4 mr-2" />}Restaurar mensagem
          </Button>
        </div>
        <p className="text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{item.message.text || mediaLabels[item.message.kind] || "Mensagem"}</p>
      </article>)}</div>}
      {data.pages > 1 && <div className="flex items-center justify-between gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || loading || Boolean(restoring)} onClick={() => setPage(value => value - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">{page}/{data.pages}</span><Button variant="outline" size="sm" disabled={page >= data.pages || loading || Boolean(restoring)} onClick={() => setPage(value => value + 1)}>Próxima</Button></div>}
    </div>}
  </section>;
}