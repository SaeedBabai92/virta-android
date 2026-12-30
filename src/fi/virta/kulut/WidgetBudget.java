package fi.virta.kulut;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

final class WidgetBudget {
    final String title, day, month, snapshot;

    private WidgetBudget(String title, String day, String month, String snapshot) {
        this.title = title;
        this.day = day;
        this.month = month;
        this.snapshot = snapshot;
    }

    // Always label the date. Android may defer updates while the device sleeps.
    static WidgetBudget read(String data, LocalDate today, boolean visible) {
        if (!visible) return new WidgetBudget("Virta", "Summat piilossa", "", "");
        String title = "Virta  ·  " + today.format(DateTimeFormatter.ofPattern("d.M.uuuu", Locale.ROOT));
        if (today.toString().equals(data)) return new WidgetBudget(title, "Ei kulurajaa", "", data);
        if (data != null && data.length() <= 46 && data.startsWith(today + "|")
                && data.matches("[0-9-]{10}\\|-?[0-9]{1,16}\\|-?[0-9]{1,16}")) {
            String[] fields = data.split("\\|");
            return new WidgetBudget(title, line("Yli päiväbudjetin", "Päivälle", fields[1]),
                line("Yli kulurajan", "Kuulle", fields[2]), data);
        }
        return new WidgetBudget("Virta", "Avaa Virta ja päivitä tiedot", "", "");
    }

    private static String line(String label, String left, String raw) {
        long cents = Long.parseLong(raw);
        String amount = BigDecimal.valueOf(Math.abs(cents), 2).toPlainString().replace('.', ',');
        return (cents < 0 ? label + " " : left + " jäljellä ") + amount + " €";
    }
}
