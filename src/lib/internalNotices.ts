import { toast } from "sonner";

export const MASTER_ADMIN_ID = "4649913b-f48b-470e-b407-251803756157";
export const NOTICE_TITLE_MAX = 120;
export const NOTICE_MESSAGE_MAX = 2000;

export type NoticeFrequency = "once" | "every_login";

export interface InternalNotice {
  id: string;
  recipient_user_id: string;
  title: string;
  message: string;
  is_active: boolean;
  frequency: NoticeFrequency;
  created_at: string;
  updated_at: string;
}

export interface InternalNoticeInput {
  recipient_user_id: string;
  title: string;
  message: string;
  frequency: NoticeFrequency;
  is_active: boolean;
}

export function isMasterAdmin(userId?: string | null): boolean {
  return userId === MASTER_ADMIN_ID;
}

export function validateNoticeInput(input: InternalNoticeInput):
  | { ok: true; value: InternalNoticeInput }
  | { ok: false; error: string } {
  const recipient_user_id = input.recipient_user_id.trim();
  const title = input.title.trim();
  const message = input.message.trim();

  if (!recipient_user_id) return { ok: false, error: "Selecione um destinatário." };
  if (!title) return { ok: false, error: "Informe o título do aviso." };
  if (title.length > NOTICE_TITLE_MAX) return { ok: false, error: `O título deve ter no máximo ${NOTICE_TITLE_MAX} caracteres.` };
  if (!message) return { ok: false, error: "Informe o conteúdo da mensagem." };
  if (message.length > NOTICE_MESSAGE_MAX) return { ok: false, error: `A mensagem deve ter no máximo ${NOTICE_MESSAGE_MAX} caracteres.` };
  if (input.frequency !== "once" && input.frequency !== "every_login") {
    return { ok: false, error: "Selecione uma frequência válida." };
  }

  return {
    ok: true,
    value: { recipient_user_id, title, message, frequency: input.frequency, is_active: Boolean(input.is_active) },
  };
}

export function filterPendingNotices(
  notices: InternalNotice[],
  readNoticeIds: ReadonlySet<string>,
  sessionShownIds: ReadonlySet<string>,
): InternalNotice[] {
  return notices.filter((notice) => {
    if (!notice.is_active) return false;
    if (sessionShownIds.has(notice.id)) return false;
    if (notice.frequency === "once" && readNoticeIds.has(notice.id)) return false;
    return true;
  });
}

const sessionKey = (userId: string) => `internal_notices_shown:${userId}`;

// A preview models a new login, without consuming the recipient's session or reads.
export function getNoticePreview(
  viewerId: string | undefined,
  recipientId: string,
  notices: InternalNotice[],
  readNoticeIds: ReadonlySet<string>,
): InternalNotice[] {
  if (!isMasterAdmin(viewerId) || !recipientId) return [];
  const recipientNotices = notices
    .filter((notice) => notice.recipient_user_id === recipientId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  return filterPendingNotices(recipientNotices, readNoticeIds, new Set());
}

export function showInternalNotice(notice: InternalNotice, acknowledge: () => void, preview = false) {
  return toast(notice.title, {
    id: `${preview ? "internal-notice-preview" : "internal-notice"}-${notice.id}`,
    description: notice.message,
    duration: Infinity,
    closeButton: true,
    action: { label: "Ciente", onClick: acknowledge },
    onDismiss: acknowledge,
  });
}

export function getSessionShownIds(userId: string): Set<string> {
  try {
    const raw = sessionStorage.getItem(sessionKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

export function markSessionShown(userId: string, noticeId: string): void {
  try {
    const next = getSessionShownIds(userId);
    next.add(noticeId);
    sessionStorage.setItem(sessionKey(userId), JSON.stringify([...next]));
  } catch { /* ignore storage errors */ }
}

export function clearSessionShown(userId: string): void {
  try {
    sessionStorage.removeItem(sessionKey(userId));
  } catch { /* ignore storage errors */ }
}