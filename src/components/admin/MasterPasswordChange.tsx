import { FormEvent, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { KeyRound, Loader2, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

const MASTER_ADMIN_ID = "4649913b-f48b-470e-b407-251803756157";

export default function MasterPasswordChange({ className }: { className?: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function close() {
    if (saving) return;
    setOpen(false);
    setCurrentPassword("");
    setPassword("");
    setConfirmation("");
    setError("");
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, saving]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setError("");
    if (!currentPassword) { setError("Informe sua senha atual."); return; }
    if (password.length < 6) { setError("A nova senha deve ter pelo menos 6 caracteres."); return; }
    if (password !== confirmation) { setError("A confirmação não corresponde à nova senha."); return; }
    if (password === currentPassword) { setError("Escolha uma senha diferente da atual."); return; }
    setSaving(true);
    try {
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || data.user?.id !== MASTER_ADMIN_ID) {
        setError("Entre novamente na conta de Walliston para trocar a senha.");
        return;
      }
      if (!data.user.email) {
        setError("Não foi possível validar sua conta. Entre novamente e tente trocar a senha.");
        return;
      }
      const { data: reauthenticated, error: reauthError } = await supabase.auth.signInWithPassword({ email: data.user.email, password: currentPassword });
      if (reauthError || reauthenticated.user?.id !== MASTER_ADMIN_ID) {
        setError("Não foi possível confirmar a senha atual. Confira e tente novamente.");
        return;
      }
      // The installed SDK forwards all attributes, but its type predates current_password.
      const attributes = { password, current_password: currentPassword };
      const { error: updateError } = await supabase.auth.updateUser(attributes);
      if (updateError) {
        setError(updateError.code === "invalid_credentials" || updateError.code === "reauthentication_not_valid"
          ? "Senha atual incorreta. Confira e tente novamente."
          : "Não foi possível trocar a senha. Confira a senha atual e tente novamente.");
        return;
      }
      setOpen(false);
      setCurrentPassword("");
      setPassword("");
      setConfirmation("");
      toast({ title: "Senha alterada com sucesso." });
    } catch {
      setError("Não foi possível trocar a senha. Verifique sua conexão e tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  if (user?.id !== MASTER_ADMIN_ID) return null;

  return <>
    <Button variant="ghost" className={className} onClick={() => setOpen(true)}>
      <KeyRound className="h-4 w-4 mr-2" />Trocar senha
    </Button>
    {open && createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
      onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="master-password-title" className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-lg border border-border bg-card p-6 text-card-foreground shadow-lg">
        <Button variant="ghost" size="icon" aria-label="Fechar troca de senha" className="absolute right-2 top-2" disabled={saving} onClick={close}><X className="h-4 w-4" /></Button>
        <h2 id="master-password-title" className="font-heading text-lg font-semibold pr-8">Trocar senha — Walliston</h2>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="space-y-2"><Label htmlFor="master-current-password">Senha atual</Label><Input id="master-current-password" type="password" autoComplete="current-password" autoFocus value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} disabled={saving} /></div>
          <div className="space-y-2"><Label htmlFor="master-new-password">Nova senha</Label><Input id="master-new-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} disabled={saving} /></div>
          <div className="space-y-2"><Label htmlFor="master-confirm-password">Confirmar nova senha</Label><Input id="master-confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} disabled={saving} /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" type="button" disabled={saving} onClick={close}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{saving ? "Salvando…" : "Salvar nova senha"}</Button>
          </div>
        </form>
      </section>
    </div>, document.body)}
  </>;
}