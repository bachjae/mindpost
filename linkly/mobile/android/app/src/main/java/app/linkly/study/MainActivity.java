package app.linkly.study;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** A path on the Linkly site to open, e.g. "/nudge?app=tiktok" (from the scroll guard). */
    static final String EXTRA_PATH = "linkly_path";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GuardPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent == null || getBridge() == null) return;
        String path = intent.getStringExtra(EXTRA_PATH);
        if (path == null || !path.startsWith("/") || path.startsWith("//")) return;
        intent.removeExtra(EXTRA_PATH); // don't reopen it on rotation
        Uri server = Uri.parse(getBridge().getServerUrl());
        String origin = server.getScheme() + "://" + server.getAuthority();
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(origin + path));
    }
}
