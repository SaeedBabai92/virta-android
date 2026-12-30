package fi.virta.kulut;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.SystemClock;
import android.text.InputType;
import android.view.View;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.Toast;
import java.io.IOException;
import java.io.InputStream;
import java.util.Scanner;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Credentials and the short-lived sign-in code stay outside WebView. */
final class DeviceLogin {
    interface Result {
        void finish(String client, String refresh);
    }

    private final Activity activity;
    private final Result result;
    private final MicrosoftHttp http = new MicrosoftHttp();
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private AlertDialog dialog;
    private boolean closed;

    DeviceLogin(Activity activity, Result result) {
        this.activity = activity;
        this.result = result;
    }

    static String configuredClient(Activity activity) {
        try (InputStream input = activity.getAssets().open("onedrive-client.txt");
                Scanner scanner = new Scanner(input, "UTF-8")) {
            String id = scanner.hasNextLine() ? scanner.nextLine().trim() : "";
            if (Graph.validClient(id)) return id;
        } catch (IOException ignored) {
            // The public client ID is optional at build time.
        }
        return "";
    }

    void open(String configured) {
        EditText field = new EditText(activity);
        field.setHint("Sovellustunnus (client ID)");
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        field.setSingleLine();
        field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        AlertDialog.Builder builder = prompt("Yhdistä OneDriveen");
        String message = "Virta lähettää koko tapahtumahistoriasi henkilökohtaisen OneDrivesi sovelluskansioon. "
            + "Virta-12kk.xlsx korvaa aiemman raportin myös silloin, kun puhelimessa ei ole kirjauksia. "
            + "Muutokset lähetetään jatkossa automaattisesti.";
        if (configured.isEmpty()) {
            builder.setView(field).setNeutralButton("Mistä tunnus?", null);
            message += "\n\nSyötä oman Microsoft-sovellusrekisteröintisi julkinen tunnus. Älä syötä salasanaa tai salaisuutta.";
        }
        show(builder.setMessage(message).setPositiveButton("Jatka", null));
        if (configured.isEmpty()) {
            String help = message + "\n\nAvaa Microsoft Entra → App registrations → Virta → Overview. "
                + "Kopioi Application (client) ID. Tarvitset rekisteröidyn sovelluksen ja oikeudet sen käyttöön.";
            dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v -> {
                dialog.setMessage(help);
                v.setVisibility(View.GONE);
            });
        }
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String client = configured.isEmpty() ? field.getText().toString().trim() : configured;
            if (!Graph.validClient(client)) {
                field.setError("Tarkista 36-merkkinen sovellustunnus.");
                return;
            }
            show(prompt("Yhdistä OneDriveen").setMessage("Haetaan kirjautumiskoodia…"));
            worker.execute(() -> signIn(client));
        });
    }

    private AlertDialog.Builder prompt(String title) {
        return new AlertDialog.Builder(activity).setTitle(title)
            .setOnCancelListener(d -> complete(null, null))
            .setNegativeButton("Peruuta", (d, button) -> complete(null, null));
    }

    private void show(AlertDialog.Builder builder) {
        if (dialog != null) dialog.dismiss();
        dialog = builder.create();
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.setCanceledOnTouchOutside(false);
        dialog.show();
    }

    private void instructions(String code) {
        if (closed || activity.isFinishing()) return;
        show(prompt("Kirjaudu Microsoft-tililläsi")
            .setMessage("Avaa selaimessa " + Graph.SIGN_IN + " ja syötä koodi\n\n" + code
                + "\n\nTarkista sovelluksen nimi ja henkilökohtainen tilisi. Käytä vain tässä näkyvää koodia. "
                + "Palaa kirjautumisen jälkeen Virtaan.")
            .setPositiveButton("Avaa selain", null));
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Graph.SIGN_IN))
                    .addCategory(Intent.CATEGORY_BROWSABLE));
            } catch (ActivityNotFoundException | SecurityException e) {
                Toast.makeText(activity, "Avaa osoite toisen laitteen selaimessa.", Toast.LENGTH_LONG).show();
            }
        });
    }

    private void signIn(String client) {
        Graph graph = new Graph(http);
        try {
            long start = SystemClock.elapsedRealtime();
            Graph.DeviceCode challenge = graph.start(client);
            long deadline = start + challenge.expires * 1000L;
            activity.runOnUiThread(() -> instructions(challenge.user));
            while (!Thread.currentThread().isInterrupted()) {
                long remaining = deadline - SystemClock.elapsedRealtime();
                if (remaining <= 0) break;
                Thread.sleep(Math.min(remaining, challenge.interval * 1000L));
                if (SystemClock.elapsedRealtime() >= deadline) break;
                Graph.Token token = graph.poll(challenge);
                if (token != null) {
                    activity.runOnUiThread(() -> complete(client, token.refresh));
                    return;
                }
            }
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
            return;
        } catch (IOException | RuntimeException ignored) {
            // Do not display or log Microsoft's response, which may contain secrets.
        }
        activity.runOnUiThread(() -> {
            if (closed || activity.isFinishing()) return;
            show(new AlertDialog.Builder(activity).setTitle("Yhdistäminen epäonnistui")
                .setMessage("Tarkista verkkoyhteys ja sovellustunnus. Jos koodi vanheni tai peruit kirjautumisen, aloita uudelleen.")
                .setOnCancelListener(d -> complete(null, null))
                .setPositiveButton("Sulje", (d, button) -> complete(null, null)));
        });
    }

    private void complete(String client, String refresh) {
        if (closed) return;
        close();
        if (!activity.isFinishing()) result.finish(client, refresh);
    }

    void close() {
        closed = true;
        if (dialog != null) dialog.dismiss();
        worker.shutdownNow();
        http.cancel();
    }
}
