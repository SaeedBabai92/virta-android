'use strict';

function reportTime(date) {
  return dateFI(localDay(date), true) + ' ' + two(date.getHours()) + '.' + two(date.getMinutes());
}

function annualData() {
  return {
    ...exportData('all'),
    today: dstr(todayDay),
    reserved: currentReserved() / 100,
    generated: reportTime(new Date())
  };
}

function annualTile() {
  return isDemo ? '' : rowTile('annual', 'ChartSpline', '12 kuukauden raportti', 'OneDrive · ' + syncLabel());
}

function annualModal() {
  if (isDemo) return;
  syncDay();
  requestSyncStatus();
  modal('annual', '12 kuukauden raportti', `
    <p>Vertaa kuluja ja käyttövaraa viimeisten 12 kuukauden ajalta. Mukana on myös koko tapahtumahistoriasi.</p>
    ${ledgerLocked ? notes(storeProblem) : button('xlsx:annual', icon('FileSpreadsheet', 19) + 'Tallenna puhelimeen', 'primary full')}
    ${ledgerLocked ? '' : notes('Virta-12kk.xlsx · Tallennus onnistuu myös ilman verkkoa.')}
    <section class="cloud">
      <h3>OneDrive</h3>
      ${notes('Virta korvaa raportin automaattisesti oman OneDrivesi sovelluskansiossa. Excelissä tehdyt muutokset eivät siirry Virtaan.')}
      <div id="syncPanel">${syncControls()}</div>
    </section>`);
}

const syncLabels = {
  off: 'Ei yhdistetty',
  pending: 'Odottaa lähetystä',
  syncing: 'Päivitetään…',
  synced: 'Ajan tasalla',
  auth: 'Kirjaudu uudelleen',
  error: 'Päivitys epäonnistui'
};
let syncPort = null, syncStatus = null, syncRevision = 0, submittedKey = '';
let reportFailed = false;

function syncLabel() {
  if (ledgerLocked || storeProblem) return 'Päivitys keskeytetty';
  if (reportFailed && syncStatus?.enabled) return 'Raportin luonti epäonnistui';
  if (syncStatus?.state === 'pending' && networkOff()) return 'Odottaa verkkoyhteyttä';
  return syncStatus ? syncLabels[syncStatus.state] : 'Ei käytettävissä';
}

function syncControls() {
  const {enabled, state, last} = syncStatus || {};
  const reconnect = state === 'auth';
  const blocked = ledgerLocked || storeProblem;
  const offline = !blocked && !reportFailed && state === 'pending' && networkOff();
  const symbol = blocked || reportFailed || state === 'error' || reconnect ? 'TriangleAlert' : state === 'synced' ? 'CircleCheck'
    : state === 'syncing' ? 'RefreshCw' : state === 'pending' ? 'Clock3' : 'CloudOff';
  let html = `<div class="summary" role="status">
    <b>${icon(symbol, 18)} ${syncLabel()}</b>
    ${offline ? notes('Lähetys jatkuu automaattisesti, kun verkkoyhteys palautuu.') : ''}
    ${last ? notes('Viimeksi päivitetty ' + reportTime(new Date(last))) : ''}
  </div>`;
  if (!syncStatus) return html;
  if (!enabled && !blocked) {
    html += button('sync:connect', reconnect ? 'Yhdistä uudelleen' : 'Yhdistä OneDriveen', 'surface full');
  }
  if (enabled && !blocked && !offline && (reportFailed || ['error', 'pending'].includes(state))) {
    html += button('sync:retry', 'Yritä uudelleen', 'surface full');
  }
  if (enabled || reconnect) html += button('sync:disconnect', 'Katkaise yhteys', 'link danger full');
  return html;
}

function refreshSyncPanel() {
  const panel = $('#syncPanel');
  if (panel) panel.innerHTML = syncControls();
  const tile = $('[data-do="annual"] small');
  if (tile) tile.textContent = 'OneDrive · ' + syncLabel();
}

function requestSyncStatus() {
  if (syncPort) syncPort.postMessage(JSON.stringify({action: 'status'}));
}

window.addEventListener('offline', refreshSyncPanel);
window.addEventListener('online', () => {
  refreshSyncPanel();
  requestSyncStatus();
});

async function queueAnnualReport(retry = false) {
  if (!syncStatus?.enabled || isDemo || ledgerLocked || storeProblem) return;
  // A later save, a port change or a disconnect invalidates work still being packed.
  const revision = ++syncRevision;
  try {
    const data = annualData();
    const bytes = new TextEncoder().encode(JSON.stringify(data, (k, v) => k === 'generated' ? undefined : v));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    // Undo may restore the last accepted version while a newer one is still in transit.
    if (revision !== syncRevision) return;
    if (key === (submittedKey || syncStatus.key)) {
      if (retry) syncPort.postMessage(JSON.stringify({action: 'retry'}));
      reportFailed = false;
      refreshSyncPanel();
      return;
    }
    const b64 = await excelBase64(await makeAnnualWorkbook(data));
    if (revision !== syncRevision) return;
    syncPort.postMessage(JSON.stringify({action: 'queue', key, b64}));
    submittedKey = key;
    reportFailed = false;
  } catch {
    if (revision === syncRevision) {
      reportFailed = true;
      refreshSyncPanel();
    }
  }
}

function syncAction(action) {
  if (isDemo || !syncPort) return;
  if (action === 'disconnect') {
    return modal('disconnect', 'Katkaistaanko yhteys?',
      '<p>Automaattinen päivitys loppuu ja jonossa oleva raportti poistuu. OneDrivessa oleva tiedosto ja puhelimen kirjaukset säilyvät.</p>' +
      button('sync:confirm', 'Vahvista katkaisu', 'primary red full') + button('annual', 'Peruuta', 'surface full'));
  }
  if (action === 'confirm') {
    syncRevision++;
    syncStatus = null;
    syncPort.postMessage(JSON.stringify({action: 'disconnect'}));
    return annualModal();
  }
  if (action === 'retry') return queueAnnualReport(true);
  if (action === 'connect') syncPort.postMessage(JSON.stringify({action}));
}

window.addEventListener('message', e => {
  if (e.data !== 'virta:sync' || !e.ports[0]) return;
  if (e.origin && e.origin !== 'null' && e.origin !== location.origin) return;
  syncPort?.close();
  syncRevision++;
  syncPort = e.ports[0];
  syncStatus = null;
  syncPort.onmessage = event => {
    if (event.target !== syncPort) return;
    try {
      const status = JSON.parse(event.data);
      if (!Object.hasOwn(syncLabels, status.state) || typeof status.enabled !== 'boolean'
          || !Number.isSafeInteger(status.last) || typeof status.key !== 'string') return;
      const start = status.enabled && !syncStatus?.enabled;
      if (!status.enabled) syncRevision++;
      if (start || !status.enabled) reportFailed = false;
      if (start || !status.enabled || status.key === submittedKey || status.state === 'error') submittedKey = '';
      syncStatus = status;
      refreshSyncPanel();
      if (start) queueAnnualReport();
    } catch { /* Ignore malformed Android messages. */ }
  };
  requestSyncStatus();
});
