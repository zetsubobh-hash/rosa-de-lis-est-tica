import { lazy, Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, X } from "lucide-react";
import { toast } from "sonner";
import { AdminPreviewProvider, useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { isMasterAdmin, showInternalNotice, type InternalNotice } from "@/lib/internalNotices";

const Admin = lazy(() => import("@/pages/Admin"));

interface Props {
  userId: string;
  name: string;
  notices: InternalNotice[];
  onClose: () => void;
}

export default function AdminStaffPreview({ userId, name, notices, onClose }: Props) {
  const { user } = useAuth();
  const { isAdmin } = useUserRole();
  const master = isMasterAdmin(user?.id) && isAdmin;
  const [authorizedRecipient, setAuthorizedRecipient] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!master) return;
    let cancelled = false;
    void supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data?.length) setFailed(true);
      else setAuthorizedRecipient(userId);
    });
    return () => { cancelled = true; };
  }, [master, userId]);

  useEffect(() => {
    if (!master || authorizedRecipient !== userId) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    notices.forEach((notice) => showInternalNotice(notice, () => {}, true));
    return () => {
      document.body.style.overflow = originalOverflow;
      notices.forEach((notice) => toast.dismiss(`internal-notice-preview-${notice.id}`));
    };
  }, [master, authorizedRecipient, userId, notices]);

  if (!master) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Painel de ${name}`} className="fixed inset-0 z-[150] overflow-y-auto bg-background">
      <header className="fixed inset-x-0 top-0 z-[100] h-12 border-b border-border bg-background flex items-center justify-between gap-2 px-3 sm:px-6">
        <p className="text-sm font-semibold truncate min-w-0">Visão de {name} <span className="text-muted-foreground font-normal">· Somente leitura</span></p>
        <div className="flex items-center gap-1 shrink-0">
          <Button variant="ghost" size="icon" title="Reproduzir avisos" aria-label="Reproduzir avisos no painel" disabled={!notices.length} onClick={() => notices.forEach((notice) => showInternalNotice(notice, () => {}, true))}><Eye className="w-4 h-4" /></Button>
          <Button variant="ghost" size="icon" title="Voltar ao meu painel" aria-label="Voltar ao meu painel" onClick={onClose}><X className="w-5 h-5" /></Button>
        </div>
      </header>
      {failed ? <p role="alert" className="pt-20 px-6 text-destructive">Não foi possível confirmar o acesso desta administradora.</p>
        : authorizedRecipient !== userId ? <p role="status" className="pt-20 px-6 text-muted-foreground">Carregando painel…</p>
        : <AdminPreviewProvider userId={userId}><Suspense fallback={<p role="status" className="pt-20 px-6">Carregando painel…</p>}><Admin previewMode /></Suspense></AdminPreviewProvider>}
    </div>, document.body,
  );
}