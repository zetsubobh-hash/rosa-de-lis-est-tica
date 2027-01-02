import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminEvolutionConversations from "./AdminEvolutionConversations";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
afterEach(() => { cleanup(); invoke.mockReset(); });

describe("Arquivos indisponíveis nas conversas", () => {
  it("exige confirmação manual e exclui só a mensagem escolhida na instância Rosa de Lis", async () => {
    const instanceKey = "https://evolution.example.com|Rosa de Lis";
    let deleted = false;
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action === "chats") return { data: { chats: [{ jid: "5531995882521@s.whatsapp.net", name: "Cliente Rosa", phone: "5531995882521", last: null }], pages: 1, total: 1, instance: "Rosa de Lis", instanceKey, instances: [{ key: instanceKey, name: "Rosa de Lis", connected: true }] } };
      if (body.action === "messages") return { data: { messages: deleted ? [] : [{ id: "chosen", kind: "text", text: "Mensagem escolhida", timestamp: 100 }], total: deleted ? 0 : 1, hasMore: false } };
      if (body.action === "delete_message") { deleted = true; return { data: { deleted: true, id: "chosen" } }; }
      throw new Error("Unexpected action");
    });
    render(<AdminEvolutionConversations />);
    fireEvent.click(await screen.findByRole("button", { name: /Cliente Rosa/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir mensagem chosen" }));
    expect(invoke.mock.calls.some(([, { body }]) => body.action === "delete_message")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(invoke.mock.calls.some(([, { body }]) => body.action === "delete_message")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Excluir mensagem chosen" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir mensagem" }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith("evolution-conversations", { body: { action: "delete_message", instance: instanceKey, jid: "5531995882521@s.whatsapp.net", id: "chosen", confirm: true } }));
    await waitFor(() => expect(screen.queryByText("Mensagem escolhida")).not.toBeInTheDocument());
  });
  it("mantém mensagem visível quando o serviço não confirma a exclusão", async () => {
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action === "chats") return { data: { chats: [{ jid: "5531995882521@s.whatsapp.net", name: "Cliente Rosa", phone: "5531995882521", last: null }], pages: 1, total: 1, instance: "Rosa de Lis", instanceKey: "saved-instance" } };
      if (body.action === "messages") return { data: { messages: [{ id: "chosen", kind: "text", text: "Preservada", timestamp: 100 }], hasMore: false } };
      return { data: { deleted: true, id: "another-message" } };
    });
    render(<AdminEvolutionConversations />);
    fireEvent.click(await screen.findByRole("button", { name: /Cliente Rosa/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir mensagem chosen" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir mensagem" }));
    await screen.findByRole("alert");
    expect(screen.getByText("Preservada")).toBeVisible();
  });
  it("mantém a página 2 sem sincronizar automaticamente ou voltar após o atraso da busca", async () => {
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action !== "chats") throw new Error("Atualização automática inesperada");
      return { data: { chats: [], pages: 3, total: 90, instance: "Teste" } };
    });
    render(<AdminEvolutionConversations />);
    const next = screen.getByRole("button", { name: "Próxima" });
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    await waitFor(() => expect(invoke).toHaveBeenCalledWith("evolution-conversations", { body: { action: "chats", search: "", page: 2 } }));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 450)); });
    expect(invoke.mock.calls.map(([, { body }]) => [body.action, body.page])).toEqual([["chats", 1], ["chats", 2]]);
  });
  it("abre a imagem completa devolvida pelo armazenamento do Evolution", async () => {
    const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j3ioAAAAASUVORK5CYII=";
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action === "chats") return { data: { chats: [{ jid: "5511999999999@s.whatsapp.net", name: "Contato imagem", phone: "5511999999999", unread: 0, last: null }], pages: 1, total: 1, instance: "Teste" } };
      if (body.action === "messages") return { data: { messages: [{ id: "saved-photo", fromMe: false, timestamp: 101, sender: "Contato imagem", kind: "image", text: "Foto salva", seconds: 0 }], hasMore: false } };
      if (body.action === "media") return { data: { available: true, mime: "image/png", base64: png } };
      throw new Error("Unexpected action");
    });
    render(<AdminEvolutionConversations />);
    fireEvent.click(await screen.findByRole("button", { name: /Contato imagem/ }));
    await screen.findByRole("button", { name: "Abrir imagem" });
    expect(invoke.mock.calls.map(([, { body }]) => body.action)).toEqual(["chats", "messages"]);
    fireEvent.click(await screen.findByRole("button", { name: "Abrir imagem" }));
    const image = await screen.findByRole("img", { name: "Foto salva" });
    expect(image).toHaveAttribute("src", `data:image/png;base64,${png}`);
    expect(invoke).toHaveBeenCalledWith("evolution-conversations", { body: { action: "media", jid: "5511999999999@s.whatsapp.net", id: "saved-photo" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("abre o histórico completo do contato da busca geral e sai da lista de resultados", async () => {
    const chat = { jid: "5511888888888@s.whatsapp.net", name: "Ana busca", phone: "5511888888888", unread: 0, last: null };
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action === "sync") return { data: { saved: 0, hasMore: false, nextPage: 2, warning: "" } };
      if (body.action === "chats") return { data: { chats: [], pages: 1, total: 0, instance: "Teste" } };
      if (body.action === "global_search") return { data: { results: [{ chat, message: { id: "hit", kind: "text", text: "Quero horário", timestamp: 100 } }], total: 1, pages: 1 } };
      if (body.action === "messages") return { data: { messages: [{ id: "context", kind: "text", text: "Contexto completo", timestamp: 101 }], total: 1, hasMore: false } };
      throw new Error("Unexpected action");
    });
    render(<AdminEvolutionConversations />);
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar assunto ou celular em todas as conversas" }), { target: { value: "horário" } });
    fireEvent.click(await screen.findByRole("button", { name: "Abrir conversa" }));
    await screen.findByText("Contexto completo");
    expect(screen.queryByRole("region", { name: "Resultados da busca geral" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Buscar assunto nesta conversa" })).toHaveValue("");
    expect(invoke).toHaveBeenCalledWith("evolution-conversations", { body: { action: "messages", jid: chat.jid, page: 1, search: "" } });
  });
  it("mostra o telefone e os nomes identificados na conversa e salva a identificação", async () => {
    const instanceKey = "https://evolution.example.com|Rosa de Lis";
    const jid = "50973527543890@lid";
    const label = { display_name: "Rosa de Lis", display_phone: "55 31 9588-2521", incoming_name: "Lucas", outgoing_name: "Rosa de Lis" };
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action === "chats") return { data: { chats: [{ jid, name: "Rosa de Lis", phone: null, phone_label: "55 31 9588-2521", label, unread: 0, last: null }], pages: 1, total: 1, instance: "Rosa de Lis", instanceKey } };
      if (body.action === "messages") return { data: { messages: [
        { id: "in", fromMe: false, timestamp: 100, sender: "Lucas", kind: "text", text: "Oi", seconds: 0 },
        { id: "out", fromMe: true, timestamp: 101, sender: "Rosa de Lis", kind: "text", text: "Olá", seconds: 0 },
      ], hasMore: false, total: 2, label } };
      if (body.action === "set_conversation_label") return { data: { label: { display_name: body.display_name, display_phone: body.display_phone, incoming_name: body.incoming_name, outgoing_name: body.outgoing_name }, removed: false } };
      throw new Error("Unexpected action");
    });
    render(<AdminEvolutionConversations />);
    fireEvent.click(await screen.findByRole("button", { name: /Rosa de Lis/ }));
    const header = screen.getByRole("heading", { name: "Rosa de Lis" }).closest("header") as HTMLElement;
    expect(within(header).getByText("55 31 9588-2521")).toBeVisible();
    const received = await screen.findByRole("article", { name: "Mensagem recebida" });
    expect(within(received).getByText("Lucas")).toBeVisible();
    const sent = await screen.findByRole("article", { name: "Mensagem enviada" });
    expect(within(sent).getByText("Rosa de Lis")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Identificar conversa" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nome no balão verde" }), { target: { value: "Rosa de Lis Estética" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar identificação" }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith("evolution-conversations", { body: { action: "set_conversation_label", instance: instanceKey, jid, display_name: "Rosa de Lis", display_phone: "55 31 9588-2521", incoming_name: "Lucas", outgoing_name: "Rosa de Lis Estética" } }));
  });
  it("mantém a conversa visível e não cria reprodutor inválido ao abrir áudio e imagem expirados", async () => {
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.action === "sync") return { data: { saved: 2, hasMore: false, nextPage: 2, warning: "" } };
      if (body.action === "chats") return { data: { chats: [{ jid: "5511999999999@s.whatsapp.net", name: "Contato teste", phone: "5511999999999", unread: 0, last: null }], pages: 1, total: 1, instance: "Teste" } };
      if (body.action === "messages") return { data: { messages: [
        { id: "audio", fromMe: false, timestamp: 100, sender: "Contato teste", kind: "audio", text: "", seconds: 3 },
        { id: "image", fromMe: false, timestamp: 101, sender: "Contato teste", kind: "image", text: "", seconds: 0 },
      ], hasMore: false } };
      return { data: { available: false, error: "Arquivo expirado no WhatsApp" } };
    });
    const { container } = render(<AdminEvolutionConversations />);
    fireEvent.click(await screen.findByRole("button", { name: /Contato teste/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Ouvir áudio/ }));
    await screen.findByText("Arquivo expirado no WhatsApp");
    fireEvent.click(screen.getByRole("button", { name: "Abrir imagem" }));
    await waitFor(() => expect(screen.getAllByText("Arquivo expirado no WhatsApp")).toHaveLength(2));
    expect(container.querySelector("audio")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("heading", { name: "Conversas WhatsApp" })).toBeVisible();
  });
});