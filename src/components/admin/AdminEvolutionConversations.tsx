import { Fragment, useEffect, useRef, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { ArrowLeft, FileDown, ImageIcon, Loader2, MessageCircle, Mic, Pencil, Play, RefreshCw, Search, ShieldCheck, Trash2, UserRound, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { highlightParts } from "@/lib/conversationSearch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import EvolutionDeletedMessages from "./EvolutionDeletedMessages";
import EvolutionAudios from "./EvolutionAudios";
import EvolutionConversationExport from "./EvolutionConversationExport";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Message = { id: string; fromMe: boolean; timestamp: number; sender: string; kind: "text" | "image" | "audio" | "video" | "sticker" | "document"; text: string; seconds: number };
type ConversationLabel = { display_name: string; display_phone: string; incoming_name: string; outgoing_name: string };
type Chat = { jid: string; name: string; phone: string | null; phone_label?: string | null; label?: ConversationLabel | null; avatar_url?: string | null; unread: number; last: Message | null };
type Instance = { key: string; name: string; connected: boolean };
const phoneLabel = (chat: Chat) => chat.phone_label || (chat.phone ? `+${chat.phone}` : chat.jid.endsWith("@g.us") ? "Grupo" : "Celular não informado pelo WhatsApp");

// Mirrors the server-side labeling: the stored conversation keeps its own identity and
// only the copy shown here is renamed, so the identification can be changed or cleared.
function applyConversationLabel(chat: Chat, label: ConversationLabel | null | undefined): Chat {
  const clean: ConversationLabel = {
    display_name: label?.display_name.trim().slice(0, 80) || "",
    display_phone: label?.display_phone.trim().slice(0, 40) || "",
    incoming_name: label?.incoming_name.trim().slice(0, 80) || "",
    outgoing_name: label?.outgoing_name.trim().slice(0, 80) || "",
  };
  return { ...chat, label: clean, name: clean.display_name || chat.name, phone_label: clean.display_phone || null };
}
const messageDay = (seconds: number) => seconds ? new Date(seconds * 1000).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Data não informada";
const messageTime = (seconds: number) => seconds ? new Date(seconds * 1000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "";
const dateTime = (seconds: number) => seconds ? new Date(seconds * 1000).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";

async function request<T>(body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke("evolution-conversations", { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const text = await error.context.text();
      let message = "Não foi possível consultar as conversas";
      try { message = JSON.parse(text).error || message; } catch { /* Do not expose raw provider content. */ }
      throw new Error(message);
    }
    throw new Error("Não foi possível conectar. Tente atualizar as conversas.");
  }
  // An unavailable-media answer is a definitive result, not a request failure.
  if (data?.error && data?.available !== false) throw new Error(data.error);
  return data;
}

// Load only visible profiles, with at most three Evolution requests at once.
const profileCache = new Map<string, Promise<Chat>>();
const profileQueue: (() => void)[] = [];
let profilesLoading = 0;
function contactProfile(instance: string, jid: string) {
  const key = `${instance}|${jid}`;
  const cached = profileCache.get(key);
  if (cached) return cached;
  const job = new Promise<Chat>((resolve, reject) => {
    const run = () => {
      profilesLoading++;
      request<{ chat: Chat }>({ action: "profile", instance, jid }).then(data => resolve(data.chat), reject).finally(() => {
        profilesLoading--; profileQueue.shift()?.();
      });
    };
    if (profilesLoading < 3) run(); else profileQueue.push(run);
  });
  profileCache.set(key, job);
  return job;
}

function ContactAvatar({ chat, instance, onProfile }: { chat: Chat; instance: string; onProfile: (chat: Chat) => void }) {
  const element = useRef<HTMLSpanElement>(null);
  const callback = useRef(onProfile);
  callback.current = onProfile;
  useEffect(() => {
    if (!instance || !element.current || typeof IntersectionObserver === "undefined" || (chat.avatar_url && chat.phone)) return;
    let active = true;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void contactProfile(instance, chat.jid).then(profile => { if (active) callback.current(profile); }).catch(() => {});
    });
    observer.observe(element.current);
    return () => { active = false; observer.disconnect(); };
  }, [instance, chat.jid, chat.avatar_url, chat.phone]);
  return <Avatar ref={element} className="h-10 w-10 shrink-0">
    <AvatarImage src={chat.avatar_url || undefined} alt={`Foto de ${chat.name}`} loading="lazy" referrerPolicy="no-referrer" />
    <AvatarFallback className="bg-muted text-muted-foreground"><UserRound className="h-5 w-5" /></AvatarFallback>
  </Avatar>;
}

function MessageMedia({ message, jid, instance, onUnavailable, preferCompatible = false }: { message: Message; jid: string; instance: string; onUnavailable?: () => void; preferCompatible?: boolean }) {
  const [source, setSource] = useState("");
  const [isThumbnail, setIsThumbnail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const active = useRef(true);
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => {
    if (!source || message.kind !== "audio") return;
    // Loading is asynchronous; browsers may deny autoplay after the initial
    // click. Leave native controls usable instead of treating that as failure.
    void audio.current?.play().catch(() => {});
  }, [source, message.kind]);
  const load = async (convert = preferCompatible) => {
    setLoading(true); setError(""); setWarning("");
    try {
      const needsConversion = message.kind === "audio" && (convert || document.createElement("audio").canPlayType('audio/ogg; codecs="opus"') === "");
      const media = await request<{ available: boolean; mime?: string; base64?: string; isThumbnail?: boolean; error?: string; warning?: string }>({ action: "media", jid, id: message.id, ...(instance ? { instance } : {}), ...(needsConversion ? { convert: true } : {}) });
      if (!media.available || !media.mime || !media.base64) throw new Error(media.error || "Este arquivo não está mais disponível no WhatsApp.");
      if (active.current) { setSource(`data:${media.mime};base64,${media.base64}`); setIsThumbnail(Boolean(media.isThumbnail)); setWarning(media.warning || ""); }
    } catch (e) { if (active.current) { setError(e instanceof Error ? e.message : "Não foi possível abrir a mídia"); onUnavailable?.(); } }
    finally { if (active.current) setLoading(false); }
  };
  return <div className="space-y-2">
    {source ? (message.kind === "image" || message.kind === "sticker") ? <div className="space-y-1"><img src={source} alt={message.text || "Imagem da conversa"} className="max-h-96 max-w-full rounded object-contain" />{isThumbnail && <p className="text-[11px] text-muted-foreground">Prévia salva na conversa (arquivo original indisponível no WhatsApp)</p>}</div> : message.kind === "video" ? <video controls src={source} className="max-h-96 max-w-full rounded" preload="metadata" />
      : message.kind === "document" ? <Button asChild variant="outline" size="sm"><a href={source} download="documento"><FileDown className="h-4 w-4 mr-2" />Baixar documento</a></Button>
      : <div className="w-72 max-w-full space-y-2"><audio ref={audio} aria-label="Áudio da conversa" controls src={source} className="w-full max-w-full" preload="auto" onError={() => { setError("O navegador não conseguiu reproduzir este áudio. Tente abrir novamente ou baixe o arquivo."); onUnavailable?.(); }} /><div className="flex flex-wrap gap-2"><Button asChild variant="ghost" size="sm"><a href={source} download={`audio-${message.id}`}><FileDown className="h-4 w-4 mr-2" />Baixar áudio</a></Button>{error && <Button variant="outline" size="sm" disabled={loading} onClick={() => { setSource(""); void load(true); }}>Tentar novamente</Button>}</div></div> :
      <Button variant="outline" size="sm" disabled={loading} onClick={() => void load()} className="max-w-full whitespace-normal h-auto min-h-9 py-2 gap-2">
        {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : message.kind === "audio" ? <Mic className="h-4 w-4 shrink-0" /> : message.kind === "video" ? <Play className="h-4 w-4 shrink-0" /> : message.kind === "document" ? <FileDown className="h-4 w-4 shrink-0" /> : <ImageIcon className="h-4 w-4 shrink-0" />}
        {message.kind === "audio" ? `Ouvir áudio${message.seconds ? ` · ${message.seconds}s` : ""}` : message.kind === "video" ? "Abrir vídeo" : message.kind === "sticker" ? "Abrir figurinha" : message.kind === "document" ? "Carregar documento" : "Abrir imagem"}
      </Button>}
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    {warning && <p role="status" className="text-xs text-muted-foreground">{warning}</p>}
  </div>;
}

export default function AdminEvolutionConversations() {
  const [tab, setTab] = useState("conversations");
  const [searchMode, setSearchMode] = useState<"contacts" | "messages">("contacts");
  const searchPanel = useRef<HTMLDivElement>(null);
  const returnToConversations = () => {
    setSelected(null);
    setSearchMode("contacts");
    requestAnimationFrame(() => searchPanel.current?.scrollIntoView?.({ block: "start", behavior: "auto" }));
  };
  const [chats, setChats] = useState<Chat[]>([]);
  const [selected, setSelected] = useState<Chat | null>(null);
  const [conversationLabel, setConversationLabel] = useState<ConversationLabel | null>(null);
  const [labelOpen, setLabelOpen] = useState(false);
  const [labelDraft, setLabelDraft] = useState<ConversationLabel>({ display_name: "", display_phone: "", incoming_name: "", outgoing_name: "" });
  const [labelSaving, setLabelSaving] = useState(false);
  const [labelError, setLabelError] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [globalQuery, setGlobalQuery] = useState("");
  const [globalPage, setGlobalPage] = useState(1);
  const [globalPages, setGlobalPages] = useState(1);
  const [globalTotal, setGlobalTotal] = useState(0);
  const [globalMode, setGlobalMode] = useState("text");
  const [globalResults, setGlobalResults] = useState<{ chat: Chat; message: Message }[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [instance, setInstance] = useState("");
  const [instanceKey, setInstanceKey] = useState("");
  const [requestedInstance, setRequestedInstance] = useState("");
  const boundInstance = useRef("");
  const [instances, setInstances] = useState<Instance[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<{ message: Message; chat: Chat; instance: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [messagePage, setMessagePage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [chatError, setChatError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [messageRefresh, setMessageRefresh] = useState(0);
  const [messageSearch, setMessageSearch] = useState("");
  const [messageQuery, setMessageQuery] = useState("");
  const [matchTotal, setMatchTotal] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");
  const [syncError, setSyncError] = useState("");
  const [syncWarning, setSyncWarning] = useState("");
  const [syncRun, setSyncRun] = useState(0);
  const messageRequest = useRef(0);
  const conversationPanel = useRef<HTMLDivElement>(null);
  const [openRun, setOpenRun] = useState(0);
  const openConversation = (chat: Chat) => {
    setTab("conversations");
    setSelected(chat);
    setGlobalSearch(""); setGlobalQuery(""); setGlobalPage(1);
    setMessageSearch(""); setMessageQuery("");
    setMessageRefresh(r => r + 1);
    setOpenRun(r => r + 1);
  };
  useEffect(() => {
    if (openRun) conversationPanel.current?.scrollIntoView?.({ block: "start", behavior: "auto" });
  }, [openRun]);
  useEffect(() => {
    if (syncRun === 0) return;
    let cancelled = false;
    const sync = async () => {
      setSyncing(true); setSyncError(""); setSyncWarning("");
      let nextPage = 1;
      let saved = 0;
      try {
        while (!cancelled) {
          setSyncStatus(`Salvando histórico · página ${nextPage} · ${saved} mensagens processadas`);
          const data = await request<{ saved: number; hasMore: boolean; nextPage: number; warning: string }>({ action: "sync", page: nextPage, ...(instanceKey ? { instance: instanceKey } : {}) });
          if (cancelled) return;
          saved += data.saved;
          if (data.warning) setSyncWarning(data.warning);
          if (!data.hasMore) { setSyncStatus(`Histórico salvo · ${saved} mensagens processadas`); setRefresh(r => r + 1); setMessageRefresh(r => r + 1); break; }
          if (data.nextPage <= nextPage) throw new Error("A importação não avançou. Tente atualizar novamente.");
          nextPage = data.nextPage;
        }
      } catch (e) { if (!cancelled) setSyncError(`Importação incompleta. ${e instanceof Error ? e.message : "Tente novamente."} As conversas já salvas foram preservadas.`); }
      finally { if (!cancelled) setSyncing(false); }
    };
    void sync();
    return () => { cancelled = true; };
  }, [syncRun, instanceKey]);
  useEffect(() => {
    if (search === query) return;
    const timer = setTimeout(() => { setQuery(search); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search, query]);
  useEffect(() => {
    const timer = setTimeout(() => { setGlobalQuery(globalSearch.trim()); setGlobalPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [globalSearch]);
  useEffect(() => {
    let cancelled = false;
    setGlobalResults([]); setGlobalError(""); setGlobalTotal(0); setGlobalPages(1);
    if (!globalQuery) { setGlobalLoading(false); return; }
    setGlobalLoading(true);
    request<{ results: { chat: Chat; message: Message }[]; total: number; pages: number; mode?: string }>({ action: "global_search", search: globalQuery, page: globalPage, ...(instanceKey ? { instance: instanceKey } : {}) })
      .then(data => { if (!cancelled) { setGlobalResults(data.results); setGlobalTotal(data.total); setGlobalPages(data.pages); setGlobalMode(data.mode || "text"); } })
      .catch(e => { if (!cancelled) setGlobalError(e.message); })
      .finally(() => { if (!cancelled) setGlobalLoading(false); });
    return () => { cancelled = true; };
  }, [globalQuery, globalPage, refresh, instanceKey]);
  useEffect(() => {
    const timer = setTimeout(() => setMessageQuery(messageSearch.trim().slice(0, 100)), 350);
    return () => clearTimeout(timer);
  }, [messageSearch]);
  useEffect(() => {
    let cancelled = false;
    setLoadingChats(true); setChatError("");
    const scope = requestedInstance || boundInstance.current;
    request<{ chats: Chat[]; pages: number; total: number; instance: string; instanceKey?: string; instances?: Instance[] }>({ action: "chats", search: query, page, ...(scope ? { instance: scope } : {}) })
      .then(data => { if (!cancelled) { boundInstance.current = data.instanceKey || ""; setChats(data.chats); setPages(data.pages); setTotal(data.total); setInstance(data.instance); setInstanceKey(data.instanceKey || ""); setInstances(data.instances || []); } })
      .catch(e => { if (!cancelled) { setChatError(e.message); setChats([]); } })
      .finally(() => { if (!cancelled) setLoadingChats(false); });
    return () => { cancelled = true; };
  }, [query, page, refresh, requestedInstance]);
  const jid = selected?.jid;
  useEffect(() => {
    const version = ++messageRequest.current;
    setMessages([]); setMessagePage(1); setHasMore(false); setMessageError(""); setMatchTotal(0); setConversationLabel(null);
    if (!jid) { setLoadingMessages(false); return; }
    setLoadingMessages(true);
    request<{ messages: Message[]; hasMore: boolean; total: number; label?: ConversationLabel | null }>({ action: "messages", jid, page: 1, search: messageQuery, ...(instanceKey ? { instance: instanceKey } : {}) })
      .then(data => { if (version === messageRequest.current) { setMessages(data.messages); setHasMore(data.hasMore); setMatchTotal(data.total); setConversationLabel(data.label || null); } })
      .catch(e => { if (version === messageRequest.current) setMessageError(e.message); })
      .finally(() => { if (version === messageRequest.current) setLoadingMessages(false); });
    return () => { messageRequest.current++; };
  }, [jid, messageRefresh, messageQuery, instanceKey]);
  const loadMore = async () => {
    if (!jid) return;
    const version = messageRequest.current;
    setLoadingMessages(true); setMessageError("");
    try {
      const data = await request<{ messages: Message[]; hasMore: boolean; total: number }>({ action: "messages", jid, page: messagePage + 1, search: messageQuery, ...(instanceKey ? { instance: instanceKey } : {}) });
      if (version !== messageRequest.current) return;
      setMessages(current => [...new Map([...current, ...data.messages].map(m => [m.id, m])).values()].sort((a, b) => a.timestamp - b.timestamp));
      setMessagePage(p => p + 1); setHasMore(data.hasMore); setMatchTotal(data.total);
    } catch (e) { if (version === messageRequest.current) setMessageError(e instanceof Error ? e.message : "Não foi possível carregar"); }
    finally { if (version === messageRequest.current) setLoadingMessages(false); }
  };
  const updateProfile = (profile: Chat) => {
    setChats(current => current.map(chat => chat.jid === profile.jid ? { ...chat, ...profile } : chat));
    setSelected(current => current?.jid === profile.jid ? { ...current, ...profile } : current);
    setGlobalResults(current => current.map(result => result.chat.jid === profile.jid ? { ...result, chat: { ...result.chat, ...profile } } : result));
  };
  const changeInstance = (key: string) => {
    if (key === instanceKey || deleting) return;
    setRequestedInstance(key); setInstanceKey(key); setSelected(null); setChats([]); setMessages([]);
    setSearch(""); setQuery(""); setPage(1); setGlobalSearch(""); setGlobalQuery(""); setGlobalPage(1);
    setMessageSearch(""); setMessageQuery(""); setSyncRun(0); setSyncing(false);
    setSyncStatus(""); setSyncError(""); setSyncWarning(""); setDeleteTarget(null); setDeleteError("");
  };
  const deleteMessage = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true); setDeleteError("");
    try {
      const result = await request<{ deleted: boolean; id: string }>({ action: "delete_message", instance: deleteTarget.instance, jid: deleteTarget.chat.jid, id: deleteTarget.message.id, confirm: true });
      if (!result.deleted || result.id !== deleteTarget.message.id) throw new Error("Não foi possível confirmar a exclusão da mensagem.");
      setMessages(current => current.filter(message => message.id !== result.id));
      setGlobalResults(current => current.filter(item => item.chat.jid !== deleteTarget.chat.jid || item.message.id !== result.id));
      setDeleteTarget(null); setRefresh(r => r + 1); setMessageRefresh(r => r + 1);
    } catch (e) { setDeleteError(e instanceof Error ? e.message : "Não foi possível excluir a mensagem"); }
    finally { setDeleting(false); }
  };
  const openLabelDialog = () => {
    if (!selected) return;
    setLabelDraft({
      display_name: selected.label?.display_name ?? selected.name,
      display_phone: selected.label?.display_phone ?? selected.phone_label ?? "",
      incoming_name: selected.label?.incoming_name ?? "",
      outgoing_name: selected.label?.outgoing_name ?? "",
    });
    setLabelError("");
    setLabelOpen(true);
  };
  const saveLabel = async () => {
    if (!selected || !instanceKey || labelSaving) return;
    setLabelSaving(true); setLabelError("");
    try {
      const saved = await request<{ label: ConversationLabel; removed: boolean }>({ action: "set_conversation_label", instance: instanceKey, jid: selected.jid, ...labelDraft });
      const patch = (chat: Chat) => chat.jid === selected.jid ? applyConversationLabel(chat, saved.label) : chat;
      setChats(current => current.map(patch));
      setSelected(current => current ? patch(current) : current);
      setGlobalResults(current => current.map(item => ({ ...item, chat: patch(item.chat) })));
      setConversationLabel(saved.label);
      setMessageRefresh(r => r + 1);
      setLabelOpen(false);
    } catch (e) { setLabelError(e instanceof Error ? e.message : "Não foi possível salvar a identificação"); }
    finally { setLabelSaving(false); }
  };
  const deleteControl = (message: Message, chat: Chat) => <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive" title="Excluir mensagem do app" aria-label={`Excluir mensagem ${message.id}`} disabled={!instanceKey || deleting} onClick={() => { setDeleteError(""); setDeleteTarget({ message, chat, instance: instanceKey }); }}><Trash2 className="h-3.5 w-3.5" /></Button>;
  return <section className="space-y-4">
    <header className={`${selected ? "hidden md:flex" : "flex"} flex-wrap items-center justify-between gap-3`}>
      <div><h2 className="text-lg font-heading font-semibold">Conversas WhatsApp</h2><p className="text-sm text-muted-foreground flex items-center gap-1"><ShieldCheck className="w-4 h-4" />Walliston{instance ? ` · ${instance}` : ""}</p></div>
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        {instances.length > 0 && <Select value={instanceKey} onValueChange={changeInstance} disabled={syncing || deleting}><SelectTrigger aria-label="Instância das conversas" className="w-full sm:w-56"><SelectValue placeholder="Instância" /></SelectTrigger><SelectContent className="z-[9999]">{instances.map(item => <SelectItem key={item.key} value={item.key}>{item.name}{!item.connected ? " · histórico salvo" : ""}</SelectItem>)}</SelectContent></Select>}
        <Button variant="outline" size="sm" onClick={() => { profileCache.clear(); setSyncRun(r => r + 1); }} disabled={syncing || loadingChats || instances.some(item => item.key === instanceKey && !item.connected)}><RefreshCw className={`w-4 h-4 mr-2 ${syncing ? "animate-spin" : ""}`} />{syncing ? "Salvando histórico" : "Atualizar e salvar"}</Button>
      </div>
    </header>
    {syncStatus && <p role="status" className="text-sm text-muted-foreground">{syncStatus}</p>}
    {syncError && <p role="alert" className="text-sm text-destructive">{syncError}</p>}
    {syncWarning && <p className="text-sm text-muted-foreground">{syncWarning}</p>}
    <Tabs className={selected ? "hidden md:block" : "block"} value={tab} onValueChange={setTab}><TabsList><TabsTrigger value="conversations"><MessageCircle className="h-4 w-4 mr-2" />Conversas</TabsTrigger><TabsTrigger value="audios"><Mic className="h-4 w-4 mr-2" />Áudios</TabsTrigger></TabsList></Tabs>
    <div hidden={tab !== "audios"}><EvolutionAudios key={instanceKey} active={tab === "audios"} instance={instanceKey} request={request} onOpenConversation={openConversation} /></div>
    <div hidden={tab !== "conversations"} className="space-y-4">
    <div ref={searchPanel} className={`${selected ? "hidden md:block" : "block"} space-y-3 scroll-mt-20`}>
      <div className="grid grid-cols-2 gap-2 md:hidden" aria-label="Tipo de busca">
        <Button className="h-auto min-h-11 min-w-0 px-2 text-xs sm:text-sm whitespace-normal" variant={searchMode === "contacts" ? "default" : "outline"} aria-pressed={searchMode === "contacts"} onClick={() => setSearchMode("contacts")}><UserRound className="h-4 w-4 shrink-0 mr-1" />Buscar contato</Button>
        <Button className="h-auto min-h-11 min-w-0 px-2 text-xs sm:text-sm whitespace-normal" variant={searchMode === "messages" ? "default" : "outline"} aria-pressed={searchMode === "messages"} onClick={() => setSearchMode("messages")}><MessageCircle className="h-4 w-4 shrink-0 mr-1" />Buscar mensagem</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className={`${searchMode === "contacts" ? "block" : "hidden md:block"} space-y-1.5`}>
          <label htmlFor="whatsapp-contact-search" className="text-sm font-semibold">Nome ou telefone do contato</label>
          <div className="relative"><Search className="absolute left-3 top-3.5 w-5 h-5 text-muted-foreground" /><Input id="whatsapp-contact-search" aria-label="Buscar conversa por nome ou número" placeholder="Digite o nome ou parte do telefone" value={search} onChange={e => setSearch(e.target.value.slice(0, 100))} className="h-12 pl-10 pr-12 text-base" enterKeyHint="search" autoComplete="off" />{search && <Button variant="ghost" size="icon" aria-label="Limpar busca de contato" onClick={() => { setSearch(""); setQuery(""); setPage(1); }} className="absolute right-1 top-1 h-10 w-10"><X className="w-5 h-5" /></Button>}</div>
          <p className="text-xs text-muted-foreground">Busca em todas as conversas da instância selecionada.</p>
        </div>
        <div className={`${searchMode === "messages" ? "block" : "hidden md:block"} space-y-1.5`}>
          <label htmlFor="whatsapp-global-search" className="text-sm font-semibold">Assunto nas mensagens</label>
          <div className="relative"><Search className="absolute left-3 top-3.5 w-5 h-5 text-muted-foreground" /><Input id="whatsapp-global-search" aria-label="Buscar assunto ou celular em todas as conversas" placeholder="Digite uma palavra ou telefone" value={globalSearch} onChange={e => setGlobalSearch(e.target.value.slice(0, 100))} className="h-12 pl-10 pr-12 text-base" enterKeyHint="search" autoComplete="off" />{globalSearch && <Button variant="ghost" size="icon" aria-label="Limpar busca geral" onClick={() => { setGlobalSearch(""); setGlobalQuery(""); setGlobalPage(1); }} className="absolute right-1 top-1 h-10 w-10"><X className="w-5 h-5" /></Button>}</div>
          <p className="text-xs text-muted-foreground">Encontre uma mensagem sem abrir cada conversa.</p>
        </div>
      </div>
    </div>
    {globalQuery && <section aria-label="Resultados da busca geral" className={`${searchMode === "messages" && !selected ? "block" : "hidden md:block"} space-y-3 border-y border-border py-3`}>
      <h3 className="text-sm font-semibold">{globalLoading ? "Buscando em todas as conversas…" : `${globalTotal} ${globalMode === "phone" ? "conversas encontradas" : "mensagens encontradas"} com “${globalQuery}”`}</h3>
      {globalError && <p role="alert" className="text-sm text-destructive">{globalError}</p>}
      {!globalLoading && !globalError && globalResults.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma mensagem encontrada no histórico salvo.</p>}
      <div className="max-h-[60vh] overflow-y-auto divide-y divide-border">
        {globalResults.map(({ chat, message }) => <article key={`${chat.jid}-${message.id}`} className="py-3 space-y-2 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="flex gap-2 min-w-0"><ContactAvatar chat={chat} instance={instanceKey} onProfile={updateProfile} /><div className="min-w-0"><h4 className="font-semibold break-words">{chat.name}</h4><p className="text-xs text-muted-foreground break-words">{phoneLabel(chat)} · {dateTime(message.timestamp)}</p></div></div><div className="flex items-center gap-1">{deleteControl(message, chat)}<Button variant="outline" size="sm" onClick={() => openConversation(chat)}>Abrir conversa</Button></div></div>
          <p className="text-xs text-muted-foreground">{message.fromMe ? "Número da clínica" : "Contato"}</p>
          {message.kind !== "text" && <MessageMedia message={message} jid={chat.jid} instance={instanceKey} />}
          {message.text && <p className="text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{highlightParts(message.text, globalQuery).map((part, index) => part.match ? <mark key={index} className="bg-primary/25 text-inherit rounded-sm px-0.5">{part.text}</mark> : <span key={index}>{part.text}</span>)}</p>}
        </article>)}
      </div>
      {globalPages > 1 && <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2"><Button className="h-auto min-h-11 whitespace-normal" variant="outline" size="sm" disabled={globalPage <= 1 || globalLoading} onClick={() => setGlobalPage(p => p - 1)}>Resultados anteriores</Button><span className="text-xs text-muted-foreground">{globalPage}/{globalPages}</span><Button className="h-auto min-h-11 whitespace-normal" variant="outline" size="sm" disabled={globalPage >= globalPages || globalLoading} onClick={() => setGlobalPage(p => p + 1)}>Mais resultados</Button></div>}
    </section>}
    <div className={`${searchMode === "contacts" || selected ? "grid" : "hidden md:grid"} md:grid-cols-[minmax(220px,32%)_minmax(0,1fr)] border-y border-border md:min-h-[560px]`}>
      <aside className={`${selected ? "hidden md:flex" : "flex"} flex-col min-w-0 md:border-r border-border`}>
        <p className="px-3 py-3 text-sm text-muted-foreground">{total} conversas</p>
        <div className="max-h-[65vh] overflow-y-auto flex-1">
          {loadingChats ? <p className="p-4 text-muted-foreground" role="status">Carregando conversas…</p> : chatError ? <p role="alert" className="p-4 text-destructive text-sm">{chatError}</p> : chats.length === 0 ? <p className="p-4 text-muted-foreground text-sm">Nenhuma conversa encontrada no histórico do Evolution.</p> : chats.map(chat => <Button key={chat.jid} variant="ghost" onClick={() => openConversation(chat)} className={`w-full h-auto min-h-20 rounded-none justify-start px-3 py-3 border-b border-border whitespace-normal ${selected?.jid === chat.jid ? "bg-accent" : ""}`}>
            <ContactAvatar chat={chat} instance={instanceKey} onProfile={updateProfile} /><div className="text-left min-w-0 w-full space-y-1"><div className="font-semibold truncate">{chat.name}</div><div className="text-xs text-muted-foreground break-words">{phoneLabel(chat)}{chat.unread ? ` · ${chat.unread} não lidas` : ""}</div><div className="text-xs text-muted-foreground truncate">{chat.last?.text || (chat.last?.kind === "audio" ? "Áudio" : chat.last?.kind === "image" ? "Imagem" : chat.last?.kind === "video" ? "Vídeo" : chat.last?.kind === "sticker" ? "Figurinha" : chat.last?.kind === "document" ? "Documento" : "")}</div></div>
          </Button>)}
        </div>
        <div className="flex items-center justify-between gap-2 p-3 border-t border-border"><Button variant="outline" size="sm" disabled={page <= 1 || loadingChats} onClick={() => setPage(p => p - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">{page}/{pages}</span><Button variant="outline" size="sm" disabled={page >= pages || loadingChats} onClick={() => setPage(p => p + 1)}>Próxima</Button></div>
      </aside>
      <div ref={conversationPanel} className={`${selected ? "flex" : "hidden md:flex"} min-w-0 flex-col scroll-mt-20 whatsapp-conversation`}>
        {selected ? <>
          <header className="whatsapp-conversation-header p-3 border-b border-border space-y-2 shrink-0">
            <div className="flex items-center gap-1 min-w-0">
              <Button variant="ghost" size="icon" aria-label="Voltar às conversas" onClick={returnToConversations} className="md:hidden h-11 w-9 shrink-0"><ArrowLeft className="h-5 w-5" /></Button>
              <ContactAvatar chat={selected} instance={instanceKey} onProfile={updateProfile} />
              <div className="min-w-0 flex-1 px-1"><h3 className="font-semibold truncate">{selected.name}</h3><p className="text-xs text-muted-foreground truncate">{phoneLabel(selected)}</p></div>
              <Button variant="ghost" size="icon" aria-label="Identificar conversa" title="Identificar conversa" onClick={openLabelDialog} className="h-9 w-9 shrink-0 text-muted-foreground hover:text-primary"><Pencil className="h-4 w-4" /></Button>
              <EvolutionConversationExport compactOnMobile key={`${instanceKey}-${selected.jid}`} chat={selected} instance={instanceKey} instanceName={instance} request={request} names={{ incoming: conversationLabel?.incoming_name, outgoing: conversationLabel?.outgoing_name }} />
            </div>
            <div className="relative"><Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" /><Input aria-label="Buscar assunto nesta conversa" placeholder="Buscar nesta conversa" value={messageSearch} onChange={e => setMessageSearch(e.target.value.slice(0, 100))} className="h-10 pl-9 pr-12 text-base" enterKeyHint="search" />{messageSearch && <Button variant="ghost" size="icon" aria-label="Limpar busca nesta conversa" onClick={() => setMessageSearch("")} className="absolute right-1 top-0 h-10 w-10"><X className="w-4 h-4" /></Button>}</div>
          </header>
          <div aria-label="Mensagens da conversa" className="whatsapp-message-list flex-1 min-h-0 max-h-[70vh] overflow-y-auto p-3 md:p-5 space-y-4">
            {hasMore && <div className="text-center"><Button variant="outline" size="sm" disabled={loadingMessages} onClick={loadMore}>{messageQuery ? "Carregar mais resultados" : "Carregar mais mensagens"}</Button></div>}
            {messageQuery && <p className="text-xs text-muted-foreground">{matchTotal} {matchTotal === 1 ? "mensagem encontrada" : "mensagens encontradas"} com “{messageQuery}”</p>}
            {loadingMessages && <p role="status" className="text-sm text-muted-foreground">Carregando mensagens…</p>}
            {messageError && <p role="alert" className="text-sm text-destructive">{messageError}</p>}
            {!loadingMessages && !messageError && messages.length === 0 && <p className="text-sm text-muted-foreground">{messageQuery ? `Nenhuma mensagem com “${messageQuery}” nesta conversa.` : "Nenhuma mensagem salva nesta conversa."}</p>}
            {messages.map((message, index) => <Fragment key={`${jid}-${message.id}`}>
              {(index === 0 || messageDay(messages[index - 1].timestamp) !== messageDay(message.timestamp)) && <div className="flex justify-center py-2"><span className="whatsapp-day-label rounded-lg px-3 py-1.5 text-xs">{messageDay(message.timestamp)}</span></div>}
              <article aria-label={message.fromMe ? "Mensagem enviada" : "Mensagem recebida"} className={`whatsapp-message max-w-[92%] sm:max-w-[85%] w-fit min-w-0 rounded-lg px-3 py-2 ${message.fromMe ? "whatsapp-message-out ml-auto bg-primary/10" : "whatsapp-message-in bg-muted"}`}>
                {(() => {
                  const bubbleName = message.fromMe ? conversationLabel?.outgoing_name : conversationLabel?.incoming_name;
                  if (!bubbleName && !(message.sender && selected.jid.endsWith("@g.us"))) return null;
                  return <p className="text-xs font-semibold text-primary mb-1 break-words">{bubbleName || message.sender || selected.name}</p>;
                })()}
                {message.kind !== "text" && <MessageMedia key={`${instanceKey}-${jid}-${message.id}`} message={message} jid={selected.jid} instance={instanceKey} />}
                {message.text && <p className="whatsapp-message-text text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere] mt-1">{highlightParts(message.text, messageQuery).map((part, index) => part.match ? <mark key={index} className="bg-primary/25 text-inherit rounded-sm px-0.5">{part.text}</mark> : <span key={index}>{part.text}</span>)}</p>}
                <div className="flex items-center justify-end gap-1 mt-0.5"><time title={dateTime(message.timestamp)} dateTime={message.timestamp ? new Date(message.timestamp * 1000).toISOString() : undefined} className="whatsapp-message-time text-[11px] text-muted-foreground">{messageTime(message.timestamp)}</time>{deleteControl(message, selected)}</div>
              </article>
            </Fragment>)}
          </div>
        </> : <div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted-foreground p-8"><MessageCircle className="w-10 h-10" /><p>Selecione uma conversa</p></div>}
      </div>
    </div>
    <div className={selected ? "hidden md:block" : "block"}><EvolutionDeletedMessages key={instanceKey} instance={instanceKey} request={request} revision={refresh} onRestored={() => { setRefresh(r => r + 1); setMessageRefresh(r => r + 1); }} /></div>
    <AlertDialog open={Boolean(deleteTarget)} onOpenChange={open => { if (!open && !deleting) setDeleteTarget(null); }}>
      <AlertDialogContent onEscapeKeyDown={event => { if (deleting) event.preventDefault(); }}><AlertDialogHeader><AlertDialogTitle>Excluir esta mensagem do app?</AlertDialogTitle><AlertDialogDescription>Apenas esta mensagem de {deleteTarget?.chat.name}, na instância {instance}, será retirada do histórico exibido no app. A mensagem no Evolution e no WhatsApp será preservada.</AlertDialogDescription></AlertDialogHeader>
        {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
        <AlertDialogFooter><AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel><AlertDialogAction disabled={deleting} onClick={event => { event.preventDefault(); void deleteMessage(); }}>{deleting ? "Excluindo…" : "Excluir mensagem"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <Dialog open={labelOpen} onOpenChange={open => { if (!labelSaving) setLabelOpen(open); }}>
      <DialogContent onMouseDown={event => { if (event.target === event.currentTarget && !labelSaving) setLabelOpen(false); }}>
        <DialogHeader>
          <DialogTitle>Identificar esta conversa</DialogTitle>
          <DialogDescription>Estes nomes aparecem somente na tela e na exportação. Nenhuma mensagem do WhatsApp é alterada.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1"><label htmlFor="label-display-name" className="text-sm font-semibold">Nome no topo</label><Input id="label-display-name" aria-label="Nome no topo" value={labelDraft.display_name} onChange={event => setLabelDraft(current => ({ ...current, display_name: event.target.value.slice(0, 80) }))} /></div>
          <div className="space-y-1"><label htmlFor="label-display-phone" className="text-sm font-semibold">Telefone no topo</label><Input id="label-display-phone" aria-label="Telefone no topo" value={labelDraft.display_phone} onChange={event => setLabelDraft(current => ({ ...current, display_phone: event.target.value.slice(0, 40) }))} /></div>
          <div className="space-y-1"><label htmlFor="label-incoming-name" className="text-sm font-semibold">Nome no balão branco (recebidas)</label><Input id="label-incoming-name" aria-label="Nome no balão branco" value={labelDraft.incoming_name} onChange={event => setLabelDraft(current => ({ ...current, incoming_name: event.target.value.slice(0, 80) }))} /></div>
          <div className="space-y-1"><label htmlFor="label-outgoing-name" className="text-sm font-semibold">Nome no balão verde (enviadas)</label><Input id="label-outgoing-name" aria-label="Nome no balão verde" value={labelDraft.outgoing_name} onChange={event => setLabelDraft(current => ({ ...current, outgoing_name: event.target.value.slice(0, 80) }))} /></div>
        </div>
        {labelError && <p role="alert" className="text-sm text-destructive">{labelError}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => setLabelOpen(false)} disabled={labelSaving}>Cancelar</Button>
          <Button onClick={() => void saveLabel()} disabled={labelSaving}>{labelSaving ? "Salvando…" : "Salvar identificação"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </div>
  </section>;
}