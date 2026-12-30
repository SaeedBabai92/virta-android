package fi.virta.kulut;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import javax.net.ssl.HttpsURLConnection;

/** Only packaged assets and a single, fixed, anonymous HTTPS data request. */
final class LocalClient extends WebViewClient {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    static final String HOME = ORIGIN + "/index.html";
    private static final String RATES = "https://api.frankfurter.dev/v2/rates?base=EUR";
    private static final String POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        + "connect-src 'self'; img-src 'self' data:; frame-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
    private final AssetManager assets;
    private final Runnable ready;

    LocalClient(AssetManager assets, Runnable ready) {
        this.assets = assets;
        this.ready = ready;
    }

    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return true;
    }

    @Override public void onPageFinished(WebView view, String url) {
        if (HOME.equals(url) && url.equals(view.getUrl())) ready.run();
    }

    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!"GET".equals(request.getMethod()) || !"https".equals(uri.getScheme())
                || !"appassets.androidplatform.net".equals(uri.getAuthority()) || uri.getQuery() != null) {
            return error(403);
        }
        String path = uri.getEncodedPath();
        try {
            if ("/fx/eur".equals(path) && !request.isForMainFrame()) {
                return response("application/json", downloadRates());
            }
            if ("/index.html".equals(path)) return response("text/html", assets.open("index.html"));
            if (path != null && path.matches("/(css|js|lib)/[a-zA-Z0-9._-]+[.](css|js)")) {
                String type = path.endsWith(".css") ? "text/css" : "application/javascript";
                return response(type, assets.open(path.substring(1)));
            }
            return error(404);
        } catch (IOException | SecurityException e) {
            return error(503);
        }
    }

    private static WebResourceResponse response(String mime, InputStream input) {
        Map<String,String> headers = new HashMap<>();
        headers.put("Content-Security-Policy", POLICY);
        headers.put("X-Content-Type-Options", "nosniff");
        headers.put("Cache-Control", "no-store");
        return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, input);
    }

    private static WebResourceResponse error(int code) {
        return new WebResourceResponse("text/plain", "UTF-8", code, "Unavailable", null,
            new ByteArrayInputStream(new byte[0]));
    }

    // The rate request uses a fixed URL and contains no purchase or currency selection.
    private static InputStream downloadRates() throws IOException {
        HttpsURLConnection https = (HttpsURLConnection) new URL(RATES).openConnection();
        https.setRequestProperty("Accept", "application/json");
        https.setRequestProperty("User-Agent", "Virta-Android");
        https.setInstanceFollowRedirects(false);
        https.setConnectTimeout(4000);
        https.setReadTimeout(4500);
        https.setUseCaches(false);
        try {
            if (https.getResponseCode() != 200) throw new IOException("Rates unavailable");
            try (InputStream in = https.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] part = new byte[8192];
                int n;
                while ((n = in.read(part)) != -1) {
                    if (out.size() + n > 512 * 1024) throw new IOException("Rate response too large");
                    out.write(part, 0, n);
                }
                return new ByteArrayInputStream(out.toByteArray());
            }
        } finally {
            https.disconnect();
        }
    }
}
