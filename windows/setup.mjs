/* Sets up and starts the clip studio on a Windows computer. Everything lives in
   one folder, %LOCALAPPDATA%\ClipStudio: nothing is installed system-wide, no
   administrator rights are needed, and deleting the folder removes it all.

     app    the program, copied from where it was unzipped
     tools  Node.js, ffmpeg and yt-dlp, each checked against its fingerprint
     data   videos, clips, calendar and logins; updates never touch it */
import { createHash } from "node:crypto";
import { cpSync, createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const WINDOWS = process.platform === "win32";
const HOME = process.env.CLIPSTUDIO_HOME || path.join(process.env.LOCALAPPDATA || path.join(homedir(), ".local", "share"), "ClipStudio");
const FROM = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const APP = path.join(HOME, "app");
const TOOLS = path.join(HOME, "tools");
const DATA = path.join(HOME, "data");
const PORT = process.env.PORT || "3210";
const ADDRESS = `http://localhost:${PORT}`;

/* A fixed release, so what is installed is what was tested. */
const FFMPEG = {
  url: "https://github.com/GyanD/codexffmpeg/releases/download/7.1.1/ffmpeg-7.1.1-essentials_build.zip",
  sha256: "04861d3339c5ebe38b56c19a15cf2c0cc97f5de4fa8910e4d47e5e6404e4a2d4",
  inside: "ffmpeg-7.1.1-essentials_build/bin",
};
const YTDLP = "https://github.com/yt-dlp/yt-dlp/releases/latest/download";
const YTDLP_FILE = WINDOWS ? "yt-dlp.exe" : "yt-dlp_linux";
const PNPM = "pnpm@12.31.0";

const say = (text) => console.log(`\n  ${text}`);
class Problem extends Error {}

async function sha256(file) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
}

