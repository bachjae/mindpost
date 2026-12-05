// Landing hero fit at 30 sizes: node HANDOFF/visual/hero.mjs <outDir>  (BASE defaults to http://localhost:3200)
import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../../linkly/app/package.json", import.meta.url))("@playwright/test");
const out = process.argv[2] ?? "HANDOFF/visual/hero-out"; 
import fs from "node:fs"; fs.mkdirSync(out, { recursive: true });
const sizes = [[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[600,960],[768,1024],[820,1180],[912,1368],[1024,600],[1024,768],[1024,1366],[1280,600],[1280,720],[1280,800],[1366,625],[1366,768],[1440,700],[1440,900],[1536,730],[1536,864],[1680,1050],[1920,945],[1920,1080],[2560,1300],[2560,1440],[3440,1440],[3840,2160],[844,390]];
const b = await chromium.launch();
for (const [w,h] of sizes) {
  const p = await b.newPage({ viewport:{width:w,height:h} });
  await p.goto(`${process.env.BASE ?? "http://localhost:3200"}/`); await p.waitForTimeout(500);
  const r = await p.evaluate(() => [...document.querySelectorAll("main > section")].map(s => { const c = s.getBoundingClientRect(); let bottom=0; for (const e of s.querySelectorAll("*")) { const q=e.getBoundingClientRect(); if(q.height && !e.closest('.sr-only')) bottom=Math.max(bottom,q.bottom);} return { top:Math.round(c.top+scrollY), bottom:Math.round(c.bottom+scrollY), vis:Math.round(bottom+scrollY) }; }));
  const rel = r.map((s,i)=> i===0 ? `hero ${s.bottom} (content ${s.vis})` : Math.round((s.bottom-s.top)/h*100)+"%");
  console.log(`${w}x${h}`.padEnd(10), (r[0].bottom>=h-1 && r[0].vis<=h) ? "OK " : r[0].vis>h ? "CUT" : "PEEK "+(h-r[0].bottom), rel.join(" | "));
  await p.screenshot({ path: `${out}/${w}x${h}.png` });
  await p.close();
}
await b.close();
