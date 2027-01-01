package app.sixteens;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/** The studio in its own full-screen app. Every file is inside the app, so it needs no internet. */
public class Main extends Activity {
  static final String HOST = "sixteens.app.local", HOME = "https://" + HOST + "/index.html";
  // Only what is inside the app may run or load.
  static final String POLICY = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self' blob: data:; manifest-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'";
  static long lastStop = -120000;
  WebView web; FrameLayout box; ValueCallback<Uri[]> picking; PermissionRequest asking;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web = new WebView(this); web.setBackgroundColor(0xff070f15);
    box = new FrameLayout(this); box.setBackgroundColor(0xff070f15); box.addView(web); setContentView(box);
    // Android 15 draws under the bars: keep the studio clear of them and of the keyboard.
    if (Build.VERSION.SDK_INT >= 30) box.setOnApplyWindowInsetsListener((v, w) -> { Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(i.left, i.top, i.right, i.bottom); return WindowInsets.CONSUMED; });
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
    web.addJavascriptInterface(new Saver(), "SixteensAndroid");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl(); if (!HOST.equals(u.getHost())) return null;
        String p = u.getPath().substring(1), type = type(p); Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-cache"); h.put("X-Content-Type-Options", "nosniff"); if (type.equals("text/html") || type.equals("text/javascript")) h.put("Content-Security-Policy", POLICY);
        try { return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, 200, "OK", h, getAssets().open("studio/" + p)); }
        catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", h, new ByteArrayInputStream(new byte[0])); }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (HOST.equals(r.getUrl().getHost())) return false;
        if (!"https".equals(r.getUrl().getScheme())) return true; // web links open in the browser, anything else goes nowhere
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* nothing on this phone opens it */ }
        return true;
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        long now = SystemClock.elapsedRealtime(); boolean again = now - lastStop < 120000; lastStop = now; box.removeView(v); v.destroy(); web = null;
        if (!again) { Toast.makeText(Main.this, d.didCrash() ? "The studio stopped. Opening it again." : "The phone ran out of memory. Try a shorter part of the song.", Toast.LENGTH_LONG).show(); recreate(); return true; }
        // Twice in a row: say what to do instead of opening it for ever.
        TextView t = new TextView(Main.this); t.setText("The studio keeps stopping on this phone.\n\nUpdate \u201cAndroid System WebView\u201d and Chrome in the Play Store, then open 9HOP again."); t.setTextColor(0xfff7eddb); t.setTextSize(18); t.setPadding(60, 120, 60, 60); box.addView(t); return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null); picking = done;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*");
        try { startActivityForResult(i, 1); } catch (ActivityNotFoundException e) { picking = null; return false; }
        return true;
      }
      @Override public void onPermissionRequest(PermissionRequest r) {
        if (!HOST.equals(r.getOrigin().getHost()) || !Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) { r.deny(); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else { asking = r; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2); }
      }
    });
    web.loadUrl(HOME);
  }
  static String type(String p) {
    if (p.endsWith(".html")) return "text/html"; if (p.endsWith(".js")) return "text/javascript"; if (p.endsWith(".css")) return "text/css"; if (p.endsWith(".json")) return "application/json";
    if (p.endsWith(".wasm")) return "application/wasm"; if (p.endsWith(".woff2")) return "font/woff2"; if (p.endsWith(".mp3")) return "audio/mpeg"; if (p.endsWith(".ogg")) return "audio/ogg"; if (p.endsWith(".webp")) return "image/webp"; if (p.endsWith(".png")) return "image/png"; return "application/octet-stream";
  }
  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (code != 1 || picking == null) return; Uri u = result == RESULT_OK && data != null ? data.getData() : null; picking.onReceiveValue(u == null ? null : new Uri[]{u}); picking = null;
  }
  @Override public void onRequestPermissionsResult(int code, String[] names, int[] got) {
    if (code != 2 || asking == null) return; if (got.length > 0 && got[0] == PackageManager.PERMISSION_GRANTED) asking.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}); else asking.deny(); asking = null;
  }
  void back() { moveTaskToBack(true); }
  @Override public void onBackPressed() { back(); }
  @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }

  /** Writes what the artist saves into the phone's Download folder. */
  class Saver {
    final Map<String, OutputStream> open = new ConcurrentHashMap<>();
    @JavascriptInterface public String begin(String name, String type) {
      name = name == null ? "9HOP" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim(); if (name.isEmpty() || name.startsWith(".")) name = "9HOP " + name; if (name.length() > 120) name = name.substring(0, 80) + name.substring(name.length() - 40); if (open.size() > 3) return "";
      try {
        ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, name); v.put(MediaStore.MediaColumns.MIME_TYPE, type); v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/9HOP"); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); open.put(u.toString(), new BufferedOutputStream(getContentResolver().openOutputStream(u))); return u.toString();
      } catch (Exception e) { return ""; }
    }
    @JavascriptInterface public boolean write(String id, String part) { if (id == null || !open.containsKey(id)) return false; try { open.get(id).write(Base64.decode(part, Base64.DEFAULT)); return true; } catch (Exception e) { OutputStream o = open.remove(id); try { if (o != null) o.close(); } catch (IOException x) { /* already failing */ } getContentResolver().delete(Uri.parse(id), null, null); return false; } }
    @JavascriptInterface public void end(String id) {
      if (id == null || !open.containsKey(id)) return;
      try { open.remove(id).close(); ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); getContentResolver().update(Uri.parse(id), v, null, null); runOnUiThread(() -> Toast.makeText(Main.this, "Saved in Download, 9HOP", Toast.LENGTH_LONG).show()); } catch (Exception e) { /* nothing to finish */ }
    }
  }
}
