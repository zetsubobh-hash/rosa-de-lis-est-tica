import { strict as assert } from "node:assert";

type Handler = (request: Request) => Promise<Response>;
let handler: Handler | undefined;
const originalServe = Deno.serve;
Object.defineProperty(Deno, "serve", { configurable: true, value: (value: Handler) => { handler = value; } });
await import("./index.ts");
Object.defineProperty(Deno, "serve", { configurable: true, value: originalServe });

const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j3ioAAAAASUVORK5CYII=";
const jid = "5511999999999@s.whatsapp.net";
const key = { id: "original-message-id", remoteJid: jid, fromMe: false };

async function fixture(kind: string, options: { missing?: boolean; lookupFail?: boolean; denied?: boolean } = {}) {
  const originalFetch = globalThis.fetch;
  const originalGet = Deno.env.get;
  Deno.env.get = (name: string) => ({ SUPABASE_URL: "https://db.example.com", SUPABASE_ANON_KEY: "test-public", SUPABASE_SERVICE_ROLE_KEY: "test-service" }[name]);
  const files = new Map<string, { bytes: Uint8Array; mime: string }>();
  const provider: { path: string; body: any }[] = [];
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method || "GET";
    if (url.pathname === "/auth/v1/user") return json({ id: options.denied ? "other-admin" : "4649913b-f48b-470e-b407-251803756157", aud: "authenticated", role: "authenticated" });
    if (url.pathname.endsWith("/user_roles")) return json([{ role: "admin" }]);
    if (url.pathname.endsWith("/payment_settings")) return json([
      { key: "evolution_api_url", value: "https://evolution.example.com" }, { key: "evolution_api_key", value: "test-provider" }, { key: "evolution_instance_name", value: "Rosa de Lis" },
    ]);
    if (url.pathname.endsWith("/evolution_instances") || url.pathname.endsWith("/list_evolution_archive_instances")) return json([]);
    if (url.pathname.endsWith("/evolution_message_archive")) {
      assert.equal(method, "GET", "media flow cannot write original message records");
      assert.equal(url.searchParams.get("jid"), `eq.${jid}`);
      assert.equal(url.searchParams.get("message_id"), `eq.${key.id}`);
      return json({ message_id: key.id, content: { id: key.id, fromMe: false, kind } });
    }
    if (url.pathname.startsWith("/storage/v1/object/")) {
      const path = url.pathname.replace("/authenticated/", "/");
      if (method === "POST") {
        assert.equal(init?.headers instanceof Headers ? init.headers.get("x-upsert") : (init?.headers as Record<string, string>)?.["x-upsert"], "false");
        if (files.has(path)) return json({ message: "Duplicate" }, 409);
        const response = new Response(init?.body);
        const mime = new Headers(init?.headers).get("content-type") || "";
        files.set(path, { bytes: new Uint8Array(await response.arrayBuffer()), mime });
        return json({ Key: path });
      }
      const file = files.get(path);
      return file ? new Response(new Uint8Array(file.bytes), { headers: { "Content-Type": file.mime } }) : json({ message: "Missing" }, 404);
    }
    if (url.hostname === "evolution.example.com") {
      const body = JSON.parse(String(init?.body)); provider.push({ path: url.pathname, body });
      if (url.pathname.includes("findMessages")) {
        if (options.lookupFail) return json({ message: "Message not found" }, 400);
        return json({ messages: { records: [{ id: "provider-db-id", key, message: { [kind === "image" ? "imageMessage" : "audioMessage"]: { mediaKey: "AQID", mimetype: kind === "image" ? "image/png" : "audio/ogg" } } }] } });
      }
      if (url.pathname.includes("s3/")) return json({ message: "Media not found" }, 400);
      if (url.pathname.includes("getBase64FromMediaMessage")) {
        assert.deepEqual(body.message.key, key);
        if (options.missing) return json({ message: "Media not found" }, 400);
        return json({ data: { base64: kind === "image" ? png : body.convertToMp4 ? "SUQzBA==" : "T2dnUw==", mimetype: kind === "image" ? "image/png" : body.convertToMp4 ? "audio/mpeg" : "audio/ogg" } });
      }
    }
    throw new Error(`Unexpected test request: ${url.pathname}`);
  };
  const run = async (convert = false) => {
    assert(handler);
    const response = await handler(new Request("https://function.example.com", { method: "POST", headers: { Authorization: "Bearer test-token", "Content-Type": "application/json" }, body: JSON.stringify({ action: "media", instance: "https://evolution.example.com|Rosa de Lis", jid, id: key.id, convert }) }));
    return { status: response.status, body: await response.json() };
  };
  return { run, files, provider, restore: () => { globalThis.fetch = originalFetch; Deno.env.get = originalGet; } };
}

for (const kind of ["audio", "image"]) Deno.test(`recovers and persists original ${kind}; next read skips Evolution`, async () => {
  const f = await fixture(kind);
  try {
    const first = await f.run();
    assert.equal(first.status, 200); assert.equal(first.body.available, true); assert.equal(first.body.persisted, true);
    assert.equal(f.files.size, 1);
    const decoder = f.provider.find(r => r.path.includes("getBase64"));
    assert.deepEqual(decoder?.body.message.message[kind === "audio" ? "audioMessage" : "imageMessage"].mediaKey, { 0: 1, 1: 2, 2: 3 });
    const calls = f.provider.length;
    const second = await f.run();
    assert.equal(second.body.base64, first.body.base64); assert.equal(f.provider.length, calls);
  } finally { f.restore(); }
});

Deno.test("browser conversion stores a separate object and preserves original bytes", async () => {
  const f = await fixture("audio");
  try {
    const result = await f.run(true);
    assert.equal(result.body.mime, "audio/mpeg"); assert.equal(f.files.size, 2);
    const original = await f.run(); assert.equal(original.body.base64, "T2dnUw==");
  } finally { f.restore(); }
});

Deno.test("missing findMessages record still permits recovery by the verified original key", async () => {
  const f = await fixture("audio", { lookupFail: true });
  try { assert.equal((await f.run()).body.available, true); }
  finally { f.restore(); }
});

Deno.test("unavailable original returns a clear result without creating storage or rewriting messages", async () => {
  const f = await fixture("audio", { missing: true });
  try {
    const result = await f.run(); assert.equal(result.status, 200); assert.equal(result.body.available, false);
    assert.match(result.body.error, /mídia original não está mais disponível/); assert.equal(f.files.size, 0);
  } finally { f.restore(); }
});

Deno.test("another administrator cannot retrieve stored private media", async () => {
  const f = await fixture("audio", { denied: true });
  try { assert.equal((await f.run()).status, 403); assert.equal(f.provider.length, 0); }
  finally { f.restore(); }
});