import { expect, it } from "vitest";
import { audioInDateRange } from "./audioDateFilter";
it("inclui todo o dia inicial e final e exclui datas fora do período", () => {
  const time = (day: number, hour: number) => new Date(2026, 11, day, hour, 59).getTime() / 1000;
  expect(audioInDateRange(time(11, 0), "2026-12-11", "2026-12-12")).toBe(true);
  expect(audioInDateRange(time(12, 23), "2026-12-11", "2026-12-12")).toBe(true);
  expect(audioInDateRange(time(10, 23), "2026-12-11", "2026-12-12")).toBe(false);
  expect(audioInDateRange(time(13, 0), "2026-12-11", "2026-12-12")).toBe(false);
});
it("permite todas as datas e limites individuais", () => {
  const timestamp = new Date(2026, 11, 12, 12).getTime() / 1000;
  expect(audioInDateRange(timestamp, "", "")).toBe(true);
  expect(audioInDateRange(timestamp, "2026-12-13", "")).toBe(false);
  expect(audioInDateRange(timestamp, "", "2026-12-11")).toBe(false);
});