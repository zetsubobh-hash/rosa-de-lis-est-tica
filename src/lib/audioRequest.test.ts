import { afterEach, expect, it, vi } from "vitest";
import { audioRequest } from "./audioRequest";
afterEach(() => vi.useRealTimers());
it("encerra uma consulta travada para que a verificação possa seguir", async () => {
  vi.useFakeTimers();
  const result = audioRequest(() => new Promise(() => {}), {}, 90000);
  const assertion = expect(result).rejects.toThrow("demorou demais");
  await vi.advanceTimersByTimeAsync(90000);
  await assertion;
  expect(vi.getTimerCount()).toBe(0);
});