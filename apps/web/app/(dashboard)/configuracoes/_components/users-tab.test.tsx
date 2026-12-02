import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mutateAsync = vi.fn().mockResolvedValue({});
const addToast = vi.fn();

vi.mock("@/components/auth/can", () => ({ Can: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/ui/toast", () => ({ useToast: () => ({ addToast }) }));
vi.mock("@/hooks/use-profile", () => ({ useProfileQuery: () => ({ data: { id: "u-me" } }) }));
vi.mock("@/hooks/use-users", () => ({
  useUsers: () => ({
    isLoading: false,
    isError: false,
    error: null,
    data: {
      data: [
        { id: "u-me", name: "Eu Mesmo", email: "eu@x.com", status: "ACTIVE", lastLoginAt: null, roleId: "r-admin", role: { id: "r-admin", name: "admin" } },
        { id: "u-2", name: "Ana Lima", email: "ana@x.com", status: "ACTIVE", lastLoginAt: null, roleId: "r-seller", role: { id: "r-seller", name: "seller" } },
      ],
    },
  }),
  useRoles: () => ({
    data: [
      { id: "r-admin", name: "admin", label: "Administrador", description: null, userCount: 1 },
      { id: "r-seller", name: "seller", label: "Vendedor", description: null, userCount: 1 },
      { id: "r-mgr", name: "manager", label: "Gerente", description: null, userCount: 0 },
    ],
  }),
  useUpdateUser: () => ({ mutateAsync, isPending: false }),
}));
vi.mock("./invite-user-dialog", () => ({ InviteUserDialog: () => null }));

import { UsersTab } from "./users-tab";

describe("UsersTab — equipe", () => {
  beforeEach(() => {
    mutateAsync.mockClear();
    addToast.mockClear();
  });

  it("troca o papel de outra pessoa pela tela", async () => {
    render(<UsersTab />);
    const row = screen.getByText("Ana Lima").closest("[data-testid='user-row']") as HTMLElement;
    await userEvent.click(within(row).getByRole("combobox", { name: /papel de Ana Lima/i }));
    await userEvent.click(await screen.findByRole("option", { name: "Gerente" }));

    expect(mutateAsync).toHaveBeenCalledWith({ id: "u-2", roleId: "r-mgr" });
  });

  it("no próprio usuário não há como desativar nem trocar o papel", () => {
    render(<UsersTab />);
    const row = screen.getByText("Eu Mesmo").closest("[data-testid='user-row']") as HTMLElement;
    expect(within(row).queryByRole("button", { name: /desativar/i })).toBeNull();
    expect(within(row).getByRole("combobox", { name: /papel de Eu Mesmo/i }).hasAttribute("disabled")).toBe(true);
    expect(within(row).getByText("Você")).toBeTruthy();
  });

  it("desativar outra pessoa continua funcionando", async () => {
    render(<UsersTab />);
    const row = screen.getByText("Ana Lima").closest("[data-testid='user-row']") as HTMLElement;
    await userEvent.click(within(row).getByRole("button", { name: /desativar/i }));
    expect(mutateAsync).toHaveBeenCalledWith({ id: "u-2", status: "INACTIVE" });
  });
});
