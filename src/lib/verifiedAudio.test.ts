import { expect, it, vi } from "vitest";
import { confirmVerifiedAudio, listVerifiedAudio } from "../../supabase/functions/evolution-conversations/verifiedAudio";
import { mediaObjectPath } from "../../supabase/functions/evolution-conversations/mediaPersistence";

function fixture() {
  const owned: any = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: { content: { kind: "audio" } } }) };
  for (const key of ["select", "eq", "is"]) owned[key].mockReturnValue(owned);
  const saved: any = { upsert: vi.fn(), select: vi.fn(), single: vi.fn().mockResolvedValue({ data: { message_id: "id" } }) };
  saved.upsert.mockReturnValue(saved); saved.select.mockReturnValue(saved);
  const db = { from: vi.fn((table) => table === "evolution_message_archive" ? owned : saved) };
  const download = vi.fn().mockResolvedValue({ data: { size: 16, type: "audio/wav", arrayBuffer: async () => new TextEncoder().encode("RIFF0000WAVEfmt ").buffer } });
  const storage = { from: vi.fn().mockReturnValue({ download }) };
  return { db, owned, saved, download, storage };
}
it("confirma somente arquivo armazenado da mensagem e instância verificadas sem alterar o original", async () => {
  const f = fixture();
  expect(await confirmVerifiedAudio(f.db, f.storage, "instance", "contact@lid", "id", false)).toEqual({ saved: true, id: "id" });
  expect(f.download).toHaveBeenCalledWith(await mediaObjectPath("instance", "contact@lid", "id"));
  expect(f.owned.eq.mock.calls).toEqual([["instance", "instance"], ["jid", "contact@lid"], ["message_id", "id"]]);
  expect(f.saved.upsert).toHaveBeenCalledWith(expect.objectContaining({ instance: "instance", jid: "contact@lid", message_id: "id", converted: false }), { onConflict: "instance,jid,message_id" });
});
it("não registra como salvo um arquivo ausente no armazenamento", async () => {
  const f = fixture(); f.download.mockResolvedValue({ data: null });
  await expect(confirmVerifiedAudio(f.db, f.storage, "instance", "contact@lid", "id", false)).rejects.toThrow("permanentemente");
  expect(f.saved.upsert).not.toHaveBeenCalled();
});
it("lista os salvos por instância, excluindo mensagens apagadas e sem limite de mil registros", async () => {
  const q: any = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), order: vi.fn(), range: vi.fn().mockResolvedValue({ data: [], count: 1205 }) };
  for (const key of ["select", "eq", "is", "order"]) q[key].mockReturnValue(q);
  const result = await listVerifiedAudio({ from: () => q }, "source", 12);
  expect(q.eq).toHaveBeenCalledWith("instance", "source");
  expect(q.is).toHaveBeenCalledWith("evolution_message_archive.deleted_at", null);
  expect(q.range).toHaveBeenCalledWith(1100, 1199);
  expect(result.pages).toBe(13);
});