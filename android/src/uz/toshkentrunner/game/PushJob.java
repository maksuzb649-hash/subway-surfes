package uz.toshkentrunner.game;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Fon bildirishnomalari (Firebase'siz): ilova yopiq bo'lsa ham Android JobScheduler har ~15 daqiqada (Android o'zi
 * belgilaydi, quvvat tejash rejimida kechroq) o'yin serveridan yangi bildirishnoma va xabarlarni so'raydi va
 * tizim bildirishnomasi qilib ko'rsatadi. Kirish tokeni saqlanmaydi: faqat qurilma kaliti (serverda uning SHA-256 izi).
 */
public class PushJob extends JobService {
    static final int JOB_PERIODIC = 4101, JOB_SOON = 4102;

    static void schedule(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        JobInfo job = new JobInfo.Builder(JOB_PERIODIC, new ComponentName(c, PushJob.class))
                .setPeriodic(15 * 60 * 1000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build();
        try { js.schedule(job); } catch (Exception ignored) { }
    }

    /** Ilova fonga o'tganda: taxminan bir daqiqadan keyin bir martalik tekshiruv */
    static void soon(Context c) {
        if (!c.getSharedPreferences(Bridge.PREFS, Context.MODE_PRIVATE).contains("device")) return;
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        JobInfo job = new JobInfo.Builder(JOB_SOON, new ComponentName(c, PushJob.class))
                .setMinimumLatency(60 * 1000L).setOverrideDeadline(4 * 60 * 1000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build();
        try { js.schedule(job); } catch (Exception ignored) { }
    }

    static void cancel(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        js.cancel(JOB_PERIODIC); js.cancel(JOB_SOON);
    }

    @Override
    public boolean onStartJob(final JobParameters params) {
        new Thread(new Runnable() {
            @Override public void run() {
                try { poll(PushJob.this); } catch (Exception ignored) { }
                jobFinished(params, false);
            }
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) { return false; }

    static void poll(Context c) throws Exception {
        if (MainActivity.foreground) return;            // ilova ochiq: xabarlar o'yinning o'zida ko'rinadi
        SharedPreferences p = c.getSharedPreferences(Bridge.PREFS, Context.MODE_PRIVATE);
        String dev = p.getString("device", null), secret = p.getString("secret", null), base = p.getString("url", null), key = p.getString("key", null);
        if (dev == null || secret == null || base == null || key == null) return;
        JSONObject body = new JSONObject().put("p_device", dev).put("p_secret", secret);
        HttpURLConnection h = (HttpURLConnection) new URL(base + "/rest/v1/rpc/push_poll").openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setRequestMethod("POST"); h.setDoOutput(true);
        h.setRequestProperty("apikey", key); h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("Accept", "application/json");
        OutputStream os = h.getOutputStream(); os.write(body.toString().getBytes("UTF-8")); os.close();
        if (h.getResponseCode() != 200) { h.disconnect(); return; }
        InputStream in = h.getInputStream(); ByteArrayOutputStream buf = new ByteArrayOutputStream(); byte[] b = new byte[4096]; int n;
        while ((n = in.read(b)) > 0) buf.write(b, 0, n);
        in.close(); h.disconnect();
        JSONObject r = new JSONObject(buf.toString("UTF-8"));
        if (!r.optBoolean("ok", false)) {             // qurilma o'chirilgan (chiqilgan yoki boshqa akkaunt): tekshiruv to'xtaydi
            p.edit().remove("device").remove("secret").apply(); cancel(c); return;
        }
        JSONArray notes = r.optJSONArray("notes"), chats = r.optJSONArray("chats");
        for (int i = 0; notes != null && i < notes.length(); i++) {
            JSONObject x = notes.getJSONObject(i);
            Notify.show(c, 100000 + (int) (x.optLong("id") % 100000), Notify.CH_NEWS, x.optString("title"), x.optString("body"), "notifs");
        }
        for (int i = 0; chats != null && i < chats.length(); i++) {
            JSONObject x = chats.getJSONObject(i);
            String conv = x.optString("conv"), title = x.optString("title", "Toshkent Runner"), text = x.optString("body", "");
            int cnt = x.optInt("n", 1);
            if ("image".equals(text)) text = "\uD83D\uDDBC Rasm"; else if ("video".equals(text)) text = "\uD83C\uDFAC Video"; else if ("voice".equals(text)) text = "\uD83C\uDFA4 Ovozli xabar"; else if ("sticker".equals(text)) text = "Stiker";
            if (x.optBoolean("request", false)) text = "Xabar so\u2018rovi: " + text;
            if (cnt > 1) text = text + "  (+" + (cnt - 1) + ")";
            if (conv.matches("^[0-9a-f-]{36}$")) Notify.show(c, conv.hashCode(), Notify.CH_CHAT, title, text, "chat:" + conv);
        }
    }
}
