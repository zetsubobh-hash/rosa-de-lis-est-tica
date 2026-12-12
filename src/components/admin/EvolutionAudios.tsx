import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, MessageCircle, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canDecodeAudio, type AudioMedia } from "@/lib/playableAudio";
import type { GalleryChat, GalleryMessage } from "./EvolutionImagesGallery";
import EvolutionVerifiedAudio from "./EvolutionVerifiedAudio";
import { audioRequest } from "@/lib/audioRequest";
import { audioInDateRange } from "@/lib/audioDateFilter";
import { Input } from "@/components/ui/input";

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
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const initialized = useRef(false);
  const [page, setPage] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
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
  useEffect(() => {
    if (!active || !instance || initialized.current) return;
    let cancelled = false;
    setLoadingSaved(true);
    const loadSaved = async () => {
      try {
        let savedPage = 1;
        while (!cancelled) {
          const data = await audioRequest<{ results: Entry[]; pages: number }>(request, { action: "verified_audios", instance, page: savedPage }, 30000);
          if (cancelled) return;
          for (const entry of data.results) { confirmed.current.add(keyOf(entry)); attempted.current.add(keyOf(entry)); }
          setEntries(current => [...new Map([...current, ...data.results].map(entry => [keyOf(entry), entry])).values()]);
          if (savedPage >= data.pages) break;
          savedPage++;
        }
        initialized.current = true;
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Não foi possível carregar os áudios salvos."); }
      finally { if (!cancelled) setLoadingSaved(false); }
    };
    void loadSaved();
    return () => { cancelled = true; };
  }, [active, instance, request]);
  const verify = async () => {
    if (busy.current || !instance) return;
    if (finished && saveError) { next.current = 1; setFinished(false); }
    setSaveError("");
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
              try {
                const saved = await audioRequest<{ saved: boolean; id: string }>(request, { action: "confirm_audio", instance, jid: entry.chat.jid, id: entry.message.id, convert: Boolean(entry.converted) }, 30000);
                if (!saved.saved || saved.id !== entry.message.id) throw new Error("O salvamento deste áudio não foi confirmado.");
              } catch { attempted.current.delete(key); if (version === run.current) setSaveError("Alguns áudios estão disponíveis, mas não foi possível confirmar o salvamento permanente. Verifique novamente antes de sair."); }
              if (version !== run.current) return;
              confirmed.current.add(key);
              setEntries(current => [...new Map([...current, entry].map(item => [keyOf(item), item])).values()]);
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
  const invalidDates = Boolean(startDate && endDate && startDate > endDate);
  const filtered = entries.filter(entry => !invalidDates && audioInDateRange(entry.message.timestamp, startDate, endDate))
    .sort((a, b) => b.message.timestamp - a.message.timestamp || a.message.id.localeCompare(b.message.id));
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  return <section aria-label="Áudios disponíveis das conversas" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-semibold flex items-center gap-2"><Mic className="h-5 w-5 text-primary" />Áudios disponíveis · {entries.length}</h3>
      {running ? <Button variant="outline" disabled={stopping} onClick={() => { run.current++; setStopping(true); }}><Square className="h-4 w-4 mr-2" />{stopping ? "Encerrando verificação…" : "Parar verificação"}</Button> : <Button variant="outline" disabled={!instance || (finished && !saveError) || loadingSaved} onClick={() => void verify()}><Mic className="h-4 w-4 mr-2" />{checked ? "Continuar verificação" : "Verificar áudios"}</Button>}
    </div>
    {total !== null && <p role="status" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{running && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}{checked}/{total} verificados · {unavailable} indisponíveis{finished ? " · Verificação concluída" : ` · Verificando página ${scanPage}/${scanPages}`}</p>}
    <div className="flex flex-wrap items-end gap-3">
      <label className="space-y-1 min-w-0 flex-1 sm:flex-none"><span className="text-sm">Data inicial</span><Input type="date" aria-label="Data inicial dos áudios" value={startDate} onChange={e => { setStartDate(e.target.value); setPage(1); }} className="w-full sm:w-44" /></label>
      <label className="space-y-1 min-w-0 flex-1 sm:flex-none"><span className="text-sm">Data final</span><Input type="date" aria-label="Data final dos áudios" value={endDate} onChange={e => { setEndDate(e.target.value); setPage(1); }} className="w-full sm:w-44" /></label>
      <Button variant="outline" onClick={() => { setStartDate(""); setEndDate(""); setPage(1); }}>Todas as datas</Button>
    </div>
    {invalidDates && <p role="alert" className="text-sm text-destructive">A data inicial deve ser anterior ou igual à data final.</p>}
    {(startDate || endDate) && !invalidDates && <p className="text-sm text-muted-foreground">{filtered.length} áudios no período</p>}
    {pages > 1 && <div className="flex items-center justify-between gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">Áudios · {page}/{pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(value => value + 1)}>Próxima</Button></div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
    {loadingSaved && <p className="text-sm text-muted-foreground">Carregando áudios salvos…</p>}
    {entries.length === 0 && <p className="text-sm text-muted-foreground py-8">{running ? "Verificando a reprodução dos arquivos…" : checked || finished ? "Nenhum áudio reproduzível encontrado nas fontes consultadas. As mensagens continuam preservadas." : "Nenhum áudio verificado ainda."}</p>}
    <div className="divide-y divide-border">
      {filtered.slice((page - 1) * 10, page * 10).map(entry => <article key={keyOf(entry)} className="py-4 space-y-3 min-w-0">
        <div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><h4 className="font-semibold break-words">{entry.chat.name}</h4><p className="text-xs text-muted-foreground break-words">{entry.chat.phone ? `+${entry.chat.phone}` : entry.chat.jid.endsWith("@g.us") ? "Grupo" : "Celular não informado pelo WhatsApp"} · {new Date(entry.message.timestamp * 1000).toLocaleString("pt-BR")}</p></div><Button variant="outline" size="sm" onClick={() => onOpenConversation(entry.chat)}><MessageCircle className="h-4 w-4 mr-2" />Ir para conversa</Button></div>
        {renderPlayer ? renderPlayer(entry, () => remove(entry)) : <EvolutionVerifiedAudio instance={instance} jid={entry.chat.jid} id={entry.message.id} converted={entry.converted} request={request} />}
      </article>)}
    </div>
    {pages > 1 && <div className="flex items-center justify-between gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">{page}/{pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(value => value + 1)}>Próxima</Button></div>}
  </section>;
}