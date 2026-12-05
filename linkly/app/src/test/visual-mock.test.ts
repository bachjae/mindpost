import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { visualIssues } from "@/lib/ai/json";
import { DiagramZ, VisualZ } from "@/lib/ai/schemas";

const din = (title: string, notes: string) => ({ notes, title, concepts: [{ label: "Idea one" }, { label: "Idea two" }, { label: "Idea three" }], links: [] });

describe("diagram pictures", () => {
  it("plots the notes' function and finds its turning points", async () => {
    const out = DiagramZ.parse(await runMock("diagram", din("Derivatives", "Take y = x^3 - 3x. Its slope is zero at x = -1 and x = 1.")));
    expect(out.visual?.type).toBe("plot");
    expect(out.visual?.marks.map((m) => m.x)).toEqual([-1, 1]);
    expect(visualIssues(out.visual)).toEqual([]);
  });
  it("maps the places the notes name, along a route", async () => {
    const out = DiagramZ.parse(await runMock("diagram", din("Silk Road", "The Silk Road was a trade route from Chang'an through Samarkand to Constantinople and Venice.")));
    expect(out.visual?.type).toBe("map");
    expect(out.visual?.marks.map((m) => m.label)).toEqual(["Chang'an", "Samarkand", "Constantinople", "Venice"]);
    expect(out.visual?.lines[0]?.kind).toBe("route");
  });
  it("flags pictures the model got wrong", () => {
    const v = (x: object) => VisualZ.parse(x);
    expect(visualIssues(v({ type: "plot", fns: [{ expr: "x^^2", label: "f" }] }))[0]).toMatch(/not maths/);
    expect(visualIssues(v({ type: "plot", fns: [{ expr: "x^2", label: "f" }], marks: [{ label: "P", x: 2, y: 7 }] }))[0]).toMatch(/not on any/);
    expect(visualIssues(v({ type: "map", marks: [{ label: "Rome", x: 41.9, y: 212.5 }] }))[0]).toMatch(/longitude/);
    expect(visualIssues(v({ type: "geometry", marks: [{ label: "A", x: 1, y: 1 }], lines: [{ kind: "segment", through: ["A", "B"] }] }))[0]).toMatch(/B/);
    expect(visualIssues(v({ type: "plate", plate: "spaceship" }))[0]).toMatch(/one of/);
    expect(visualIssues(v({ type: "plate", plate: "neuron" }))).toEqual([]);
  });
});
