import { createContext, useContext, useEffect, useLayoutEffect, useState, useRef, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { beginAdminPreview } from "@/lib/adminPreview";
import { isMasterAdmin } from "@/lib/internalNotices";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

// Visual identity only: credentials and server permissions are never impersonated.
export const AdminPreviewProvider = ({ userId, children }: { userId: string; children: ReactNode }) => {
  const actualAuth = useAuth();
  const allowed = isMasterAdmin(actualAuth.user?.id);
  useLayoutEffect(() => {
    if (allowed) return beginAdminPreview();
  }, [allowed]);
  if (!allowed) return null;
  const previewUser: User = { id: userId, app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: "" };
  return <AuthContext.Provider value={{ user: previewUser, session: null, loading: false, signOut: async () => {} }}>{children}</AuthContext.Provider>;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const initialLoadDone = useRef(false);

  useEffect(() => {
    const updateLastSeen = (userId: string) => {
      supabase.from("profiles").update({ last_seen: new Date().toISOString() }).eq("user_id", userId).then();
    };

    // Set up listener FIRST (before getSession)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        // Only set loading false from listener if initial load is already done
        if (initialLoadDone.current) {
          setLoading(false);
        }
        if (newSession?.user) {
          setTimeout(() => updateLastSeen(newSession.user.id), 0);
        }
      }
    );

    // Initial session fetch — controls loading state
    supabase.auth.getSession().then(({ data: { session: initSession } }) => {
      setSession(initSession);
      if (initSession?.user) updateLastSeen(initSession.user.id);
      initialLoadDone.current = true;
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    try {
      const { logAudit } = await import("@/lib/auditLog");
      await logAudit({ action: "logout" });
    } catch {}
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
