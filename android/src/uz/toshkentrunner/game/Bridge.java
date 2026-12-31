package uz.toshkentrunner.game;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.os.Build;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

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

    // ---------- akkaunt sessiyasini xavfsiz saqlash ----------
    // Supabase sessiyasi (kirish va yangilash tokenlari) Android Keystore'dagi AES-256 kaliti bilan shifrlanib saqlanadi:
    // kalit qurilmadan tashqariga chiqmaydi, zaxira nusxadan boshqa telefonga tiklangan shifrlangan matnni ochib bo'lmaydi.
    static final String SECURE = "secure_auth";
    private static final String KS_ALIAS = "toshkent_runner_auth";

    private static boolean okKey(String k) { return k != null && k.matches("tr-auth[a-z0-9-]{0,40}"); }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (!ks.containsAlias(KS_ALIAS)) {
            KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            kg.init(new KeyGenParameterSpec.Builder(KS_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256).build());
            return kg.generateKey();
        }
        return ((KeyStore.SecretKeyEntry) ks.getEntry(KS_ALIAS, null)).getSecretKey();
    }

    @JavascriptInterface
    public String secureGet(String k) {
        if (!okKey(k)) return null;
        String v = a.getSharedPreferences(SECURE, Context.MODE_PRIVATE).getString(k, null);
        if (v == null) return null;
        try {
            byte[] all = Base64.decode(v, Base64.NO_WRAP);
            if (all.length < 13) return null;
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 0, 12));
            return new String(c.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
        } catch (Exception e) {
            // boshqa qurilmadan tiklangan yoki kalit yo'qolgan: sessiya yo'q deb hisoblanadi (qayta kiriladi)
            a.getSharedPreferences(SECURE, Context.MODE_PRIVATE).edit().remove(k).apply();
            return null;
        }
    }

    @JavascriptInterface
    public boolean secureSet(String k, String v) {
        if (!okKey(k) || v == null || v.length() > 100000) return false;
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = c.getIV(), ct = c.doFinal(v.getBytes(StandardCharsets.UTF_8));
            byte[] all = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, all, 0, iv.length);
            System.arraycopy(ct, 0, all, iv.length, ct.length);
            a.getSharedPreferences(SECURE, Context.MODE_PRIVATE).edit().putString(k, Base64.encodeToString(all, Base64.NO_WRAP)).apply();
            return true;
        } catch (Exception e) { return false; }
    }

    @JavascriptInterface
    public void secureRemove(String k) {
        if (okKey(k)) a.getSharedPreferences(SECURE, Context.MODE_PRIVATE).edit().remove(k).apply();
    }

    /** Ovozli qo'ng'iroq: aloqa rejimi (aks-sado so'ndirish, quloqchin/karnay) va qo'ng'iroq tugagach odatiy holat */
    @JavascriptInterface
    public void setCallMode(final boolean on, final boolean speaker) {
        a.runOnUiThread(new Runnable() { @Override public void run() {
            try {
                AudioManager am = (AudioManager) a.getSystemService(Context.AUDIO_SERVICE);
                if (am == null) return;
                if (on) {
                    am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                    am.setSpeakerphoneOn(speaker);
                    a.setVolumeControlStream(AudioManager.STREAM_VOICE_CALL);
                } else {
                    am.setSpeakerphoneOn(false);
                    am.setMode(AudioManager.MODE_NORMAL);
                    a.setVolumeControlStream(AudioManager.STREAM_MUSIC);
                }
            } catch (Exception e) { /* ba'zi qurilmalarda ruxsat yo'q — ovoz baribir ishlaydi */ }
        } });
    }
}
