import { describe, expect, it } from "vitest";
import {
  formatFolderDisplayName,
  formatNoteDisplayTitle,
} from "./note-display";

describe("T073: formatFolderDisplayName", () => {
  it("maps canonical numbered track and language folder slugs to clean human names", () => {
    expect(formatFolderDisplayName("01_dsa")).toBe("DSA & Algorithms");
    expect(formatFolderDisplayName("02_engineering")).toBe(
      "Engineering & System Design"
    );
    expect(formatFolderDisplayName("03_languages")).toBe("Languages");
    expect(formatFolderDisplayName("04_certifications")).toBe(
      "AI & Certifications"
    );
    expect(formatFolderDisplayName("04_mandarin")).toBe("Mandarin");
  });

  it("strips leading numeric prefixes and title-cases snake/kebab folders with acronyms", () => {
    expect(formatFolderDisplayName("01_core_patterns")).toBe("Core Patterns");
    expect(formatFolderDisplayName("02_dotnet_9_web_api")).toBe(
      ".NET 9 Web API"
    );
    expect(formatFolderDisplayName("unit_04")).toBe("Unit 04");
    expect(formatFolderDisplayName("03-sql-indexing")).toBe("SQL Indexing");
  });
});

describe("T073: formatNoteDisplayTitle", () => {
  it("prepends formatted parent folder name for generic Part/Theory/Overview/README titles", () => {
    expect(
      formatNoteDisplayTitle(
        "Part 1: Theory",
        "03_languages/04_mandarin/01_part-1-theory.md"
      )
    ).toBe("Mandarin · Part 1: Theory");

    expect(
      formatNoteDisplayTitle(
        "Part 1: Theory",
        "03_languages/04_mandarin/unit_04/01_part-1-theory.md"
      )
    ).toBe("Unit 04 · Part 1: Theory");

    expect(
      formatNoteDisplayTitle("Overview", "01_dsa/01_core_patterns/overview.md")
    ).toBe("Core Patterns · Overview");

    expect(
      formatNoteDisplayTitle("README", "02_engineering/03_redis/README.md")
    ).toBe("Redis · README");
  });

  it("leaves already-specific titles or titles without relPath untouched", () => {
    expect(
      formatNoteDisplayTitle(
        "Two Pointers & Sliding Window",
        "01_dsa/01_core_patterns/02_two-pointers.md"
      )
    ).toBe("Two Pointers & Sliding Window");

    expect(formatNoteDisplayTitle("Part 1: Theory")).toBe("Part 1: Theory");

    expect(
      formatNoteDisplayTitle(
        "Mandarin · Part 1: Theory",
        "03_languages/04_mandarin/01_part-1-theory.md"
      )
    ).toBe("Mandarin · Part 1: Theory");
  });
});
