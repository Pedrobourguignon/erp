import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = { params: new URLSearchParams() };
vi.mock("next/navigation", () => ({
  usePathname: () => "/configuracoes",
  useRouter: () => ({
    push: (url: string) => {
      nav.params = new URLSearchParams(url.split("?")[1] ?? "");
    },
    replace: (url: string) => {
      nav.params = new URLSearchParams(url.split("?")[1] ?? "");
    },
  }),
  useSearchParams: () => nav.params,
}));

const useAuditLog = vi.fn();
vi.mock("@/hooks/use-audit", () => ({ useAuditLog: (f: unknown) => useAuditLog(f) }));
vi.mock("@/hooks/use-users", () => ({
  useUsers: () => ({
    data: { data: [{ id: "u1", name: "Maria Souza" }, { id: "u2", name: "João Lima" }] },
    isLoading: false,
    error: null,
  }),
}));

import { TooltipProvider } from "@/components/ui/tooltip";

import { ActivityTab } from "./activity-tab";

const renderTab = () =>
  render(
    <TooltipProvider>
      <ActivityTab />
    </TooltipProvider>
  );

const rows = [
  {
    id: "a1",
    createdAt: "2026-12-01T15:30:00.000Z",
    action: "UPDATE",
    entity: "Order",
    entityId: "o1",
    description: "Cancelou o pedido PED-12. Motivo: Cliente desistiu",
    user: { id: "u1", name: "Maria Souza" },
    ip: "10.0.0.5",
  },
  {
    id: "a2",
    createdAt: "2026-12-01T14:00:00.000Z",
    action: "UPDATE",
    entity: "FinancialTransaction",
    entityId: "t1",
    description: null,
    user: null,
    ip: null,
  },
];

describe("ActivityTab", () => {
  beforeEach(() => {
    nav.params = new URLSearchParams();
    useAuditLog.mockReset();
    useAuditLog.mockReturnValue({
      data: { data: rows, meta: { total: 2, page: 1, limit: 20 } },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it("mostra quem fez, o quê e de onde", () => {
    renderTab();
    expect(screen.getAllByText("Cancelou o pedido PED-12. Motivo: Cliente desistiu").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Maria Souza").length).toBeGreaterThan(0);
    expect(screen.getByText("10.0.0.5")).toBeTruthy();
  });

  it("registro sem usuário aparece como Sistema e sem frase usa o rótulo da ação", () => {
    renderTab();
    expect(screen.getAllByText("Sistema").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Alteração em Transação financeira").length).toBeGreaterThan(0);
  });

  it("consulta a primeira página sem filtros", () => {
    renderTab();
    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 20, userId: undefined, action: undefined })
    );
  });

  it("filtrar por pessoa manda o id dela, não o nome", async () => {
    const view = renderTab();
    await userEvent.click(screen.getByRole("combobox", { name: /pessoa/i }));
    await userEvent.click(await screen.findByRole("option", { name: "João Lima" }));
    view.rerender(
      <TooltipProvider>
        <ActivityTab />
      </TooltipProvider>
    );
    expect(useAuditLog).toHaveBeenLastCalledWith(expect.objectContaining({ userId: "u2" }));
  });

  it("403 mostra falta de permissão, não tabela vazia", () => {
    useAuditLog.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new AxiosError("x", "ERR", undefined, undefined, { status: 403 } as never),
      refetch: vi.fn(),
    });
    renderTab();
    expect(screen.queryByText(/nenhuma atividade/i)).toBeNull();
    expect(within(document.body).getAllByText(/permiss/i).length).toBeGreaterThan(0);
  });
});
