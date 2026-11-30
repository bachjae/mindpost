// Notes first: whatever comes in is written up as a study guide, the practice material follows in the
// background, and questions are answered by choosing or typing (in Practice, the pop quiz, and Match).
import { test, expect } from "./fixtures";
import { createNotebookFromText, passAgeGate, readKv, readNotebooks, WATER_NOTES } from "./helpers";

test("pasted notes become a study guide; cards, a quiz and diagrams follow on their own", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  // The guide: key terms marked and listed, with the original kept underneath.
  await expect(page.getByRole("heading", { name: "Key terms" })).toBeVisible();
  await expect(page.locator("#key-terms").getByText("Evaporation", { exact: true })).toBeVisible();
  await expect(page.getByText("What you brought in")).toBeVisible();
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  expect(nb.guide).toContain("## Key terms");
  expect(nb.notes).toBe(WATER_NOTES);
  expect(nb.pending).toBeUndefined();
  expect(nb.flashcards.length).toBeGreaterThanOrEqual(6);
  expect(nb.quiz.length).toBeGreaterThanOrEqual(4);
  expect(nb.maps.length).toBeGreaterThanOrEqual(1);
  // No card is asked twice in different words.
  const fronts = nb.flashcards.map((c: { front: string }) => c.front.toLowerCase().replace(/^what (is|are) /, "").replace(/\?$/, ""));
  expect(new Set(fronts).size).toBe(fronts.length);
  // The other tabs are there, and the diagrams have their own page now.
  await page.getByRole("navigation", { name: "Notebook" }).getByRole("link", { name: "Diagrams" }).click();
  await page.waitForURL(new RegExp(`/nb/${id}/diagrams$`));
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
});

test("one box works out what it was given: a topic, a flashcard export, or notes", async ({ page }) => {
  await passAgeGate(page, undefined, { sample: false });
  const box = page.getByLabel("Your notes");
  const detected = page.getByTestId("detected");
  await box.fill("How do vaccines work?");
  await expect(detected).toContainText("a topic to learn");
  await expect(page.getByRole("button", { name: "Write my notes" })).toBeEnabled();
  await box.fill(WATER_NOTES);
  await expect(detected).toContainText("notes");
  await expect(page.getByRole("button", { name: "Make my notes" })).toBeEnabled();
  // A flashcard export (term, tab, meaning) is read as cards and imported as they are.
  await box.fill("mitosis\tcell division that makes two identical cells\nmeiosis\tcell division that makes gametes\nATP\tthe energy currency of the cell");
  await expect(detected).toContainText("3 flashcards");
  await page.getByRole("button", { name: "Import 3 cards" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  const id = page.url().split("/nb/")[1];
  await expect.poll(async () => (await readNotebooks(page)).find((n) => n.id === id)?.flashcards?.length).toBe(3);
  await expect(page.locator("#key-terms").getByText("mitosis", { exact: true })).toBeVisible();
});

test("practice: a quiz question is answered by choosing, and it counts", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  await page.goto(`/feed?nb=${id}`);
  const card = page.getByTestId("quick-question").first();
  await expect(card).toHaveAttribute("data-kind", "choice");
  // The first card is a new quiz question: pick the right option, whichever it is.
  const question = (await card.locator("p").first().textContent()) ?? "";
  const q = nb.quiz.find((x: { question: string }) => x.question === question.trim());
  expect(q, `quiz question "${question}"`).toBeTruthy();
  await card.getByRole("button", { name: q.options[q.answer], exact: false }).first().click();
  await expect(card.getByRole("status")).toContainText("Right");
  await expect(card.getByRole("status")).toContainText("XP");
  // Scheduled for review, counted for today, and points earned.
  await expect.poll(async () => (await readNotebooks(page)).find((n) => n.id === id).quiz.find((x: { id: string }) => x.id === q.id).card?.reps).toBe(1);
  await expect.poll(async () => (await readKv(page, "profile")).xp).toBeGreaterThanOrEqual(10);
});

test("pop quiz: a question pops up, the term is typed, and a small typo still counts", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  // Leave only a term card, so the question is one to type.
  await page.evaluate(
    (nbId) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("linkly");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const store = req.result.transaction("kv", "readwrite").objectStore("kv");
          const g = store.get("notebooks");
          g.onsuccess = () => {
            const nbs = (g.result ?? []).map((n: { id: string; flashcards: { front: string }[] }) => (n.id === nbId ? { ...n, quiz: [], flashcards: n.flashcards.filter((c) => c.front === "Evaporation") } : n));
            const put = store.put(nbs, "notebooks");
            put.onsuccess = () => resolve();
            put.onerror = () => reject(put.error);
          };
        };
      }),
    id,
  );
  await page.goto("/settings");
  await page.getByRole("button", { name: "Try one now" }).click();
  const pop = page.getByTestId("pop-quiz");
  await expect(pop).toBeVisible();
  await expect(pop.getByTestId("quick-question")).toHaveAttribute("data-kind", "type");
  await pop.getByLabel("Your answer").fill("evaporaton"); // one letter short
  await pop.getByRole("button", { name: "Check" }).click();
  await expect(pop.getByRole("status")).toContainText("Right");
  await pop.getByRole("button", { name: "Got it" }).click();
  await expect(pop).toBeHidden();
  await expect.poll(async () => Object.values((await readKv(page, "profile")).days as Record<string, { reviews: number }>)[0]?.reviews).toBe(1);
  // It can be turned off.
  await page.getByRole("radio", { name: "Off" }).click();
  await expect.poll(async () => (await readKv(page, "profile")).popQuiz).toBe("off");
});

