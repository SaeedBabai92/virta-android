'use strict';

let widgetPort, widgetEnabled = false;

window.updateBudgetWidget = view => {
  if (!widgetEnabled) return;
  const day = dstr(todayDay);
  if (isDemo || simulated || ledgerLocked || storeProblem || day !== localDay()) {
    widgetPort.postMessage('clear');
    return;
  }
  const s = view && inPeriod(todayDay, view) ? view : monthStats(ledgerPlans().month);
  widgetPort.postMessage(s.budget > 0 ? [day, s.todayLeft, s.free].join('|') : day);
};

window.addEventListener('message', event => {
  if (event.data !== 'virta:widget' || !event.ports[0]) return;
  if (event.origin && event.origin !== 'null' && event.origin !== location.origin) return;
  widgetPort?.close();
  widgetEnabled = false;
  widgetPort = event.ports[0];
  widgetPort.onmessage = message => {
    if (message.target !== widgetPort) return;
    if (message.data === 'quick') widgetQuick();
    if (message.data === 'stop') widgetEnabled = false;
    if (message.data === 'refresh') {
      syncDay();
      widgetEnabled = true;
      window.updateBudgetWidget();
    }
  };
});

function widgetQuick() {
  syncDay();
  // Never discard an unfinished entry, including one in the example profile.
  if (dlg.open) return;
  if (isDemo) perform('profile');
  if (isDemo || ledgerLocked) return;
  if (!inPeriod(todayDay, plans.month)) selectMonth(monthKey(todayDay));
  perform('new');
}
