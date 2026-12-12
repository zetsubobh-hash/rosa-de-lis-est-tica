import { useEffect, useState } from "react";
import { Download, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { audioRequest } from "@/lib/audioRequest";
import type { AudioMedia } from "@/lib/playableAudio";

// Only the ten visible players keep bytes; requests are limited to two at once.
let loading = 0;
const queue: (() => void)[] = [];
async function queued<T>(work: () => Promise<T>) {
  if (loading >= 2) await new Promise<void>(resolve => queue.push(resolve));
  loading++;
  try { return await work(); }
  finally { loading--; queue.shift()?.(); }
}

export default function EvolutionVerifiedAudio({ instance, jid, id, converted, request }: {
  instance: string; jid: string; id: string; converted?: boolean; request: <T>(body: object) => Promise<T>;
}) {
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setSource(""); setError("");
    void queued(async () => {
      if (!active) return;
      try {
        const media = await audioRequest<AudioMedia>(request, { action: "media", instance, jid, id, ...(converted ? { convert: true } : {}) });
        if (!media.available || !media.mime || !media.base64) throw new Error("Não foi possível carregar a cópia deste áudio. Tente novamente.");
        if (active) setSource(`data:${media.mime};base64,${media.base64}`);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Não foi possível carregar o áudio."); }
    });
    return () => { active = false; };
  }, [instance, jid, id, converted, request, retry]);
  return <div className="w-full max-w-md space-y-2">
    {source && <><audio aria-label={`Áudio verificado ${id}`} controls preload="metadata" src={source} className="w-full" onError={() => setError("Não foi possível reproduzir agora. Tente carregar novamente.")} /><Button variant="ghost" size="sm" asChild><a href={source} download={`audio-${id}`}><Download className="h-4 w-4 mr-2" />Baixar áudio</a></Button></>}
    {!source && !error && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carregando áudio…</p>}
    {error && <><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" size="sm" onClick={() => setRetry(value => value + 1)}><RefreshCw className="h-4 w-4 mr-2" />Tentar novamente</Button></>}
  </div>;
}