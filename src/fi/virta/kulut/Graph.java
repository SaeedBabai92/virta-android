package fi.virta.kulut;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.function.Function;

final class Graph {
    private static final String AUTHORITY = "https://login.microsoftonline.com/consumers/oauth2/v2.0/";
    private static final String DRIVE = "https://graph.microsoft.com/v1.0/me/drive/";
    private static final String SCOPE = "https://graph.microsoft.com/Files.ReadWrite.AppFolder offline_access";
    static final String REPORT = "Virta-12kk.xlsx";
    static final String SIGN_IN = "https://microsoft.com/devicelogin";

    interface Transport {
        Reply call(String method, String url, String token, byte[] body) throws IOException;
    }

    static final class Reply {
        final int status, retrySeconds;
        private final Function<String, Object> fields;

        Reply(int status, Function<String, Object> fields, int retrySeconds) {
            this.status = status;
            this.fields = fields;
            this.retrySeconds = retrySeconds;
        }

        String text(String name) {
            Object value = fields.apply(name);
            return value instanceof String ? (String) value : "";
        }

        int number(String name, int fallback) {
            Object value = fields.apply(name);
            return value instanceof Number ? ((Number) value).intValue() : fallback;
        }
    }

    static final class Failure extends IOException {
        final int retrySeconds;
        final boolean authorization;

        Failure(Reply reply) {
            retrySeconds = reply.retrySeconds;
            String error = reply.text("error");
            authorization = reply.status == 401 || reply.status == 403
                || "invalid_grant".equals(error) || "interaction_required".equals(error)
                || "invalid_client".equals(error) || "unauthorized_client".equals(error);
        }
    }

    static final class Token {
        final String access, refresh;

        Token(Reply reply, String prior) throws IOException {
            access = reply.text("access_token");
            String replacement = reply.text("refresh_token");
            refresh = replacement.isEmpty() ? prior : replacement;
            if (access.isEmpty() || access.indexOf('\r') >= 0 || access.indexOf('\n') >= 0 || refresh.isEmpty()) {
                throw new IOException("Incomplete authorization");
            }
        }
    }

    static final class DeviceCode {
        final String client, user;
        private final String device;
        final int expires;
        int interval;

        DeviceCode(String client, Reply reply) throws IOException {
            this.client = client;
            user = reply.text("user_code");
            device = reply.text("device_code");
            expires = reply.number("expires_in", 0);
            interval = Math.max(1, reply.number("interval", 5));
            String uri = reply.text("verification_uri");
            if (!SIGN_IN.equals(uri) && !"https://www.microsoft.com/devicelogin".equals(uri)) {
                throw new IOException("Untrusted sign-in location");
            }
            if (!user.matches("[A-Za-z0-9-]{4,24}") || device.isEmpty() || expires <= 0 || expires > 3600) {
                throw new IOException("Incomplete device code");
            }
        }
    }

    private final Transport http;

    Graph(Transport http) {
        this.http = http;
    }

    private Reply post(String endpoint, String... pairs) throws IOException {
        StringBuilder form = new StringBuilder();
        for (int i = 0; i < pairs.length; i += 2) {
            if (i > 0) form.append('&');
            form.append(pairs[i]).append('=').append(URLEncoder.encode(pairs[i + 1], "UTF-8"));
        }
        return http.call("POST", AUTHORITY + endpoint, null, form.toString().getBytes(StandardCharsets.UTF_8));
    }

    static boolean validClient(String client) {
        return client.matches("(?i)[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}");
    }

    DeviceCode start(String client) throws IOException {
        if (!validClient(client)) throw new IOException("Invalid client");
        Reply reply = post("devicecode", "client_id", client, "scope", SCOPE);
        if (reply.status != 200) throw new Failure(reply);
        return new DeviceCode(client, reply);
    }

    Token poll(DeviceCode code) throws IOException {
        Reply reply = post("token", "client_id", code.client,
            "grant_type", "urn:ietf:params:oauth:grant-type:device_code", "device_code", code.device);
        if (reply.status == 200) return new Token(reply, "");
        if (reply.status == 400 && "authorization_pending".equals(reply.text("error"))) return null;
        if (reply.status == 400 && "slow_down".equals(reply.text("error"))) {
            code.interval += 5;
            return null;
        }
        throw new Failure(reply);
    }

    Token refresh(String client, String refresh) throws IOException {
        Reply reply = post("token", "client_id", client, "grant_type", "refresh_token",
            "refresh_token", refresh, "scope", SCOPE);
        if (reply.status != 200) throw new Failure(reply);
        return new Token(reply, refresh);
    }

    String folder(String access) throws IOException {
        Reply reply = http.call("GET", DRIVE + "special/approot", access, null);
        String id = reply.text("id");
        if (reply.status != 200 || !id.matches("[A-Za-z0-9!_-]{1,512}")) {
            throw new Failure(reply);
        }
        return id;
    }

    void upload(String access, String folder, byte[] bytes) throws IOException {
        Reply reply = http.call("PUT", DRIVE + "items/" + folder + ":/" + REPORT + ":/content", access, bytes);
        if ((reply.status != 200 && reply.status != 201) || reply.text("id").isEmpty()
                || !REPORT.equals(reply.text("name")) || reply.number("size", -1) != bytes.length) {
            throw new Failure(reply);
        }
    }
}
