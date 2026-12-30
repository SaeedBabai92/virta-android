package fi.virta.kulut;

import fi.virta.kulut.SyncStore.Entry;
import java.io.ByteArrayInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.util.function.BooleanSupplier;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

final class SyncQueue {
    static final class Status {
        final boolean enabled;
        final String state, key;
        final long last;

        Status(boolean enabled, String state, String key, long last) {
            this.enabled = enabled;
            this.state = state;
            this.key = key;
            this.last = last;
        }
    }

    private final SyncStore store;
    private Entry current;
    private Entry sending;

    SyncQueue(Path file, SyncStore.Key key) throws IOException, GeneralSecurityException {
        store = new SyncStore(file, key);
        try {
            current = store.load();
        } catch (GeneralSecurityException | EOFException e) {
            // A missing device key must not block a new login. Keep the existing file until
            // the user explicitly disconnects or completes a fresh authorization.
            current = new Entry("", "", "", 0, new byte[0]);
        }
    }

    synchronized Status status() {
        if (current == null) return new Status(false, "off", "", 0);
        if (current.refresh.isEmpty()) return new Status(false, "auth", current.key, current.last);
        String state;
        if (sending == current) state = "syncing";
        else if (current.retryAt > 0) state = "error";
        else if (needsUpload() || current.key.isEmpty()) state = "pending";
        else state = "synced";
        return new Status(true, state, current.key, current.last);
    }

    private void save(Entry entry) throws IOException, GeneralSecurityException {
        store.save(entry);
        current = entry;
    }

    synchronized void connect(String client, String refresh) throws IOException, GeneralSecurityException {
        save(new Entry(client, refresh, "", 0, new byte[0]));
    }

    synchronized boolean queue(String key, String b64) throws IOException, GeneralSecurityException {
        if (current == null || current.refresh.isEmpty() || current.key.equals(key)) return false;
        if (!key.matches("[a-f0-9]{64}")) throw new IllegalArgumentException("Invalid content key");
        ExcelSave.Workbook book = new ExcelSave.Workbook(Graph.REPORT, b64);
        validateReport(book.bytes);
        long retryAt = current.retryAt > System.currentTimeMillis() ? current.retryAt : 0;
        save(new Entry(current.client, current.refresh, key, current.last, book.bytes, retryAt));
        return true;
    }

    // Virta produces an ordinary XLSX with no ZIP comment. Read each member to verify its CRC.
    private static void validateReport(byte[] bytes) throws IOException {
        int end = bytes.length - 22;
        ByteBuffer zipInfo = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
        if (end < 0 || zipInfo.getInt(end) != 0x06054b50) throw new IOException("Incomplete report");
        int directory = zipInfo.getInt(end + 16);
        if (directory < 0 || directory > end || zipInfo.getInt(end + 12) != end - directory) {
            throw new IOException("Invalid ZIP directory");
        }
        boolean workbook = false, sheet = false, types = false;
        int total = 0, entries = 0;
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            byte[] buffer = new byte[16384];
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                entries++;
                int count;
                while ((count = zip.read(buffer)) != -1) {
                    total += count;
                    if (total > 128 * 1024 * 1024) throw new IOException("Expanded report too large");
                }
                directory = checkDirectoryEntry(zipInfo, directory, end, entry);
                if (entry.getSize() == 0) continue;
                if ("xl/workbook.xml".equals(entry.getName())) workbook = true;
                if ("xl/worksheets/sheet1.xml".equals(entry.getName())) sheet = true;
                if ("[Content_Types].xml".equals(entry.getName())) types = true;
            }
        }
        if (!workbook || !sheet || !types || directory != end || entries != (zipInfo.getShort(end + 10) & 0xffff)) {
            throw new IOException("Invalid workbook");
        }
    }

    // ZipInputStream reads only the local records. Excel also needs the central directory.
    private static int checkDirectoryEntry(ByteBuffer zip, int pos, int end, ZipEntry entry) throws IOException {
        if (pos + 46 > end || zip.getInt(pos) != 0x02014b50) throw new IOException("Missing ZIP record");
        int nameLength = zip.getShort(pos + 28) & 0xffff;
        int next = pos + 46 + nameLength + (zip.getShort(pos + 30) & 0xffff) + (zip.getShort(pos + 32) & 0xffff);
        int offset = zip.getInt(pos + 42);
        if (next > end || offset < 0 || offset > pos - 30 || zip.getInt(offset) != 0x04034b50
                || !entry.getName().equals(new String(zip.array(), pos + 46, nameLength, StandardCharsets.UTF_8))
                || (int) entry.getCrc() != zip.getInt(pos + 16) || entry.getSize() != zip.getInt(pos + 24)
                || entry.getCompressedSize() != zip.getInt(pos + 20)) throw new IOException("Bad ZIP record");
        return next;
    }

    synchronized void disconnect() throws IOException {
        store.clear();
        current = null;
    }

    synchronized boolean needsUpload() {
        return current != null && !current.refresh.isEmpty() && current.book.length > 0;
    }

    // Network I/O is outside the lock so new reports and disconnects never wait on the network.
    boolean send(Graph graph, BooleanSupplier stopped, Runnable changed) throws IOException, GeneralSecurityException {
        Entry entry;
        synchronized (this) {
            if (!needsUpload()) return false;
            if (sending != null || stopped.getAsBoolean() || current.retryAt > System.currentTimeMillis()) return true;
            sending = entry = current;
        }
        try {
            changed.run();
            Graph.Token token = graph.refresh(entry.client, entry.refresh);
            synchronized (this) {
                if (entry != current || stopped.getAsBoolean()) return needsUpload();
                if (!entry.refresh.equals(token.refresh)) {
                    entry = new Entry(entry.client, token.refresh, entry.key, entry.last, entry.book);
                    save(entry);
                    sending = entry;
                }
            }
            String folder = graph.folder(token.access);
            synchronized (this) {
                if (entry != current || stopped.getAsBoolean()) return needsUpload();
            }
            graph.upload(token.access, folder, entry.book);
            synchronized (this) {
                if (entry == current && !stopped.getAsBoolean()) {
                    save(new Entry(entry.client, entry.refresh, entry.key, System.currentTimeMillis(), new byte[0]));
                }
                return needsUpload();
            }
        } catch (IOException failure) {
            synchronized (this) {
                if (entry == current && !stopped.getAsBoolean()) {
                    Graph.Failure response = failure instanceof Graph.Failure ? (Graph.Failure) failure : null;
                    int seconds = response == null ? 0 : response.retrySeconds;
                    long retryAt = seconds > 0 ? System.currentTimeMillis() + seconds * 1000L : 1;
                    if (response != null && response.authorization) {
                        save(new Entry(entry.client, "", entry.key, entry.last, entry.book));
                    } else if (retryAt != entry.retryAt) {
                        save(new Entry(entry.client, entry.refresh, entry.key, entry.last, entry.book, retryAt));
                    }
                }
                return needsUpload();
            }
        } finally {
            synchronized (this) {
                sending = null;
            }
            // Android can stop a job without a jobFinished callback when the network disappears.
            changed.run();
        }
    }
}