async function download(url, file, expected, what) {
  mkdirSync(path.dirname(file), { recursive: true });
  const part = `${file}.part`;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url);
      if (!response.ok || !response.body) throw new Error(`the site answered ${response.status}`);
      const total = Number(response.headers.get("content-length") ?? 0);
      let got = 0;
      let shown = -1;
      const count = new TransformStream({
        transform(chunk, out) {
          got += chunk.length;
          const percent = total ? Math.floor((got / total) * 100) : 0;
          if (process.stdout.isTTY && percent !== shown) process.stdout.write(`\r  ${what}: ${(shown = percent)}%   `);
          out.enqueue(chunk);
        },
      });
      await pipeline(Readable.fromWeb(response.body.pipeThrough(count)), createWriteStream(part));
      if (process.stdout.isTTY) process.stdout.write("\n");
      if ((await sha256(part)) !== expected) throw new Error("the file does not match its fingerprint");
      rmSync(file, { force: true });
      renameSync(part, file);
      return;
    } catch (error) {
      rmSync(part, { force: true });
      if (attempt >= 3) throw new Problem(`${what} could not be downloaded: ${error.message}. Check your internet connection and start again.`);
      say(`${what}: trying again…`);
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

function works(command, flag) {
  return spawnSync(command, [flag], { stdio: "ignore", windowsHide: true }).status === 0;
}

async function getFfmpeg() {
  const bin = path.join(TOOLS, "ffmpeg");
  const ffmpeg = path.join(bin, WINDOWS ? "ffmpeg.exe" : "ffmpeg");
  const ffprobe = path.join(bin, WINDOWS ? "ffprobe.exe" : "ffprobe");
  if (!WINDOWS) return { ffmpeg: "ffmpeg", ffprobe: "ffprobe", bin: null };
  if (!existsSync(ffmpeg) || !existsSync(ffprobe) || !works(ffmpeg, "-version")) {
    say("Getting ffmpeg, which cuts the videos (90 MB)…");
    const zip = path.join(TOOLS, "ffmpeg.zip");
    await download(FFMPEG.url, zip, FFMPEG.sha256, "ffmpeg");
    const out = path.join(TOOLS, "ffmpeg-new");
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    /* Windows has come with this tar since 2018, and it opens zip files. */
    const tar = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
    if (spawnSync(tar, ["-xf", zip, "-C", out], { stdio: "inherit" }).status !== 0) throw new Problem("ffmpeg could not be unpacked. Is the disk full?");
    rmSync(bin, { recursive: true, force: true });
    renameSync(path.join(out, ...FFMPEG.inside.split("/")), bin);
    rmSync(out, { recursive: true, force: true });
    rmSync(zip, { force: true });
    if (!works(ffmpeg, "-version")) throw new Problem("ffmpeg does not start on this computer. An antivirus may be blocking it.");
  }
  return { ffmpeg, ffprobe, bin };
}

/** Sites change all the time, and only a recent yt-dlp keeps up with them. */
async function getYtdlp() {
  const file = path.join(TOOLS, YTDLP_FILE);
  const age = existsSync(file) ? Date.now() - statSync(file).mtimeMs : Infinity;
  if (age < 2 * 86_400_000) return file;
  try {
    say(age === Infinity ? "Getting yt-dlp, which reads the links…" : "Looking for a newer yt-dlp…");
    const sums = await (await fetch(`${YTDLP}/SHA2-256SUMS`)).text();
    const expected = sums.split("\n").map((l) => l.trim().split(/\s+/)).find(([, name]) => name === YTDLP_FILE)?.[0];
    if (!expected) throw new Problem("yt-dlp could not be found.");
    await download(`${YTDLP}/${YTDLP_FILE}`, file, expected, "yt-dlp");
    if (!WINDOWS) spawnSync("chmod", ["+x", file]);
  } catch (error) {
    if (age === Infinity) throw error instanceof Problem ? error : new Problem(`yt-dlp could not be downloaded: ${error.message}. Check your internet connection and start again.`);
    say("No newer yt-dlp could be fetched. Going on with the one you have.");
  }
  return file;
}

/** A fingerprint of the program's own files, so a newer download is noticed. */
function version(folder) {
  const hash = createHash("sha256");
  const add = (relative) => {
    const full = path.join(folder, relative);
    if (!existsSync(full)) return;
    if (statSync(full).isDirectory()) {
      for (const name of readdirSync(full).sort()) add(`${relative}/${name}`);
    } else {
      hash.update(relative).update(readFileSync(full));
    }
  };
  for (const part of ["src", "public", "fonts", "windows", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "next.config.ts"]) add(part);
  return hash.digest("hex");
}

function installed() {
  const done = path.join(APP, ".ready");
  return existsSync(done) ? readFileSync(done, "utf8") : null;
}

function run(args, env, problem) {
  const { status } = spawnSync(process.execPath, args, { cwd: APP, stdio: "inherit", env: { ...process.env, ...env } });
  if (status !== 0) throw new Problem(problem);
}

function installApp() {
  const wanted = version(FROM);
  const done = path.join(APP, ".ready");
  if (installed() === wanted) return;
  say("Setting up the program. This takes a few minutes the first time…");
  if (path.resolve(FROM) !== path.resolve(APP)) {
    /* A new version replaces the old one whole, so no stale file stays behind. */
    for (const part of ["src", "public", "fonts", "windows", ".next"]) rmSync(path.join(APP, part), { recursive: true, force: true, maxRetries: 5 });
    rmSync(done, { force: true });
    cpSync(FROM, APP, {
      recursive: true,
      filter: (from) => !/^(node_modules|\.next|\.git|data)([\\/]|$)/.test(path.relative(FROM, from)),
    });
  }
  const npm = [
    path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"),
    path.join(path.dirname(process.execPath), "..", "lib", "node_modules", "npm", "bin", "npm-cli.js"),
  ].find(existsSync);
  if (!npm) throw new Problem("Node.js is incomplete. Delete the ClipStudio tools folder and start again.");
  run([npm, "exec", "--yes", `--package=${PNPM}`, "--", "pnpm", "install", "--frozen-lockfile"], { CI: "1" }, "The program's parts could not be installed. Check your internet connection and start again.");
  run([path.join("node_modules", "next", "dist", "bin", "next"), "build"], { NEXT_TELEMETRY_DISABLED: "1" }, "The program could not be built. Send me the red lines above.");
  writeFileSync(done, wanted);
}

async function isUp() {
  try {
    const response = await fetch(`${ADDRESS}/api/clips/health`, { signal: AbortSignal.timeout(2000) });
    return response.ok && (await response.text()) === "ok";
  } catch {
    return false;
  }
}

function openBrowser() {
  if (process.env.CLIPSTUDIO_QUIET === "1") return;
  if (WINDOWS) spawn("rundll32", ["url.dll,FileProtocolHandler", `${ADDRESS}/clips`], { detached: true, stdio: "ignore" }).unref();
}

async function main() {
  console.log("\n  CLIP STUDIO\n  ===========");
  if (await isUp()) {
    say(installed() === version(FROM) ? "It is already running. Opening it." : "An older version is still running. Close its window, then start this one again to update.");
    openBrowser();
    return;
  }
  mkdirSync(DATA, { recursive: true });
  const { ffmpeg, ffprobe, bin } = await getFfmpeg();
  const ytdlp = await getYtdlp();
  installApp();

  say("Starting…");
  /* Names are not case-sensitive on Windows, and two of them confuse it. */
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== "path"));
  const search = process.env.PATH ?? process.env.Path ?? "";
  const server = spawn(process.execPath, [path.join("node_modules", "next", "dist", "bin", "next"), "start", "-H", "127.0.0.1", "-p", PORT], {
    cwd: APP,
    stdio: ["ignore", "ignore", "inherit"],
    env: {
      ...env,
      PATH: [bin, search].filter(Boolean).join(path.delimiter),
      NEXT_TELEMETRY_DISABLED: "1",
      CLIPS_LOOPBACK: "1",
      CLIPS_DATA_DIR: DATA,
      CLIPS_FONTS_DIR: path.join(APP, "fonts"),
      FFMPEG_PATH: ffmpeg,
      FFPROBE_PATH: ffprobe,
      YTDLP_PATH: ytdlp,
    },
  });
  let stopped = false;
  const ended = new Promise((resolve) => server.on("exit", (code) => ((stopped = true), resolve(code ?? 0))));
  for (let i = 0; i < 60 && !stopped && !(await isUp()); i += 1) await new Promise((resolve) => setTimeout(resolve, 1000));
  if (stopped || !(await isUp())) {
    server.kill();
    throw new Problem(`The studio did not start. Another program may be using port ${PORT}.`);
  }
  openBrowser();
  say(`It is running: ${ADDRESS}/clips`);
  say("Keep this window open. Closing it stops the studio and the planned posts.");
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => server.kill());
  process.exitCode = await ended;
}

main().catch((error) => {
  console.error(`\n  PROBLEM: ${error instanceof Problem ? error.message : (error.stack ?? error)}\n`);
  process.exitCode = 1;
});
