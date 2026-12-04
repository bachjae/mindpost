// Fit audit (round 2): SIZES=1440x900,1366x768,390x844 THEMES=light,dark [FULL=1] node HANDOFF/visual/fit.mjs <outDir> [screen-regex]
// Prints page height as % of the window per screen; BASE defaults to http://localhost:3200 (next dev). Rest is shoot.mjs.
// Usage: node HANDOFF/visual/shoot.mjs [outDir=HANDOFF/visual/before] [filter-regex]   (needs `next start -p 3123`)
// Writes PNGs plus audit.json (theme, overflow, contrast, off-screen and covered text per shot).
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, "../../linkly/app");
const { chromium } = createRequire(path.join(app, "package.json"))("@playwright/test");
const { demoNotebook } = await import(path.join(app, "src/lib/demo.ts"));
const helpers = fs.readFileSync(path.join(app, "e2e/helpers.ts"), "utf8");
const WATER = helpers.match(/WATER_NOTES = `([\s\S]*?)`/)[1];
const out = path.resolve(process.argv[2] ?? path.join(here, "before"));
const filter = process.argv[3] ? new RegExp(process.argv[3]) : null;
const B = process.env.BASE ?? "http://localhost:3200";
fs.mkdirSync(out, { recursive: true });
const sizes = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const browser = await chromium.launch();
const audit = [], failed = [];

const kv = (page, key) => page.evaluate((k) => new Promise((res) => { const r = indexedDB.open("linkly"); r.onsuccess = () => { const g = r.result.transaction("kv").objectStore("kv").get(k); g.onsuccess = () => res(g.result); }; }), key);
const poll = async (f, ms = 30000) => { const t = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t > ms) throw Error("poll timeout"); await new Promise((r) => setTimeout(r, 200)); } };

// ---- seed once: age gate, the photosynthesis fixture, and a notebook made from pasted notes
async function seed() {
  const ctx = await browser.newContext({ viewport: sizes.desktop });
  const page = await ctx.newPage();
  await page.goto(B + "/onboarding");
  await page.getByLabel("Birth month").selectOption("6");
  await page.getByLabel("Birth year").selectOption("1996");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/\/new\/?$/);
  await poll(async () => (await kv(page, "profile"))?.onboarded);
  await page.waitForTimeout(700);
  const empty = await ctx.storageState({ indexedDB: true });
  await page.getByLabel("Title").fill("Water cycle");
  await page.getByLabel("Your notes").fill(WATER);
  await page.getByRole("button", { name: "Make my notes" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  const id = page.url().split("/nb/")[1];
  await poll(async () => { const n = ((await kv(page, "notebooks")) ?? []).find((n) => n.id === id); return n && !(n.pending?.length); });
  await page.waitForTimeout(900);
  await page.evaluate((nb) => new Promise((res) => { const r = indexedDB.open("linkly"); r.onsuccess = () => { const s = r.result.transaction("kv", "readwrite").objectStore("kv"); const g = s.get("notebooks"); g.onsuccess = () => { s.put([nb, ...(g.result ?? [])], "notebooks").onsuccess = () => res(); }; }; }), demoNotebook());
  const full = await ctx.storageState({ indexedDB: true });
  const quiz = (await kv(page, "notebooks")).find((n) => n.id === id).quiz;
  await ctx.close();
  return { empty, full, id, quiz };
}

function auditPage() {
  const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d", { willReadFrequently: true });
  const rgba = (s) => { g.clearRect(0, 0, 1, 1); g.fillStyle = s; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
  const lum = (x) => { const a = x.slice(0, 3).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
  const hex = (x) => "#" + x.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const W = document.documentElement.clientWidth, H = innerHeight, hits = {}, off = [];
  const covered = new Set();
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest("svg, .sr-only, script, style")) continue;
    const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
    if (!txt) continue;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || cs.visibility === "hidden") continue;
    if (r.right > W + 1 || r.left < -1) off.push(txt.slice(0, 50));
    if (cs.overflow === "hidden" && cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth) off.push("TRUNC " + txt.slice(0, 50));
    let op = 1, grad = false; const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e); op *= +s.opacity;
      const b = rgba(s.backgroundColor); const opaque = layers.some((l) => l[3] === 1);
      if (!opaque && s.backgroundImage.includes("gradient") && e !== document.body) grad = true;
      if (!opaque && b[3] > 0) layers.push(b);
    }
    if (op < 0.05) continue;
    let bg = rgba(getComputedStyle(document.body).backgroundColor); if (bg[3] < 1) bg = over(bg, [255, 255, 255, 1]);
    for (const l of layers.reverse()) bg = over(l, bg);
    const f0 = rgba(cs.webkitTextFillColor || cs.color); const fg = over([f0[0], f0[1], f0[2], f0[3] * op], bg);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); const ratio = (a + 0.05) / (b + 0.05);
    const px = parseFloat(cs.fontSize), large = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) {
      const dis = !!el.closest(":disabled,[aria-disabled=true]");
      const k = `${hex(fg)} on ${hex(bg)}`;
      (hits[k] ??= { ratio: +ratio.toFixed(2), n: 0, grad, dis, eg: [] }).n++;
      if (hits[k].eg.length < 4) hits[k].eg.push(`${px}px "${txt.slice(0, 36)}"${op < 1 ? " op" + op.toFixed(2) : ""}`);
    }
  }
  return { theme: document.documentElement.dataset.theme, bodyBg: hex(rgba(getComputedStyle(document.body).backgroundColor)), overflowX: document.documentElement.scrollWidth - W, off: [...new Set(off)], hits };
}

