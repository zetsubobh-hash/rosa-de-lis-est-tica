import { useState, type ReactNode, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { LockKeyhole, LogIn, RefreshCw } from "lucide-react";
import { useAppAccess } from "@/hooks/useAppAccess";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { SUPABASE_URL } from "@/lib/supabaseUrl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AppAccessGate({ children }: { children: ReactNode }) {
  const { data, isPending, isError, authLoading, refetch } = useAppAccess();
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [loginOpen, setLoginOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const result = await response.json();
      if (!response.ok || !result.access_token || !result.refresh_token) {
        throw new Error("Nome ou senha incorretos.");
      }
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: result.access_token, refresh_token: result.refresh_token,
      });
      if (sessionError) throw new Error("Não foi possível entrar. Tente novamente.");
      setPassword("");
      setLoginOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  };

  const isStaffPanel = /^\/(admin|parceiro)(\/|$)/.test(location.pathname);
  if (!isStaffPanel) return <>{children}</>;

  if (authLoading || isPending) return (
    <div className="min-h-screen grid place-items-center bg-background" role="status" aria-label="Verificando acesso">
      <RefreshCw className="h-6 w-6 animate-spin text-primary motion-reduce:animate-none" />
    </div>
  );

  if (!isError && data?.enabled) return <>{children}</>;
  if (!isError && data?.can_manage) return <>{children}</>;

  return (
    <main className="min-h-screen bg-background flex items-center justify-center px-6 py-12">
      <div className="max-w-sm w-full text-center space-y-6">
        <LockKeyhole className="w-12 h-12 text-primary mx-auto" />
        <h1 className="font-display text-3xl text-foreground">Rosa de Lis Estética</h1>
        <div className="space-y-2">
          <h2 className="font-body text-lg font-semibold text-foreground">
            {isError ? "Não foi possível verificar o acesso" : "Acesso ao painel suspenso"}
          </h2>
          <p className="font-body text-sm text-muted-foreground">
            {isError ? "Confira sua conexão e tente novamente." : "O acesso da equipe está suspenso. O site e os atendimentos dos clientes continuam disponíveis."}
          </p>
        </div>
        {!isError && data?.invoice_notice_enabled && (
          <div role="alert" className="border-l-4 border-destructive bg-muted p-4 text-left space-y-1">
            <p className="font-body font-semibold text-destructive">Fatura pendente</p>
            <p className="font-body text-sm text-foreground">Para continuar usando o app, é necessário pagar a fatura pendente.</p>
          </div>
        )}
        {isError && <Button variant="outline" onClick={() => refetch()} className="gap-2"><RefreshCw className="h-4 w-4" />Tentar novamente</Button>}
        {user ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Somente Walliston master pode acessar durante a suspensão.</p>
            <Button variant="outline" onClick={() => signOut()}>Sair da conta</Button>
          </div>
        ) : loginOpen ? (
          <form onSubmit={login} className="space-y-4 text-left">
            <div className="space-y-2"><Label htmlFor="master-name">Nome completo</Label><Input id="master-name" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required /></div>
            <div className="space-y-2"><Label htmlFor="master-password">Senha</Label><Input id="master-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full gap-2"><LogIn className="h-4 w-4" />{busy ? "Entrando…" : "Entrar como master"}</Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => { setLoginOpen(false); setPassword(""); }}>Cancelar</Button>
          </form>
        ) : <Button variant="outline" onClick={() => setLoginOpen(true)} className="gap-2"><LogIn className="h-4 w-4" />Acesso do master</Button>}
      </div>
    </main>
  );
}