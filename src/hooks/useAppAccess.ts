import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

export interface AppAccessStatus {
  enabled: boolean;
  can_manage: boolean;
  invoice_notice_enabled: boolean;
}

export const useAppAccess = () => {
  const { user, loading } = useAuth();
  const client = useQueryClient();
  const queryKey = ["app-access", user?.id ?? "public"];
  const query = useQuery({
    queryKey,
    enabled: !loading,
    queryFn: async (): Promise<AppAccessStatus> => {
      const { data, error } = await supabase.rpc("get_app_access_status");
      if (error) throw error;
      if (!data || typeof data !== "object" || Array.isArray(data) ||
        typeof data.enabled !== "boolean" || typeof data.can_manage !== "boolean") {
        throw new Error("Não foi possível verificar o acesso ao app.");
      }
      return { enabled: data.enabled, can_manage: data.can_manage, invoice_notice_enabled: data.invoice_notice_enabled === true };
    },
    staleTime: 0,
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: "always",
    retry: 1,
  });

  const setEnabled = async (enabled: boolean) => {
    const { error } = await supabase.rpc("set_app_access_enabled", { p_enabled: enabled });
    if (error) throw error;
    await client.invalidateQueries({ queryKey: ["app-access"] });
  };

  const setInvoiceNotice = async (enabled: boolean) => {
    const { error } = await supabase.rpc("set_app_invoice_notice", { p_enabled: enabled });
    if (error) throw error;
    await client.invalidateQueries({ queryKey: ["app-access"] });
  };

  return { ...query, authLoading: loading, setEnabled, setInvoiceNotice };
};