export const PREFERRED_CODE_LANG_STORAGE_KEY = "nhonvo_preferred_code_lang";

const NON_TABBABLE_LANGS = new Set(["", "code", "text", "txt", "plain", "plaintext"]);

const LANG_CANONICAL_MAP: Record<string, { key: string; label: string }> = {
  py: { key: "python", label: "PYTHON" },
  python: { key: "python", label: "PYTHON" },
  cs: { key: "csharp", label: "C#" },
  csharp: { key: "csharp", label: "C#" },
  "c#": { key: "csharp", label: "C#" },
  ts: { key: "typescript", label: "TS" },
  typescript: { key: "typescript", label: "TS" },
  tsx: { key: "tsx", label: "TSX" },
  js: { key: "javascript", label: "JS" },
  javascript: { key: "javascript", label: "JS" },
  jsx: { key: "jsx", label: "JSX" },
  cpp: { key: "cpp", label: "C++" },
  "c++": { key: "cpp", label: "C++" },
  cc: { key: "cpp", label: "C++" },
  c: { key: "c", label: "C" },
  java: { key: "java", label: "JAVA" },
  go: { key: "go", label: "GO" },
  golang: { key: "go", label: "GO" },
  rs: { key: "rust", label: "RUST" },
  rust: { key: "rust", label: "RUST" },
  kt: { key: "kotlin", label: "KOTLIN" },
  kotlin: { key: "kotlin", label: "KOTLIN" },
  swift: { key: "swift", label: "SWIFT" },
  sql: { key: "sql", label: "SQL" },
  sh: { key: "bash", label: "BASH" },
  bash: { key: "bash", label: "BASH" },
  shell: { key: "bash", label: "BASH" },
  zsh: { key: "bash", label: "BASH" },
};

export function normalizeCodeTabLanguage(rawLang: string): {
  key: string;
  label: string;
  tabbable: boolean;
} {
  const cleaned = rawLang.trim().toLowerCase().replace(/^language-/, "");
  if (NON_TABBABLE_LANGS.has(cleaned)) {
    return { key: "code", label: (cleaned || "code").toUpperCase(), tabbable: false };
  }
  const mapped = LANG_CANONICAL_MAP[cleaned];
  if (mapped) {
    return { ...mapped, tabbable: true };
  }
  return { key: cleaned, label: cleaned.toUpperCase(), tabbable: true };
}

/**
 * Given a sequence of sibling element descriptors, returns `[startIndex, endIndexExclusive]`
 * ranges of `>= 2` consecutive tabbable `.code-block-shell` siblings with distinct languages.
 */
export function findConsecutiveCodeTabRuns(
  siblings: ReadonlyArray<{ isCodeShell: boolean; langKey: string; tabbable: boolean }>
): Array<[number, number]> {
  const runs: Array<[number, number]> = [];
  let start = -1;
  const seen = new Set<string>();

  const flush = (endIdx: number) => {
    if (start >= 0 && endIdx - start >= 2) {
      runs.push([start, endIdx]);
    }
    start = -1;
    seen.clear();
  };

  for (let i = 0; i < siblings.length; i++) {
    const item = siblings[i];
    if (!item.isCodeShell || !item.tabbable) {
      flush(i);
      continue;
    }
    if (start === -1) {
      start = i;
      seen.add(item.langKey);
    } else if (seen.has(item.langKey)) {
      // Language repeated -> close previous run and start a fresh run at i
      flush(i);
      start = i;
      seen.add(item.langKey);
    } else {
      seen.add(item.langKey);
    }
  }
  flush(siblings.length);

  return runs;
}
