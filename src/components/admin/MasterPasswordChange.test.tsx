import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MasterPasswordChange from "./MasterPasswordChange";

const mocks = vi.hoisted(() => ({
  userId: "4649913b-f48b-470e-b407-251803756157",
  getUser: vi.fn(), signInWithPassword: vi.fn(), updateUser: vi.fn(), toast: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: mocks.userId } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser, signInWithPassword: mocks.signInWithPassword, updateUser: mocks.updateUser } } }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
beforeEach(() => {
  mocks.userId = "4649913b-f48b-470e-b407-251803756157";
  mocks.getUser.mockResolvedValue({ data: { user: { id: mocks.userId, email: "master@example.test" } }, error: null });
  mocks.signInWithPassword.mockResolvedValue({ data: { user: { id: mocks.userId } }, error: null });
  mocks.updateUser.mockResolvedValue({ error: null });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function fill(confirmation = "nova-senha-teste") {
  render(<MasterPasswordChange />);
  fireEvent.click(screen.getByRole("button", { name: "Trocar senha" }));
  fireEvent.change(screen.getByLabelText("Senha atual"), { target: { value: "senha-atual-teste" } });
  fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "nova-senha-teste" } });
  fireEvent.change(screen.getByLabelText("Confirmar nova senha"), { target: { value: confirmation } });
}

describe("Troca de senha da própria conta master", () => {
  it("envia a senha atual e a nova ao Auth e confirma somente após sucesso", async () => {
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ password: "nova-senha-teste", current_password: "senha-atual-teste" }));
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({ email: "master@example.test", password: "senha-atual-teste" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mocks.toast).toHaveBeenCalledTimes(1);
  });
  it("não permite trocar senha para outro administrador", () => {
    mocks.userId = "outro-admin";
    render(<MasterPasswordChange />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("recusa sessão cuja identidade não foi confirmada pelo servidor", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "outro-admin" } }, error: null });
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    await screen.findByRole("alert");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("não envia senhas cuja confirmação é diferente", () => {
    fill("diferente");
    fireEvent.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("não anuncia sucesso quando o Auth rejeita a senha atual", async () => {
    mocks.updateUser.mockResolvedValue({ error: { code: "invalid_credentials" } });
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mocks.toast).not.toHaveBeenCalled();
  });
  it("impede a alteração se a reautenticação rejeitar a senha atual", async () => {
    mocks.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { code: "invalid_credentials" } });
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    await screen.findByRole("alert");
    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalled();
  });
  it("limpa senhas ao fechar pelo fundo", () => {
    fill();
    const dialog = screen.getByRole("dialog");
    if (!dialog.parentElement) throw new Error("Fundo do diálogo ausente");
    fireEvent.mouseDown(dialog.parentElement);
    fireEvent.click(screen.getByRole("button", { name: "Trocar senha" }));
    expect(screen.getByLabelText("Senha atual")).toHaveValue("");
    expect(screen.getByLabelText("Nova senha")).toHaveValue("");
  });
});