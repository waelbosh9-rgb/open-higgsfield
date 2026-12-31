/* Starts the studio for this computer only: bound to 127.0.0.1, so the clip
   tools need no password. For a server, use the Dockerfile and CLIPS_PASSWORD. */
import { spawn, spawnSync } from "node:child_process";

const has = (command, flag) => spawnSync(command, [flag], { stdio: "ignore" }).status === 0;
if (!has(process.env.FFMPEG_PATH || "ffmpeg", "-version")) {
  console.error("ffmpeg is not installed. Get it from https://ffmpeg.org/download.html and run this again.");
  process.exit(1);
}
if (!has(process.env.YTDLP_PATH || "yt-dlp", "--version")) {
  console.warn("yt-dlp is not installed, so links will not work, only uploads. https://github.com/yt-dlp/yt-dlp/wiki/Installation");
}
const port = process.env.PORT || "3000";
console.log(`Clip studio: http://localhost:${port}/clips`);
spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", port], {
  stdio: "inherit",
  env: { ...process.env, CLIPS_LOOPBACK: "1" },
}).on("exit", (code) => process.exit(code ?? 0));
