import { useState } from "react";
import { LockKeyhole, Power } from "lucide-react";
import { toast } from "sonner";
import { useAppAccess } from "@/hooks/useAppAccess";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export default function AdminAppAccess() {
  const { data, setEnabled } = useAppAccess();
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  if (!data?.can_manage) return null;

  const changeAccess = async () => {
    setSaving(true);
    try {
      await setEnabled(!data.enabled);
      setConfirm(false);
      toast.success(data.enabled ? "App desabilitado para todos, exceto Walliston master." : "App reativado para todos.");
    } catch {
      toast.error("Não foi possível alterar o acesso. Tente novamente.");
    } finally { setSaving(false); }
  };

  return (
    <section className="border-b border-border pb-6 space-y-4">
      <div className="flex items-start gap-3">
        <LockKeyhole className="h-5 w-5 text-primary shrink-0 mt-1" />
        <div className="space-y-1">
          <h2 className="font-body text-base font-semibold text-foreground">Acesso geral ao app</h2>
          <p className="font-body text-sm text-muted-foreground">{data.enabled ? "App ativo para todos." : "App desabilitado. Somente Walliston master tem acesso."}</p>
          <p className="font-body text-xs text-muted-foreground">Exclusivo de Walliston master. Cadastros, fichas e históricos são preservados.</p>
        </div>
      </div>
      <Button variant={data.enabled ? "destructive" : "default"} onClick={() => setConfirm(true)} disabled={saving} className="gap-2 w-full sm:w-auto">
        <Power className="h-4 w-4" />{saving ? "Salvando…" : data.enabled ? "Desabilitar app para todos" : "Reativar app para todos"}
      </Button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{data.enabled ? "Desabilitar o app?" : "Reativar o app?"}</AlertDialogTitle>
            <AlertDialogDescription>{data.enabled ? "Clientes, parceiros, visitantes e outros administradores perderão o acesso ao app, inclusive quem já estiver conectado, em até 15 segundos. Você continuará com acesso ao painel para reativar. Nenhum dado será apagado. As automações de WhatsApp não serão desligadas." : "O acesso ao app será liberado novamente para todos."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={event => { event.preventDefault(); void changeAccess(); }}>{saving ? "Salvando…" : "Confirmar"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}