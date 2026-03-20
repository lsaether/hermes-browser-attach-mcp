import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import YAML from "yaml";
import { z } from "zod";
import type { AppConfig } from "./types.js";

const profileSchema = z.object({
  browserKind: z.enum(["chrome", "brave", "edge", "chromium", "custom"]),
  attachOnly: z.boolean().default(true),
  userDataDir: z.string().optional(),
});

const configSchema = z
  .object({
    server: z.object({
      name: z.string().min(1),
      version: z.string().min(1),
    }),
    logging: z.object({
      level: z.enum(["debug", "info", "warn", "error"]),
    }),
    chromeMcp: z.object({
      command: z.string().min(1).default("npx"),
      args: z.array(z.string()).default([
        "-y",
        "chrome-devtools-mcp@latest",
        "--autoConnect",
        "--experimentalStructuredContent",
        "--experimental-page-id-routing",
      ]),
      connectionTimeoutMs: z.number().int().min(1000).max(120000).default(15000),
    }),
    defaultProfile: z.string().min(1),
    profiles: z.record(z.string().min(1), profileSchema),
  })
  .superRefine((value, ctx) => {
    if (!value.profiles[value.defaultProfile]) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["defaultProfile"],
        message: `Default profile \"${value.defaultProfile}\" is not defined in profiles.`,
      });
    }
  });

const DEFAULT_CONFIG_CANDIDATES = [
  "hermes-browser-attach-mcp.config.json",
  "hermes-browser-attach-mcp.config.yaml",
  "hermes-browser-attach-mcp.config.yml",
];

function resolveConfigPath(): string {
  const cliPath = process.argv[2];
  if (cliPath) {
    return path.resolve(cliPath);
  }

  const envPath = process.env.HERMES_CHROME_CTRL_CONFIG;
  if (envPath) {
    return path.resolve(envPath);
  }

  for (const candidate of DEFAULT_CONFIG_CANDIDATES) {
    const candidatePath = path.resolve(candidate);
    if (existsSync(candidatePath)) {
      return candidatePath;
    }
  }

  throw new Error(`No config file found. Expected one of: ${DEFAULT_CONFIG_CANDIDATES.join(", ")}`);
}

function parseConfigFile(filePath: string): unknown {
  const raw = readFileSync(filePath, "utf8");
  const extension = path.extname(filePath).toLowerCase();

  if (extension === ".yaml" || extension === ".yml") {
    return YAML.parse(raw);
  }

  return JSON.parse(raw);
}

function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const field = issue.path.length > 0 ? issue.path.join(".") : "root";
      return `- ${field}: ${issue.message}`;
    })
    .join("\n");
}

function expandHomeDir(inputPath?: string): string | undefined {
  const trimmed = inputPath?.trim();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed === "~") {
    return os.homedir();
  }
  if (trimmed.startsWith("~/")) {
    return path.join(os.homedir(), trimmed.slice(2));
  }
  return trimmed;
}

export function loadConfig(): AppConfig {
  const filePath = resolveConfigPath();

  let parsed: unknown;
  try {
    parsed = parseConfigFile(filePath);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to parse config file at ${filePath}: ${message}`);
  }

  const result = configSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`Invalid config file at ${filePath}:\n${formatZodError(result.error)}`);
  }

  const cfg = result.data;
  for (const profile of Object.values(cfg.profiles)) {
    profile.userDataDir = expandHomeDir(profile.userDataDir);
  }

  return cfg;
}
