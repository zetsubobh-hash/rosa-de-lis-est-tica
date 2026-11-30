export function isArchiveServiceRequest(token: string, serviceKey: string, action: string): boolean {
  return Boolean(serviceKey) && token === serviceKey && action === "sync";
}
export function archiveSourceKey(base: string, name: string): string {
  return `${base.replace(/\/+$/, "")}|${name}`;
}
export function kickArchiveImport(url: string, serviceKey: string, instance: string): void {
  const task = fetch(`${url}/functions/v1/evolution-archive-worker`, {
    method: "POST", headers: { Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ instance }), signal: AbortSignal.timeout(10000),
  }).then(async response => { await response.body?.cancel(); }).catch(() => { console.warn("Archive import wake-up unavailable; scheduled retry remains enabled"); });
  const runtime = (globalThis as unknown as { EdgeRuntime?: { waitUntil: (task: Promise<unknown>) => void } }).EdgeRuntime;
  runtime?.waitUntil(task);
}
export async function importArchivePages(
  firstPage: number,
  readPage: (page: number) => Promise<{ saved: number; hasMore: boolean; nextPage: number }>,
  checkpoint: (page: number, saved: number, complete: boolean) => Promise<void>,
  timeLeft: () => boolean,
): Promise<void> {
  let page = firstPage;
  while (timeLeft()) {
    const result = await readPage(page);
    if (!Number.isInteger(result.nextPage) || result.nextPage <= page || !Number.isFinite(result.saved) || result.saved < 0) throw new Error("Invalid archive progress");
    await checkpoint(result.nextPage, result.saved, !result.hasMore);
    if (!result.hasMore) return;
    page = result.nextPage;
  }
}