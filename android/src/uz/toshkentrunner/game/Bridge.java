package uz.toshkentrunner.game;

import android.content.Context;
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
    /** Internetga chiqish mumkin bo'lgan yagona manzil: o'yinning Supabase serveri (statistika, sozlamalar, admin paneli) */
    static final String SUPABASE_HOST = "wpznsfenrbgmjkhanazr.supabase.co";

    private final MainActivity a;
    Bridge(MainActivity a) { this.a = a; }

    static boolean networkOk(String host) { return SUPABASE_HOST.equals(host); }

    /** Tashqi brauzerda ochiladigan manzil: faqat https (reklama havolasi). Ilova ichida begona sahifa hech qachon ochilmaydi. */
    static boolean externalOk(Uri u) {
        String h = u.getHost();
        return "https".equals(u.getScheme()) && h != null && h.length() > 0 && u.toString().length() <= 2000;
    }

    @JavascriptInterface
    public String info() {
        try {
            JSONObject o = new JSONObject();
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("version", a.version());
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    /** Reklama tugmasi: havola tizim brauzerida (Chrome bo'lsa — ilova ustidagi oynada) ochiladi */
    @JavascriptInterface
    public void openExternal(final String url) {
        if (url == null) return;
        final Uri u = Uri.parse(url);
        if (!externalOk(u)) return;
        a.runOnUiThread(new Runnable() { @Override public void run() { a.openExternal(url); } });
    }

    /** Matn kiritish rejimi (admin paneli): klaviatura ochilganda sahifa kichrayadi, maydon klaviatura ostida qolmaydi */
    @JavascriptInterface
    public void setInputMode(final boolean on) {
        a.runOnUiThread(new Runnable() { @Override public void run() { a.setInputMode(on); } });
    }

    // ---------- o'yinchi kalitini xavfsiz saqlash ----------
    // O'yinchi ID'sining maxfiy kaliti Android Keystore'dagi AES-256 kaliti bilan shifrlanib saqlanadi:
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
            // boshqa qurilmadan tiklangan yoki kalit yo'qolgan: kalit yo'q deb hisoblanadi (yangi ID olinadi)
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
}
