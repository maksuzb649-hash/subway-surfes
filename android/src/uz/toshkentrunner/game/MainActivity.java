package uz.toshkentrunner.game;

import android.app.Activity;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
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
 * TOSHKENT RUNNER: o'yin to'liq ekranli WebView'da ishlaydi. Hamma fayllar ilovaning o'zida (assets/www) —
 * internet kerak emas. Fayllar https://appassets.androidplatform.net manzili orqali beriladi: shunda ES modullar,
 * fetch() va localStorage (saqlangan natijalar) oddiy saytdagidek ishlaydi.
 */
public class MainActivity extends Activity {
    private WebView web;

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
        s.setDomStorageEnabled(true);                    // localStorage: natijalar, tangalar, sozlamalar saqlanadi
        s.setMediaPlaybackRequiresUserGesture(false);    // musiqa va ovozlar birinchi teginishni kutmaydi
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);                              // tizim shrift kattaligi o'yin tugmalarini buzmasin
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(true);
        s.setUserAgentString(s.getUserAgentString() + " ToshkentRunnerApp/" + version());

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serve(request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {    // (API 24+ da ham shu chaqiriladi)
                return !Assets.HOST.equals(Uri.parse(url).getHost());           // ilovadan tashqariga chiqilmaydi
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        setContentView(web);
        immersive();

        if (state != null) web.restoreState(state);
        if (state == null || web.getUrl() == null) web.loadUrl(Assets.ORIGIN + "index.html");
    }

    /** So'ralgan faylni ilova ichidan beradi; boshqa manzillar (internet) bloklanadi */
    private WebResourceResponse serve(Uri url) {
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control", "no-cache");
        headers.put("Access-Control-Allow-Origin", "*");
        if (url == null || !Assets.HOST.equals(url.getHost())) {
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

    /** Orqaga tugmasi: o'yin o'zi hal qiladi (pauza, oynani yopish); asosiy menyuda ilovadan chiqiladi */
    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        // fonga o'tganda: o'yin pauzaga tushadi, ovoz to'xtaydi, kadrlar chizilmaydi (batareya tejaladi)
        js("window.__appHidden && window.__appHidden(true)");
        if (web != null) { web.onPause(); web.pauseTimers(); }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) { web.resumeTimers(); web.onResume(); }
        js("window.__appHidden && window.__appHidden(false)");
        immersive();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    private void js(String code) {
        if (web == null) return;
        web.evaluateJavascript(code, new ValueCallback<String>() { @Override public void onReceiveValue(String v) { } });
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

    private String version() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "1"; }
    }
}
