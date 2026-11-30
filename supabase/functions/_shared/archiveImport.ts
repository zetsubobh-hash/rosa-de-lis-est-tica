export function isArchiveServiceRequest(verifiedCron: boolean, action: string): boolean {
  return verifiedCron && action === "sync";
}
export function archiveSourceKey(base: string, name: string): string {
  return `${base.replace(/\/+$/, "")}|${name}`;
}
export function kickArchiveImport(db: { rpc: (fn: string, body: Record<string, unknown>) => PromiseLike<unknown> }, instance: string): void {
  const task = Promise.resolve(db.rpc("request_evolution_archive_import", { p_instance: instance }))
    .catch(() => { console.warn("Archive import wake-up unavailable; scheduled retry remains enabled"); });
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