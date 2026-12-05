package app.linkly.study;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import java.util.ArrayList;
import java.util.HashMap;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Scroll guard settings saved on the device: which apps to watch (package -> name shown),
 * whether it is on, and a snapshot of when reviews come due (sent by the web app), so the
 * guard only interrupts when something is actually waiting.
 */
final class GuardPrefs {
    private static final String FILE = "scroll_guard";
    static final long COOLDOWN_MS = 20 * 60 * 1000L; // after a nudge, leave that app alone for 20 minutes

    /** Known app ids from the web app (lib/guard.ts) -> Android packages. */
    static final Map<String, String[]> KNOWN = new HashMap<>();

    static {
        KNOWN.put("tiktok", new String[] { "com.zhiliaoapp.musically", "com.ss.android.ugc.trill" });
        KNOWN.put("youtube", new String[] { "com.google.android.youtube" });
        KNOWN.put("instagram", new String[] { "com.instagram.android" });
        KNOWN.put("snapchat", new String[] { "com.snapchat.android" });
        KNOWN.put("x", new String[] { "com.twitter.android" });
        KNOWN.put("reddit", new String[] { "com.reddit.frontpage" });
        KNOWN.put("netflix", new String[] { "com.netflix.mediaclient" });
        KNOWN.put("discord", new String[] { "com.discord" });
        KNOWN.put("twitch", new String[] { "tv.twitch.android.app" });
    }

    private final SharedPreferences sp;

    GuardPrefs(Context ctx) {
        sp = ctx.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    boolean enabled() {
        return sp.getBoolean("enabled", false);
    }

    /** Watched packages, each with the app id or name the web app uses for it. */
    Map<String, String> packages() {
        Map<String, String> out = new HashMap<>();
        for (String entry : sp.getStringSet("packages", new HashSet<>())) {
            int i = entry.indexOf('|');
            if (i > 0) out.put(entry.substring(0, i), entry.substring(i + 1));
        }
        return out;
    }

    /** Reviews due now, from the last snapshot. */
    int dueNow(long now) {
        String raw = sp.getString("due", "");
        if (raw.isEmpty()) return 0;
        int n = 0;
        for (String s : raw.split(",")) {
            try {
                if (Long.parseLong(s) <= now) n++;
            } catch (NumberFormatException ignored) {}
        }
        return n;
    }

    int fresh() {
        return sp.getInt("fresh", 0);
    }

    long snoozedUntil(String pkg) {
        return sp.getLong("snooze:" + pkg, 0);
    }

    void snooze(String pkg, long until) {
        sp.edit().putLong("snooze:" + pkg, until).apply();
    }

    void save(boolean enabled, Map<String, String> packages, List<Long> due, int fresh) {
        Set<String> set = new HashSet<>();
        for (Map.Entry<String, String> e : packages.entrySet()) set.add(e.getKey() + "|" + e.getValue());
        StringBuilder sb = new StringBuilder();
        for (Long t : due) {
            if (sb.length() > 0) sb.append(',');
            sb.append(t);
        }
        sp.edit().putBoolean("enabled", enabled).putStringSet("packages", set).putString("due", sb.toString()).putInt("fresh", Math.max(0, fresh)).apply();
    }

    // ---- Earned scroll time (web: lib/earn.ts) ----
    // The web app decides whether today's reviews are done and how many minutes were earned; the phone
    // measures the time spent in the watched apps. Everything resets at local midnight.

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    boolean earnOn() {
        return sp.getBoolean("earn_on", false);
    }

    /** Start a new day if the date changed: locked again, nothing earned or spent. */
    void rollDay() {
        String now = today();
        if (now.equals(sp.getString("earn_day", ""))) return;
        sp.edit().putString("earn_day", now).putBoolean("earn_gate", false).putLong("earn_earned", 0).putLong("earn_spent", 0).apply();
    }

    String earnDay() {
        return sp.getString("earn_day", today());
    }

    boolean gateMet() {
        return sp.getBoolean("earn_gate", false);
    }

    long spentMs() {
        return sp.getLong("earn_spent", 0);
    }

    long balanceMs() {
        return Math.max(0, sp.getLong("earn_earned", 0) - spentMs());
    }

    void addSpent(long ms) {
        if (ms > 0) sp.edit().putLong("earn_spent", spentMs() + ms).apply();
    }

    /**
     * Take the web app's view of today. Spent time only moves forward (the phone measures it, the web app may
     * have counted some too), and a snapshot from an earlier day is ignored.
     */
    void saveEarn(boolean on, String day, boolean gate, long earnedMs, long webSpentMs) {
        rollDay();
        SharedPreferences.Editor e = sp.edit().putBoolean("earn_on", on);
        String mine = earnDay();
        if (day != null && day.compareTo(mine) >= 0) {
            long spent = day.equals(mine) ? Math.max(spentMs(), webSpentMs) : Math.max(0, webSpentMs);
            e.putString("earn_day", day).putBoolean("earn_gate", gate).putLong("earn_earned", Math.max(0, earnedMs)).putLong("earn_spent", spent);
        }
        e.apply();
    }

    /**
     * Turn the web app's app list (known ids like "tiktok", or names the student typed) into
     * installed packages. Typed names are matched against the labels of installed apps.
     */
    static Map<String, String> resolve(Context ctx, List<String> apps) {
        Map<String, String> out = new HashMap<>();
        PackageManager pm = ctx.getPackageManager();
        Map<String, String> labels = null;
        for (String app : apps) {
            String id = app.trim();
            if (id.isEmpty()) continue;
            String[] known = KNOWN.get(id.toLowerCase(Locale.ROOT));
            if (known != null) {
                for (String p : known) out.put(p, id);
                continue;
            }
            if (labels == null) labels = launcherLabels(pm);
            String pkg = labels.get(id.toLowerCase(Locale.ROOT));
            if (pkg != null && !pkg.equals(ctx.getPackageName())) out.put(pkg, id);
        }
        return out;
    }

    /** Lower-cased app label -> package, for apps on the home screen. */
    static Map<String, String> launcherLabels(PackageManager pm) {
        Map<String, String> out = new HashMap<>();
        Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> list = pm.queryIntentActivities(main, 0);
        for (ResolveInfo ri : list) {
            CharSequence label = ri.loadLabel(pm);
            if (label != null) out.put(label.toString().trim().toLowerCase(Locale.ROOT), ri.activityInfo.packageName);
        }
        return out;
    }

    /** Names the web app shows for the packages it watches (for the status call). */
    static List<String> names(Map<String, String> packages) {
        return new ArrayList<>(new HashSet<>(packages.values()));
    }
}
