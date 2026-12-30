package fi.virta.kulut;

import android.app.Activity;
import android.net.Uri;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

final class SyncBridge {
    private static final ExecutorService COMMANDS = Executors.newSingleThreadExecutor();
    private final Activity activity;
    private final Runnable observer = this::refresh;
    private volatile WebMessagePort port;
    private DeviceLogin login;

    SyncBridge(Activity activity) {
        this.activity = activity;
    }

    void connect(WebView web) {
        if (!LocalClient.HOME.equals(web.getUrl())) return;
        destroy();
        WebMessagePort[] ports = web.createWebMessageChannel();
        WebMessagePort page = ports[0];
        port = page;
        SyncJob.listener = observer;
        page.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort sender, WebMessage message) {
                if (page != port || !LocalClient.HOME.equals(web.getUrl())) return;
                String json = message.getData();
                COMMANDS.execute(() -> handle(page, json));
            }
        });
        web.postWebMessage(new WebMessage("virta:sync", new WebMessagePort[]{ports[1]}),
            Uri.parse(LocalClient.ORIGIN));
    }

    private void refresh() {
        WebMessagePort page = port;
        if (page != null) COMMANDS.execute(() -> handle(page, "{\"action\":\"status\"}"));
    }

    private void handle(WebMessagePort page, String json) {
        SyncQueue queue = null;
        try {
            if (json == null || json.length() > ExcelSave.MAX_BASE64 + 1024) throw new JSONException("Bad request");
            JSONObject request = new JSONObject(json);
            String action = request.getString("action");
            if ("disconnect".equals(action)) {
                activity.runOnUiThread(this::closeLogin);
                SyncJob.disconnect(activity);
                reply(page, new SyncQueue.Status(false, "off", "", 0));
                return;
            }
            queue = SyncJob.queue(activity);
            boolean replace = false;
            switch (action) {
                case "connect":
                    if (!queue.status().enabled) {
                        String configured = DeviceLogin.configuredClient(activity);
                        activity.runOnUiThread(() -> authorize(page, configured));
                        return;
                    }
                    break;
                case "queue":
                    // Replace even a running job. An earlier send may be returning to jobFinished().
                    replace = queue.queue(request.getString("key"), request.getString("b64"));
                    break;
                case "retry":
                    replace = true;
                    break;
                case "status":
                    break;
                default:
                    throw new JSONException("Unknown action");
            }
            if (queue.needsUpload()) SyncJob.schedule(activity, replace);
            reply(page, queue.status());
        } catch (IOException | GeneralSecurityException | JSONException | RuntimeException e) {
            error(page, queue);
        }
    }

    private void authorize(WebMessagePort page, String configured) {
        if (port != page || activity.isFinishing() || login != null) return;
        login = new DeviceLogin(activity, (client, refresh) -> {
            login = null;
            if (client == null) {
                refresh();
                return;
            }
            COMMANDS.execute(() -> {
                try {
                    SyncQueue queue = SyncJob.queue(activity);
                    queue.connect(client, refresh);
                    reply(page, queue.status());
                } catch (IOException | GeneralSecurityException | RuntimeException e) {
                    error(page, null);
                }
            });
        });
        login.open(configured);
    }

    private void error(WebMessagePort page, SyncQueue queue) {
        SyncQueue.Status prior = queue == null ? new SyncQueue.Status(false, "off", "", 0) : queue.status();
        reply(page, new SyncQueue.Status(prior.enabled, "error", prior.key, prior.last));
    }

    private void reply(WebMessagePort page, SyncQueue.Status status) {
        activity.runOnUiThread(() -> {
            if (port != page) return;
            try {
                JSONObject result = new JSONObject().put("enabled", status.enabled).put("state", status.state)
                    .put("key", status.key).put("last", status.last);
                page.postMessage(new WebMessage(result.toString()));
            } catch (JSONException | IllegalStateException ignored) {
                // A closed channel must not receive results meant for another page.
            }
        });
    }

    private void closeLogin() {
        if (login != null) login.close();
        login = null;
    }

    void destroy() {
        if (SyncJob.listener == observer) SyncJob.listener = null;
        closeLogin();
        if (port != null) port.close();
        port = null;
    }
}
