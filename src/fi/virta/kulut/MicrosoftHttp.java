package fi.virta.kulut;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONException;
import org.json.JSONObject;

/** One instance per login or upload. Destination paths are built exclusively by Graph. */
final class MicrosoftHttp implements Graph.Transport {
    private volatile boolean cancelled;
    private volatile HttpsURLConnection active;

    void cancel() {
        cancelled = true;
        HttpsURLConnection connection = active;
        // Android calls the cancellation hooks on the UI thread.
        if (connection != null) new Thread(connection::disconnect, "Virta HTTP close").start();
    }

    private void checkActive() throws IOException {
        if (cancelled) throw new IOException("Cancelled");
    }

    @Override public Graph.Reply call(String method, String url, String token, byte[] body) throws IOException {
        checkActive();
        HttpsURLConnection connection = (HttpsURLConnection) new URL(url).openConnection();
        active = connection;
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(25000);
            connection.setRequestMethod(method);
            connection.setRequestProperty("Accept", "application/json");
            if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
            checkActive();
            if (body != null) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", token == null ? "application/x-www-form-urlencoded"
                    : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
                connection.setFixedLengthStreamingMode(body.length);
                try (OutputStream out = connection.getOutputStream()) {
                    for (int pos = 0; pos < body.length; pos += 32768) {
                        checkActive();
                        out.write(body, pos, Math.min(32768, body.length - pos));
                    }
                }
            }
            int status = connection.getResponseCode();
            int wait = connection.getHeaderFieldInt("Retry-After", 0);
            if (status == 200 || status == 201 || status == 400) {
                InputStream stream = status == 400 ? connection.getErrorStream() : connection.getInputStream();
                if (stream != null) return new Graph.Reply(status, json(stream)::opt, wait);
            }
            return new Graph.Reply(status, field -> null, wait);
        } finally {
            active = null;
            connection.disconnect();
        }
    }

    private static JSONObject json(InputStream stream) throws IOException {
        try (InputStream input = stream; ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                if (bytes.size() + count > 256 * 1024) throw new IOException("Response too large");
                bytes.write(buffer, 0, count);
            }
            return new JSONObject(bytes.toString("UTF-8"));
        } catch (JSONException e) {
            throw new IOException("Invalid response");
        }
    }
}