const settle = async (page) => {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1300);
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 2500))]));
};
async function shot(page, name, opts = {}) {
  await settle(page);
  await page.screenshot({ path: path.join(out, name + ".png"), ...opts });
  audit.push({ name, url: page.url().replace(B, ""), ...(await page.evaluate(auditPage)) });
}
const scrollMid = (page) => page.evaluate(() => { const el = document.scrollingElement; scrollTo({ top: Math.round((el.scrollHeight - innerHeight) / 2), behavior: "instant" }); return el.scrollHeight - innerHeight; });

const S = await seed();
const D = "/nb/demo-photosynthesis", N = "/nb/" + S.id;
const go = (u) => async (p) => { await p.goto(B + u); await settle(p); };
/** Step through a review of the pasted notebook until a multiple-choice question is on screen. */
async function toChoice(p) {
  await go(`/review?nb=${S.id}`)(p);
  for (let i = 0; i < 20; i++) {
    const card = p.getByTestId("review-question");
    await card.waitFor();
    if ((await card.getAttribute("data-kind")) === "choice") return;
    await card.getByRole("button", { name: "Don't know" }).filter({ visible: true }).click();
    await card.getByRole("status").getByRole("button").click();
  }
  throw Error("no choice question");
}
const answer = (wantRight) => async (p) => {
  await toChoice(p);
  const card = p.getByTestId("review-question");
  const h = (await card.getByRole("heading", { level: 2 }).textContent()).trim();
  const q = S.quiz.find((x) => x.question === h);
  await card.locator(".tile-duo").filter({ hasText: q.options[wantRight ? q.answer : (q.answer + 1) % q.options.length] }).first().click();
};
const mid = (u) => async (p) => { await go(u)(p); const m = await scrollMid(p); if (m < 40) console.log("note: no scroll on", u); };
const check = (f) => async (p) => { await f(p); await p.getByRole("button", { name: "Check" }).click(); };
/** Some study behind the sample notebook: strong, middling and missed items, an exam in nine days. */
const studied = async (p) => {
  await go(D)(p);
  await p.evaluate(() => new Promise((res) => {
    const day = 864e5, now = Date.now();
    const c = (kind, k) => ({ due: new Date(now + (k % 6) * day - day / 2).toISOString(), stability: kind === 0 ? 0.3 : kind === 1 ? 4 : 26, difficulty: 5, elapsed_days: 1, scheduled_days: 3, learning_steps: 0, reps: 3, lapses: kind === 0 ? 2 : 0, state: 2, last_review: new Date(now - day / 4).toISOString() });
    const d = new Date(now + 9 * day), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const r = indexedDB.open("linkly");
    r.onsuccess = () => { const s = r.result.transaction("kv", "readwrite").objectStore("kv"); const g = s.get("notebooks"); g.onsuccess = () => {
      s.put(g.result.map((n) => { let k = 0; return n.id !== "demo-photosynthesis" ? n : { ...n, examDate: key, maps: n.maps.map((m) => ({ ...m, links: m.links.map((l) => ({ ...l, status: "real", card: c([2, 2, 0, 1][k % 4], k++), history: [{ at: new Date(now - day).toISOString(), rating: 3, hintsUsed: 0, revealed: false }] })) })),
        recaps: [{ at: new Date(now - day).toISOString(), from: "talk", learned: ["Chlorophyll absorbs light energy, mostly red and blue."], shaky: ["What the light reactions hand on to the Calvin cycle."], cards: [{ front: "The light reactions make ATP and ____.", back: "NADPH" }, { front: "Why do the stomata matter for glucose?", back: "They let in the carbon dioxide that becomes glucose." }], ask: ["Why is green light mostly reflected?"], next: "Drill me on what NADPH carries" }] }; }), "notebooks").onsuccess = () => res(); }; };
  }));
};
const opened = (id) => async (p) => { await studied(p); await go(D + "/study#" + id)(p); await p.evaluate((x) => { for (const d of document.querySelectorAll("details")) { const on = d.id === x || d.textContent.startsWith(x); if (on) { d.open = true; d.scrollIntoView({ block: "start" }); scrollBy(0, -80); } } }, id); };
const mode = async (p, m) => { await studied(p); await go(D + "/ask?mode=" + m)(p); };
const drilled = async (p) => { await mode(p, "drill"); await p.getByRole("button", { name: "Start anywhere" }).click(); await p.getByRole("button", { name: "Say it another way" }).waitFor(); };
const screens = [
  ["talk-drill", (p) => mode(p, "drill")], ["talk-guide", (p) => mode(p, "guide")], ["talk-challenge", (p) => mode(p, "challenge")],
  ["talk-ways", async (p) => { await drilled(p); await p.getByRole("button", { name: "Say it another way" }).click(); }],
  ["talk-recap", async (p) => { await drilled(p); const b = p.getByPlaceholder("Answer, or name a topic"); await b.fill("chlorophyll, because it absorbs the light energy"); await b.press("Enter"); await p.getByRole("button", { name: "Wrap up" }).click(); await p.getByRole("article", { name: "What to keep" }).waitFor(); }],
  ["practice-weak", opened("weak")], ["practice-plan", opened("plan")], ["practice-takeaways", opened("Takeaways")],
  ["home-studied", async (p) => { await studied(p); await go("/home")(p); }], ["nb-studied", async (p) => { await studied(p); await go(D)(p); }],
  ["onboarding", go("/onboarding"), "fresh"],
  ["login", go("/login"), "fresh"],
  ["home-empty", go("/home"), "empty"],
  ["home", go("/home")], ["home-mid", mid("/home")],
  ["palette", async (p) => { await go("/home")(p); await p.keyboard.press("Control+k"); await p.getByTestId("command-palette").waitFor(); }],
  ["study", go("/study")], ["study-mid", mid("/study")],
  ["nb", go(D)], ["nb-guide", go(N)], ["nb-guide-mid", mid(N)],
  ["share", async (p) => { await go(N)(p); await p.getByRole("button", { name: "Share" }).first().click(); }],
  ["diagrams", go(D + "/diagrams")], ["diagrams-generated", go(N + "/diagrams")], ["practice", go(N + "/study")],
  ["new", go("/new")],
  ["review", toChoice], ["review-picked", answer(true)], ["review-right", check(answer(true))], ["review-wrong", check(answer(false))],
  ["review-long", async (p) => { await check(answer(false))(p); await settle(p); await p.evaluate(() => scrollTo(0, 1e6)); }],
  ["feed", go("/feed")],
  ["ask", go(D + "/ask")], ["talk", go("/talk")], ["play", go("/play")], ["session", go("/session")], ["nudge", go("/nudge")], ["learn", go(D + "/learn/" + "m_demo")], ["practice-end", mid(N + "/study")], ["diagrams-end", mid(D + "/diagrams")],
  ["settings", go("/settings")], ["settings-ai", go("/settings#ai")], ["settings-voice", go("/settings#voice")], ["settings-guard", go("/settings#scroll-guard")], ["settings-data", go("/settings#data")],
];
const run = async (name, fn) => { if (filter && !filter.test(name)) return; try { await fn(); console.log("ok", name); } catch (e) { failed.push(name); console.log("FAIL", name, String(e.message).split("\n")[0]); } };


