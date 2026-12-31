import uz.toshkentrunner.game.Assets;

/** Assets sinovi (oddiy JVM'da, build.sh qurishdan oldin ishga tushiradi) */
public class AssetsTest {
    static int fails = 0;
    static void eq(Object a, Object b, String what) { if (a == null ? b != null : !a.equals(b)) { fails++; System.out.println("XATO: " + what + " — kutilgan " + b + ", olindi " + a); } }

    public static void main(String[] args) {
        eq(Assets.resolve("/"), "www/index.html", "bosh sahifa");
        eq(Assets.resolve(""), "www/index.html", "bo'sh yo'l");
        eq(Assets.resolve(null), "www/index.html", "yo'l yo'q");
        eq(Assets.resolve("/index.html"), "www/index.html", "index");
        eq(Assets.resolve("/js/main.js"), "www/js/main.js", "modul");
        eq(Assets.resolve("/assets/residents/NPC_001_VillageMan.glb"), "www/assets/residents/NPC_001_VillageMan.glb", "model");
        eq(Assets.resolve("/assets//NPC_VOICES/./manifest.json"), "www/assets/NPC_VOICES/manifest.json", "ortiqcha belgilar");
        eq(Assets.resolve("/../secret"), null, "tashqariga chiqish");
        eq(Assets.resolve("/js/../../x"), null, "tashqariga chiqish 2");
        eq(Assets.resolve("/a\\b"), null, "teskari chiziq");
        eq(Assets.resolve("/css/"), "www/css/index.html", "papka");
        eq(Assets.mime("www/js/main.js"), "text/javascript", "js turi");
        eq(Assets.mime("www/index.html"), "text/html", "html turi");
        eq(Assets.mime("www/css/style.css"), "text/css", "css turi");
        eq(Assets.mime("www/assets/models/bola.glb"), "model/gltf-binary", "glb turi");
        eq(Assets.mime("www/assets/NPC_VOICES/aholi/bobo-01.mp3"), "audio/mpeg", "mp3 turi");
        eq(Assets.mime("www/assets/fonts/x.woff2"), "font/woff2", "shrift turi");
        eq(Assets.mime("www/manifest.webmanifest"), "application/manifest+json", "manifest turi");
        eq(Assets.mime("www/assets/NPC_VOICES/manifest.json"), "application/json", "json turi");
        eq(Assets.mime("www/a.b/README"), "application/octet-stream", "kengaytmasiz");
        eq(Assets.mime("www/IMG.PNG"), "image/png", "katta harfli kengaytma");
        eq(Assets.encoding("text/javascript"), "utf-8", "matn kodlash");
        eq(Assets.encoding("application/json"), "utf-8", "json kodlash");
        eq(Assets.encoding("model/gltf-binary"), null, "ikkilik");
        eq(Assets.encoding("image/svg+xml"), "utf-8", "svg kodlash");
        if (fails > 0) { System.out.println(fails + " ta xato"); System.exit(1); }
        System.out.println("Assets: hammasi to'g'ri");
    }
}
