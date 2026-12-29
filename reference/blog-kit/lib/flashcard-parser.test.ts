import { describe, expect, it } from "vitest";
import { extractMarkdownFlashcards } from "./flashcard-parser";

describe("extractMarkdownFlashcards", () => {
  it("extracts Q :: A flashcards and strips list markers and #flashcard tags", () => {
    const md = [
      "---",
      "title: Test :: Not a card",
      "---",
      "- What is RRF? :: Reciprocal Rank Fusion #flashcard",
      "1. Time complexity of binary search? :: O(log n)",
    ].join("\n");

    const cards = extractMarkdownFlashcards("algorithms/search", md);
    expect(cards).toHaveLength(2);
    expect(cards[0].question).toBe("What is RRF?");
    expect(cards[0].answer).toBe("Reciprocal Rank Fusion");
    expect(cards[1].question).toBe("Time complexity of binary search?");
    expect(cards[1].answer).toBe("O(log n)");
  });

  it("ignores :: inside fenced code blocks and inline code", () => {
    const md = [
      "```cpp",
      "std::cout << 1;",
      "```",
      "Use `std::vector` in C++.",
      "What does HTTP 429 mean? :: Too Many Requests",
    ].join("\n");

    const cards = extractMarkdownFlashcards("cpp/basics", md);
    expect(cards).toHaveLength(1);
    expect(cards[0].question).toBe("What does HTTP 429 mean?");
  });

  it("generates deterministic cardId across repeated parses", () => {
    const a = extractMarkdownFlashcards("net/http", "Idempotent verb? :: PUT");
    const b = extractMarkdownFlashcards("net/http", "  idempotent verb? :: PUT  ");
    expect(a[0].cardId).toBe(b[0].cardId);
  });
});