const SZ = (process.env.SIZES ?? "1440x900,1366x768,390x844").split(",").map(x=>x.split("x").map(Number));
const THEMES = (process.env.THEMES ?? "light").split(",");
const rows = {};
const metrics = () => {
  const el = document.scrollingElement; const H = innerHeight;
  // inner scrollers
  const inner = [...document.querySelectorAll("body *")].filter(e => { const o = getComputedStyle(e).overflowY; return (o==="auto"||o==="scroll") && e.scrollHeight > e.clientHeight+4 && e.clientHeight>60 && e.getBoundingClientRect().width>0; }).map(e => (e.tagName.toLowerCase())+"."+String(e.className).slice(0,30)+" "+e.scrollHeight+"/"+e.clientHeight);
  let words=0, ctrl=0; for (const e of document.querySelectorAll("main *")) { const r=e.getBoundingClientRect(); if (r.top>H||r.bottom<0||!r.height) continue; if (/^(A|BUTTON|INPUT|TEXTAREA|SELECT|SUMMARY)$/.test(e.tagName)) ctrl++; for (const n of e.childNodes) if (n.nodeType===3) words += n.textContent.trim().split(/\s+/).filter(Boolean).length; }
  return { pct: Math.round(el.scrollHeight/H*100), over: el.scrollHeight-H, words, ctrl, inner, ox: el.scrollWidth-document.documentElement.clientWidth };
};
for (const [w,h] of SZ) for (const theme of THEMES) for (const [name, fn, state] of screens) {
  await run(`${name}-${theme}-${w}x${h}`, async () => {
    const mob = w<600;
    const ctx = await browser.newContext({ viewport:{width:w,height:h}, storageState: state === "fresh" ? undefined : state === "empty" ? S.empty : S.full, colorScheme: theme, hasTouch: mob, isMobile: mob });
    await ctx.addInitScript((t) => { try { localStorage.setItem("linkly-theme", t); } catch {} }, theme);
    const p = await ctx.newPage(); p.setDefaultTimeout(15000);
    try { await fn(p); await settle(p); const m = await p.evaluate(metrics); console.log("  ", name.padEnd(20), `${w}x${h}`, m.pct+"%", "over", m.over, "words", m.words, "ctrl", m.ctrl, m.ox>0?"OX"+m.ox:"", m.inner.join("; ")); await p.screenshot({ path: path.join(out, `${name}-${theme}-${w}x${h}.png`) }); if (process.env.FULL) await p.screenshot({ path: path.join(out, `${name}-${theme}-${w}x${h}-full.png`), fullPage: true }); } finally { await ctx.close(); }
  });
}
console.log("failed", failed.join(" "));
await browser.close();
