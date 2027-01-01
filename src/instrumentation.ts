/** Runs once when the server starts. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  /* Nothing to resume where the clip studio is closed. */
  if (!process.env.CLIPS_PASSWORD && process.env.CLIPS_LOOPBACK !== "1") return;
  const { resumeAll } = await import("./clips/server/pipeline.ts");
  resumeAll();
  const { startClock } = await import("./clips/server/schedule.ts");
  startClock();
}
