package uz.toshkentrunner.game;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/**
 * Sahifa (JS) ↔ ilova ko'prigi: window.AndroidApp. WebView faqat ilovaning o'z sahifalarini ochadi, shuning uchun
 * bu usullarni boshqa saytlar chaqira olmaydi. Hamma kiruvchi qiymatlar tekshiriladi.
 */
public class Bridge {
    static final String PREFS = "online";
    /** Internetga chiqish mumkin bo'lgan manzillar: o'yinning Supabase serveri va Google profil rasmlari */
    static final String SUPABASE_HOST = "wpznsfenrbgmjkhanazr.supabase.co";

    private final MainActivity a;
    Bridge(MainActivity a) { this.a = a; }

    static boolean networkOk(String host) {
        return host != null && (host.equals(SUPABASE_HOST) || host.endsWith(".googleusercontent.com"));
    }
    /** Tashqi brauzerda ochiladigan manzillar (Google orqali kirish) */
    static boolean externalOk(Uri u) {
        String h = u.getHost();
        return h != null && (h.equals(SUPABASE_HOST) || h.equals("accounts.google.com"));
    }

    @JavascriptInterface
    public String info() {
        try {
            JSONObject o = new JSONObject();
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("version", a.version());
            o.put("notif", notifState());
            o.put("push", a.getSharedPreferences(PREFS, Context.MODE_PRIVATE).contains("device"));
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    private String notifState() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (a.checkSelfPermission(Notify.POST_PERMISSION) == PackageManager.PERMISSION_GRANTED) return Notify.enabled(a) ? "granted" : "denied";
            boolean asked = a.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("asked_notif", false);
            return asked && !a.shouldShowRequestPermissionRationale(Notify.POST_PERMISSION) ? "denied" : "default";
        }
        return Notify.enabled(a) ? "granted" : "denied";
    }

    /** Google orqali kirish: Supabase kirish sahifasi tashqi brauzerda (Google WebView ichida kirishga ruxsat bermaydi) */
    @JavascriptInterface
    public void openExternal(final String url) {
        if (url == null) return;
        final Uri u = Uri.parse(url);
        if (!"https".equals(u.getScheme()) || !externalOk(u)) return;
        a.runOnUiThread(new Runnable() { @Override public void run() { a.openExternal(url); } });
    }

    @JavascriptInterface
    public boolean peekAuth() { return a.pendingAuth != null; }

    @JavascriptInterface
    public String takePendingAuth() { String s = a.pendingAuth; a.pendingAuth = null; return s == null ? "" : s; }

    @JavascriptInterface
    public String takePendingOpen() { String s = a.pendingOpen; a.pendingOpen = null; return s == null ? "" : s; }

    /** Kirgandan keyin: qurilma kaliti saqlanadi va fon tekshiruvi (har ~15 daqiqa) yoqiladi */
    @JavascriptInterface
    public void setPushDevice(String id, String secret, String url, String key) {
        if (id == null || !id.matches("^[0-9a-f-]{36}$") || secret == null || secret.length() < 32 || url == null || key == null) return;
        Uri u = Uri.parse(url);
        if (!"https".equals(u.getScheme()) || !SUPABASE_HOST.equals(u.getHost())) return;
        SharedPreferences.Editor e = a.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        e.putString("device", id).putString("secret", secret).putString("url", "https://" + SUPABASE_HOST).putString("key", key).apply();
        PushJob.schedule(a);
    }

    @JavascriptInterface
    public void clearPushDevice() {
        a.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove("device").remove("secret").apply();
        PushJob.cancel(a);
    }

    @JavascriptInterface
    public void requestNotifPermission() {
        a.runOnUiThread(new Runnable() { @Override public void run() { a.askNotifPermission(); } });
    }

    @JavascriptInterface
    public void setChatMode(final boolean on) {
        a.runOnUiThread(new Runnable() { @Override public void run() { a.setChatMode(on); } });
    }
}
