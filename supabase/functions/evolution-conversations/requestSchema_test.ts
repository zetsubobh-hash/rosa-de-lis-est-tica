import { conversationRequestSchema } from "./requestSchema.ts";

Deno.test("restoration requires explicit confirmation and a scoped instance", () => {
  const body = { action: "restore_message", instance: "https://evolution.example.com|Rosa de Lis", jid: "5531995882521@s.whatsapp.net", id: "important" };
  if (conversationRequestSchema.safeParse(body).success) throw new Error("Unconfirmed restoration accepted");
  if (conversationRequestSchema.safeParse({ ...body, instance: undefined, confirm: true }).success) throw new Error("Unscoped restoration accepted");
  if (!conversationRequestSchema.safeParse({ ...body, confirm: true }).success) throw new Error("Confirmed restoration rejected");
  if (conversationRequestSchema.safeParse({ action: "deleted_messages", page: 1 }).success) throw new Error("Unscoped deleted list accepted");
});

Deno.test("sync request sent by the archive screen is valid", () => {
  const parsed = conversationRequestSchema.safeParse({ action: "sync", page: 1 });
  if (!parsed.success) throw new Error("Archive synchronization request rejected");
});

Deno.test("manual deletion requires explicit confirmation and an instance", () => {
  const body = { action: "delete_message", instance: "https://evolution.example.com|Rosa de Lis", jid: "5531995882521@s.whatsapp.net", id: "message-1" };
  if (conversationRequestSchema.safeParse(body).success) throw new Error("Unconfirmed deletion accepted");
  if (conversationRequestSchema.safeParse({ ...body, instance: undefined, confirm: true }).success) throw new Error("Unscoped deletion accepted");
  if (!conversationRequestSchema.safeParse({ ...body, confirm: true }).success) throw new Error("Confirmed deletion rejected");
  if (!conversationRequestSchema.safeParse({ action: "profile", instance: body.instance, jid: body.jid }).success) throw new Error("Scoped profile rejected");
});

Deno.test("chat, message and media requests accept provider identifiers", () => {
  const requests = [
    { action: "chats", search: "", page: 1 },
    { action: "global_search", search: "horário", page: 2 },
    { action: "messages", jid: "123456789012345@lid", page: 1 },
    { action: "messages", jid: "123456789012345@lid", page: 1, search: "horário" },
    { action: "media", jid: "120363174409575009@g.us", id: "AC5B7AEBDFC7D931D9E7235982862679" },
  ];
  for (const request of requests) {
    if (!conversationRequestSchema.safeParse(request).success) throw new Error(`Rejected ${request.action}`);
  }
});

Deno.test("invalid media identifiers and nonfinite page numbers remain rejected", () => {
  if (conversationRequestSchema.safeParse({ action: "media", jid: "invalid", id: "" }).success) throw new Error("Invalid media accepted");
  if (conversationRequestSchema.safeParse({ action: "sync", page: NaN }).success) throw new Error("Invalid page accepted");
  if (conversationRequestSchema.safeParse({ action: "messages", jid: "5511999999999@s.whatsapp.net", page: 1, search: "x".repeat(101) }).success) throw new Error("Oversized conversation search accepted");
  if (conversationRequestSchema.safeParse({ action: "global_search", search: "x".repeat(101), page: 1 }).success) throw new Error("Oversized global search accepted");
});