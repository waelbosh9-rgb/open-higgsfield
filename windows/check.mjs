/* Checks a running clip studio the way a person would use it: uploads a video,
   makes a captioned clip, and confirms nobody else can reach it. */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { networkInterfaces, tmpdir } from "node:os";
import path from "node:path";

const HOME = process.env.CLIPSTUDIO_HOME || path.join(process.env.LOCALAPPDATA, "ClipStudio");
const PORT = process.env.PORT || "3210";
const SITE = `http://localhost:${PORT}`;
const API = `${SITE}/api/clips`;
const bin = (name) => (process.platform === "win32" ? path.join(HOME, "tools", "ffmpeg", `${name}.exe`) : name);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ok = (what, good, detail = "") => {
  console.log(`${good ? "ok  " : "FAIL"} ${what} ${detail}`);
  if (!good) process.exitCode = 1;
};
const call = async (route, init = {}) => {
  const response = await fetch(`${API}${route}`, { ...init, headers: { Origin: SITE, "Content-Type": "application/json", ...init.headers } });
  const text = await response.text();
  if (!response.ok) throw new Error(`${route} ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
};

const reached = (host) =>
  new Promise((resolve) => {
    const socket = connect({ host, port: Number(PORT), timeout: 3000 });
    socket.on("connect", () => (socket.destroy(), resolve(true)));
    for (const end of ["error", "timeout"]) socket.on(end, () => (socket.destroy(), resolve(false)));
  });
const others = Object.values(networkInterfaces()).flat().filter((a) => a && !a.internal && a.family === "IPv4").map((a) => a.address);
for (const address of others) ok("closed to the network", !(await reached(address)));
const foreign = await fetch(`${API}/calendar`, { method: "DELETE", headers: { Origin: "https://example.com" } });
ok("other websites cannot use it", foreign.status === 403, String(foreign.status));
const page = await fetch(`${SITE}/clips`);
ok("page opens", page.status === 200);
ok("microphone and camera blocked", /microphone=\(\)/.test(page.headers.get("permissions-policy") ?? "") && /camera=\(\)/.test(page.headers.get("permissions-policy") ?? ""));

const folder = mkdtempSync(path.join(tmpdir(), "clip-check-"));
const video = path.join(folder, "talk.mp4");
execFileSync(bin("ffmpeg"), ["-v", "error", "-f", "lavfi", "-i", "color=c=0x204060:size=1280x720:rate=30:duration=50", "-f", "lavfi", "-i", "sine=f=220:d=50,volume='if(between(t,15,35),1,0.1)':eval=frame", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-y", video]);
const options = { count: 1, minSeconds: 10, maxSeconds: 20, rights: "mine", captions: "pop" };
const made = await call(`/upload?${new URLSearchParams({ name: "talk.mp4", options: JSON.stringify(options) })}`, { method: "POST", body: readFileSync(video), headers: { "Content-Type": "video/mp4" } });
const [id] = made.ids;
const look = () => call(`/projects/${id}`);
const settled = async () => {
  for (let i = 0; i < 180; i += 1) {
    const project = await look();
    if (project.stage === "failed") throw new Error(project.error);
    if (project.stage === "ready" && project.clips.every((c) => c.status === "ready" || c.status === "failed")) return project;
    await wait(1000);
  }
  throw new Error("took too long");
};
let project = await settled();
let clip = project.clips[0];
ok("clip is made", clip?.status === "ready", clip?.error ?? "");

const connected = spawn(process.execPath, [path.join(HOME, "app", "windows", "connect-claude.mjs")], { stdio: "inherit" });
ok("Claude is connected", (await new Promise((resolve) => connected.on("exit", resolve))) === 0);
const settings = JSON.parse(readFileSync(path.join(process.env.APPDATA || path.join(process.env.HOME, ".config"), "Claude", "claude_desktop_config.json"), "utf8"));
const { command, args } = settings.mcpServers["clip-studio"];
const bridge = spawn(command, args, { stdio: ["pipe", "pipe", "inherit"] });
let heard = "";
bridge.stdout.on("data", (chunk) => (heard += chunk));
const ask = async (number, method, params) => {
  bridge.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: number, method, params })}\n`);
  for (let i = 0; i < 100; i += 1) {
    const line = heard.split("\n").find((l) => l.includes(`"id":${number}`) && l.endsWith("}"));
    if (line) return JSON.parse(line).result;
    await wait(100);
  }
  throw new Error(`Claude got no answer to ${method}`);
};
ok("Claude sees the tools", (await ask(1, "tools/list", {})).tools.length >= 12);
const lines = [{ start: clip.start, end: clip.end, text: "أغلى سكين في العالم Hello" }];
const written = await ask(2, "tools/call", { name: "set_captions", arguments: { video_id: id, clip_id: clip.id, lines } });
ok("Claude writes Arabic captions", !written.isError, written.isError ? written.content[0].text : "");
bridge.kill();
await wait(1500);
project = await settled();
clip = project.clips[0];
ok("captioned clip is ready", clip.status === "ready" && clip.version > 1, clip.error ?? "");

const file = await fetch(`${API}/projects/${id}/clips/${clip.id}/file?kind=mp4`);
const out = path.join(process.env.CHECK_OUT || folder, "clip.mp4");
writeFileSync(out, Buffer.from(await file.arrayBuffer()));
const size = execFileSync(bin("ffprobe"), ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0", out]).toString().trim();
ok("vertical HD video", size === "1080,1920", `${size}, ${Math.round(statSync(out).size / 1000)} KB`);
execFileSync(bin("ffmpeg"), ["-v", "error", "-ss", String((clip.end - clip.start) / 4), "-i", out, "-frames:v", "1", "-y", out.replace(".mp4", ".png")]);
await call(`/projects/${id}`, { method: "DELETE" }).catch((error) => ok("video can be deleted", false, error.message));
ok("files are gone after deleting", !existsSync(path.join(HOME, "data", "projects", id)) && !existsSync(path.join(HOME, "data", id)));
