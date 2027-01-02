import { assertEquals } from "jsr:@std/assert";
import { applyConversationLabel, isBlankLabel, loadConversationLabels, normalizeLabel, saveConversationLabel } from "./conversationLabels.ts";

Deno.test("normalizeLabel trims every field and treats spaces as empty", () => {
  const label = normalizeLabel({ display_name: "  Rosa de Lis  ", display_phone: " 55 31 9588-2521 ", incoming_name: "Lucas", outgoing_name: "Rosa de Lis" });
  assertEquals(label, { display_name: "Rosa de Lis", display_phone: "55 31 9588-2521", incoming_name: "Lucas", outgoing_name: "Rosa de Lis" });
  assertEquals(isBlankLabel(label), false);
  assertEquals(isBlankLabel(normalizeLabel({ display_name: "   " })), true);
});

Deno.test("applyConversationLabel renames only the delivered copy", () => {
  const chat = { jid: "50973527543890@lid", name: "50973527543890", phone: null };
  const labeled = applyConversationLabel(chat, { display_name: "Rosa de Lis", display_phone: "55 31 9588-2521", incoming_name: "Lucas", outgoing_name: "Rosa de Lis" });
  assertEquals(labeled.name, "Rosa de Lis");
  assertEquals(labeled.phone_label, "55 31 9588-2521");
  assertEquals(labeled.label.incoming_name, "Lucas");
  assertEquals(chat.name, "50973527543890");
  const untouched = applyConversationLabel(chat, null);
  assertEquals(untouched.name, "50973527543890");
  assertEquals(untouched.phone_label, null);
});

Deno.test("loadConversationLabels reads only the JIDs of the page being shown", async () => {
  const seen: { column: string; values: string[] }[] = [];
  const db = {
    from: () => ({
      select: () => ({
        eq: (_column: string, value: string) => ({
          in: (column: string, values: string[]) => {
            seen.push({ column: `${value}/${column}`, values });
            return { data: [{ jid: "50973527543890@lid", display_name: "Rosa de Lis", display_phone: "55 31 9588-2521", incoming_name: "Lucas", outgoing_name: "Rosa de Lis" }], error: null };
          },
        }),
      }),
    }),
  };
  const labels = await loadConversationLabels(db, "Rosa de Lis", ["50973527543890@lid", ""]);
  assertEquals(seen, [{ column: "Rosa de Lis/jid", values: ["50973527543890@lid"] }]);
  assertEquals(labels.get("50973527543890@lid")?.incoming_name, "Lucas");
  assertEquals(labels.get("50973527543890@lid")?.outgoing_name, "Rosa de Lis");
});

Deno.test("saveConversationLabel clears the identification when every field is empty", async () => {
  const actions: string[] = [];
  const db = {
    from: () => ({
      delete: () => { actions.push("delete"); return { eq: () => ({ eq: () => ({ error: null }) }) }; },
      upsert: (row: any) => { actions.push("upsert"); return { select: () => ({ maybeSingle: () => ({ data: row, error: null }) }) }; },
    }),
  };
  const cleared = await saveConversationLabel(db, "Rosa de Lis", "50973527543890@lid", { display_name: "  " });
  assertEquals(cleared.removed, true);
  assertEquals(cleared.label.display_phone, "");
  const saved = await saveConversationLabel(db, "Rosa de Lis", "50973527543890@lid", { display_name: "Rosa de Lis", display_phone: "55 31 9588-2521", incoming_name: "Lucas", outgoing_name: "Rosa de Lis" });
  assertEquals(saved.removed, false);
  assertEquals(saved.label.display_phone, "55 31 9588-2521");
  assertEquals(actions, ["delete", "upsert"]);
});
