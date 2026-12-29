import crypto from "node:crypto";

export interface ExtractedFlashcard {
  cardId: string;
  slug: string;
  question: string;
  answer: string;
  line: number;
}

function buildCardId(slug: string, question: string): string {
  return crypto
    .createHash("sha256")
    .update(`${slug}::${question.trim().toLowerCase()}`)
    .digest("hex")
    .slice(0, 12);
}

/**
 * Extracts portable `Question :: Answer` inline flashcards from Obsidian Markdown,
 * safely skipping YAML frontmatter, fenced code blocks (``` / ~~~), and inline code spans.
 */
export function extractMarkdownFlashcards(
  slug: string,
  markdown: string
): ExtractedFlashcard[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const cards: ExtractedFlashcard[] = [];

  let inFrontmatter = false;
  let inFence = false;
  let fenceChar = "";

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (i === 0 && trimmed === "---") {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (trimmed === "---") inFrontmatter = false;
      continue;
    }

    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      const char = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = char;
      } else if (char === fenceChar) {
        inFence = false;
        fenceChar = "";
      }
      continue;
    }
    if (inFence) continue;

    // Strip inline code spans before checking for `::` separator
    const withoutInlineCode = trimmed.replace(/`[^`]+`/g, "");
    if (!withoutInlineCode.includes("::")) continue;

    const sepIdx = trimmed.indexOf("::");
    if (sepIdx <= 0) continue;

    const question = trimmed
      .slice(0, sepIdx)
      .replace(/^[-*+]\s+/, "")
      .replace(/^\d+\.\s+/, "")
      .trim();
    const answer = trimmed
      .slice(sepIdx + 2)
      .replace(/#flashcard\b/gi, "")
      .trim();

    if (!question || !answer) continue;

    cards.push({
      cardId: buildCardId(slug, question),
      slug,
      question,
      answer,
      line: i + 1,
    });
  }

  return cards;
}
