import { spawn } from "node:child_process";

export class ToolError extends Error {
  stderr: string;
  /** Stopped from outside, which on a small server means out of memory. */
  killed: boolean;
  constructor(message: string, stderr: string, killed = false) {
    super(message);
    this.killed = killed;
    this.name = "ToolError";
    this.stderr = stderr;
  }
}

/* The tools read files and pages made by strangers, so they are given what they
   need to run and none of the passwords and keys this process holds. */
const PASSED_ON = /^(PATH|HOME|USER|LANG|LC_\w+|TZ|TMPDIR|TEMP|TMP|SYSTEMROOT|WINDIR|SYSTEMDRIVE|COMSPEC|PATHEXT|USERPROFILE|APPDATA|LOCALAPPDATA|PROGRAMDATA|PROGRAMFILES|NUMBER_OF_PROCESSORS|PROCESSOR_ARCHITECTURE|LD_LIBRARY_PATH|XDG_\w+|FONTCONFIG_\w+|SSL_CERT_\w+|REQUESTS_CA_BUNDLE|CURL_CA_BUNDLE|(HTTPS?|ALL|NO)_PROXY)$/i;

function toolEnvironment(): NodeJS.ProcessEnv {
  const kept = Object.fromEntries(Object.entries(process.env).filter(([name]) => PASSED_ON.test(name)));
  /* One heap per thread adds up to a lot of idle memory. */
  return { ...kept, MALLOC_ARENA_MAX: "2" } as unknown as NodeJS.ProcessEnv;
}

export interface RunOptions {
  cwd?: string;
  signal?: AbortSignal;
  onLine?: (line: string) => void;
  /** Raw stdout, for piped frames and samples. Lines are not split then. */
  onData?: (chunk: Buffer) => void;
  timeoutMs?: number;
}

/** Run a tool with an argument list. Nothing goes through a shell, so a link or
    a title can never become a command. */
export function run(command: string, args: string[], options: RunOptions = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(/* turbopackIgnore: true */ command, args, {
      cwd: options.cwd,
      signal: options.signal,
      windowsHide: true,
      env: toolEnvironment(),
      stdio: ["ignore", "pipe", "pipe"],
    });
    const timer = options.timeoutMs
      ? setTimeout(() => child.kill("SIGKILL"), options.timeoutMs)
      : null;
    let stdout = "";
    let stderr = "";
    let partial = "";
    const lines = (chunk: string) => {
      if (!options.onLine) return;
      const parts = (partial + chunk).split(/\r?\n|\r/);
      partial = parts.pop() ?? "";
      for (const line of parts) options.onLine(line);
    };
    if (options.onData) {
      child.stdout.on("data", options.onData);
    } else {
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        if (options.onLine) lines(chunk);
        else stdout += chunk;
      });
    }
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-8000);
    });
    child.on("error", (error: NodeJS.ErrnoException) => {
      if (timer) clearTimeout(timer);
      reject(
        error.code === "ENOENT"
          ? new ToolError(`${command} is not installed on this server`, "")
          : error,
      );
    });
    child.on("close", (code, killedBy) => {
      if (timer) clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new ToolError(`${command} stopped (${killedBy ?? `code ${code}`})`, stderr, killedBy === "SIGKILL"));
    });
  });
}

/** Runs at most `limit` jobs at once, in the order they were asked for. */
export function createLimiter(limit: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async function limited<T>(job: () => Promise<T>): Promise<T> {
    if (active >= limit) await new Promise<void>((go) => waiting.push(go));
    else active += 1;
    try {
      return await job();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active -= 1;
    }
  };
}
