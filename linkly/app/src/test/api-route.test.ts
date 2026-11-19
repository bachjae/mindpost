import { afterEach, describe, expect, it, vi } from "vitest";

// Loaded by file path, not "@/app/api/…": the Android build removes src/app/api while it type-checks.
type RouteModule = { POST: (req: Request, ctx: never) => Promise<Response> };
const loadRoute = () => import(/* @vite-ignore */ new URL("../app/api/ai/[task]/route.ts", import.meta.url).pathname) as Promise<RouteModule>;

describe("/api/ai/[task]", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("answers 404 for names every object has, like toString", async () => {
    const { POST } = await loadRoute();
    for (const task of ["toString", "constructor", "__proto__", "nope"]) {
      const req = new Request(`http://x/api/ai/${task}`, { method: "POST", body: "{}", headers: { "x-forwarded-for": `1.2.3.${task.length}` } });
      const res = await POST(req, { params: Promise.resolve({ task }) } as never);
      expect(res.status, task).toBe(404);
    }
  });

  it("passes a provider's rate limit on as 429", async () => {
    vi.doMock("@/lib/ai/run", () => ({
      aiMode: () => "gemini",
      aiModel: async () => "m",
      runTask: async () => {
        throw Object.assign(new Error("quota"), { status: 429 });
      },
    }));
    vi.resetModules();
    const { POST } = await loadRoute();
    const req = new Request("http://x/api/ai/summary", { method: "POST", body: JSON.stringify({ notes: "n", title: "t" }), headers: { "x-forwarded-for": "9.9.9.9" } });
    const res = await POST(req, { params: Promise.resolve({ task: "summary" }) } as never);
    expect(res.status).toBe(429);
    vi.doUnmock("@/lib/ai/run");
  });
});

describe("gradeAnswer", () => {
  it("marks with the built-in matcher when the tutor can't be reached", async () => {
    vi.resetModules();
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    const { gradeAnswer } = await import("@/lib/ai/client");
    const out = await gradeAnswer({
      mode: "link",
      link: { source: { label: "Sun" }, target: { label: "Evaporation" }, type: "causes" },
      question: "Why does the sun cause evaporation?",
      answer: "The sun heats water so it turns into vapor and rises.",
      attempt: 3,
      mustReveal: true,
      notes: "Evaporation: the sun heats water in oceans and turns it into water vapor that rises into the air.",
      recentWrong: [],
    });
    expect(out.basic).toBe(true);
    expect(["correct", "partial", "incorrect", "low_effort"]).toContain(out.verdict);
    vi.unstubAllGlobals();
  });
});

describe("rateLimit", () => {
  it("keeps limiting a busy client when many others arrive", async () => {
    const { rateLimit } = await import("@/lib/ai/rateLimit");
    let allowed = 0;
    for (let i = 0; i < 10; i++) if (rateLimit("busy-client", 1, 3)) allowed++;
    expect(allowed).toBe(3);
    // Thousands of other clients arrive while the busy one keeps asking: it stays limited (it used to be reset).
    for (let i = 0; i < 6000; i++) {
      rateLimit(`other-${i}`, 1, 3);
      if (i % 100 === 0) expect(rateLimit("busy-client", 1, 3)).toBe(false);
    }
  });
});
