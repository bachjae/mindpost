import { describe, expect, it } from "vitest";
import { cleanTranscript, youtubeId } from "@/lib/import/youtube";

describe("youtubeId", () => {
  it("reads every common link", () => {
    for (const u of ["https://www.youtube.com/watch?v=aircAruvnKk", "youtube.com/watch?v=aircAruvnKk&t=30s", "https://youtu.be/aircAruvnKk?si=x", "https://m.youtube.com/watch?app=desktop&v=aircAruvnKk", "https://youtube.com/shorts/aircAruvnKk", "https://www.youtube.com/live/aircAruvnKk"])
      expect(youtubeId(u)).toBe("aircAruvnKk");
  });
  it("leaves everything else alone", () => {
    for (const u of ["", "photosynthesis", "https://example.com/watch?v=aircAruvnKk", "https://notyoutube.com/watch?v=aircAruvnKk", "https://youtube.com/@channel", "https://youtube.com/playlist?list=PLx", "see https://youtu.be/aircAruvnKk", "https://youtu.be/short"])
      expect(youtubeId(u)).toBeNull();
  });
});

describe("cleanTranscript", () => {
  it("drops timestamps from a copied transcript", () => {
    expect(cleanTranscript("0:00\nCells are small\n0:04\nand alive\n1:02:09\nso are you\n2:00\nend")).toBe("Cells are small and alive so are you end");
    expect(cleanTranscript("0:00 a b\n0:05 c\n0:09 d\n0:12 e")).toBe("a b c d e");
  });
  it("keeps ordinary notes", () => {
    const notes = "Timeline\n9:30 battle began\nThe army\nwon\nthen left";
    expect(cleanTranscript(notes)).toBe(notes);
  });
});
