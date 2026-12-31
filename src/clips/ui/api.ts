export class ApiError extends Error {}

export async function api<T>(path: string, init?: { method?: string; json?: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/clips${path}`, {
      method: init?.method ?? "GET",
      headers: init?.json === undefined ? undefined : { "Content-Type": "application/json" },
      body: init?.json === undefined ? undefined : JSON.stringify(init.json),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("The server cannot be reached. Check your connection.");
  }
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok) throw new ApiError(data?.error ?? `The server answered with error ${response.status}.`);
  return data as T;
}

/** fetch cannot report how much of a file has gone up; XMLHttpRequest can. */
export function sendFile(file: File, options: unknown, onProgress: (fraction: number) => void): Promise<{ ids: string[] }> {
  return new Promise((resolve, reject) => {
    const query = new URLSearchParams({ name: file.name, options: JSON.stringify(options) });
    const request = new XMLHttpRequest();
    request.open("POST", `/api/clips/upload?${query}`);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      let data: { ids?: string[]; error?: string } = {};
      try {
        data = JSON.parse(request.responseText);
      } catch {
        /* Handled by the status below. */
      }
      if (request.status < 300 && data.ids) resolve({ ids: data.ids });
      else reject(new ApiError(data.error ?? `The upload failed (${request.status}).`));
    };
    request.onerror = () => reject(new ApiError("The upload broke off. Check your connection and try again."));
    request.send(file);
  });
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const tail = `${String(Math.floor(s / 60) % 60).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`;
  return h ? `${h}:${tail}` : tail;
}

export function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}
