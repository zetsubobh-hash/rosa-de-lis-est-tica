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
      toast.success(data.enabled ? "Painéis bloqueados para parceiros e outros admins." : "Acesso da equipe reativado.");
    } catch {
      toast.error("Não foi possível alterar o acesso. Tente novamente.");
    } finally { setSaving(false); }
  };

  return (
    <section className="border-b border-border pb-6 space-y-4">
      <div className="flex items-start gap-3">
        <LockKeyhole className="h-5 w-5 text-primary shrink-0 mt-1" />
        <div className="space-y-1">
          <h2 className="font-body text-base font-semibold text-foreground">Acesso dos parceiros e administradores</h2>
          <p className="font-body text-sm text-muted-foreground">{data.enabled ? "Painéis liberados para a equipe." : "Painéis bloqueados. Somente Walliston master tem acesso."}</p>
          <p className="font-body text-sm text-muted-foreground">O site e o acesso dos clientes permanecem disponíveis.</p>
          <p className="font-body text-xs text-muted-foreground">Exclusivo de Walliston master. Cadastros, fichas e históricos são preservados.</p>
        </div>
      </div>
      <Button variant={data.enabled ? "destructive" : "default"} onClick={() => setConfirm(true)} disabled={saving} className="gap-2 w-full sm:w-auto">
        <Power className="h-4 w-4" />{saving ? "Salvando…" : data.enabled ? "Bloquear acesso da equipe" : "Reativar acesso da equipe"}
      </Button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{data.enabled ? "Bloquear acesso da equipe?" : "Reativar acesso da equipe?"}</AlertDialogTitle>
            <AlertDialogDescription>{data.enabled ? "Parceiros e outros administradores perderão o acesso aos painéis, inclusive quem já estiver conectado, em até 15 segundos. O site, os clientes e seus agendamentos continuam disponíveis. Walliston mantém acesso para reativar. Nenhum dado será apagado e as automações de WhatsApp continuam funcionando." : "O acesso aos painéis será liberado novamente para parceiros e outros administradores. O site e os clientes continuam com acesso normal."}</AlertDialogDescription>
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