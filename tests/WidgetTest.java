package fi.virta.kulut;

import java.time.LocalDate;

public final class WidgetTest {
    public static void main(String[] args) {
        LocalDate day = LocalDate.of(2026, 12, 30);
        String data = "2026-12-30|-600|3900";
        WidgetBudget visible = WidgetBudget.read(data, day, true);
        assert visible.title.contains("30.12.2026");
        assert visible.day.equals("Yli päiväbudjetin 6,00 €");
        assert visible.month.equals("Kuulle jäljellä 39,00 €");
        assert WidgetBudget.read(data, day, false).day.equals("Summat piilossa");
        assert WidgetBudget.read("2026-12-30", day, true).day.contains("Ei kulurajaa");
        assert WidgetBudget.read("2026-12-30|0|-1", day, true).month.equals("Yli kulurajan 0,01 €");
        for (String invalid : new String[]{null, "", "2026-12-29|100|100", "2026-12-31|100|100",
                "2026-12-30|100|Nimi", "2026-12-30|1|1|1", "2026-12-30|1.5|0"}) {
            WidgetBudget missing = WidgetBudget.read(invalid, day, true);
            assert missing.day.contains("Avaa Virta");
            assert missing.month.isEmpty();
            assert missing.snapshot.isEmpty();
        }
        WidgetLaunch launch = new WidgetLaunch();
        launch.request("fi.virta.kulut.MainActivity", WidgetLaunch.QUICK, false);
        assert launch.take(true) == null;
        launch.request(WidgetLaunch.COMPONENT, WidgetLaunch.QUICK, false);
        assert launch.take(false) == null;
        assert "quick".equals(launch.take(true));
        assert launch.take(true) == null;
        launch.request(WidgetLaunch.COMPONENT, WidgetLaunch.QUICK, false);
        assert "quick".equals(launch.take(true));
        launch.request(WidgetLaunch.COMPONENT, WidgetLaunch.QUICK, true);
        launch.request(WidgetLaunch.COMPONENT, "other", false);
        assert launch.take(true) == null;
    }
}
