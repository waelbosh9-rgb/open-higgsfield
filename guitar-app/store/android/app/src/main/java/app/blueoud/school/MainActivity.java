package app.blueoud.school;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Locale;

/** Shows the music school, which is inside the app as files, and gives it the store and the phone's voice. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/assets/www/index.html";
    private static final int MIC = 1, FILE = 2;

    private WebView web;
    private Store store;
    private TextToSpeech tts;
    private boolean ttsReady, pageReady;
    private PermissionRequest micRequest;
    private ValueCallback<Uri[]> fileCallback;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(7, 15, 21));
        setContentView(web);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            // Keeps the page clear of the status bar, the navigation bar, a camera hole and the keyboard.
            web.setOnApplyWindowInsetsListener((v, all) -> {
                Insets i = all.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                ((android.view.ViewGroup.MarginLayoutParams) v.getLayoutParams()).setMargins(i.left, i.top, i.right, i.bottom);
                v.requestLayout();
                return WindowInsets.CONSUMED;
            });
            getWindow().getDecorView().setBackgroundColor(Color.rgb(7, 15, 21));
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        WebViewAssetLoader files = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return files.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public void doUpdateVisitedHistory(WebView v, String url, boolean reload) { listenForBack(); }

            // Only the app's own pages open here. Every other link opens in the browser or its own app.
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                open(r.getUrl());
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest r) {
                boolean mic = false;
                for (String x : r.getResources()) mic |= PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(x);
                if (!mic || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { grant(r); return; }
                if (micRequest != null) micRequest.deny();
                micRequest = r;
                requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> back, FileChooserParams p) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = back;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*");
                try { startActivityForResult(i, FILE); } catch (ActivityNotFoundException e) { fileCallback = null; return false; }
                return true;
            }
        });

        store = new Store(this, this::sendShop);
        web.addJavascriptInterface(new Bridge(), "App");
        tts = new TextToSpeech(this, ok -> runOnUiThread(() -> { ttsReady = ok == TextToSpeech.SUCCESS; sendVoices(); }));
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { talk(id, "start"); }
            @Override public void onDone(String id) { talk(id, "end"); }
            @Override public void onError(String id) { talk(id, "error"); }
        });

        if (saved == null || web.restoreState(saved) == null) web.loadUrl(HOME);
    }

    private void grant(PermissionRequest r) { r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}); }

    private void open(Uri u) {
        String scheme = u.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme) && !"mailto".equals(scheme)) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) { }
    }

    private void js(String code) { runOnUiThread(() -> { if (pageReady && web != null) web.evaluateJavascript(code, null); }); }

    private void talk(String id, String what) { js("Native.talk(" + JSONObject.quote(id) + ",'" + what + "')"); }

    private void sendShop(String note) {
        JSONArray offers = store.offers();
        js("Native.shop(" + store.full() + "," + (offers == null ? "null" : offers.toString()) + "," + JSONObject.quote(note) + ")");
    }

    private void sendVoices() {
        if (!ttsReady) return;
        JSONArray have = new JSONArray();
        for (String l : new String[]{"en-US", "fr-FR", "ar-SA"})
            if (tts.isLanguageAvailable(Locale.forLanguageTag(l)) >= TextToSpeech.LANG_AVAILABLE) have.put(l);
        js("Native.voices(" + have + ")");
    }

    /** What the page may ask of the app. These calls arrive on another thread. */
    private class Bridge {
        @JavascriptInterface public boolean full() { return store.full(); }
        @JavascriptInterface public void ready() { runOnUiThread(() -> { pageReady = true; sendVoices(); store.refresh(false); }); }
        @JavascriptInterface public void refresh() { runOnUiThread(() -> store.refresh(true)); }
        @JavascriptInterface public void buy(String id) { runOnUiThread(() -> store.buy(id)); }
        @JavascriptInterface public void hush() { runOnUiThread(() -> { if (ttsReady) tts.stop(); }); }
        @JavascriptInterface public void awake(boolean on) { runOnUiThread(() -> web.setKeepScreenOn(on)); }
        @JavascriptInterface public void speak(String id, String text, String lang, float rate) {
            runOnUiThread(() -> {
                if (!ttsReady || tts.setLanguage(Locale.forLanguageTag(lang)) < TextToSpeech.LANG_AVAILABLE) { talk(id, "error"); return; }
                tts.setSpeechRate(rate);
                if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) talk(id, "error");
            });
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != MIC || micRequest == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) grant(micRequest); else micRequest.deny();
        micRequest = null;
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != FILE || fileCallback == null) return;
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        fileCallback.onReceiveValue(u == null ? null : new Uri[]{u});
        fileCallback = null;
    }

    // From Android 13 the back gesture is asked for only while there is a page to go back to. Otherwise the phone closes the app itself.
    private android.window.OnBackInvokedCallback back;

    private void listenForBack() {
        if (Build.VERSION.SDK_INT < 33) return;
        if (back == null && web.canGoBack()) {
            back = () -> { web.goBack(); web.post(this::listenForBack); };
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, back);
        } else if (back != null && !web.canGoBack()) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(back);
            back = null;
        }
    }

    /** Android 12 and older. */
    @Override
    @SuppressWarnings("deprecation")
    @android.annotation.SuppressLint("GestureBackNavigation")
    public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onResume() { super.onResume(); web.onResume(); if (pageReady) store.refresh(false); }
    @Override protected void onPause() { js("Native.pause()"); if (ttsReady) tts.stop(); super.onPause(); }
    @Override protected void onStop() { web.onPause(); super.onStop(); }

    @Override
    protected void onDestroy() {
        store.close();
        tts.shutdown();
        web.destroy();
        web = null;
        super.onDestroy();
    }
}
