import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import EvolutionAudios from "./EvolutionAudios";
const decode = vi.hoisted(() => vi.fn());
vi.mock("@/lib/playableAudio", () => ({ canDecodeAudio: decode }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("percorre todas as páginas somente por clique, exclui indisponíveis e abre a conversa original", async () => {
  const chat = { jid: "contact@lid", name: "Contato", phone: null, unread: 0, last: null };
  const entries = ["unavailable", "broken", "playable"].map(id => ({ chat, message: { id, kind: "audio" as const, fromMe: false, timestamp: 100, sender: "", seconds: 1, text: "" } }));
  const request = vi.fn(async (body: any) => {
    if (body.action === "verified_audios") return { results: [], pages: 1 };
    if (body.action === "confirm_audio") return { saved: true, id: body.id };
    if (body.action === "audios") return { results: body.page === 1 ? entries.slice(0, 2) : entries.slice(2), pages: 2, total: 3 };
    return { available: body.id !== "unavailable", mime: "audio/wav", base64: body.id };
  });
  decode.mockImplementation(async media => media.available && media.base64 === "playable");
  const open = vi.fn();
  render(<EvolutionAudios active instance="source" request={request as any} onOpenConversation={open} renderPlayer={({ message }) => <span>{message.id}</span>} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Verificar áudios" })).not.toBeDisabled());
  expect(request.mock.calls.some(([body]) => body.action === "audios")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Verificar áudios" }));
  await screen.findByText("playable");
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("3/3 verificados · 2 indisponíveis · Verificação concluída"));
  expect(screen.queryByText("broken")).not.toBeInTheDocument();
  expect(request).toHaveBeenCalledWith({ action: "audios", instance: "source", page: 2 });
  expect(request.mock.calls.every(([body]) => body.instance === "source")).toBe(true);
  expect(request.mock.calls.some(([body]) => ["sync", "delete_message"].includes(body.action))).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Ir para conversa" }));
  expect(open).toHaveBeenCalledWith(chat);
});

it("mostra os 45 áudios já confirmados enquanto verifica a página 7 e continua até a página 8", async () => {
  const chat = { jid: "contact@lid", name: "Contato", phone: null, unread: 0, last: null };
  const entries = Array.from({ length: 45 }, (_, index) => ({ chat, message: { id: `audio-${index + 1}`, kind: "audio" as const, fromMe: false, timestamp: 100 - index, sender: "", seconds: 1, text: "" } }));
  let resume: ((value: unknown) => void) | undefined;
  const request = vi.fn(async (body: any) => {
    if (body.action === "verified_audios") return { results: [], pages: 1 };
    if (body.action === "confirm_audio") return { saved: true, id: body.id };
    if (body.action === "audios") {
      if (body.page === 7) return new Promise(resolve => { resume = resolve; });
      return { results: body.page === 1 ? entries : [], pages: 8, total: 45 };
    }
    return { available: true, mime: "audio/wav", base64: body.id };
  });
  decode.mockResolvedValue(true);
  render(<EvolutionAudios active instance="source" request={request as any} onOpenConversation={vi.fn()} renderPlayer={({ message }) => <span>{message.id}</span>} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Verificar áudios" })).not.toBeDisabled());
  fireEvent.click(screen.getByRole("button", { name: "Verificar áudios" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Verificando página 7/8"));
  expect(screen.getByText("Áudios disponíveis · 45")).toBeInTheDocument();
  expect(screen.getByText("audio-1")).toBeInTheDocument();
  for (let index = 0; index < 4; index++) fireEvent.click(screen.getAllByRole("button", { name: "Próxima" })[0]);
  expect(screen.getByText("audio-45")).toBeInTheDocument();
  resume?.({ results: [], pages: 8, total: 45 });
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Verificação concluída"));
  expect(request).toHaveBeenCalledWith({ action: "audios", instance: "source", page: 8 });
  expect(screen.getByText("audio-45")).toBeInTheDocument();
});

it("não solicita conversão de um arquivo que o Evolution informou estar indisponível", async () => {
  const chat = { jid: "contact@lid", name: "Contato", phone: null, unread: 0, last: null };
  const request = vi.fn(async (body: any) => body.action === "verified_audios" ? { results: [], pages: 1 } : body.action === "audios" ? { results: [{ chat, message: { id: "missing", kind: "audio", timestamp: 100 } }], pages: 1, total: 1 } : { available: false });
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
    if (body.action === "audios") return { results: [entry], pages: 1, total: 1 };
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
  expect(request.mock.calls.map(([body]) => body.action)).toEqual(["verified_audios"]);
});