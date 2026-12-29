export interface QuizBlockPayload {
  question: string;
  options: string[];
  answerIndex: number;
  explanation?: string;
}

export function parseQuizBlockPayload(raw: string): QuizBlockPayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        question?: unknown;
        options?: unknown;
        answerIndex?: unknown;
        answer?: unknown;
        explanation?: unknown;
      };
      const question =
        typeof parsed.question === "string" ? parsed.question.trim() : "";
      const options = Array.isArray(parsed.options)
        ? parsed.options
            .map((o) => String(o ?? "").trim())
            .filter((o) => o.length > 0)
        : [];
      if (!question || options.length < 2) return null;

      let answerIndex = 0;
      if (
        typeof parsed.answerIndex === "number" &&
        Number.isInteger(parsed.answerIndex) &&
        parsed.answerIndex >= 0 &&
        parsed.answerIndex < options.length
      ) {
        answerIndex = parsed.answerIndex;
      } else if (
        typeof parsed.answer === "number" &&
        Number.isInteger(parsed.answer) &&
        parsed.answer >= 0 &&
        parsed.answer < options.length
      ) {
        answerIndex = parsed.answer;
      } else if (typeof parsed.answer === "string") {
        const found = options.findIndex(
          (o) => o.toLowerCase() === String(parsed.answer).trim().toLowerCase()
        );
        if (found >= 0) answerIndex = found;
      }

      const explanation =
        typeof parsed.explanation === "string" && parsed.explanation.trim()
          ? parsed.explanation.trim()
          : undefined;

      return { question, options, answerIndex, explanation };
    } catch {
      // Fall through to checklist parser
    }
  }

  const lines = trimmed.split(/\r?\n/);
  const questionParts: string[] = [];
  const options: string[] = [];
  const explanationParts: string[] = [];
  let answerIndex = -1;
  let seenOption = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const optMatch = line.match(/^[-*+]\s*\[([ xX])\]\s+(.+)$/);
    if (optMatch) {
      seenOption = true;
      const isCorrect = optMatch[1].toLowerCase() === "x";
      if (isCorrect && answerIndex === -1) {
        answerIndex = options.length;
      }
      options.push(optMatch[2].trim());
      continue;
    }

    const explPrefix = line.match(/^(?:explanation|why|rationale)\s*:\s*(.+)$/i);
    if (explPrefix) {
      explanationParts.push(explPrefix[1].trim());
      continue;
    }

    if (line.startsWith(">")) {
      const cleanedQuote = line
        .replace(/^>\s*(?:\[![A-Za-z]+\][+-]?\s*)?/, "")
        .replace(/^(?:explanation|why)\s*:\s*/i, "")
        .trim();
      if (cleanedQuote) explanationParts.push(cleanedQuote);
      continue;
    }

    if (!seenOption) {
      const cleanedQ = line
        .replace(/^#{1,6}\s+/, "")
        .replace(/^(?:q|question)\s*:\s*/i, "")
        .trim();
      if (cleanedQ) questionParts.push(cleanedQ);
    } else {
      explanationParts.push(line);
    }
  }

  const question = questionParts.join(" ").trim();
  if (!question || options.length < 2) return null;

  return {
    question,
    options,
    answerIndex: answerIndex >= 0 ? answerIndex : 0,
    explanation:
      explanationParts.length > 0
        ? explanationParts.join(" ").trim()
        : undefined,
  };
}
