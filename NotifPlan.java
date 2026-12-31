package com.islam.kazzab;

import java.util.Calendar;
import java.util.GregorianCalendar;

/**
 * منطق الإشعارات الوقتية — بدون أي اعتماد على أندرويد، عشان ينفع نختبره على الـJVM.
 * كل حاجة بتتحسب من تاريخ الجهاز وقت الإرسال. مفيش أي تاريخ ثابت في الكود.
 */
public final class NotifPlan {

    public static final String MSG_NEW_YEAR = "منتصف الليل يقرب — جولة سريعة قبل ";
    public static final String MSG_LAST_FRIDAY = "آخر جمعة في السنة — العب جولة مع صحابك";
    public static final String MSG_IDLE = "٣ أيام ما لعبتش — صحابك بيلعبوا";

    private NotifPlan() {}

    /** أرقام عربية هندية */
    public static String arNum(int n) {
        String s = String.valueOf(n);
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c >= '0' && c <= '9') b.append((char) ('\u0660' + (c - '0')));
            else b.append(c);
        }
        return b.toString();
    }

    /** ممنوع أي إشعار بين ١١ مساءً و٩ صباحًا */
    public static boolean quiet(int hourOfDay) {
        return hourOfDay >= 23 || hourOfDay < 9;
    }

    public static Calendar dateOnly(Calendar c) {
        Calendar d = new GregorianCalendar(c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH));
        d.set(Calendar.HOUR_OF_DAY, 0);
        d.set(Calendar.MINUTE, 0);
        d.set(Calendar.SECOND, 0);
        d.set(Calendar.MILLISECOND, 0);
        return d;
    }

    public static boolean isLastFridayOfYear(Calendar when) {
        Calendar d = dateOnly(when);
        Calendar end = new GregorianCalendar(d.get(Calendar.YEAR), Calendar.DECEMBER, 31);
        while (end.get(Calendar.DAY_OF_WEEK) != Calendar.FRIDAY) {
            end.add(Calendar.DAY_OF_MONTH, -1);
        }
        return d.equals(end);
    }

    public static long daysBetween(Calendar from, Calendar to) {
        if (from == null || to == null) return -1;
        long a = dateOnly(from).getTimeInMillis();
        long b = dateOnly(to).getTimeInMillis();
        return Math.round((b - a) / 86400000.0);
    }

    /**
     * السنة اللي بيدخلها العام الجديد حسب لحظة الإرسال الفعلية:
     * يوم ٣١ ديسمبر → السنة اللي جاية، وبعد نص الليل (١ يناير) → السنة اللي دخلت فعلًا.
     */
    public static int newYearFor(Calendar now) {
        int year = now.get(Calendar.YEAR);
        int month = now.get(Calendar.MONTH) + 1;
        int day = now.get(Calendar.DAY_OF_MONTH);
        if (month == 12 && day == 31) return year + 1;
        if (month == 1 && day == 1) return year;
        return year + 1;
    }

    /** بيرجّع نص الإشعار المناسب للحظة دي، أو null لو مفيش إشعار النهاردة */
    public static String messageFor(Calendar now, Calendar lastPlayed) {
        if (now == null) return null;
        if (quiet(now.get(Calendar.HOUR_OF_DAY))) return null;

        int month = now.get(Calendar.MONTH) + 1;
        int day = now.get(Calendar.DAY_OF_MONTH);
        boolean dec31 = (month == 12 && day == 31);
        boolean jan1 = (month == 1 && day == 1);
        if (dec31 || jan1) {
            return MSG_NEW_YEAR + arNum(newYearFor(now));
        }
        if (isLastFridayOfYear(now)) {
            return MSG_LAST_FRIDAY;
        }
        if (lastPlayed != null && daysBetween(lastPlayed, now) >= 3) {
            return MSG_IDLE;
        }
        return null;
    }
}
