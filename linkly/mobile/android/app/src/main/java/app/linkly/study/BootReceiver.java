package app.linkly.study;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Turns the scroll guard back on after the phone restarts (if it was on). */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        if (new GuardPrefs(ctx).enabled() && GuardPlugin.hasUsageAccess(ctx)) {
            try {
                ScrollGuardService.start(ctx);
            } catch (RuntimeException ignored) {
                // Some phones refuse a start this early; it starts again next time Linkly opens.
            }
        }
    }
}
