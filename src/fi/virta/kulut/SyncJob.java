package fi.virta.kulut;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.io.IOException;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

public final class SyncJob extends JobService {
    private static final String ALIAS = "fi.virta.kulut.onedrive";
    private static final int ID = 702;
    private static final ExecutorService UPLOADS = Executors.newSingleThreadExecutor();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static SyncQueue queue;
    // Main-thread listener, removed when the page closes. Jobs also work without an Activity.
    static Runnable listener;
    private volatile MicrosoftHttp running;

    private static SecretKey key() throws IOException, GeneralSecurityException {
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        SecretKey existing = (SecretKey) keys.getKey(ALIAS, null);
        if (existing != null) return existing;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build());
        return generator.generateKey();
    }

    private static Path file(Context context) {
        return context.getNoBackupFilesDir().toPath().resolve("onedrive");
    }

    static synchronized SyncQueue queue(Context context) throws IOException, GeneralSecurityException {
        if (queue == null) queue = new SyncQueue(file(context), SyncJob::key);
        return queue;
    }

    static synchronized void disconnect(Context context) throws IOException {
        if (queue != null) queue.disconnect();
        else new SyncStore(file(context), SyncJob::key).clear();
        context.getSystemService(JobScheduler.class).cancel(ID);
    }

    static void schedule(Context context, boolean replace) throws IOException {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (!replace && scheduler.getPendingJob(ID) != null) return;
        JobInfo job = new JobInfo.Builder(ID, new ComponentName(context, SyncJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPersisted(true)
            .setBackoffCriteria(30000, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
            .build();
        if (scheduler.schedule(job) != JobScheduler.RESULT_SUCCESS) throw new IOException("Job unavailable");
    }

    private static void notifyPage() {
        if (listener != null) listener.run();
    }

    @Override public boolean onStartJob(JobParameters params) {
        MicrosoftHttp http = new MicrosoftHttp();
        running = http;
        UPLOADS.execute(() -> {
            boolean again;
            try {
                again = queue(this).send(new Graph(http), () -> running != http, () -> MAIN.post(SyncJob::notifyPage));
            } catch (IOException | GeneralSecurityException | RuntimeException e) {
                again = true;
            }
            boolean retry = again;
            MAIN.post(() -> {
                if (running != http) return;
                running = null;
                jobFinished(params, retry);
            });
        });
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) {
        MicrosoftHttp http = running;
        running = null;
        if (http != null) http.cancel();
        return true;
    }
}
