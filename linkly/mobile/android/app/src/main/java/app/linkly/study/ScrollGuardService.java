package app.linkly.study;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import java.util.Map;

/**
 * Watches which app comes to the front (UsageStatsManager, needs "Usage access"). When the
 * student opens one of their distracting apps and reviews are waiting, Linkly comes up first:
 * straight away if "Display over other apps" is allowed, otherwise as a heads-up notification.
 * Polls only while the screen is on.
 */
public class ScrollGuardService extends Service {
    static final String CH_RUNNING = "guard_running";
    static final String CH_NUDGE = "guard_nudge";
    private static final int ID_RUNNING = 41;
    private static final int ID_NUDGE = 42;
    private static final long POLL_MS = 1500;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private GuardPrefs prefs;
    private UsageStatsManager usage;
    private long lastQuery;
    private String foreground;
    private boolean screenOn = true;
    /** Earned time: last poll (for measuring time spent) and last lock nudge (so a notification isn't repeated every poll). */
    private long lastTick;
    private long lastLockNudge;
    private static final long RENUDGE_MS = 30_000;
    private static final long MAX_STEP_MS = 5_000;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            poll();
            if (screenOn) handler.postDelayed(this, POLL_MS);
        }
    };

    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            screenOn = Intent.ACTION_SCREEN_ON.equals(i.getAction());
            handler.removeCallbacks(tick);
            lastTick = 0; // time with the screen off isn't spent
            if (screenOn) {
                lastQuery = System.currentTimeMillis() - POLL_MS;
                handler.post(tick);
            }
        }
    };

    static void start(Context ctx) {
        Intent i = new Intent(ctx, ScrollGuardService.class);
        if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
        else ctx.startService(i);
    }

    static void stop(Context ctx) {
        ctx.stopService(new Intent(ctx, ScrollGuardService.class));
    }

    @Override
    public void onCreate() {
        super.onCreate();
        prefs = new GuardPrefs(this);
        usage = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
        channels(this);
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        registerReceiver(screen, f);
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        screenOn = pm == null || pm.isInteractive();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Notification n = new NotificationCompat.Builder(this, CH_RUNNING)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Scroll guard is on")
            .setContentText("Linkly checks in before your distracting apps.")
            .setContentIntent(open(this, "/settings/", 0))
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .build();
        int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0;
        ServiceCompat.startForeground(this, ID_RUNNING, n, type);
        if (!prefs.enabled() || !GuardPlugin.hasUsageAccess(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        lastQuery = System.currentTimeMillis() - POLL_MS;
        handler.removeCallbacks(tick);
        if (screenOn) handler.post(tick);
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(tick);
        try {
            unregisterReceiver(screen);
        } catch (IllegalArgumentException ignored) {}
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void poll() {
        long now = System.currentTimeMillis();
        UsageEvents events;
        try {
            events = usage.queryEvents(lastQuery, now);
        } catch (SecurityException e) {
            stopSelf(); // usage access was taken away
            return;
        }
        lastQuery = now;
        UsageEvents.Event e = new UsageEvents.Event();
        String latest = null;
        while (events.hasNextEvent()) {
            events.getNextEvent(e);
            if (e.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) latest = e.getPackageName();
        }
        boolean changed = latest != null && !latest.equals(foreground);
        if (latest != null) foreground = latest;
        long step = lastTick == 0 ? 0 : Math.min(MAX_STEP_MS, Math.max(0, now - lastTick));
        lastTick = now;
        if (prefs.earnOn()) {
            earnTick(foreground == null ? null : prefs.packages().get(foreground), changed, step, now);
            return;
        }
        if (!changed) return;
        Map<String, String> watched = prefs.packages();
        String app = watched.get(latest);
        if (app == null || now < prefs.snoozedUntil(latest)) return;
        int due = prefs.dueNow(now);
        int fresh = prefs.fresh();
        if (due == 0 && fresh == 0) return; // nothing waiting: don't interrupt
        prefs.snooze(latest, now + GuardPrefs.COOLDOWN_MS);
        nudge(app, due, fresh);
    }

    /**
     * Earned scroll time: a watched app is usable only once today's reviews are done, and only while there
     * are minutes in the bank. Time in the app is spent from the bank; at zero, Linkly comes up again.
     */
    private void earnTick(String app, boolean changed, long step, long now) {
        if (app == null) return;
        prefs.rollDay();
        if (!prefs.gateMet()) {
            if (changed || now - lastLockNudge >= RENUDGE_MS) {
                lastLockNudge = now;
                show(app, "locked", "Locked until today's reviews are done", "Tap to study. Each set you finish earns minutes.");
            }
            return;
        }
        long before = prefs.balanceMs();
        if (before > 0) prefs.addSpent(step);
        if (prefs.balanceMs() > 0) return;
        if (changed || before > 0 || now - lastLockNudge >= RENUDGE_MS) {
            lastLockNudge = now;
            show(app, "time", "Your earned time is used up", "Tap to finish a study set and earn more.");
        }
    }

    private void nudge(String app, int due, int fresh) {
        String path = "/nudge/?app=" + Uri.encode(app);
        if (Settings.canDrawOverlays(this)) {
            // Allowed to come to the front by itself: show the nudge page over the app.
            Intent i = new Intent(this, MainActivity.class)
                .putExtra(MainActivity.EXTRA_PATH, path)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            try {
                startActivity(i);
                return;
            } catch (RuntimeException ignored) {
                // fall through to the notification
            }
        }
        String name = GuardPlugin.displayName(app);
        String title = due > 0 ? due + (due == 1 ? " review is" : " reviews are") + " waiting" : fresh + " new " + (fresh == 1 ? "connection" : "connections") + " to learn";
        Notification n = new NotificationCompat.Builder(this, CH_NUDGE)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Before " + name + ": " + title)
            .setContentText("Tap for 5 minutes of review first.")
            .setContentIntent(open(this, path, 1))
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build();
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(ID_NUDGE, n);
    }

    /** Bring up the nudge page (or a notification without "Display over other apps") for the earned-time lock. */
    private void show(String app, String why, String title, String text) {
        String path = "/nudge/?app=" + Uri.encode(app) + "&why=" + why;
        if (Settings.canDrawOverlays(this)) {
            Intent i = new Intent(this, MainActivity.class)
                .putExtra(MainActivity.EXTRA_PATH, path)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            try {
                startActivity(i);
                return;
            } catch (RuntimeException ignored) {
                // fall through to the notification
            }
        }
        Notification n = new NotificationCompat.Builder(this, CH_NUDGE)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(GuardPlugin.displayName(app) + ": " + title)
            .setContentText(text)
            .setContentIntent(open(this, path, 2))
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build();
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(ID_NUDGE, n);
    }

    static PendingIntent open(Context ctx, String path, int code) {
        Intent i = new Intent(ctx, MainActivity.class).putExtra(MainActivity.EXTRA_PATH, path).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void channels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.createNotificationChannel(new NotificationChannel(CH_RUNNING, "Scroll guard running", NotificationManager.IMPORTANCE_MIN));
        nm.createNotificationChannel(new NotificationChannel(CH_NUDGE, "Review reminders", NotificationManager.IMPORTANCE_HIGH));
    }
}