test("match: pair every term with its meaning", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  await page.goto(`/play?nb=${id}`);
  await expect(page.getByRole("heading", { name: "Match" })).toBeVisible();
  const tiles = page.getByRole("list", { name: "Tiles" }).getByRole("button");
  await expect(tiles).toHaveCount(12);
  const texts = await tiles.allTextContents();
  const terms: { front: string; back: string }[] = nb.flashcards.filter((c: { front: string }) => texts.includes(c.front));
  expect(terms).toHaveLength(6);
  for (const t of terms) {
    await tiles.filter({ hasText: new RegExp(`^${t.front}$`) }).click();
    // Its meaning is the tile that starts the way the card's back does (the term itself is blanked out).
    const start = t.back.replace(new RegExp(t.front, "gi"), "____").slice(0, 30);
    await tiles.filter({ hasText: start }).first().click();
  }
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
  await expect.poll(async () => Object.values((await readKv(page, "profile")).days as Record<string, { reviews: number }>)[0]?.reviews).toBe(6);
});

test("review: a round of mixed questions; one answered wrong comes back at the end", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  await page.goto(`/review?nb=${id}`);
  const asked: string[] = [];
  const kinds = new Set<string>();
  let right = 0;
  for (let guard = 0; guard < 40; guard++) {
    if (await page.getByTestId("review-done").isVisible()) break;
    const card = page.getByTestId("review-question");
    await expect(card).toBeVisible();
    const heading = ((await card.getByRole("heading", { level: 2 }).textContent()) ?? "").trim();
    const kind = (await card.getAttribute("data-kind")) ?? "";
    kinds.add(kind);
    const text = kind === "choice" ? heading : ((await card.locator("p.sheet").textContent()) ?? "").trim();
    // The first question is missed on purpose; quiz questions after it are answered right.
    if (asked.length > 0 && kind === "choice") {
      const q = nb.quiz.find((x: { question: string }) => x.question === heading);
      await card.getByRole("button", { name: q.options[q.answer], exact: false }).first().click();
      await card.getByRole("button", { name: "Check" }).click();
      await expect(card.getByRole("status")).toContainText(/Nice|in a row/);
      right++;
    } else {
      await card.getByRole("button", { name: "Don't know" }).first().click();
    }
    asked.push(text);
    await card.getByRole("status").getByRole("button").click();
  }
  await expect(page.getByTestId("review-done")).toBeVisible();
  expect(kinds).toEqual(new Set(["choice", "type"]));
  // The missed first question came back once, later in the round; nothing was asked a third time.
  expect(asked.filter((t) => t === asked[0])).toHaveLength(2);
  expect(asked.indexOf(asked[0], 1)).toBeGreaterThan(asked.length / 2);
  expect(Math.max(...asked.map((t) => asked.filter((u) => u === t).length))).toBe(2);
  await expect(page.getByTestId("review-done")).toContainText(`${right} of ${asked.length} right`);
  await expect.poll(async () => Object.values((await readKv(page, "profile")).days as Record<string, { reviews: number }>)[0]?.reviews).toBe(asked.length);
});

test("learn: the notes are read a section at a time, each followed by its questions", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  await page.getByRole("link", { name: "Learn step by step" }).click();
  await page.waitForURL(/\/session\?mode=lesson/);
  const lesson = page.getByTestId("lesson");
  await expect(lesson).toBeVisible();
  // First the section itself, with its key terms marked.
  await expect(lesson.getByText("Evaporation").first()).toBeVisible();
  let answered = 0;
  for (let guard = 0; guard < 40; guard++) {
    if (await page.getByTestId("lesson-done").isVisible()) break;
    const read = lesson.getByRole("button", { name: /I've read it|Next section|Finish/ });
    const card = lesson.getByTestId("quick-question");
    if (await card.isVisible()) {
      if ((await card.getAttribute("data-kind")) === "choice") {
        const question = ((await card.locator("p").first().textContent()) ?? "").trim();
        const q = nb.quiz.find((x: { question: string }) => x.question === question);
        await card.getByRole("button", { name: q.options[q.answer], exact: false }).first().click();
        await expect(card.getByRole("status")).toContainText("Right");
      } else {
        await card.getByRole("button", { name: "Don't know" }).click();
      }
      answered++;
      await card.getByRole("button", { name: /Next question|Next section|Finish/ }).click();
    } else await read.click();
  }
  await expect(page.getByTestId("lesson-done")).toBeVisible();
  expect(answered).toBeGreaterThanOrEqual(3);
  await expect(page.getByTestId("lesson-done")).toContainText(`of ${answered} right`);
  // Every answer counted as a review.
  await expect.poll(async () => Object.values((await readKv(page, "profile")).days as Record<string, { reviews: number }>)[0]?.reviews).toBe(answered);
});
