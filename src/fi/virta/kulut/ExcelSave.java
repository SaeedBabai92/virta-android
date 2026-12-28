package fi.virta.kulut;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Base64;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

final class ExcelSave {
    private static final int MAX_BYTES = 8 * 1024 * 1024;
    private static final int MAX_BASE64 = ((MAX_BYTES + 2) / 3) * 4;

    private static final int CREATE_XLSX = 701;
    private static final String MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private final Activity activity;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    // Only the UI thread touches the current page, export owner and picker state.
    private WebMessagePort port;
    private WebMessagePort owner;
    private Workbook pending;
    private boolean destroyed;

    ExcelSave(Activity activity) {
        this.activity = activity;
    }

    void connect(WebView web) {
        if (destroyed || web == null || !LocalClient.HOME.equals(web.getUrl())) return;
        if (port != null) port.close();
        WebMessagePort[] ports = web.createWebMessageChannel();
        WebMessagePort page = ports[0];
        port = page;
        page.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort sender, WebMessage message) {
                if (page != port || !LocalClient.HOME.equals(web.getUrl())) return;
                String json = message.getData();
                if (owner != null || json == null || json.length() > MAX_BASE64 + 1024) {
                    reply(page, "error");
                    return;
                }
                owner = page;
                worker.execute(() -> prepare(json));
            }
        });
        web.postWebMessage(new WebMessage("virta:export", new WebMessagePort[]{ports[1]}),
            Uri.parse(LocalClient.ORIGIN));
    }

    private void prepare(String json) {
        try {
            JSONObject request = new JSONObject(json);
            Object name = request.opt("name");
            Object b64 = request.opt("b64");
            if (!(name instanceof String) || !(b64 instanceof String)) {
                throw new IllegalArgumentException("Invalid export message");
            }
            Workbook book = new Workbook((String) name, (String) b64);
            activity.runOnUiThread(() -> chooseFile(book));
        } catch (JSONException | IllegalArgumentException e) {
            activity.runOnUiThread(() -> finish("error"));
        }
    }

    @SuppressWarnings("deprecation")
    private void chooseFile(Workbook book) {
        if (destroyed || activity.isFinishing() || owner != port) {
            finish("cancel");
            return;
        }
        pending = book;
        // The system picker grants access to the chosen document only.
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(MIME)
            .putExtra(Intent.EXTRA_TITLE, book.name);
        try {
            activity.startActivityForResult(intent, CREATE_XLSX);
        } catch (ActivityNotFoundException | SecurityException e) {
            finish("error");
        }
    }

    void result(int requestCode, int resultCode, Intent data) {
        if (requestCode != CREATE_XLSX || pending == null) return;
        Workbook book = pending;
        pending = null;
        if (resultCode == Activity.RESULT_CANCELED) {
            finish("cancel");
            return;
        }
        Uri uri = data == null ? null : data.getData();
        if (resultCode != Activity.RESULT_OK || uri == null
                || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())
                || uri.getAuthority() == null || uri.getAuthority().isEmpty()) {
            finish("error");
            return;
        }
        worker.execute(() -> {
            boolean saved = write(uri, book.bytes);
            activity.runOnUiThread(() -> finish(saved ? "saved" : "error"));
        });
    }

    private boolean write(Uri uri, byte[] bytes) {
        try (OutputStream out = activity.getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) return false;
            out.write(bytes);
            return true;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    private void finish(String result) {
        pending = null;
        if (owner != null && owner == port) reply(owner, result);
        owner = null;
    }

    private static void reply(WebMessagePort page, String result) {
        try {
            page.postMessage(new WebMessage(result));
        } catch (IllegalStateException ignored) {
            // The WebView may already have closed this page's channel.
        }
    }

    void destroy() {
        destroyed = true;
        pending = null;
        owner = null;
        if (port != null) port.close();
        port = null;
        worker.shutdown();
    }

    static final class Workbook {
        final String name;
        final byte[] bytes;

        Workbook(String name, String b64) {
            if (name == null || !name.matches("Virta-[A-Za-z0-9ÄÖÅäöå][A-Za-z0-9ÄÖÅäöå _-]{0,79}[.]xlsx")) {
                throw new IllegalArgumentException("Invalid workbook name");
            }
            if (b64 == null || b64.length() > MAX_BASE64) {
                throw new IllegalArgumentException("Invalid workbook data");
            }
            this.name = name;
            bytes = Base64.getDecoder().decode(b64);
            if (bytes.length > MAX_BYTES) throw new IllegalArgumentException("Workbook too large");
            // The first ZIP local file header occupies at least 30 bytes.
            if (bytes.length < 30 || bytes[0] != 'P' || bytes[1] != 'K' || bytes[2] != 3 || bytes[3] != 4) {
                throw new IllegalArgumentException("Invalid ZIP header");
            }
        }
    }
}
