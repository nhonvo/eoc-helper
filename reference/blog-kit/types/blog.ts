export interface NoteHeading {
  depth: number;
  text: string;
  id: string;
}

export interface NoteMeta {
  slug: string;
  relPath: string;
  title: string;
  icon?: string;
  summary?: string;
  description: string;
  trackId: string;
  trackLabel: string;
  subgroup: string;
  tags: string[];
  status: "seedling" | "budding" | "evergreen";
  draft: boolean;
  publish: boolean;
  createdAt: string;
  updatedAt: string;
  wordCount: number;
  readingTimeMin: number;
  excerpt: string;
  headings: NoteHeading[];
  wikilinks: string[];
}

export interface NoteBacklink {
  slug: string;
  title: string;
  trackLabel: string;
  snippet?: string;
  matchedLink?: string;
}

export interface NoteDetail extends NoteMeta {
  html: string;
  rawMarkdown: string;
  backlinks: NoteBacklink[];
  prevNote: { slug: string; title: string } | null;
  nextNote: { slug: string; title: string } | null;
  /** Natural-order position inside the folder/subgroup series */
  series?: {
    position: number;
    total: number;
    folder: string | null;
    siblings?: Array<{ slug: string; title: string }>;
  } | null;
}

export interface TrackSummary {
  id: string;
  label: string;
  description: string;
  count: number;
  draftCount: number;
  subgroups: Array<{ name: string; count: number }>;
}

export interface VaultIndexPayload {
  totalNotes: number;
  publishedNotes: number;
  draftNotes: number;
  tracks: TrackSummary[];
  topTags: Array<{ tag: string; count: number }>;
  recentNotes: NoteMeta[];
  indexedAt: string;
}
