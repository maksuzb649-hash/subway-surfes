package uz.toshkentrunner.game;

import java.util.HashMap;
import java.util.Map;

/**
 * Ilova ichidagi o'yin fayllari: so'ralgan manzil (https://appassets.androidplatform.net/...) qaysi faylga
 * (assets/www/...) to'g'ri kelishi va qanday turda (MIME) berilishi. Android'ga bog'liq emas — oddiy JVM'da sinaladi.
 */
public final class Assets {
    public static final String HOST = "appassets.androidplatform.net";
    public static final String ORIGIN = "https://" + HOST + "/";
    public static final String ROOT = "www";

    private static final Map<String, String> MIME = new HashMap<String, String>();
    static {
        MIME.put("html", "text/html"); MIME.put("htm", "text/html");
        MIME.put("js", "text/javascript"); MIME.put("mjs", "text/javascript");   // ES modullar uchun shart
        MIME.put("css", "text/css"); MIME.put("json", "application/json");
        MIME.put("webmanifest", "application/manifest+json"); MIME.put("txt", "text/plain");
        MIME.put("svg", "image/svg+xml"); MIME.put("png", "image/png"); MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg"); MIME.put("webp", "image/webp"); MIME.put("gif", "image/gif"); MIME.put("ico", "image/x-icon");
        MIME.put("woff2", "font/woff2"); MIME.put("woff", "font/woff"); MIME.put("ttf", "font/ttf"); MIME.put("otf", "font/otf");
        MIME.put("mp3", "audio/mpeg"); MIME.put("ogg", "audio/ogg"); MIME.put("wav", "audio/wav"); MIME.put("m4a", "audio/mp4");
        MIME.put("glb", "model/gltf-binary"); MIME.put("gltf", "model/gltf+json"); MIME.put("bin", "application/octet-stream");
        MIME.put("wasm", "application/wasm");
    }

    private Assets() {}

    /** Manzil yo'li ("/js/main.js") → ilova ichidagi fayl ("www/js/main.js"); noto'g'ri yoki xavfli yo'l — null */
    public static String resolve(String path) {
        if (path == null || path.length() == 0 || "/".equals(path)) return ROOT + "/index.html";
        if (path.indexOf('\\') >= 0 || path.indexOf('\0') >= 0) return null;
        String p = path.startsWith("/") ? path.substring(1) : path;
        if (p.endsWith("/")) p = p + "index.html";
        StringBuilder out = new StringBuilder(ROOT);
        for (String part : p.split("/")) {
            if (part.length() == 0 || ".".equals(part)) continue;
            if ("..".equals(part)) return null;                           // ilova fayllaridan tashqariga chiqilmaydi
            out.append('/').append(part);
        }
        return out.toString();
    }

    /** Fayl turi (kengaytmasiga qarab) */
    public static String mime(String path) {
        int dot = path.lastIndexOf('.'), slash = path.lastIndexOf('/');
        if (dot < 0 || dot < slash) return "application/octet-stream";
        String m = MIME.get(path.substring(dot + 1).toLowerCase(java.util.Locale.ROOT));
        return m != null ? m : "application/octet-stream";
    }

    /** Matnli fayllar uchun kodlash (UTF-8), ikkilik fayllar uchun null */
    public static String encoding(String mime) {
        return mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("+xml") ? "utf-8" : null;
    }
}
