const FOLDER_DISPLAY_OVERRIDES: Record<string, string> = {
  "01_dsa": "DSA & Algorithms",
  "02_engineering": "Engineering & System Design",
  "03_languages": "Languages",
  "04_certifications": "AI & Certifications",
  "04_mandarin": "Mandarin",
  "01_english": "English",
  "02_japanese": "Japanese",
  "03_korean": "Korean",
  dsa: "DSA & Algorithms",
  tech: "Engineering & System Design",
  engineering: "Engineering & System Design",
  languages: "Languages",
  certs: "AI & Certifications",
  certifications: "AI & Certifications",
};

const ACRONYM_MAP: Record<string, string> = {
  dsa: "DSA",
  ai: "AI",
  ml: "ML",
  llm: "LLM",
  llms: "LLMs",
  nlp: "NLP",
  rag: "RAG",
  sql: "SQL",
  nosql: "NoSQL",
  api: "API",
  apis: "APIs",
  http: "HTTP",
  https: "HTTPS",
  tcp: "TCP",
  udp: "UDP",
  dns: "DNS",
  aws: "AWS",
  gcp: "GCP",
  ci: "CI",
  cd: "CD",
  ui: "UI",
  ux: "UX",
  oop: "OOP",
  solid: "SOLID",
  dotnet: ".NET",
  csharp: "C#",
  js: "JS",
  ts: "TS",
  k8s: "K8s",
  ielts: "IELTS",
  hsk: "HSK",
  bfs: "BFS",
  dfs: "DFS",
  dp: "DP",
  os: "OS",
  db: "DB",
  orm: "ORM",
  ef: "EF",
  asp: "ASP",
  jwt: "JWT",
  oauth: "OAuth",
  grpc: "gRPC",
  rest: "REST",
  graphql: "GraphQL",
  css: "CSS",
  html: "HTML",
  dom: "DOM",
  pwa: "PWA",
  ssr: "SSR",
  ssg: "SSG",
  isr: "ISR",
  v2: "v2",
  v3: "v3",
};

const GENERIC_EXACT_RE =
  /^(part\s*\d+|theory|overview|readme|index|lesson\s*\d+|module\s*\d+|unit\s*\d+|chapter\s*\d+|intro(?:duction)?|summary|notes?|practice|exercises?|vocabulary|grammar|cheat\s*sheet)$/i;

const GENERIC_PREFIX_RE =
  /^(part|lesson|module|chapter|section)\s*\d+\s*[:\-–—]/i;

function titleCaseToken(token: string): string {
  const lower = token.toLowerCase();
  if (ACRONYM_MAP[lower]) return ACRONYM_MAP[lower];
  if (/^\d+$/.test(token)) return token;
  if (/^v\d+(\.\d+)?$/i.test(token)) return token.toLowerCase();
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

/**
 * Converts numbered / snake_case / kebab-case vault folder slugs into clean
 * human-readable display names (e.g. `01_dsa` -> `DSA & Algorithms`,
 * `04_mandarin` -> `Mandarin`, `01_core_patterns` -> `Core Patterns`).
 */
export function formatFolderDisplayName(name: string): string {
  const raw = name.trim();
  if (!raw) return "";

  const lower = raw.toLowerCase();
  if (FOLDER_DISPLAY_OVERRIDES[lower]) {
    return FOLDER_DISPLAY_OVERRIDES[lower];
  }

  // Strip leading numeric ordering prefix like `01_`, `04-`, `12 `
  const withoutPrefix = raw.replace(/^\d+[-_\s]+/, "");
  const cleanBase = withoutPrefix || raw;

  const overrideAfterStrip = FOLDER_DISPLAY_OVERRIDES[cleanBase.toLowerCase()];
  if (overrideAfterStrip) {
    return overrideAfterStrip;
  }

  const tokens = cleanBase
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  if (tokens.length === 0) return raw;
  return tokens.map(titleCaseToken).join(" ");
}

/**
 * Disambiguates generic note titles (like `Part 1: Theory`, `Overview`, `README`,
 * `Lesson 2`) by prepending the human-formatted parent folder name from `relPath`
 * or `slug` (e.g. `Mandarin · Part 1: Theory` or `Unit 04 · Part 1: Theory`).
 */
export function formatNoteDisplayTitle(title: string, relPath?: string): string {
  const cleanTitle = title.trim();
  if (!cleanTitle) return cleanTitle;
  if (!relPath || !relPath.trim()) return cleanTitle;

  const isGeneric =
    GENERIC_EXACT_RE.test(cleanTitle) || GENERIC_PREFIX_RE.test(cleanTitle);
  if (!isGeneric) return cleanTitle;

  const segments = relPath
    .replace(/\\/g, "/")
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);

  // Need at least one parent folder before the filename/leaf slug
  if (segments.length < 2) return cleanTitle;

  // Walk backwards from immediate parent folder to find the first meaningful context
  let parentName = "";
  for (let i = segments.length - 2; i >= 0; i--) {
    const formatted = formatFolderDisplayName(segments[i]);
    if (formatted) {
      parentName = formatted;
      break;
    }
  }

  if (!parentName) return cleanTitle;

  // Avoid duplicating context if the title already starts with or contains parentName
  if (cleanTitle.toLowerCase().includes(parentName.toLowerCase())) {
    return cleanTitle;
  }

  return `${parentName} · ${cleanTitle}`;
}
