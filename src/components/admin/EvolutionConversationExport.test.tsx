import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import EvolutionConversationExport from "./EvolutionConversationExport";
import type { ConversationRequest } from "@/lib/whatsappConversationExport";

const deliver = vi.hoisted(() => vi.fn());
vi.mock("@/lib/whatsappConversationExport", async importOriginal => ({ ...await importOriginal<object>(), deliverConversationFile: deliver }));
afterEach(() => { cleanup(); deliver.mockReset(); });
const chat = { name: "Cliente Ana", phone: "5531999999999", jid: "ana@s.whatsapp.net" };
describe("Botão exportar conversa", () => {
  it("prepara as mídias pelo endpoint autorizado e só baixa após novo clique", async () => {
    const request = vi.fn(async (body: any) => body.action === "messages" ? { messages: [{ id: "audio", kind: "audio", text: "", fromMe: false, timestamp: 100, seconds: 3 }], hasMore: false, total: 1 } : { available: true, mime: "audio/mp4", base64: "AAAA" });
    render(<EvolutionConversationExport chat={chat} instance="rosa" instanceName="Rosa de Lis" request={request as ConversationRequest} />);
    fireEvent.click(screen.getByRole("button", { name: "Exportar conversa" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Incluir imagens, áudios e arquivos disponíveis" }));
    fireEvent.click(screen.getByRole("button", { name: "Preparar exportação" }));
    const download = await screen.findByRole("button", { name: "Baixar conversa" });
    expect(deliver).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledWith({ action: "media", instance: "rosa", jid: chat.jid, id: "audio", convert: true });
    fireEvent.click(download);
    await waitFor(() => expect(deliver).toHaveBeenCalledWith(expect.any(Blob), "conversa-Cliente-Ana.html"));
  });
  it("não baixa um histórico incompleto quando a consulta falha", async () => {
    const request = vi.fn().mockRejectedValue(new Error("Não foi possível consultar as conversas"));
    render(<EvolutionConversationExport chat={chat} instance="rosa" instanceName="Rosa de Lis" request={request} />);
    fireEvent.click(screen.getByRole("button", { name: "Exportar conversa" }));
    fireEvent.click(screen.getByRole("button", { name: "Preparar exportação" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível consultar as conversas");
    expect(screen.queryByRole("button", { name: "Baixar conversa" })).not.toBeInTheDocument();
    expect(deliver).not.toHaveBeenCalled();
  });
});