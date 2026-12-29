import fs from "fs/promises";
import path from "path";
import { MANAGED_CONFIG_FILES, MCP_SCHEMAS_DIR } from "./paths";

export interface ConfigFilePayload {
  id: string;
  label: string;
  description: string;
  filePath: string;
  format: "markdown" | "json";
  editable: boolean;
  exists: boolean;
  sizeBytes: number;
  updatedAt: string | null;
  content: string;
}

export interface McpServerSummary {
  name: string;
  command: string | null;
  args: string[];
  envKeys: string[];
  tools: Array<{
    name: string;
    description: string;
  }>;
}

export async function listManagedConfigs(): Promise<ConfigFilePayload[]> {
  return Promise.all(
    MANAGED_CONFIG_FILES.map(async (cfg) => {
      try {
        const [content, stat] = await Promise.all([
          fs.readFile(cfg.filePath, "utf8"),
          fs.stat(cfg.filePath),
        ]);
        return {
          ...cfg,
          exists: true,
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
          content,
        };
      } catch {
        return {
          ...cfg,
          exists: false,
          sizeBytes: 0,
          updatedAt: null,
          content: cfg.format === "json" ? "{}\n" : "",
        };
      }
    })
  );
}

export async function saveManagedConfig(
  id: string,
  content: string
): Promise<ConfigFilePayload> {
  const target = MANAGED_CONFIG_FILES.find((c) => c.id === id);
  if (!target || !target.editable) {
    throw new Error(`Unknown or read-only config file: ${id}`);
  }

  if (target.format === "json") {
    try {
      JSON.parse(content);
    } catch (err) {
      throw new Error(
        `Invalid JSON syntax: ${err instanceof Error ? err.message : "parse error"}`
      );
    }
  }

  // Create automatic .bak backup before overwriting
  try {
    const existing = await fs.readFile(target.filePath, "utf8");
    await fs.writeFile(`${target.filePath}.bak`, existing, "utf8");
  } catch {
    // No existing file yet
  }

  await fs.mkdir(path.dirname(target.filePath), { recursive: true });
  await fs.writeFile(target.filePath, content, "utf8");

  const stat = await fs.stat(target.filePath);
  return {
    ...target,
    exists: true,
    sizeBytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
    content,
  };
}

export async function inspectMcpServers(): Promise<McpServerSummary[]> {
  const mcpConfigEntry = MANAGED_CONFIG_FILES.find(
    (c) => c.id === "mcp-config"
  );
  let configuredServers: Record<
    string,
    { command?: string; args?: string[]; env?: Record<string, string> }
  > = {};

  if (mcpConfigEntry) {
    try {
      const raw = await fs.readFile(mcpConfigEntry.filePath, "utf8");
      const parsed = JSON.parse(raw) as {
        mcpServers?: typeof configuredServers;
      };
      configuredServers = parsed.mcpServers ?? {};
    } catch {
      // Ignore parse error
    }
  }

  const schemaDirs = new Set<string>(Object.keys(configuredServers));
  try {
    const entries = await fs.readdir(MCP_SCHEMAS_DIR, { withFileTypes: true });
    for (const e of entries) {
      if (e.isDirectory()) schemaDirs.add(e.name);
    }
  } catch {
    // Ignore if MCP schemas dir doesn't exist
  }

  const summaries: McpServerSummary[] = [];
  for (const name of Array.from(schemaDirs).sort()) {
    const cfg = configuredServers[name];
    const tools: Array<{ name: string; description: string }> = [];
    const serverDir = path.join(MCP_SCHEMAS_DIR, name);

    try {
      const files = await fs.readdir(serverDir);
      for (const file of files.sort()) {
        if (!file.endsWith(".json")) continue;
        try {
          const raw = await fs.readFile(path.join(serverDir, file), "utf8");
          const parsed = JSON.parse(raw) as {
            name?: string;
            description?: string;
          };
          tools.push({
            name: parsed.name || file.replace(/\.json$/, ""),
            description: parsed.description || "",
          });
        } catch {
          // Ignore malformed schema
        }
      }
    } catch {
      // No schema dir
    }

    summaries.push({
      name,
      command: cfg?.command ?? null,
      args: cfg?.args ?? [],
      envKeys: Object.keys(cfg?.env ?? {}),
      tools,
    });
  }

  return summaries;
}


export async function getConfigBackup(id: string): Promise<{
  hasBackup: boolean;
  backupContent: string | null;
  backupUpdatedAt: string | null;
}> {
  const target = MANAGED_CONFIG_FILES.find((c) => c.id === id);
  if (!target) throw new Error(`Unknown config id: ${id}`);
  const bakPath = `${target.filePath}.bak`;
  try {
    const [content, stat] = await Promise.all([
      fs.readFile(bakPath, "utf8"),
      fs.stat(bakPath),
    ]);
    return {
      hasBackup: true,
      backupContent: content,
      backupUpdatedAt: stat.mtime.toISOString(),
    };
  } catch {
    return { hasBackup: false, backupContent: null, backupUpdatedAt: null };
  }
}

export async function restoreConfigBackup(
  id: string
): Promise<ConfigFilePayload> {
  const target = MANAGED_CONFIG_FILES.find((c) => c.id === id);
  if (!target || !target.editable) {
    throw new Error(`Unknown or read-only config id: ${id}`);
  }
  const bakPath = `${target.filePath}.bak`;
  const backupContent = await fs.readFile(bakPath, "utf8");
  return saveManagedConfig(id, backupContent);
}

export async function getMcpToolSchema(
  server: string,
  tool: string
): Promise<Record<string, unknown> | null> {
  if (
    !/^[a-zA-Z0-9._-]+$/.test(server) ||
    !/^[a-zA-Z0-9._-]+$/.test(tool)
  ) {
    return null;
  }
  const schemaPath = path.join(MCP_SCHEMAS_DIR, server, `${tool}.json`);
  try {
    const raw = await fs.readFile(schemaPath, "utf8");
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}
