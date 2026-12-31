package uz.toshkentrunner.game;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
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

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * TOSHKENT RUNNER: o'yin to'liq ekranli WebView'da ishlaydi. O'yin fayllari ilovaning o'zida (assets/www) va
 * https://appassets.androidplatform.net manzili orqali beriladi. Internetga faqat online bo'lim chiqadi va faqat
 * ruxsat etilgan manzillarga (o'yinning Supabase serveri, Google profil rasmlari).
 *
 * Online bo'lim uchun: Google orqali kirish tashqi brauzerda ochilib, uz.toshkentrunner.game://auth havolasi bilan
 * ilovaga qaytadi; fayl tanlash (rasm/video), mikrofon (ovozli xabar), fon bildirishnomalari (PushJob) va
 * chat paytida klaviatura uchun oyna rejimi.
 */
public class MainActivity extends Activity {
    static volatile boolean foreground = false;
    private static final int REQ_FILE = 11, REQ_MIC = 12, REQ_NOTIF = 13;

    private WebView web;
    private boolean chatMode = false;
    String pendingAuth = null, pendingOpen = null;
    private ValueCallback<Uri[]> fileCb = null;
    private PermissionRequest micReq = null;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
                | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        cutout(w);
        Notify.channels(this);
        takeIntent(getIntent());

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
        s.setDomStorageEnabled(true);                    // localStorage: natijalar, sozlamalar va online sessiya saqlanadi
        s.setMediaPlaybackRequiresUserGesture(false);    // musiqa va ovozlar birinchi teginishni kutmaydi
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);                   // tanlangan rasm/video (content://) yuklanishi uchun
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
                if ("https".equals(u.getScheme()) && Bridge.externalOk(u)) openExternal(url);   // ilova ichida begona sahifa ochilmaydi
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /** <input type="file">: tizimning rasm/video tanlash oynasi */
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try { startActivityForResult(p.createIntent(), REQ_FILE); }
                catch (Exception e) { fileCb = null; cb.onReceiveValue(null); return false; }
                return true;
            }

            /** Ovozli xabar: mikrofonga faqat o'yin sahifasi so'rasa va foydalanuvchi ruxsat bersa */
            @Override
            public void onPermissionRequest(final PermissionRequest r) {
                boolean audio = false;
                for (String x : r.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(x)) audio = true;
                if (!audio || r.getOrigin() == null || !Assets.HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
                if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                } else {
                    if (micReq != null) micReq.deny();
                    micReq = r;
                    requestPermissions(new String[] { android.Manifest.permission.RECORD_AUDIO }, REQ_MIC);
                }
            }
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
            if ("https".equals(url.getScheme()) && Bridge.networkOk(url.getHost())) return null;           // Supabase, Google rasmlari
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

    // ---------------------------------------------------------------- kirish havolasi va bildirishnomadan ochish

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        takeIntent(intent);
        deliver();
    }

    /** uz.toshkentrunner.game://auth?code=... yoki bildirishnoma ("open": chat:<id> / notifs) */
    private void takeIntent(Intent i) {
        if (i == null) return;
        Uri d = i.getData();
        if (d != null && "uz.toshkentrunner.game".equals(d.getScheme()) && "auth".equals(d.getHost())) pendingAuth = d.toString();
        String open = i.getStringExtra("open");
        if (open != null && open.matches("^(notifs|chat:[0-9a-f-]{36})$")) pendingOpen = open;
    }

    /** Sahifa tayyor bo'lsa darhol uzatadi; aks holda online qism ishga tushganda takePendingAuth() bilan oladi */
    private void deliver() {
        if (web == null) return;
        if (pendingAuth != null) {
            final String u = pendingAuth;
            web.evaluateJavascript("(function(){if(window.__oauthReturn){window.__oauthReturn(" + JSONObject.quote(u) + ");return 1}return 0})()",
                new ValueCallback<String>() { @Override public void onReceiveValue(String v) { if ("1".equals(v) && u.equals(pendingAuth)) pendingAuth = null; } });
        }
        if (pendingOpen != null) {
            final String t = pendingOpen;
            web.evaluateJavascript("(function(){if(window.__openFromNotification){window.__openFromNotification(" + JSONObject.quote(t) + ");return 1}return 0})()",
                new ValueCallback<String>() { @Override public void onReceiveValue(String v) { if ("1".equals(v) && t.equals(pendingOpen)) pendingOpen = null; } });
        }
    }

    void openExternal(String url) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        Bundle extras = new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION", null);          // Chrome bo'lsa — ilova ustida ochiladigan oyna
        i.putExtras(extras);
        i.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xFF0B2A63);
        i.addCategory(Intent.CATEGORY_BROWSABLE);
        try { startActivity(i); } catch (Exception e) { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { } }
    }

    // ---------------------------------------------------------------- ruxsatlar va fayl tanlash natijasi

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code == REQ_FILE) {
            ValueCallback<Uri[]> cb = fileCb; fileCb = null;
            if (cb != null) cb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            return;
        }
        super.onActivityResult(code, result, data);
    }

    void askNotifPermission() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Notify.POST_PERMISSION) != PackageManager.PERMISSION_GRANTED) {
            getSharedPreferences(Bridge.PREFS, MODE_PRIVATE).edit().putBoolean("asked_notif", true).apply();
            requestPermissions(new String[] { Notify.POST_PERMISSION }, REQ_NOTIF);
            return;
        }
        if (!Notify.enabled(this)) {      // eski Android: bildirishnomalar sozlamalarda o'chirilgan
            try {
                Intent i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS");
                i.putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
                startActivity(i);
            } catch (Exception ignored) { }
        }
        js("window.__androidNotifPerm && window.__androidNotifPerm(" + Notify.enabled(this) + ")");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (code == REQ_MIC && micReq != null) {
            if (ok) micReq.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }); else micReq.deny();
            micReq = null;
        } else if (code == REQ_NOTIF) {
            js("window.__androidNotifPerm && window.__androidNotifPerm(" + ok + ")");
        }
    }

    // ---------------------------------------------------------------- oyna rejimi

    /** Chat: holat paneli ko'rinadi, klaviatura ochilganda sahifa kichrayadi (yozish maydoni klaviatura ostida qolmaydi) */
    void setChatMode(boolean on) {
        chatMode = on;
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

    /** Orqaga tugmasi: o'yin o'zi hal qiladi (pauza, oynani yopish, chatda orqaga); asosiy menyuda ilovadan chiqiladi */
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
        PushJob.soon(this);          // bir daqiqadan keyin yangi xabarlarni tekshirish
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        Notify.clearAll(this);
        if (web != null) { web.resumeTimers(); web.onResume(); }
        js("window.__appHidden && window.__appHidden(false)");
        if (!chatMode) immersive();
        deliver();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && !chatMode) immersive();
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
