import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, MessageCircle, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canDecodeAudio, type AudioMedia } from "@/lib/playableAudio";
import type { GalleryChat, GalleryMessage } from "./EvolutionImagesGallery";
import EvolutionVerifiedAudio from "./EvolutionVerifiedAudio";
import { audioRequest } from "@/lib/audioRequest";

type Entry = { chat: GalleryChat; message: GalleryMessage; converted?: boolean };
type Props = {
  active: boolean;
  instance: string;
  request: <T>(body: object) => Promise<T>;
  onOpenConversation: (chat: GalleryChat) => void;
  renderPlayer?: (entry: Entry, onUnavailable: () => void) => ReactNode;
};

export default function EvolutionAudios({ active, instance, request, onOpenConversation, renderPlayer }: Props) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [checked, setChecked] = useState(0);
  const [unavailable, setUnavailable] = useState(0);
  const [total, setTotal] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [scanPage, setScanPage] = useState(1);
  const [scanPages, setScanPages] = useState(1);
  const next = useRef(1);
  const run = useRef(0);
  const busy = useRef(false);
  const attempted = useRef(new Set<string>());
  const confirmed = useRef(new Set<string>());
  useEffect(() => () => { run.current++; }, []);
  useEffect(() => { if (!active) run.current++; }, [active]);
  const keyOf = (entry: Entry) => `${entry.chat.jid}|${entry.message.id}`;
  const verify = async () => {
    if (busy.current || !instance) return;
    busy.current = true;
    const version = ++run.current;
    setRunning(true); setError("");
    try {
      while (version === run.current) {
        setScanPage(next.current);
        const batch = await audioRequest<{ results: Entry[]; pages: number; total: number }>(request, { action: "audios", instance, page: next.current }, 30000);
        if (version !== run.current) break;
        setTotal(batch.total);
        setScanPages(batch.pages);
        let cursor = 0;
        const worker = async () => {
          while (version === run.current && cursor < batch.results.length) {
            const entry = batch.results[cursor++];
            if (!entry || attempted.current.has(keyOf(entry))) continue;
            let playable = false;
            try {
              const media = await audioRequest<AudioMedia>(request, { action: "media", instance, jid: entry.chat.jid, id: entry.message.id });
              if (version !== run.current) return;
              playable = await canDecodeAudio(media);
              if (!playable && media.available && media.base64) {
                const converted = await audioRequest<AudioMedia>(request, { action: "media", instance, jid: entry.chat.jid, id: entry.message.id, convert: true });
                if (version !== run.current) return;
                playable = await canDecodeAudio(converted);
                entry.converted = playable;
              }
            } catch { /* One failed file must not hide other available audio. */ }
            if (version !== run.current) return;
            const key = keyOf(entry);
            attempted.current.add(key);
            setChecked(value => value + 1);
            if (playable) {
              confirmed.current.add(key);
              setEntries(current => [...current, entry]);
            } else setUnavailable(value => value + 1);
          }
        };
        await Promise.all([worker(), worker()]);
        if (version !== run.current) break;
        next.current++;
        if (next.current > batch.pages) { setFinished(true); break; }
      }
    } catch (e) { if (version === run.current) setError(e instanceof Error ? e.message : "Não foi possível verificar os áudios. Tente novamente."); }
    finally { busy.current = false; setRunning(false); setStopping(false); }
  };
  const remove = (entry: Entry) => {
    const key = keyOf(entry);
    if (!confirmed.current.delete(key)) return;
    setEntries(current => current.filter(item => keyOf(item) !== key));
    setUnavailable(value => value + 1);
    setPage(1);
  };
  const pages = Math.max(1, Math.ceil(entries.length / 10));
  return <section aria-label="Áudios disponíveis das conversas" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-semibold flex items-center gap-2"><Mic className="h-5 w-5 text-primary" />Áudios disponíveis · {entries.length}</h3>
      {running ? <Button variant="outline" disabled={stopping} onClick={() => { run.current++; setStopping(true); }}><Square className="h-4 w-4 mr-2" />{stopping ? "Encerrando verificação…" : "Parar verificação"}</Button> : <Button variant="outline" disabled={!instance || finished} onClick={() => void verify()}><Mic className="h-4 w-4 mr-2" />{checked ? "Continuar verificação" : "Verificar áudios"}</Button>}
    </div>
    {total !== null && <p role="status" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{running && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}{checked}/{total} verificados · {unavailable} indisponíveis{finished ? " · Verificação concluída" : ` · Verificando página ${scanPage}/${scanPages}`}</p>}
    {pages > 1 && <div className="flex items-center justify-between gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">Áudios · {page}/{pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(value => value + 1)}>Próxima</Button></div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {entries.length === 0 && <p className="text-sm text-muted-foreground py-8">{running ? "Verificando a reprodução dos arquivos…" : checked || finished ? "Nenhum áudio reproduzível encontrado nas fontes consultadas. As mensagens continuam preservadas." : "Nenhum áudio verificado ainda."}</p>}
    <div className="divide-y divide-border">
      {entries.slice((page - 1) * 10, page * 10).map(entry => <article key={keyOf(entry)} className="py-4 space-y-3 min-w-0">
        <div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><h4 className="font-semibold break-words">{entry.chat.name}</h4><p className="text-xs text-muted-foreground break-words">{entry.chat.phone ? `+${entry.chat.phone}` : entry.chat.jid.endsWith("@g.us") ? "Grupo" : "Celular não informado pelo WhatsApp"} · {new Date(entry.message.timestamp * 1000).toLocaleString("pt-BR")}</p></div><Button variant="outline" size="sm" onClick={() => onOpenConversation(entry.chat)}><MessageCircle className="h-4 w-4 mr-2" />Ir para conversa</Button></div>
        {renderPlayer ? renderPlayer(entry, () => remove(entry)) : <EvolutionVerifiedAudio instance={instance} jid={entry.chat.jid} id={entry.message.id} converted={entry.converted} request={request} />}
      </article>)}
    </div>
    {pages > 1 && <div className="flex items-center justify-between gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">{page}/{pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(value => value + 1)}>Próxima</Button></div>}
  </section>;
}