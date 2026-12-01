import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";

import { DiscountInput } from "./discount-input";

type TestForm = { discount: number };

function Harness({ base, onValue }: { base: number; onValue: (v: number) => void }) {
  const form = useForm<TestForm>({ defaultValues: { discount: 0 } });
  onValue(form.watch("discount"));
  return <DiscountInput<TestForm> name="discount" control={form.control} base={base} label="Desconto" />;
}

describe("DiscountInput", () => {
  it("em R$ grava o valor digitado e mostra o percentual equivalente", async () => {
    let value = 0;
    render(<Harness base={200} onValue={(v) => (value = v)} />);
    await userEvent.type(screen.getByLabelText("Desconto"), "2000");
    expect(value).toBe(20);
    expect(screen.getByText("= 10%")).toBeTruthy();
  });

  it("em % calcula o valor em reais na hora", async () => {
    let value = 0;
    render(<Harness base={200} onValue={(v) => (value = v)} />);
    await userEvent.click(screen.getByRole("button", { name: "Desconto em percentual" }));
    await userEvent.type(screen.getByLabelText("Desconto"), "15");
    expect(value).toBe(30);
    expect(screen.getByText("= R$ 30,00")).toBeTruthy();
  });

  it("em % recalcula quando a base muda", async () => {
    let value = 0;
    const { rerender } = render(<Harness base={200} onValue={(v) => (value = v)} />);
    await userEvent.click(screen.getByRole("button", { name: "Desconto em percentual" }));
    await userEvent.type(screen.getByLabelText("Desconto"), "10");
    expect(value).toBe(20);
    rerender(<Harness base={500} onValue={(v) => (value = v)} />);
    expect(value).toBe(50);
  });

  it("limita o percentual a 100", async () => {
    let value = 0;
    render(<Harness base={80} onValue={(v) => (value = v)} />);
    await userEvent.click(screen.getByRole("button", { name: "Desconto em percentual" }));
    await userEvent.type(screen.getByLabelText("Desconto"), "250");
    expect(value).toBe(80);
  });
});
