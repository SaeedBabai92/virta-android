package fi.virta.kulut;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.GeneralSecurityException;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** One authenticated snapshot. A partial write cannot pair a new account with an old file. */
final class SyncStore {
    interface Key {
        SecretKey get() throws IOException, GeneralSecurityException;
    }

    static final class Entry {
        final String client, refresh, key;
        final long last, retryAt;
        final byte[] book;

        Entry(String client, String refresh, String key, long last, byte[] book) {
            this(client, refresh, key, last, book, 0);
        }

        Entry(String client, String refresh, String key, long last, byte[] book, long retryAt) {
            this.client = client;
            this.refresh = refresh;
            this.key = key;
            this.last = last;
            this.book = book;
            this.retryAt = retryAt;
        }
    }

    private static final int IV_BYTES = 12;
    private static final int MAX_FILE = 9 * 1024 * 1024;
    private final Path file, temp;
    private final Key key;

    SyncStore(Path file, Key key) {
        this.file = file;
        this.temp = file.resolveSibling(file.getFileName() + ".tmp");
        this.key = key;
    }

    Entry load() throws IOException, GeneralSecurityException {
        if (Files.notExists(file)) return null;
        if (Files.size(file) > MAX_FILE) throw new GeneralSecurityException("Oversized queue");
        byte[] data = Files.readAllBytes(file);
        if (data.length < IV_BYTES + 16) throw new GeneralSecurityException("Incomplete queue");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key.get(), new GCMParameterSpec(128, data, 0, IV_BYTES));
        byte[] plain = cipher.doFinal(data, IV_BYTES, data.length - IV_BYTES);
        try (DataInputStream in = new DataInputStream(new ByteArrayInputStream(plain))) {
            String client = in.readUTF(), refresh = in.readUTF(), id = in.readUTF();
            long last = in.readLong(), retryAt = in.readLong();
            byte[] book = new byte[in.available()];
            in.readFully(book);
            return new Entry(client, refresh, id, last, book, retryAt);
        }
    }

    void save(Entry entry) throws IOException, GeneralSecurityException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream(entry.book.length + 4096);
        try (DataOutputStream out = new DataOutputStream(bytes)) {
            out.writeUTF(entry.client);
            out.writeUTF(entry.refresh);
            out.writeUTF(entry.key);
            out.writeLong(entry.last);
            out.writeLong(entry.retryAt);
            out.write(entry.book);
        }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key.get());
        if (cipher.getIV().length != IV_BYTES) throw new GeneralSecurityException("Invalid IV length");
        try {
            try (FileOutputStream stream = new FileOutputStream(temp.toFile())) {
                stream.write(cipher.getIV());
                stream.write(cipher.doFinal(bytes.toByteArray()));
                stream.getFD().sync();
            }
            Files.move(temp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    void clear() throws IOException {
        Files.deleteIfExists(temp);
        Files.deleteIfExists(file);
    }
}
