import { render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const useOrderActivity = vi.fn();
vi.mock("@/hooks/use-audit", () => ({ useOrderActivity: (id: string) => useOrderActivity(id) }));

import { OrderActivity } from "./order-activity";

describe("OrderActivity", () => {
  beforeEach(() => useOrderActivity.mockReset());

  it("lista quem fez cada coisa, em ordem, com a frase em pt-BR", () => {
    useOrderActivity.mockReturnValue({
      isLoading: false,
      error: null,
      data: [
        {
          id: "a1",
          createdAt: "2026-12-01T15:00:00.000Z",
          action: "CREATE",
          description: "Registrou a venda no balcão PED-12 de R$ 121,50",
          user: { id: "u1", name: "Maria Souza" },
        },
        {
          id: "a2",
          createdAt: "2026-12-01T16:00:00.000Z",
          action: "UPDATE",
          description: "Cancelou o pedido PED-12. Motivo: Cliente desistiu",
          user: null,
        },
      ],
    });
    render(<OrderActivity orderId="o1" />);

    expect(useOrderActivity).toHaveBeenCalledWith("o1");
    expect(screen.getByText("Registrou a venda no balcão PED-12 de R$ 121,50")).toBeTruthy();
    expect(screen.getByText("Maria Souza")).toBeTruthy();
    expect(screen.getByText("Sistema")).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items[0].textContent).toContain("Registrou a venda");
    expect(items[1].textContent).toContain("Cancelou o pedido");
  });

  it("sem registros diz que o histórico começou depois", () => {
    useOrderActivity.mockReturnValue({ isLoading: false, error: null, data: [] });
    render(<OrderActivity orderId="o1" />);
    expect(screen.getByText(/nenhuma atividade registrada/i)).toBeTruthy();
  });

  it("erro não vira lista vazia", () => {
    useOrderActivity.mockReturnValue({
      isLoading: false,
      error: new Error("boom"),
      data: undefined,
    });
    render(<OrderActivity orderId="o1" />);
    expect(screen.queryByText(/nenhuma atividade registrada/i)).toBeNull();
    expect(screen.getByText(/não foi possível carregar/i)).toBeTruthy();
  });

  it("mostra carregando", () => {
    useOrderActivity.mockReturnValue({ isLoading: true, error: null, data: undefined });
    render(<OrderActivity orderId="o1" />);
    expect(screen.getByText(/carregando/i)).toBeTruthy();
  });
});
