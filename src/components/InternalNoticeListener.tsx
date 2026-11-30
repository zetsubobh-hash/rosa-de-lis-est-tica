import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  clearSessionShown,
  filterPendingNotices,
  getSessionShownIds,
  markSessionShown,
  type InternalNotice,
} from "@/lib/internalNotices";

export default function InternalNoticeListener() {
  const { user, loading } = useAuth();
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      if (lastUserId.current) {
        clearSessionShown(lastUserId.current);
        lastUserId.current = null;
      }
      return;
    }

    if (lastUserId.current && lastUserId.current !== user.id) {
      clearSessionShown(lastUserId.current);
    }
    lastUserId.current = user.id;

    let cancelled = false;

    const loadNotices = async () => {
      const [{ data: noticesData, error: noticesError }, { data: readsData, error: readsError }] = await Promise.all([
        supabase
          .from("internal_notices")
          .select("id, recipient_user_id, title, message, is_active, frequency, created_at, updated_at")
          .eq("recipient_user_id", user.id)
          .eq("is_active", true)
          .order("created_at", { ascending: true }),
        supabase
          .from("internal_notice_reads")
          .select("notice_id")
          .eq("user_id", user.id),
      ]);

      if (cancelled || noticesError || readsError || !noticesData?.length) return;

      const readIds = new Set((readsData || []).map((row) => row.notice_id));
      const shownIds = getSessionShownIds(user.id);
      const pending = filterPendingNotices(noticesData as InternalNotice[], readIds, shownIds);

      for (const notice of pending) {
        markSessionShown(user.id, notice.id);
        let acknowledged = false;
        const acknowledge = () => {
          if (acknowledged || notice.frequency !== "once") return;
          acknowledged = true;
          void supabase
            .from("internal_notice_reads")
            .insert({ notice_id: notice.id, user_id: user.id })
            .then(() => {});
        };

        toast(notice.title, {
          id: `internal-notice-${notice.id}`,
          description: notice.message,
          duration: Infinity,
          action: {
            label: "Ciente",
            onClick: acknowledge,
          },
          onDismiss: acknowledge,
        });
      }
    };

    void loadNotices();

    return () => {
      cancelled = true;
    };
  }, [user, loading]);

  return null;
}