package app.linkly.study;

import android.Manifest;
import android.app.AppOpsManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.json.JSONException;

/**
 * "ScrollGuard" for the web app (window.Capacitor): the Android app notices when a distracting
 * app is opened and brings up Linkly first. See ScrollGuardService.
 */
@CapacitorPlugin(name = "ScrollGuard", permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class GuardPlugin extends Plugin {

    static boolean hasUsageAccess(Context ctx) {
        AppOpsManager ops = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
        if (ops == null) return false;
        int mode = Build.VERSION.SDK_INT >= 29
            ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName())
            : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    /** "tiktok" -> "TikTok"; typed names stay as typed. */
    static String displayName(String app) {
        switch (app) {
            case "tiktok": return "TikTok";
            case "youtube": return "YouTube";
            case "instagram": return "Instagram";
            case "snapchat": return "Snapchat";
            case "x": return "X";
            case "reddit": return "Reddit";
            case "netflix": return "Netflix";
            case "discord": return "Discord";
            case "twitch": return "Twitch";
            default: return app;
        }
    }

    private JSObject state() {
        Context ctx = getContext();
        GuardPrefs prefs = new GuardPrefs(ctx);
        JSObject o = new JSObject();
        o.put("usageAccess", hasUsageAccess(ctx));
        o.put("overlay", Settings.canDrawOverlays(ctx));
        o.put("notifications", NotificationManagerCompat.from(ctx).areNotificationsEnabled());
        o.put("enabled", prefs.enabled());
        o.put("watching", new JSArray(GuardPrefs.names(prefs.packages())));
        prefs.rollDay();
        o.put("earnDay", prefs.earnDay());
        o.put("spentMs", prefs.spentMs());
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(state());
    }

    /** Opens Android's "Usage access" list, where the student switches Linkly on. */
    @PluginMethod
    public void openUsageAccess(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        if (Build.VERSION.SDK_INT >= 29) i.setData(Uri.parse("package:" + getContext().getPackageName()));
        try {
            getActivity().startActivity(i);
        } catch (RuntimeException e) {
            getActivity().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
        }
        call.resolve();
    }

    /** Opens "Display over other apps" for Linkly, so the nudge can come up by itself. */
    @PluginMethod
    public void openOverlay(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
        getActivity().startActivity(i);
        call.resolve();
    }

    /** "Not now" on the nudge page: send Linkly to the back so the app the student opened shows again. */
    @PluginMethod
    public void back(PluginCall call) {
        getActivity().runOnUiThread(() -> getActivity().moveTaskToBack(true));
        call.resolve();
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            call.resolve(state());
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsDone");
    }

    @PermissionCallback
    private void notificationsDone(PluginCall call) {
        call.resolve(state());
    }

    /**
     * { enabled, apps: ["tiktok", "Duolingo"], due: [epoch ms], fresh: number, earn?: {...} }.
     * Saves the settings and starts or stops the background watcher.
     */
    @PluginMethod
    public void configure(PluginCall call) {
        Context ctx = getContext();
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        List<String> apps = new ArrayList<>();
        List<Long> due = new ArrayList<>();
        try {
            JSArray a = call.getArray("apps", new JSArray());
            for (int i = 0; i < a.length(); i++) apps.add(a.getString(i));
            JSArray d = call.getArray("due", new JSArray()); // epoch milliseconds
            for (int i = 0; i < Math.min(d.length(), 5000); i++) due.add(d.getLong(i));
        } catch (JSONException e) {
            call.reject("Bad settings");
            return;
        }
        Map<String, String> packages = GuardPrefs.resolve(ctx, apps);
        GuardPrefs prefs = new GuardPrefs(ctx);
        prefs.save(enabled, packages, due, call.getInt("fresh", 0));
        // Earned scroll time: { on, day, gateMet, earnedMs, spentMs } (see lib/earn.ts nativeEarn).
        JSObject earn = call.getObject("earn");
        if (earn != null) {
            prefs.saveEarn(
                earn.optBoolean("on", false),
                earn.optString("day", null),
                earn.optBoolean("gateMet", false),
                earn.optLong("earnedMs", 0),
                earn.optLong("spentMs", 0)
            );
        }
        if (enabled && hasUsageAccess(ctx) && !packages.isEmpty()) {
            try {
                ScrollGuardService.start(ctx);
            } catch (RuntimeException e) {
                call.reject("Couldn't start the scroll guard: " + e.getMessage());
                return;
            }
        } else {
            ScrollGuardService.stop(ctx);
        }
        JSObject o = state();
        // Typed app names that aren't installed on this phone.
        JSArray missing = new JSArray();
        for (String app : apps) if (!packages.containsValue(app)) missing.put(app);
        o.put("missing", missing);
        call.resolve(o);
    }
}
