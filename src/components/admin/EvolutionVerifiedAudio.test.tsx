import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import EvolutionVerifiedAudio from "./EvolutionVerifiedAudio";
afterEach(cleanup);
it("mostra o reprodutor sem outro clique e não apaga o áudio por falha temporária", async () => {
  const request = vi.fn().mockResolvedValue({ available: true, mime: "audio/wav", base64: "UklGRg==" });
  render(<EvolutionVerifiedAudio instance="source" jid="contact@lid" id="verified" converted request={request} />);
  const audio = await screen.findByLabelText("Áudio verificado verified");
  expect(audio).toHaveAttribute("src", "data:audio/wav;base64,UklGRg==");
  expect(request).toHaveBeenCalledWith({ action: "media", instance: "source", jid: "contact@lid", id: "verified", convert: true });
  fireEvent.error(audio);
  expect(screen.getByLabelText("Áudio verificado verified")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
});