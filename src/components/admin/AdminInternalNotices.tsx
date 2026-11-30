import { useCallback, useEffect, useState } from "react";
import { Bell, Eye, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { getNoticePreview, isMasterAdmin, NOTICE_MESSAGE_MAX, NOTICE_TITLE_MAX, showInternalNotice, validateNoticeInput, type InternalNotice, type NoticeFrequency } from "@/lib/internalNotices";
import AdminStaffPreview from "@/components/admin/AdminStaffPreview";

interface RecipientProfile {
  user_id: string;
  full_name: string;
  username?: string;
  roleLabel?: string;
}

const EMPTY_FORM = { recipient_user_id: "", title: "", message: "", frequency: "once" as NoticeFrequency, is_active: true };

export default function AdminInternalNotices() {
  const { user } = useAuth();
  const master = isMasterAdmin(user?.id);
  const [notices, setNotices] = useState<InternalNotice[]>([]);
  const [readMap, setReadMap] = useState<Record<string, string>>({});
  const [profiles, setProfiles] = useState<Record<string, RecipientProfile>>({});
  const [staffOptions, setStaffOptions] = useState<RecipientProfile[]>([]);
  const [searchResults, setSearchResults] = useState<RecipientProfile[]>([]);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<InternalNotice | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [appPreviewOpen, setAppPreviewOpen] = useState(false);
  const [previewRecipientId, setPreviewRecipientId] = useState("");
  const jaquelineOptions = staffOptions.filter((p) => p.roleLabel === "Admin" &&
    /\bjaqueline\b/i.test(p.full_name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
  const selectedPreviewId = previewRecipientId || (jaquelineOptions.length === 1 ? jaquelineOptions[0].user_id : "");
  const previewNotices = getNoticePreview(user?.id, selectedPreviewId, notices, new Set(Object.keys(readMap)));

  useEffect(() => {
    return () => { notices.forEach((notice) => toast.dismiss(`internal-notice-preview-${notice.id}`)); };
  }, [notices, previewOpen, selectedPreviewId]);

  const loadNotices = useCallback(async () => {
    if (!master) return;
    setLoading(true);
    const [{ data: list, error }, { data: reads }, { data: roles }] = await Promise.all([
      supabase.from("internal_notices").select("*").order("created_at", { ascending: false }),
      supabase.from("internal_notice_reads").select("notice_id, dismissed_at"),
      supabase.from("user_roles").select("user_id, role").in("role", ["admin", "partner"]),
    ]);
    if (error) {
      toast.error("Não foi possível carregar os avisos internos.");
      setLoading(false);
      return;
    }
    const rows = (list || []) as InternalNotice[];
    setNotices(rows);
    setReadMap(Object.fromEntries((reads || []).map((r) => [r.notice_id, r.dismissed_at])));
    const roleByUser = new Map<string, string>();
    for (const r of roles || []) {
      const label = r.role === "admin" ? "Admin" : "Parceiro";
      if (!roleByUser.has(r.user_id) || r.role === "admin") roleByUser.set(r.user_id, label);
    }
    const neededIds = [...new Set([...rows.map((n) => n.recipient_user_id), ...roleByUser.keys()])];
    if (neededIds.length) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name, username").in("user_id", neededIds);
      const map: Record<string, RecipientProfile> = {};
      const staff: RecipientProfile[] = [];
      for (const p of profs || []) {
        const entry: RecipientProfile = { user_id: p.user_id, full_name: p.full_name, username: p.username, roleLabel: roleByUser.get(p.user_id) };
        map[p.user_id] = entry;
        if (entry.roleLabel) staff.push(entry);
      }
      staff.sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"));
      setProfiles(map);
      setStaffOptions(staff);
    }
    setLoading(false);
  }, [master]);

  useEffect(() => { void loadNotices(); }, [loadNotices]);

  useEffect(() => {
    const term = recipientSearch.trim();
    if (!master || !formOpen || !term) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      const { data } = await supabase.rpc("search_admin_clients", { _search: term }).limit(20);
      setSearchResults((data || []).map((p) => ({ user_id: p.user_id, full_name: p.full_name, username: p.username })));
    }, 300);
    return () => clearTimeout(timer);
  }, [recipientSearch, formOpen, master]);

  if (!master) return <p role="alert" className="text-sm text-destructive">Área exclusiva do administrador master.</p>;

  const openCreate = () => { setEditingId(null); setForm(EMPTY_FORM); setRecipientSearch(""); setFormOpen(true); };
  const openEdit = (notice: InternalNotice) => {
    setEditingId(notice.id);
    setForm({ recipient_user_id: notice.recipient_user_id, title: notice.title, message: notice.message, frequency: notice.frequency, is_active: notice.is_active });
    setRecipientSearch("");
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateNoticeInput(form);
    if ("error" in validated) { toast.error(validated.error); return; }
    setSaving(true);
    try {
      if (editingId) {
        const { data, error } = await supabase.from("internal_notices").update(validated.value).eq("id", editingId).select("id").maybeSingle();
        if (error || !data) throw new Error("Não foi possível atualizar o aviso.");
        toast.success("Aviso interno atualizado.");
      } else {
        const { data, error } = await supabase.from("internal_notices").insert(validated.value).select("id").maybeSingle();
        if (error || !data) throw new Error("Não foi possível criar o aviso.");
        toast.success("Aviso interno criado.");
      }
      setFormOpen(false);
      await loadNotices();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar aviso.");
    } finally { setSaving(false); }
  };

  const toggleActive = async (notice: InternalNotice, nextActive: boolean) => {
    const { data, error } = await supabase.from("internal_notices").update({ is_active: nextActive }).eq("id", notice.id).select("id").maybeSingle();
    if (error || !data) { toast.error("Não foi possível alterar o status."); return; }
    setNotices((prev) => prev.map((n) => (n.id === notice.id ? { ...n, is_active: nextActive } : n)));
    toast.success(nextActive ? "Aviso ativado." : "Aviso desativado.");
  };

  const resetRead = async (notice: InternalNotice) => {
    const { error } = await supabase.from("internal_notice_reads").delete().eq("notice_id", notice.id);
    if (error) { toast.error("Não foi possível reexibir o aviso."); return; }
    setReadMap((prev) => { const next = { ...prev }; delete next[notice.id]; return next; });
    toast.success("Leitura reiniciada. O aviso voltará a aparecer no próximo acesso.");
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { data, error } = await supabase.from("internal_notices").delete().eq("id", deleteTarget.id).select("id").maybeSingle();
    if (error || !data) { toast.error("Não foi possível excluir o aviso."); return; }
    setNotices((prev) => prev.filter((n) => n.id !== deleteTarget.id));
    setDeleteTarget(null);
    toast.success("Aviso excluído.");
  };

  const options = [...new Map([
    ...(form.recipient_user_id && profiles[form.recipient_user_id] ? [profiles[form.recipient_user_id]] : []),
    ...staffOptions,
    ...searchResults,
  ].map((p) => [p.user_id, p])).values()];

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-heading font-semibold flex items-center gap-2"><Bell className="w-5 h-5 text-primary" />Avisos internos</h2>
          <p className="text-sm text-muted-foreground">Envie avisos personalizados exibidos ao destinatário após o login. Gerenciamento exclusivo do administrador master.</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button variant="outline" disabled={loading} onClick={() => setPreviewOpen((open) => !open)} className="gap-2 w-full sm:w-auto"><Eye className="w-4 h-4" />Visão da Jaqueline</Button>
          <Button onClick={openCreate} className="gap-2 w-full sm:w-auto"><Plus className="w-4 h-4" />Novo aviso</Button>
        </div>
      </header>

      {previewOpen && (
        <section aria-label="Visão da Jaqueline" className="space-y-4 border-y border-border py-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">Visão da Jaqueline · prévia</h3>
            <Button variant="ghost" size="icon" aria-label="Fechar prévia" onClick={() => setPreviewOpen(false)}><X className="w-4 h-4" /></Button>
          </div>
          {jaquelineOptions.length > 1 && (
            <Select value={selectedPreviewId} onValueChange={setPreviewRecipientId}>
              <SelectTrigger aria-label="Conta da Jaqueline"><SelectValue placeholder="Selecione a conta da Jaqueline" /></SelectTrigger>
              <SelectContent className="z-[9999]">{jaquelineOptions.map((p) => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}{p.username ? ` (@${p.username})` : ""}</SelectItem>)}</SelectContent>
            </Select>
          )}
          {!selectedPreviewId ? <p className="text-sm text-muted-foreground">{jaquelineOptions.length ? "Selecione a conta para visualizar os avisos." : "Nenhuma administradora chamada Jaqueline foi encontrada."}</p> : (
            <>
              <p className="text-sm text-muted-foreground">{profiles[selectedPreviewId]?.full_name} · {previewNotices.length} {previewNotices.length === 1 ? "aviso no próximo login" : "avisos no próximo login"}</p>
              <div className="flex flex-wrap gap-2">
                <Button className="gap-2" onClick={() => setAppPreviewOpen(true)}><Eye className="w-4 h-4" />Abrir painel da Jaqueline</Button>
                <Button variant="outline" disabled={!previewNotices.length} className="gap-2" onClick={() => previewNotices.forEach((notice) => showInternalNotice(notice, () => {}, true))}><Bell className="w-4 h-4" />Reproduzir avisos</Button>
              </div>
              {!previewNotices.length && <p className="text-sm text-muted-foreground">Nenhum aviso pendente para o próximo acesso.</p>}
            </>
          )}
        </section>
      )}

      {appPreviewOpen && selectedPreviewId && <AdminStaffPreview userId={selectedPreviewId} name={profiles[selectedPreviewId]?.full_name || "Jaqueline"} notices={previewNotices} onClose={() => setAppPreviewOpen(false)} />}

      {formOpen && (
        <form onSubmit={handleSave} className="border border-border rounded-lg p-4 space-y-4 bg-card">
          <h3 className="font-semibold text-base">{editingId ? "Editar aviso interno" : "Novo aviso interno"}</h3>
          <div className="space-y-2">
            <Label htmlFor="notice-recipient-search">Buscar usuário destinatário</Label>
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
              <Input id="notice-recipient-search" value={recipientSearch} onChange={(e) => setRecipientSearch(e.target.value)} placeholder="Digite nome, usuário ou telefone para filtrar" className="pl-9" />
            </div>
            <Select value={form.recipient_user_id} onValueChange={(v) => setForm((f) => ({ ...f, recipient_user_id: v }))}>
              <SelectTrigger aria-label="Destinatário"><SelectValue placeholder="Selecione o usuário destinatário" /></SelectTrigger>
              <SelectContent className="z-[9999]">
                {options.map((p) => (
                  <SelectItem key={p.user_id} value={p.user_id}>
                    {p.full_name}{p.roleLabel ? ` (${p.roleLabel})` : p.username ? ` (@${p.username})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="notice-title">Título</Label>
              <Input id="notice-title" value={form.title} maxLength={NOTICE_TITLE_MAX} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Ex.: Informativo" required />
            </div>
            <div className="space-y-1.5">
              <Label>Frequência de exibição</Label>
              <Select value={form.frequency} onValueChange={(v) => setForm((f) => ({ ...f, frequency: v as NoticeFrequency }))}>
                <SelectTrigger aria-label="Frequência de exibição"><SelectValue /></SelectTrigger>
                <SelectContent className="z-[9999]">
                  <SelectItem value="once">Uma única vez</SelectItem>
                  <SelectItem value="every_login">Sempre que entrar no sistema</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notice-message">Mensagem</Label>
            <Textarea id="notice-message" rows={3} maxLength={NOTICE_MESSAGE_MAX} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} placeholder="Escreva o conteúdo do aviso" required />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Switch id="notice-active" checked={form.is_active} onCheckedChange={(v) => setForm((f) => ({ ...f, is_active: v }))} />
              <Label htmlFor="notice-active">Aviso ativo</Label>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancelar</Button>
              <Button type="submit" disabled={saving}>{saving ? "Salvando…" : editingId ? "Salvar alterações" : "Criar aviso"}</Button>
            </div>
          </div>
        </form>
      )}

      {loading ? <p role="status" className="text-sm text-muted-foreground">Carregando avisos…</p>
        : notices.length === 0 ? <p className="text-sm text-muted-foreground py-6">Nenhum aviso interno cadastrado.</p>
        : <div className="divide-y divide-border border-y border-border">
          {notices.map((notice) => {
            const recipient = profiles[notice.recipient_user_id];
            const wasRead = Boolean(readMap[notice.id]);
            return (
              <article key={notice.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-foreground break-words">{notice.title}</h3>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{notice.frequency === "once" ? "Uma única vez" : "A cada acesso"}</span>
                    {notice.frequency === "once" && wasRead && <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">Visualizado</span>}
                  </div>
                  <p className="text-xs text-muted-foreground">Destinatário: <strong className="text-foreground">{recipient?.full_name || notice.recipient_user_id}</strong>{recipient?.roleLabel ? ` (${recipient.roleLabel})` : ""}</p>
                  <p className="text-sm text-foreground whitespace-pre-wrap break-words">{notice.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                  <Switch aria-label={`Ativar aviso ${notice.title}`} checked={notice.is_active} onCheckedChange={(v) => void toggleActive(notice, v)} />
                  {notice.frequency === "once" && wasRead && <Button variant="ghost" size="icon" title="Exibir novamente" aria-label={`Exibir novamente ${notice.title}`} onClick={() => void resetRead(notice)}><RotateCcw className="w-4 h-4" /></Button>}
                  <Button variant="ghost" size="icon" aria-label={`Editar aviso ${notice.title}`} onClick={() => openEdit(notice)}><Pencil className="w-4 h-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir aviso ${notice.title}`} className="text-muted-foreground hover:text-destructive" onClick={() => setDeleteTarget(notice)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </article>
            );
          })}
        </div>}

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir aviso interno?</AlertDialogTitle>
            <AlertDialogDescription>O aviso “{deleteTarget?.title}” será removido permanentemente e deixará de ser exibido ao destinatário.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}