/* Adds the clip studio to the Claude desktop app's list of local servers. */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const HOME = process.env.CLIPSTUDIO_HOME || path.join(process.env.LOCALAPPDATA || path.join(homedir(), ".local", "share"), "ClipStudio");
const ADDRESS = `http://localhost:${process.env.PORT || "3210"}`;
const folder = path.join(process.env.APPDATA || path.join(homedir(), ".config"), "Claude");
const config = path.join(folder, "claude_desktop_config.json");

async function studio(method) {
  const response = await fetch(`${ADDRESS}/api/clips/remote`, { method, headers: { Origin: ADDRESS } });
  if (!response.ok) throw new Error(`the studio answered ${response.status}`);
  return (await response.json()).address;
}

try {
  let address;
  try {
    address = (await studio("GET")) ?? (await studio("POST"));
  } catch {
    throw new Error("The clip studio is not running. Double-click Start Clip Studio first, wait until it opens, then run this again.");
  }
  const key = path.join(HOME, "claude-address.txt");
  writeFileSync(key, address, { mode: 0o600 });

  let current = {};
  if (existsSync(config)) {
    try {
      current = JSON.parse(readFileSync(config, "utf8").replace(/^\uFEFF/, "") || "{}");
    } catch {
      throw new Error(`Claude's settings file could not be read, so it was left alone: ${config}`);
    }
    copyFileSync(config, `${config}.before-clip-studio`);
  }
  mkdirSync(folder, { recursive: true });
  const next = {
    ...current,
    mcpServers: {
      ...current.mcpServers,
      "clip-studio": { command: process.execPath, args: [path.join(HOME, "app", "windows", "claude-bridge.mjs"), key] },
    },
  };
  writeFileSync(config, `${JSON.stringify(next, null, 2)}\n`);
  console.log("\n  Done. Now close the Claude desktop app completely (right-click its icon near the clock, then Quit)");
  console.log("  and open it again. Start a new chat and send your video link.\n");
  console.log("  No Claude desktop app yet? Get it at https://claude.ai/download, then run this once more.\n");
} catch (error) {
  console.error(`\n  PROBLEM: ${error.message}\n`);
  process.exitCode = 1;
}
