import { describe, expect, it } from "vitest";

import { discountFromPercent, parsePercent, percentFromDiscount } from "./discount";

describe("discountFromPercent", () => {
  it("converte percentual em reais sobre a base", () => {
    expect(discountFromPercent(200, 10)).toBe(20);
    expect(discountFromPercent(89.9, 15)).toBe(13.49);
  });

  it("arredonda para centavos sem erro de ponto flutuante", () => {
    expect(discountFromPercent(299.8, 33.33)).toBe(99.92);
  });

  it("nunca passa da base nem fica negativo", () => {
    expect(discountFromPercent(50, 150)).toBe(50);
    expect(discountFromPercent(50, -5)).toBe(0);
    expect(discountFromPercent(0, 10)).toBe(0);
  });
});

describe("percentFromDiscount", () => {
  it("converte reais em percentual da base, com até 2 casas", () => {
    expect(percentFromDiscount(200, 20)).toBe(10);
    expect(percentFromDiscount(300, 10)).toBe(3.33);
  });

  it("base zero dá 0%", () => {
    expect(percentFromDiscount(0, 10)).toBe(0);
  });
});

describe("parsePercent", () => {
  it("aceita vírgula ou ponto e limita a 100", () => {
    expect(parsePercent("12,5")).toBe(12.5);
    expect(parsePercent("12.5")).toBe(12.5);
    expect(parsePercent("250")).toBe(100);
  });

  it("texto inválido ou vazio vira 0", () => {
    expect(parsePercent("")).toBe(0);
    expect(parsePercent("abc")).toBe(0);
    expect(parsePercent("-5")).toBe(0);
  });
});
