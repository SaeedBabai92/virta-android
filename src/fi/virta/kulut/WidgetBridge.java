package fi.virta.kulut;

import android.content.Intent;
import android.net.Uri;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;

final class WidgetBridge {
    private final WidgetLaunch launch = new WidgetLaunch();
    private WebMessagePort port;

    void request(Intent intent, boolean restored) {
        if (intent.getComponent() == null) return;
        launch.request(intent.getComponent().getClassName(), intent.getAction(),
            restored || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0);
    }

    void connect(WebView web) {
        if (!LocalClient.HOME.equals(web.getUrl())) return;
        destroy();
        WebMessagePort[] ports = web.createWebMessageChannel();
        WebMessagePort page = ports[0];
        port = page;
        page.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort sender, WebMessage message) {
                if (port != page || !LocalClient.HOME.equals(web.getUrl())) return;
                if (!BudgetWidget.update(web.getContext(), message.getData(), false)) {
                    page.postMessage(new WebMessage("stop"));
                }
            }
        });
        web.postWebMessage(new WebMessage("virta:widget", new WebMessagePort[]{ports[1]}),
            Uri.parse(LocalClient.ORIGIN));
        resume(web);
    }

    void resume(WebView web) {
        boolean ready = port != null && LocalClient.HOME.equals(web.getUrl());
        String action = launch.take(ready);
        if (!ready) return;
        if (action != null) port.postMessage(new WebMessage(action));
        port.postMessage(new WebMessage(BudgetWidget.enabled(web.getContext()) ? "refresh" : "stop"));
    }

    void destroy() {
        if (port != null) port.close();
        port = null;
    }
}
