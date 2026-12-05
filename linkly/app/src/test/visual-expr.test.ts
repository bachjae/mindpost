import { describe, expect, it } from "vitest";
import { compile, pretty } from "@/lib/visual/expr";

describe("compile", () => {
  const at = (s: string, x: number) => compile(s)!(x);
  it("reads ordinary maths", () => {
    expect(at("y = 2x^2 - 3x + 1", 2)).toBe(3);
    expect(at("f(x) = sin(x)", Math.PI / 2)).toBeCloseTo(1);
    expect(at("e^(-x^2)", 0)).toBe(1);
    expect(at("-x^2", 3)).toBe(-9);
    expect(at("2(x+1)(x-1)", 3)).toBe(16);
    expect(at("|x - 2|", 0)).toBe(2);
    expect(at("√x", 9)).toBe(3);
    expect(at("x²", 4)).toBe(16);
    expect(at("sin^2 x + cos^2 x", 0.7)).toBeCloseTo(1);
    expect(at("ln(e)", 0)).toBe(1);
    expect(at("1/x", 4)).toBe(0.25);
    expect(at("2pi x", 1)).toBeCloseTo(2 * Math.PI);
    expect(at("x * 3 ÷ 2", 2)).toBe(3);
  });
  it("refuses anything else", () => {
    expect(compile("alert(1)")).toBeNull();
    expect(compile("x +")).toBeNull();
    expect(compile("window.x")).toBeNull();
  });
  it("prettifies", () => {
    expect(pretty("x^2 - 3*x")).toBe("x² − 3·x");
  });
});
