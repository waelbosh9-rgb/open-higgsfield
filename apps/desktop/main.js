// The studio in its own window. Everything is on the disk: it needs no browser and no internet.
const { app, BrowserWindow, Menu, protocol, session, shell } = require("electron"), path = require("path"), fs = require("fs/promises");
const ROOT = path.join(__dirname, "studio"), HOME = "sixteens://app/index.html";
const POLICY = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self' blob: data:; manifest-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'";
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", wasm: "application/wasm", woff2: "font/woff2", mp3: "audio/mpeg", ogg: "audio/ogg", m4a: "audio/mp4", png: "image/png", webp: "image/webp", svg: "image/svg+xml" };
protocol.registerSchemesAsPrivileged([{ scheme: "sixteens", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.setPath("userData", path.join(app.getPath("appData"), "Sixteens")); // the first name of the app: saved beats live there
if (!app.requestSingleInstanceLock()) app.quit();
let win;
function open() {
  win = new BrowserWindow({ width: 1280, height: 860, minWidth: 380, minHeight: 560, title: "9HOP", backgroundColor: "#0c0a07", icon: path.join(__dirname, "icon.png"), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required" } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("sixteens://app/")) { e.preventDefault(); if (/^https:/.test(url)) shell.openExternal(url); } });
  win.loadURL(HOME);
}
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  protocol.handle("sixteens", async (req) => {
    if (req.method !== "GET" || new URL(req.url).host !== "app") return new Response("", { status: 403 });
    const file = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname))); if (!file.startsWith(ROOT + path.sep)) return new Response("", { status: 403 });
    // These two headers let the song splitter use several processor cores.
    try { return new Response(await fs.readFile(file), { headers: { "content-type": TYPES[path.extname(file).slice(1)] ?? "application/octet-stream", "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp", "x-content-type-options": "nosniff", "content-security-policy": POLICY } }); } catch { return new Response("", { status: 404 }); }
  });
  const own = (wc, origin) => (origin ?? wc?.getURL() ?? "").startsWith("sixteens://app"), ok = ["media", "clipboard-sanitized-write", "fullscreen"];
  session.defaultSession.setPermissionRequestHandler((wc, what, done, d) => done(ok.includes(what) && own(wc, d?.requestingUrl)));
  session.defaultSession.setPermissionCheckHandler((wc, what, origin) => ok.includes(what) && own(wc, origin));
  Menu.setApplicationMenu(process.platform === "darwin" ? Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" }]) : null);
  open();
});
app.on("window-all-closed", () => app.quit());
