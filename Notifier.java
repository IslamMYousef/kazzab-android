package com.islam.kazzab;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import java.util.Calendar;
import java.util.GregorianCalendar;

/** جدولة الإشعارات المحلية + عرضها. المنطق كله في NotifPlan. */
public final class Notifier {

    static final String PREFS = "kz_notif";
    static final String CHANNEL = "kz_reminders";
    static final int NOTIF_ID = 4711;
    static final int ALARM_REQ = 4712;

    private Notifier() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean enabled(Context c) { return prefs(c).getBoolean("on", false); }
    public static int hour(Context c) { return prefs(c).getInt("hour", 20); }
    public static int minute(Context c) { return prefs(c).getInt("minute", 0); }

    public static String stateJson(Context c) {
        return "{\"available\":true,\"on\":" + enabled(c)
                + ",\"hour\":" + hour(c) + ",\"minute\":" + minute(c) + "}";
    }

    public static void set(Context c, boolean on, int h, int m) {
        int hh = Math.max(9, Math.min(22, h));
        int mm = Math.max(0, Math.min(59, m));
        prefs(c).edit().putBoolean("on", on).putInt("hour", hh).putInt("minute", mm).apply();
        if (on) schedule(c); else cancel(c);
    }

    public static void markPlayed(Context c) {
        Calendar now = new GregorianCalendar();
        prefs(c).edit().putString("played", iso(now)).apply();
    }

    /** بينشغل لما المنبّه يقوم (أو لما التطبيق يفتح للتأكد) */
    public static void tick(Context c) {
        if (!enabled(c)) return;
        Calendar now = new GregorianCalendar();
        String today = iso(now);
        String last = prefs(c).getString("last", "");
        if (!today.equals(last)) {
            Calendar played = parse(prefs(c).getString("played", ""));
            String msg = NotifPlan.messageFor(now, played);
            if (msg != null) {
                post(c, msg);
                prefs(c).edit().putString("last", today).apply();
            }
        }
        schedule(c);
    }

    public static void schedule(Context c) {
        if (!enabled(c)) return;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = pending(c);
        Calendar next = new GregorianCalendar();
        next.set(Calendar.HOUR_OF_DAY, hour(c));
        next.set(Calendar.MINUTE, minute(c));
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis()) {
            next.add(Calendar.DAY_OF_MONTH, 1);
        }
        try {
            am.set(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
        } catch (Exception e) {
            // لو النظام رفض الجدولة، التطبيق هيعيد المحاولة عند الفتح
        }
    }

    public static void cancel(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            try { am.cancel(pending(c)); } catch (Exception e) { }
        }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ID);
    }

    static PendingIntent pending(Context c) {
        Intent i = new Intent(c, NotifReceiver.class);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c, ALARM_REQ, i, flags);
    }

    static void post(Context c, String msg) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "تذكيرات اللعبة", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("تذكير بجولة أو بمناسبة");
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int pflags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) pflags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, pflags);

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(c, CHANNEL);
        else b = new Notification.Builder(c);
        b.setContentTitle("من الكاذب؟")
         .setContentText(msg)
         .setSmallIcon(android.R.drawable.ic_dialog_info)
         .setAutoCancel(true)
         .setContentIntent(pi);
        try { nm.notify(NOTIF_ID, b.build()); } catch (Exception e) { }
    }

    static String iso(Calendar c) {
        int m = c.get(Calendar.MONTH) + 1, d = c.get(Calendar.DAY_OF_MONTH);
        return c.get(Calendar.YEAR) + "-" + (m < 10 ? "0" + m : String.valueOf(m)) + "-" + (d < 10 ? "0" + d : String.valueOf(d));
    }

    static Calendar parse(String s) {
        if (s == null || s.length() < 10) return null;
        try {
            String[] p = s.split("-");
            return new GregorianCalendar(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
        } catch (Exception e) {
            return null;
        }
    }
}
