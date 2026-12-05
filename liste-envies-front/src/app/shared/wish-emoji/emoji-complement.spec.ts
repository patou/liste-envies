import { describe, expect, it } from "vitest";
import { emojiComplement } from "./emoji-complement";

describe("complément emojibase (libellés français, strict)", () => {
  it("trouve un emoji pour des mots absents du dictionnaire", async () => {
    expect(await emojiComplement("Cerf-volant")).toBe("🪁");
    expect(await emojiComplement("Boomerang")).toBe("🪃");
    expect(await emojiComplement("Un hamster")).toBe("🐹");
  });

  it("utilise la description quand le titre ne dit rien", async () => {
    expect(await emojiComplement("Pour Léo", "un cerf-volant et un boomerang")).not.toBeNull();
  });

  it("renvoie null (donc 🎁 côté carte) quand rien de fiable ne correspond", async () => {
    expect(await emojiComplement("Zzzz qqqq")).toBeNull();
    expect(await emojiComplement("", null)).toBeNull();
    expect(await emojiComplement("Rien de précis")).toBeNull();
  });
});
