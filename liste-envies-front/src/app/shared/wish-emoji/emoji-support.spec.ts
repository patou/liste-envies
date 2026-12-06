import { describe, expect, it } from "vitest";
import { emojiSupporte, filtrerSupportes } from "./emoji-support";

describe("emoji-support", () => {
  it("sans canvas (tests), tout est considéré comme supporté et la liste reste intacte", () => {
    expect(emojiSupporte("🎾")).toBe(true);
    expect(emojiSupporte("🫠")).toBe(true);
    expect(filtrerSupportes(["🎾", "🫠", "👨‍👩‍👧"])).toEqual(["🎾", "🫠", "👨‍👩‍👧"]);
  });
});
