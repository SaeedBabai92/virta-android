package fi.virta.kulut;

final class WidgetLaunch {
    static final String COMPONENT = "fi.virta.kulut.WidgetQuick";
    static final String QUICK = "fi.virta.kulut.WIDGET_QUICK";
    private boolean pending;

    void request(String component, String action, boolean restored) {
        if (!restored && COMPONENT.equals(component) && QUICK.equals(action)) pending = true;
    }

    String take(boolean ready) {
        if (!ready || !pending) return null;
        pending = false;
        return "quick";
    }
}
