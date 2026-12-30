package fi.virta.kulut;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.time.LocalDate;

public final class BudgetWidget extends AppWidgetProvider {
    private static final String HIDE = "fi.virta.kulut.WIDGET_HIDE";
    private static final String DATA = "budget";
    private static final String ID = AppWidgetManager.EXTRA_APPWIDGET_ID;
    private static final int FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("widget", Context.MODE_PRIVATE);
    }

    private static int[] installed(Context context) {
        return AppWidgetManager.getInstance(context).getAppWidgetIds(new ComponentName(context, BudgetWidget.class));
    }

    private static boolean exists(Context context, int id) {
        for (int current : installed(context)) if (current == id) return true;
        return false;
    }

    static boolean enabled(Context context) {
        return anyVisible(prefs(context), installed(context));
    }

    private static boolean anyVisible(SharedPreferences store, int[] ids) {
        for (int id : ids) if (store.getBoolean("show" + id, false)) return true;
        return false;
    }

    // System events and visibility changes must redraw even if the amounts are identical.
    private static void redraw(Context context) {
        update(context, prefs(context).getString(DATA, ""), true);
    }

    static boolean update(Context context, String message, boolean force) {
        SharedPreferences store = prefs(context);
        int[] ids = installed(context);
        boolean enabled = anyVisible(store, ids);
        LocalDate today = LocalDate.now();
        String data = WidgetBudget.read(message, today, enabled).snapshot;
        if (!data.equals(store.getString(DATA, ""))) {
            if (data.isEmpty()) store.edit().remove(DATA).apply();
            else store.edit().putString(DATA, data).apply();
        } else if (!force) return enabled;
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        // The build uses aapt2 directly without generated R classes.
        int layout = context.getResources().getIdentifier("budget_widget", "layout", context.getPackageName());
        for (int id : ids) {
            boolean visible = store.getBoolean("show" + id, false);
            WidgetBudget budget = WidgetBudget.read(data, today, visible);
            RemoteViews view = new RemoteViews(context.getPackageName(), layout);
            view.setTextViewText(android.R.id.title, budget.title);
            view.setTextViewText(android.R.id.text1, budget.day);
            view.setTextViewText(android.R.id.text2, budget.month);
            view.setTextViewText(android.R.id.button1, visible ? "Piilota summat" : "Näytä summat");
            PendingIntent privacy = visible
                ? PendingIntent.getBroadcast(context, id, new Intent(context, BudgetWidget.class)
                    .setAction(HIDE).putExtra(ID, id), FLAGS)
                : PendingIntent.getActivity(context, id, new Intent(context, Consent.class).putExtra(ID, id), FLAGS);
            view.setOnClickPendingIntent(android.R.id.button1, privacy);
            view.setOnClickPendingIntent(android.R.id.button2, PendingIntent.getActivity(context, 0,
                open(context).setClassName(context, WidgetLaunch.COMPONENT).setAction(WidgetLaunch.QUICK), FLAGS));
            view.setOnClickPendingIntent(android.R.id.content, PendingIntent.getActivity(context, 0, open(context), FLAGS));
            manager.updateAppWidget(id, view);
        }
        return enabled;
    }

    private static Intent open(Context context) {
        return new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
            | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    @Override public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (HIDE.equals(action)) {
            int id = intent.getIntExtra(ID, -1);
            if (!exists(context, id)) return;
            prefs(context).edit().remove("show" + id).apply();
        } else if (!Intent.ACTION_DATE_CHANGED.equals(action) && !Intent.ACTION_TIME_CHANGED.equals(action)
                && !Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            super.onReceive(context, intent);
            return;
        }
        redraw(context);
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        redraw(context);
    }

    @Override public void onDeleted(Context context, int[] ids) {
        SharedPreferences.Editor editor = prefs(context).edit();
        for (int id : ids) editor.remove("show" + id);
        editor.apply();
        if (!enabled(context)) prefs(context).edit().clear().apply();
    }

    @Override public void onDisabled(Context context) {
        prefs(context).edit().clear().apply();
    }

    // Only the app can confirm visibility. No broadcast can grant it.
    public static final class Consent extends Activity {
        @Override protected void onCreate(Bundle state) {
            super.onCreate(state);
            int id = getIntent().getIntExtra(ID, -1);
            if (!exists(this, id)) {
                finish();
                return;
            }
            new AlertDialog.Builder(this)
                .setTitle("Näytetäänkö summat kotinäytöllä?")
                .setMessage("Päivän ja kuukauden budjetit näkyvät tämän widgetin kautta kaikille, jotka näkevät kotinäyttösi.")
                .setNegativeButton("Peruuta", null)
                .setPositiveButton("Näytä summat", (dialog, which) -> {
                    if (!exists(this, id)) return;
                    prefs(this).edit().putBoolean("show" + id, true).apply();
                    redraw(this);
                    startActivity(open(this));
                })
                .setOnDismissListener(dialog -> finish())
                .show();
        }
    }
}
