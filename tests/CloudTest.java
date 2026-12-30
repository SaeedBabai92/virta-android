package fi.virta.kulut;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.URL;
import java.net.URLConnection;
import java.net.URLStreamHandler;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.net.ssl.HttpsURLConnection;

public final class CloudTest {
    private static final String CLIENT = "00001111-aaaa-2222-bbbb-3333cccc4444";
    private static final String FIRST = String.format("%064x", 1);
    private static final String LATEST = String.format("%064x", 2);

    private static String workbook(int value) throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
            zip.putNextEntry(new ZipEntry("xl/workbook.xml"));
            zip.write(("<workbook id='" + value + "'/>").getBytes("UTF-8"));
            zip.closeEntry();
            zip.putNextEntry(new ZipEntry("[Content_Types].xml"));
            zip.write("<Types/>".getBytes("UTF-8"));
            zip.closeEntry();
            zip.putNextEntry(new ZipEntry("xl/worksheets/sheet1.xml"));
            zip.write("<worksheet/>".getBytes("UTF-8"));
            zip.closeEntry();
        }
        return Base64.getEncoder().encodeToString(bytes.toByteArray());
    }

    private static Graph.Reply reply(int code, Object... fields) {
        Map<String, Object> values = new HashMap<>();
        for (int i = 0; i < fields.length; i += 2) values.put((String) fields[i], fields[i + 1]);
        return new Graph.Reply(code, values::get, 0);
    }

    private static Graph withUpload(Graph.Transport upload) {
        return new Graph((method, url, token, body) -> {
            if (method.equals("POST")) return reply(200, "access_token", "access");
            if (method.equals("GET")) return reply(200, "id", "example!123");
            return upload.call(method, url, token, body);
        });
    }

    private static void interrupt(Path file, SecretKey key) throws Exception {
        SyncQueue queue = new SyncQueue(file, () -> key);
        queue.connect(CLIENT, "example-refresh");
        assert queue.queue(FIRST, workbook(1));
        boolean[] stopped = {false};
        java.util.List<String> states = new java.util.ArrayList<>();
        assert queue.send(new Graph((method, url, token, body) -> {
            assert method.equals("POST");
            stopped[0] = true;
            return reply(200, "access_token", "unused");
        }), () -> stopped[0], () -> states.add(queue.status().state));
        assert states.equals(Arrays.asList("syncing", "pending"));
        assert queue.status().state.equals("pending");
        assert queue.needsUpload();
        SecretKey differentKey = KeyGenerator.getInstance("AES").generateKey();
        SyncQueue unavailable = new SyncQueue(file, () -> differentKey);
        assert unavailable.status().state.equals("auth");
        assert !unavailable.needsUpload();
        assert new SyncQueue(file, () -> key).needsUpload();
        unavailable.connect(CLIENT, "reconnected");
        assert !unavailable.needsUpload();
        assert unavailable.status().enabled;
        unavailable.disconnect();
    }

    private static void invalidReport(Path file, SecretKey key) throws Exception {
        SyncQueue queue = new SyncQueue(file, () -> key);
        queue.connect(CLIENT, "example-refresh");
        assert queue.queue(FIRST, workbook(1));
        byte[] report = Base64.getDecoder().decode(workbook(2));
        byte[] truncated = Arrays.copyOf(report, report.length - 22);
        byte[] directory = report.clone();
        int index = java.nio.ByteBuffer.wrap(directory).order(java.nio.ByteOrder.LITTLE_ENDIAN)
            .getInt(directory.length - 6);
        directory[index] = 0;
        report[48] ^= 12;
        for (byte[] bytes : new byte[][]{truncated, report, directory}) {
            try {
                queue.queue(LATEST, Base64.getEncoder().encodeToString(bytes));
                throw new AssertionError("Corrupt report replaced a good report");
            } catch (IllegalArgumentException | IOException expected) {}
            assert new SyncQueue(file, () -> key).status().key.equals(FIRST);
        }
        queue.disconnect();
    }

    private static void recover(Path file, SecretKey key) throws Exception {
        SyncQueue queue = new SyncQueue(file, () -> key);
        queue.connect(CLIENT, "example-refresh");
        String report = workbook(7);
        assert queue.queue(FIRST, report);
        for (int code : new int[]{0, 301, 307, 400, 423, 429, 500, 503, 507, 200}) {
            assert queue.send(withUpload((method, url, token, body) -> {
                if (code == 0) throw new IOException("No network");
                return reply(code); // Even a 200 without a matching driveItem is not a receipt.
            }), () -> false, () -> {});
            queue = new SyncQueue(file, () -> key);
            assert "error".equals(queue.status().state);
            assert queue.status().enabled;
            assert queue.status().key.equals(FIRST);
            assert queue.status().last == 0;
        }
        assert !queue.send(withUpload((method, url, token, body) -> {
            assert Arrays.equals(body, Base64.getDecoder().decode(report));
            return reply(200, "name", "Virta-12kk.xlsx", "id", "updated", "size", body.length);
        }), () -> false, () -> {});
        assert "synced".equals(queue.status().state);
        assert queue.queue(LATEST, workbook(8));
        assert queue.send(withUpload((method, url, token, body) -> new Graph.Reply(429, k -> null, 60)), () -> false, () -> {});
        SyncQueue throttled = new SyncQueue(file, () -> key);
        assert throttled.send(new Graph((method, url, token, body) -> {
            throw new AssertionError("Retried before Retry-After");
        }), () -> false, () -> {});
        throttled.disconnect();
    }

    private static void revoke(Path file, SecretKey key) throws Exception {
        for (Graph revoked : new Graph[]{
            withUpload((method, url, token, body) -> reply(401)),
            new Graph((method, url, token, body) -> reply(400, "error", "invalid_grant"))
        }) {
            SyncQueue queue = new SyncQueue(file, () -> key);
            queue.connect(CLIENT, "example-refresh");
            assert queue.queue(FIRST, workbook(1));
            assert !queue.send(revoked, () -> false, () -> {});
            SyncQueue expired = new SyncQueue(file, () -> key);
            assert !expired.status().enabled;
            assert "auth".equals(expired.status().state);
            assert !expired.queue(LATEST, workbook(2));
            expired.connect(CLIENT, "other-account");
            assert expired.status().key.isEmpty();
            assert !expired.needsUpload();
        }
    }

    private static void duringUpload(Path file, SecretKey key) throws Exception {
        SyncQueue queue = new SyncQueue(file, () -> key);
        queue.connect(CLIENT, "example-refresh");
        String replacement = workbook(10);
        assert queue.queue(FIRST, workbook(1));
        assert queue.send(withUpload((method, url, token, body) -> {
            try {
                assert queue.queue(LATEST, replacement);
                assert queue.status().state.equals("pending");
            } catch (java.security.GeneralSecurityException e) {
                throw new AssertionError(e);
            }
            return reply(201, "id", "old", "name", "Virta-12kk.xlsx", "size", body.length);
        }), () -> false, () -> {});
        assert queue.needsUpload();
        assert queue.status().key.equals(LATEST);
        assert queue.send(withUpload((method, url, token, body) -> {
            try {
                queue.disconnect();
                queue.connect(CLIENT, "other-account");
                assert queue.queue(LATEST, replacement);
            } catch (java.security.GeneralSecurityException e) {
                throw new AssertionError(e);
            }
            return reply(201, "id", "old", "name", "Virta-12kk.xlsx", "size", body.length);
        }), () -> false, () -> {});
        SyncQueue other = new SyncQueue(file, () -> key);
        assert other.status().last == 0;
        assert other.needsUpload();
        assert !other.send(new Graph((method, url, token, body) -> {
            assert method.equals("POST");
            assert new String(body, "UTF-8").contains("refresh_token=other-account");
            other.disconnect();
            return reply(200, "access_token", "discarded", "refresh_token", "discarded");
        }), () -> false, () -> {});
        assert !other.status().enabled;
    }

    private static void authorize() throws Exception {
        int[] step = {0};
        Graph graph = new Graph((method, url, token, body) -> {
            assert method.equals("POST") && token == null;
            String form = new String(body, "UTF-8");
            assert form.contains("client_id=" + CLIENT);
            assert !form.contains("client_secret");
            if (step[0]++ == 0) {
                assert url.equals("https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode");
                assert java.net.URLDecoder.decode(form, "UTF-8").endsWith(
                    "scope=https://graph.microsoft.com/Files.ReadWrite.AppFolder offline_access");
                return reply(200, "user_code", "ABCDE1234", "device_code", "opaque&+",
                    "verification_uri", "https://microsoft.com/devicelogin", "expires_in", 900, "interval", 5);
            }
            assert url.equals("https://login.microsoftonline.com/consumers/oauth2/v2.0/token");
            assert form.contains("device_code=opaque%26%2B");
            assert form.contains("grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Adevice_code");
            if (step[0] == 2) return reply(400, "error", "authorization_pending");
            if (step[0] == 3) return reply(400, "error", "slow_down");
            return reply(200, "access_token", "ephemeral", "refresh_token", "example-refresh");
        });
        Graph.DeviceCode challenge = graph.start(CLIENT);
        assert challenge.user.equals("ABCDE1234");
        assert challenge.expires == 900;
        assert challenge.interval == 5;
        assert graph.poll(challenge) == null && challenge.interval == 5;
        assert graph.poll(challenge) == null && challenge.interval == 10;
        assert "example-refresh".equals(graph.poll(challenge).refresh);
        try {
            new Graph((method, url, token, body) -> reply(400, "error", "authorization_declined")).poll(challenge);
            throw new AssertionError("Denied token accepted");
        } catch (IOException expected) {}
        try {
            new Graph((method, url, token, body) -> reply(200, "user_code", "ABCDEF",
                "device_code", "opaque", "verification_uri", "https://microsoft.com.example.org/devicelogin",
                "expires_in", 900, "interval", 5)).start(CLIENT);
            throw new AssertionError("Untrusted sign-in location accepted");
        } catch (IOException expected) {}
    }

    private static void noRedirects() throws Exception {
        URL.setURLStreamHandlerFactory(protocol -> !protocol.equals("https") ? null : new URLStreamHandler() {
            @Override protected URLConnection openConnection(URL address) {
                assert address.getHost().equals("graph.microsoft.com");
                return new HttpsURLConnection(address) {
                    final ByteArrayOutputStream sent = new ByteArrayOutputStream();
                    public void connect() {}
                    public void disconnect() {}
                    public boolean usingProxy() { return false; }
                    public String getCipherSuite() { return null; }
                    public java.security.cert.Certificate[] getLocalCertificates() { return null; }
                    public java.security.cert.Certificate[] getServerCertificates() { return null; }
                    public OutputStream getOutputStream() { return sent; }
                    public int getResponseCode() {
                        assert !getInstanceFollowRedirects() && !getUseCaches();
                        assert getConnectTimeout() > 0 && getReadTimeout() > 0;
                        assert getRequestMethod().equals("PUT");
                        assert "Bearer example".equals(getRequestProperty("Authorization"));
                        assert sent.size() == 3;
                        return 307;
                    }
                    public String getHeaderField(String name) {
                        return "Location".equals(name) ? "https://example.org/" : null;
                    }
                };
            }
        });
        try {
            new Graph(new MicrosoftHttp()).upload("example", "account!123", new byte[3]);
            throw new AssertionError("Redirect was accepted");
        } catch (Graph.Failure expected) {}
    }

    public static void main(String[] args) throws Exception {
        SecretKey key = KeyGenerator.getInstance("AES").generateKey();
        Path file = Paths.get(args[0], "report");
        SyncQueue queue = new SyncQueue(file, () -> key);
        assert !queue.status().enabled;
        assert "off".equals(queue.status().state);
        assert !queue.queue(FIRST, workbook(1));
        queue.connect(CLIENT, "example-refresh");
        assert queue.status().enabled;
        assert queue.queue(FIRST, workbook(1));
        String latest = workbook(2);
        assert queue.queue(LATEST, latest);
        SyncQueue restored = new SyncQueue(file, () -> key);
        assert restored.status().key.equals(LATEST);
        assert restored.status().last == 0;
        assert restored.status().state.equals("pending");
        Graph graph = new Graph((method, url, token, body) -> {
            assert restored.status().state.equals("syncing");
            if (method.equals("POST")) {
                assert url.equals("https://login.microsoftonline.com/consumers/oauth2/v2.0/token");
                assert token == null;
                String form = new String(body, "UTF-8");
                assert form.contains("client_id=" + CLIENT);
                assert form.contains("grant_type=refresh_token");
                assert form.contains("refresh_token=example-refresh");
                return reply(200, "access_token", "access", "refresh_token", "replacement");
            }
            assert "access".equals(token);
            if (method.equals("GET")) {
                assert url.equals("https://graph.microsoft.com/v1.0/me/drive/special/approot");
                return reply(200, "id", "example!123");
            }
            assert method.equals("PUT");
            assert url.equals("https://graph.microsoft.com/v1.0/me/drive/items/example!123:/Virta-12kk.xlsx:/content");
            assert Arrays.equals(body, Base64.getDecoder().decode(latest));
            return reply(201, "id", "created", "name", "Virta-12kk.xlsx", "size", body.length);
        });
        assert !restored.send(graph, () -> false, () -> {});
        SyncQueue done = new SyncQueue(file, () -> key);
        assert "synced".equals(done.status().state);
        assert done.status().key.equals(LATEST);
        assert done.status().last > 0;
        assert !done.queue(LATEST, latest);
        assert !done.send(new Graph((method, url, token, body) -> {
            throw new AssertionError("Sent unchanged workbook");
        }), () -> false, () -> {});
        restored.disconnect();
        assert !new SyncQueue(file, () -> key).status().enabled;
        recover(file, key);
        invalidReport(file, key);
        interrupt(file, key);
        revoke(file, key);
        duringUpload(file, key);
        authorize();
        noRedirects();
    }
}
