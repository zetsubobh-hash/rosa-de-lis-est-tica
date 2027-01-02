import { describe, expect, it, vi } from "vitest";
import { collectConversation, conversationHtml, type ConversationRequest, type ExportMessage } from "./whatsappConversationExport";
const message = (id: string, timestamp: number): ExportMessage => ({ id, timestamp, text: id, kind: "text", fromMe: false, sender: "Ana", seconds: 0 });
describe("Exportação da conversa selecionada", () => {
  it("busca todas as páginas, inclusive após a sétima, sem filtro e apenas da conversa/instância escolhida", async () => {
    const request = vi.fn(async (body: any) => ({ messages: [message(`mensagem-${body.page}`, 100 - body.page)], hasMore: body.page < 9, total: 9 }));
    const messages = await collectConversation(request as ConversationRequest, "rosa", "ana@s.whatsapp.net", new AbortController().signal, () => {});
    expect(messages).toHaveLength(9);
    expect(messages[0].id).toBe("mensagem-9");
    expect(request).toHaveBeenCalledTimes(9);
    expect(request).toHaveBeenLastCalledWith({ action: "messages", instance: "rosa", jid: "ana@s.whatsapp.net", page: 9, search: "" });
  });
  it("não entrega exportação parcial se uma página falhar e respeita cancelamento", async () => {
    const run = new AbortController(); run.abort();
    const request = vi.fn();
    await expect(collectConversation(request, "rosa", "ana", run.signal, () => {})).rejects.toMatchObject({ name: "AbortError" });
    expect(request).not.toHaveBeenCalled();
    request.mockResolvedValueOnce({ messages: [message("1", 1)], hasMore: true }).mockRejectedValueOnce(new Error("Falhou"));
    await expect(collectConversation(request, "rosa", "ana", new AbortController().signal, () => {})).rejects.toThrow("Falhou");
  });
  it("incorpora arquivos disponíveis, identifica indisponíveis e não permite HTML ou links externos ativos", () => {
    const messages = [message("texto", 1), { ...message("audio", 2), kind: "audio" as const }, { ...message("imagem", 3), kind: "image" as const }];
    messages[0].text = '<script>alert("segredo")</script>';
    const html = conversationHtml({ jid: "ana", name: "Ana <img>", phone: "5531999999999" }, "Rosa de Lis", messages, new Map([["audio", { available: true, mime: "audio/mp4", base64: "AAAA" }]]), true);
    expect(html).toContain('<audio controls preload="none" src="data:audio/mp4;base64,AAAA"');
    expect(html).toContain("Imagem — arquivo indisponível para exportação");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Ana &lt;img&gt;");
    expect(html).toContain("default-src 'none'");
  });
  it("usa no arquivo os nomes e o telefone identificados na conversa, como na tela", () => {
    const messages = [message("recebida", 1), { ...message("enviada", 2), fromMe: true, sender: "Você" }];
    const html = conversationHtml({ jid: "50973527543890@lid", name: "Rosa de Lis", phone: null, phone_label: "55 31 9588-2521" }, "Rosa de Lis", messages, new Map(), false, { incoming: "Lucas", outgoing: "Rosa de Lis" });
    expect(html).toContain('<article class="bubble received"><div class="sender">Lucas</div>');
    expect(html).toContain('<article class="bubble sent"><div class="sender">Rosa de Lis</div>');
    expect(html).toContain("<p>55 31 9588-2521</p>");
    expect(html).not.toContain("Celular não informado");
  });
});