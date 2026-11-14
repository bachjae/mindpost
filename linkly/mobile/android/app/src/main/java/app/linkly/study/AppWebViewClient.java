package app.linkly.study;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.util.HashMap;
import java.util.Map;

/** Serves the bundled pages by their real addresses (see AppPaths), with cross-origin isolation like the website. */
class AppWebViewClient extends BridgeWebViewClient {
    private final Bridge bridge;

    AppWebViewClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        if (!bridge.getHost().equals(url.getHost()) || !"GET".equals(request.getMethod())) return super.shouldInterceptRequest(view, request);
        String mapped = AppPaths.map(url.getPath());
        WebResourceRequest req = mapped.equals(url.getPath()) ? request : new Rewritten(request, url.buildUpon().path(mapped).build());
        WebResourceResponse res = bridge.getLocalServer().shouldInterceptRequest(req);
        if (res != null) {
            // Lets on-device speech models use several threads, as on the website.
            Map<String, String> headers = new HashMap<>();
            if (res.getResponseHeaders() != null) headers.putAll(res.getResponseHeaders());
            headers.put("Cross-Origin-Opener-Policy", "same-origin");
            headers.put("Cross-Origin-Embedder-Policy", "credentialless");
            res.setResponseHeaders(headers);
        }
        return res;
    }

    /** The same request for a different path. */
    private static final class Rewritten implements WebResourceRequest {
        private final WebResourceRequest base;
        private final Uri url;

        Rewritten(WebResourceRequest base, Uri url) {
            this.base = base;
            this.url = url;
        }

        @Override public Uri getUrl() { return url; }
        @Override public boolean isForMainFrame() { return base.isForMainFrame(); }
        @Override public boolean isRedirect() { return base.isRedirect(); }
        @Override public boolean hasGesture() { return base.hasGesture(); }
        @Override public String getMethod() { return base.getMethod(); }
        @Override public Map<String, String> getRequestHeaders() { return base.getRequestHeaders(); }
    }
}
