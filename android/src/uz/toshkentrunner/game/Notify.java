package uz.toshkentrunner.game;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Android tizim bildirishnomalari. Android 8+ kanallari (yangi API) eski SDK bilan qurilgani uchun aks ettirish
 * (reflection) orqali yaratiladi.
 */
final class Notify {
    static final String POST_PERMISSION = "android.permission.POST_NOTIFICATIONS";
    static final String CH_CHAT = "chat", CH_NEWS = "news";
    private Notify() { }

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            Class<?> ch = Class.forName("android.app.NotificationChannel");
            Object chat = ch.getConstructor(String.class, CharSequence.class, int.class).newInstance(CH_CHAT, "Chat xabarlari", 4);      // IMPORTANCE_HIGH
            Object news = ch.getConstructor(String.class, CharSequence.class, int.class).newInstance(CH_NEWS, "O\u2018yin bildirishnomalari", 3);  // DEFAULT
            nm.getClass().getMethod("createNotificationChannel", ch).invoke(nm, chat);
            nm.getClass().getMethod("createNotificationChannel", ch).invoke(nm, news);
        } catch (Exception ignored) { }
    }

    static boolean enabled(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            return (Boolean) nm.getClass().getMethod("areNotificationsEnabled").invoke(nm);
        } catch (Exception e) { return true; }
    }

    /** open: "notifs" yoki "chat:<suhbat id>" — bosilganda o'yin shu joyni ochadi */
    @SuppressWarnings("deprecation")
    static void show(Context c, int id, String channel, String title, String text, String open) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(POST_PERMISSION) != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        Intent i = new Intent(c, MainActivity.class).putExtra("open", open)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            try { b = Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, channel); }
            catch (Exception e) { b = new Notification.Builder(c); }
        } else {
            b = new Notification.Builder(c).setPriority(CH_CHAT.equals(channel) ? Notification.PRIORITY_HIGH : Notification.PRIORITY_DEFAULT)
                    .setDefaults(Notification.DEFAULT_ALL);
        }
        b.setSmallIcon(R.drawable.ic_stat_notify).setColor(0xFFFFB31A).setContentTitle(title).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true).setContentIntent(pi)
                .setCategory(CH_CHAT.equals(channel) ? Notification.CATEGORY_MESSAGE : Notification.CATEGORY_SOCIAL);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.notify(id, b.build());
    }

    static void clearAll(Context c) {
        try { ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancelAll(); } catch (Exception ignored) { }
    }
}
