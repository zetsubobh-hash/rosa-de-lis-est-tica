import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminEvolutionConversations from "./AdminEvolutionConversations";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
afterEach(() => { cleanup(); invoke.mockReset(); vi.restoreAllMocks(); });

describe("Reprodução do áudio da conversa", () => {
  it("solicita versão compatível ao abrir em navegador sem suporte ao áudio original", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("");
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const jid = "contact@lid";
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action === "chats") return { data: { chats: [{ jid, name: "Áudio compatível", phone: "5511999999999", last: null }], pages: 1, total: 1, instance: "Rosa de Lis", instanceKey: "source" } };
      if (body.action === "messages") return { data: { messages: [{ id: "original-id", kind: "audio", timestamp: 100 }], hasMore: false } };
      if (body.action === "media") return { data: { available: true, mime: "audio/mp4", base64: "SUQzBA==" } };
      throw new Error("Unexpected action");
    });
    render(<AdminEvolutionConversations />);
    fireEvent.click(await screen.findByRole("button", { name: /Áudio compatível/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Ouvir áudio" }));
    expect(await screen.findByLabelText("Áudio da conversa")).toHaveAttribute("src", "data:audio/mp4;base64,SUQzBA==");
    expect(invoke).toHaveBeenCalledWith("evolution-conversations", { body: { action: "media", instance: "source", jid, id: "original-id", convert: true } });
  });
  it("carrega apenas por clique, tenta reproduzir e permite recuperar falha do navegador sem alterar mensagens", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("probably");
    const instance = "https://evolution.example.com|Rosa de Lis";
    const jid = "5511999999999@s.whatsapp.net";
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action === "chats") return { data: { chats: [{ jid, name: "Contato áudio", phone: "5511999999999", last: null }], pages: 1, total: 1, instance: "Rosa de Lis", instanceKey: instance } };
      if (body.action === "messages") return { data: { messages: [{ id: "voice", kind: "audio", seconds: 23, timestamp: 100 }], hasMore: false } };
      if (body.action === "media") return { data: { available: true, mime: "audio/ogg", base64: "T2dnUw==" } };
      throw new Error("Unexpected action");
    });
    render(<AdminEvolutionConversations />);
    fireEvent.click(await screen.findByRole("button", { name: /Contato áudio/ }));
    const listen = await screen.findByRole("button", { name: "Ouvir áudio · 23s" });
    expect(invoke.mock.calls.some(([, { body }]) => body.action === "media")).toBe(false);
    fireEvent.click(listen);
    const audio = await screen.findByLabelText("Áudio da conversa");
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    expect(invoke).toHaveBeenCalledWith("evolution-conversations", { body: { action: "media", instance, jid, id: "voice" } });
    fireEvent.error(audio);
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(invoke.mock.calls.filter(([, { body }]) => body.action === "media")).toHaveLength(2));
    expect(invoke.mock.calls.filter(([, { body }]) => body.action === "media")[1][1].body.convert).toBe(true);
    expect(invoke.mock.calls.some(([, { body }]) => ["sync", "delete_message"].includes(body.action))).toBe(false);
  });
});