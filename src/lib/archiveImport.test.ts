import { describe, expect, it, vi } from "vitest";
import { archiveSourceKey, importArchivePages, isArchiveServiceRequest } from "../../supabase/functions/_shared/archiveImport";
describe("Importação automática das instâncias", () => {
  it("percorre todas as páginas até o fim, inclusive além de mil mensagens", async () => {
    const read = vi.fn(async (page: number) => ({ saved: 200, nextPage: page + 1, hasMore: page < 7 }));
    const save = vi.fn(async () => {});
    await importArchivePages(1, read, save, () => true);
    expect(read.mock.calls.map(([page]) => page)).toEqual([1,2,3,4,5,6,7]);
    expect(save).toHaveBeenLastCalledWith(8, 200, true);
  });
  it("retoma da página salva sem reiniciar o histórico", async () => {
    const read = vi.fn(async (page: number) => ({ saved: 12, nextPage: page + 1, hasMore: false }));
    await importArchivePages(8, read, async () => {}, () => true);
    expect(read).toHaveBeenCalledWith(8);
    expect(read).not.toHaveBeenCalledWith(1);
  });
  it("mantém checkpoint anterior quando uma página falha", async () => {
    const read = vi.fn(async (page: number) => { if (page === 2) throw new Error("offline"); return { saved: 200, nextPage: 2, hasMore: true }; });
    const save = vi.fn(async () => {});
    await expect(importArchivePages(1, read, save, () => true)).rejects.toThrow("offline");
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(2, 200, false);
  });
  it("limita o trabalho por execução para permitir retomada sem depender do navegador", async () => {
    const budget = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    const read = vi.fn(async () => ({ saved: 200, nextPage: 2, hasMore: true }));
    await importArchivePages(1, read, async () => {}, budget);
    expect(read).toHaveBeenCalledTimes(1);
  });
  it("separa instâncias por servidor e nome sem renomear a origem", () => {
    expect(archiveSourceKey("https://provider.test/", "Rosa de Lis")).toBe("https://provider.test|Rosa de Lis");
    expect(archiveSourceKey("https://provider.test", "Outra")).not.toBe(archiveSourceKey("https://provider.test", "Rosa de Lis"));
  });
  it("credencial de serviço permite apenas sincronização, nunca leitura ou exclusão", () => {
    expect(isArchiveServiceRequest("test-service", "test-service", "sync")).toBe(true);
    for (const action of ["chats", "messages", "media", "delete_message"]) expect(isArchiveServiceRequest("test-service", "test-service", action)).toBe(false);
    expect(isArchiveServiceRequest("user-token", "test-service", "sync")).toBe(false);
    expect(isArchiveServiceRequest("", "", "sync")).toBe(false);
  });
});