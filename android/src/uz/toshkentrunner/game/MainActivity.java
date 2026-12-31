package uz.toshkentrunner.game;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * TOSHKENT RUNNER: o'yin to'liq ekranli WebView'da ishlaydi. O'yin fayllari ilovaning o'zida (assets/www) va
 * https://appassets.androidplatform.net manzili orqali beriladi. Internetga faqat o'yinning Supabase serveri ochiq
 * (statistika, narxlar, mukofotlar, reklama, admin paneli).
 *
 * Admin paneli uchun: reklama rasmini tanlash (fayl tanlash oynasi) va matn kiritishda klaviatura uchun oyna rejimi.
 * Reklama havolalari ilova ichida emas, tizim brauzerida ochiladi.
 */
public class MainActivity extends Activity {
    static volatile boolean foreground = false;
    private static final int REQ_FILE = 11;

    private WebView web;
    private boolean inputMode = false;
    private ValueCallback<Uri[]> fileCb = null;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
                | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        cutout(w);

        web = new WebView(this);
        web.setBackgroundColor(0xFF0B2A63);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { return true; }     // matn tanlash menyusi chiqmasin
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                    // localStorage: natijalar, sozlamalar va o'yinchi ID'si saqlanadi
        s.setMediaPlaybackRequiresUserGesture(false);    // musiqa va ovozlar birinchi teginishni kutmaydi
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);                   // admin panelida tanlangan reklama rasmi (content://) yuklanishi uchun
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);                              // tizim shrift kattaligi o'yin tugmalarini buzmasin
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(true);
        s.setUserAgentString(s.getUserAgentString() + " ToshkentRunnerApp/" + version());
        web.addJavascriptInterface(new Bridge(this), "AndroidApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serve(request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {    // (API 24+ da ham shu chaqiriladi)
                Uri u = Uri.parse(url);
                if (Assets.HOST.equals(u.getHost())) return false;
                if (Bridge.externalOk(u)) openExternal(url);   // ilova ichida begona sahifa ochilmaydi: https havola tizim brauzerida
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /** <input type="file">: tizimning rasm tanlash oynasi (admin panelida reklama rasmi) */
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try { startActivityForResult(p.createIntent(), REQ_FILE); }
                catch (Exception e) { fileCb = null; cb.onReceiveValue(null); return false; }
                return true;
            }

            /** Kamera, mikrofon va boshqa qurilma ruxsatlari o'yinga kerak emas — hammasi rad etiladi */
            @Override
            public void onPermissionRequest(final PermissionRequest r) { r.deny(); }
        });
        setContentView(web);
        immersive();

        if (state != null) web.restoreState(state);
        if (state == null || web.getUrl() == null) web.loadUrl(Assets.ORIGIN + "index.html");
    }

    /** So'ralgan faylni ilova ichidan beradi; ruxsat etilgan online manzillar odatdagidek yuklanadi, qolganlari bloklanadi */
    private WebResourceResponse serve(Uri url) {
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control", "no-cache");
        headers.put("Access-Control-Allow-Origin", "*");
        if (url == null) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
        if (!Assets.HOST.equals(url.getHost())) {
            if ("https".equals(url.getScheme()) && Bridge.networkOk(url.getHost())) return null;           // o'yinning Supabase serveri
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
        }
        String path = Assets.resolve(url.getPath());
        if (path == null) {
            return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", headers, new ByteArrayInputStream(new byte[0]));
        }
        try {
            InputStream in = getAssets().open(path, android.content.res.AssetManager.ACCESS_STREAMING);
            String mime = Assets.mime(path);
            return new WebResourceResponse(mime, Assets.encoding(mime), 200, "OK", headers, in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
        }
    }

    // ---------------------------------------------------------------- tashqi havola va fayl tanlash natijasi

    void openExternal(String url) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        Bundle extras = new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION", null);          // Chrome bo'lsa — ilova ustida ochiladigan oyna
        i.putExtras(extras);
        i.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xFF0B2A63);
        i.addCategory(Intent.CATEGORY_BROWSABLE);
        try { startActivity(i); } catch (Exception e) { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { } }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code == REQ_FILE) {
            ValueCallback<Uri[]> cb = fileCb; fileCb = null;
            if (cb != null) cb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            return;
        }
        super.onActivityResult(code, result, data);
    }

    // ---------------------------------------------------------------- oyna rejimi

    /** Matn kiritish (admin paneli): holat paneli ko'rinadi, klaviatura ochilganda sahifa kichrayadi (maydon klaviatura ostida qolmaydi) */
    void setInputMode(boolean on) {
        inputMode = on;
        Window w = getWindow();
        if (on) {
            w.clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            w.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            w.setStatusBarColor(0xFF0A2463);
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        } else {
            w.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
            immersive();
        }
    }

    /** Orqaga tugmasi: o'yin o'zi hal qiladi (pauza, oynani yopish); asosiy menyuda ilovadan chiqiladi */
    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        // fonga o'tganda: o'yin pauzaga tushadi, ovoz to'xtaydi, kadrlar chizilmaydi (batareya tejaladi)
        foreground = false;
        js("window.__appHidden && window.__appHidden(true)");
        if (web != null) { web.onPause(); web.pauseTimers(); }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        if (web != null) { web.resumeTimers(); web.onResume(); }
        js("window.__appHidden && window.__appHidden(false)");
        if (!inputMode) immersive();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && !inputMode) immersive();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (fileCb != null) { fileCb.onReceiveValue(null); fileCb = null; }
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    void js(final String code) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (web == null) return;
                web.evaluateJavascript(code, new ValueCallback<String>() { @Override public void onReceiveValue(String v) { } });
            }
        });
    }

    /** Tizim panellarini yashirish (to'liq ekran); chetidan surilsa vaqtincha chiqadi */
    @SuppressWarnings("deprecation")
    private void immersive() {
        View d = getWindow().getDecorView();
        d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    /** Kamerasi ekran ichida bo'lgan telefonlarda ham o'yin butun ekranni egallaydi (Android 9+) */
    private void cutout(Window w) {
        if (Build.VERSION.SDK_INT < 28) return;
        try {
            WindowManager.LayoutParams p = w.getAttributes();
            p.getClass().getField("layoutInDisplayCutoutMode").setInt(p, 1);     // SHORT_EDGES
            w.setAttributes(p);
        } catch (Exception ignored) { /* eski tizim */ }
    }

    String version() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "1"; }
    }
}
