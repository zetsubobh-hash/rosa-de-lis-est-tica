import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import EvolutionAudios from "./EvolutionAudios";
const decode = vi.hoisted(() => vi.fn());
vi.mock("@/lib/playableAudio", () => ({ canDecodeAudio: decode }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function backend(entries: any[], saved: any[] = [], options: { fail?: string[]; temporary?: string[]; batch?: number } = {}) {
  const verified = new Set(saved.map(entry => entry.message.id));
  const unavailable = new Set<string>();
  const batch = options.batch ?? 24;
  return vi.fn(async (body: any) => {
    if (body.action === "verified_audios") return { results: saved, pages: 1 };
    if (body.action === "audio_scan_status") return { total: entries.length + saved.length, verified: verified.size, unavailable: unavailable.size };
    if (body.action === "confirm_audio") { verified.add(body.id); return { saved: true, id: body.id }; }
    if (body.action === "mark_audio_unavailable") { unavailable.add(body.id); return { saved: true, id: body.id }; }
    if (body.action === "audios") {
      const pending = entries.filter(entry => !verified.has(entry.message.id) && !unavailable.has(entry.message.id));
      const start = body.cursor ? pending.findIndex(entry => entry.message.id === body.cursor.id) + 1 : 0;
      const results = pending.slice(start, start + batch);
      const last = results[results.length - 1];
      return { results, next: results.length === batch && last ? { ts: last.message.timestamp, jid: last.chat.jid, id: last.message.id } : null };
    }
    if (options.fail?.includes(body.id)) throw new Error("timeout");
    if (options.temporary?.includes(body.id)) return { available: false, temporary: true, error: "demorou" };
    if (body.id === "unavailable") return { available: false, temporary: false, error: "A mídia original não está mais disponível" };
    return { available: true, mime: "audio/wav", base64: body.id };
  });
}
const chat = { jid: "contact@lid", name: "Contato", phone: null, unread: 0, last: null };
const audio = (id: string, timestamp = 100) => ({ chat, message: { id, kind: "audio" as const, fromMe: false, timestamp, sender: "", seconds: 1, text: "" } });

it("verifica somente por clique, registra indisponíveis e abre a conversa original", async () => {
  const request = backend(["unavailable", "broken", "playable"].map(id => audio(id)), [], { batch: 2 });
  decode.mockImplementation(async media => media.available && media.base64 === "playable");
  const open = vi.fn();
  render(<EvolutionAudios active instance="source" request={request as any} onOpenConversation={open} renderPlayer={({ message }) => <span>{message.id}</span>} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Verificar áudios" })).not.toBeDisabled());
  expect(request.mock.calls.some(([body]) => body.action === "audios")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Verificar áudios" }));
  await screen.findByText("playable");
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("3/3 verificados · 1 disponíveis · 2 indisponíveis · Verificação concluída"));
  expect(request).toHaveBeenCalledWith({ action: "mark_audio_unavailable", instance: "source", jid: "contact@lid", id: "broken" });
  expect(request).toHaveBeenCalledWith({ action: "mark_audio_unavailable", instance: "source", jid: "contact@lid", id: "unavailable" });
  expect(request).toHaveBeenCalledWith({ action: "audios", instance: "source", cursor: { ts: 100, jid: "contact@lid", id: "broken" } });
  expect(screen.queryByText("broken")).not.toBeInTheDocument();
  expect(request.mock.calls.some(([body]) => ["sync", "delete_message"].includes(body.action))).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Ir para conversa" }));
  expect(open).toHaveBeenCalledWith(chat);
});

it("depois dos 65 salvos continua verificando e mostra áudios além da página 7", async () => {
  const saved = Array.from({ length: 65 }, (_, i) => audio(`saved-${i + 1}`, 1000 - i));
  const pending = Array.from({ length: 30 }, (_, i) => audio(`new-${i + 1}`, 900 - i));
  const request = backend(pending, saved);
  decode.mockResolvedValue(true);
  render(<EvolutionAudios active instance="source" request={request as any} onOpenConversation={vi.fn()} renderPlayer={({ message }) => <span>{message.id}</span>} />);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("65/95 verificados"));
  fireEvent.click(screen.getByRole("button", { name: "Continuar verificação" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("95/95 verificados · 95 disponíveis · 0 indisponíveis · Verificação concluída"));
  for (let i = 0; i < 9; i++) fireEvent.click(screen.getAllByRole("button", { name: "Próxima" })[0]);
  expect(screen.getAllByText("Áudios · 10/10")[0]).toBeInTheDocument();
  expect(screen.getByText("new-30")).toBeInTheDocument();
  expect(request.mock.calls.filter(([body]) => body.action === "media").map(([body]) => body.id).some(id => String(id).startsWith("saved-"))).toBe(false);
});

it("não marca como indisponível um áudio que apenas demorou a responder", async () => {
  const request = backend([audio("slow"), audio("busy"), audio("ok")], [], { fail: ["slow"], temporary: ["busy"] });
  decode.mockResolvedValue(true);
  render(<EvolutionAudios active instance="source" request={request as any} onOpenConversation={vi.fn()} renderPlayer={({ message }) => <span>{message.id}</span>} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Verificar áudios" })).not.toBeDisabled());
  fireEvent.click(screen.getByRole("button", { name: "Verificar áudios" }));
  await screen.findByText(/2 áudios não responderam a tempo/);
  expect(request.mock.calls.some(([body]) => body.action === "mark_audio_unavailable")).toBe(false);
  expect(screen.getByRole("button", { name: "Continuar verificação" })).not.toBeDisabled();
});

it("não solicita conversão de um arquivo que o Evolution informou estar indisponível", async () => {
  const request = vi.fn(async (body: any) => body.action === "verified_audios" ? { results: [], pages: 1 } : body.action === "audio_scan_status" ? { total: 1, verified: 0, unavailable: 0 } : body.action === "mark_audio_unavailable" ? { saved: true } : body.action === "audios" ? { results: [{ chat, message: { id: "missing", kind: "audio", timestamp: 100 } }], next: null } : { available: false });
  decode.mockResolvedValue(false);
  render(<EvolutionAudios active instance="source" request={request as any} onOpenConversation={vi.fn()} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Verificar áudios" })).not.toBeDisabled());
  fireEvent.click(screen.getByRole("button", { name: "Verificar áudios" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Verificação concluída"));
  expect(request.mock.calls.filter(([body]) => body.action === "media")).toHaveLength(1);
});

it("salva a confirmação e recupera a lista após reabrir sem verificar os arquivos de novo", async () => {
  const entry = { chat: { jid: "contact@lid", name: "Contato", phone: null, unread: 0, last: null }, message: { id: "saved", kind: "audio" as const, timestamp: 100, seconds: 1, fromMe: false, sender: "", text: "" } };
  let persisted = false;
  const request = vi.fn(async (body: any) => {
    if (body.action === "verified_audios") return { results: persisted ? [entry] : [], pages: 1 };
    if (body.action === "audios") return { results: [entry], next: null };
    if (body.action === "audio_scan_status") return { total: 1, verified: persisted ? 1 : 0, unavailable: 0 };
    if (body.action === "confirm_audio") { persisted = true; return { saved: true, id: "saved" }; }
    return { available: true, mime: "audio/wav", base64: "UklGRg==" };
  });
  decode.mockResolvedValue(true);
  const props = { active: true, instance: "source", request: request as any, onOpenConversation: vi.fn(), renderPlayer: ({ message }: any) => <span>{message.id}</span> };
  const first = render(<EvolutionAudios {...props} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Verificar áudios" })).not.toBeDisabled());
  fireEvent.click(screen.getByRole("button", { name: "Verificar áudios" }));
  await screen.findByText("saved");
  expect(request).toHaveBeenCalledWith({ action: "confirm_audio", instance: "source", jid: "contact@lid", id: "saved", convert: false });
  first.unmount(); request.mockClear();
  render(<EvolutionAudios {...props} />);
  await screen.findByText("saved");
  expect(request.mock.calls.map(([body]) => body.action)).toEqual(["verified_audios", "audio_scan_status"]);
});