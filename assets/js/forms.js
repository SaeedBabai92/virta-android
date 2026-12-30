function calculation(s) {
  if (s.ended) return detail('Budjetti', euro(s.budget)) + detail('Maksettu', euro(s.spent)) + detail(s.free < 0 ? 'Ylitys' : 'Käyttämättä', euro(Math.abs(s.free), true)) + notes(forecastHint(s));
  return detail('Budjetti', euro(s.budget)) + detail('Maksettu', euro(s.spent)) + detail('Varattu', euro(s.reserved)) + detail('Vapaana nyt', euro(s.free)) + detail('Jäljellä olevia päiviä', s.left) + detail('Päivän tavoite', euro(s.dayBase, true)) + detail('Tämän päivän arkimenot', euro(s.today, true)) + detail(s.todayLeft < 0 ? 'Ylitys tänään' : 'Tänään käytettävissä', euro(Math.abs(s.todayLeft), true)) + notes(s.free + s.today <= 0 ? 'Aiemmat menot ja varaukset kattavat jo koko budjetin. Päivän käyttövara on siksi nolla ennen arkiostoksia.' : s.left === 1 ? 'Jakson viimeisenä päivänä koko jäljellä oleva summa on käytettävissä.' : `Ennen päivän arkiostoksia käytettävissä oli ${euro(s.free + s.today)}. Summa jaettiin tasan ${s.left} päivälle. Kiinteät kulut vähennetään koko jakson budjetista.`);
}
const num = (name, label, value, step = '0.01', min = 0) => `<label class="field">${label}<input type="number" step="${step}" min="${min}" max="99999999" inputmode="decimal" id="${name}" value="${value}" required></label>`;
const form = (name, body, txt = 'Tallenna') => `<form id="${name}">${body}<div class="formerr" role="alert"></div><button type="submit" class="primary full">${txt}</button></form>`;
const err = txt => {
  $('.formerr').textContent = txt;
  $('.formerr').scrollIntoView({
    block: 'nearest'
  });
};

function openPlan() {
  const s = stats();
  modal('plan', 'Muokkaa budjettia', form('planForm', `<p>${monthLabel()}</p>
 <div class="formrow">${num('budget', 'Kuluraja (€)', s.budget / 100)}${num('reserved', 'Muut varaukset (€)', plans.month.reserved / 100)}</div>
 ${notes('Kuluraja koskee valittua kuukautta. Nolla poistaa rajan. Luokkarajat ovat yhteiset kaikille kuukausille.' +
   (s.ended ? '' : ' Varaus päättyy kuun lopussa. Pienennä sitä, kun kirjaat menon.'))}
 <details><summary>Luokkakohtaiset rajat</summary><div class="formrow">${cats.map(c => num('lim' + c.i, c.name + ' (€)', s.limits[c.i] / 100)).join('')}</div>
 <p class="note" id="lims"></p></details>`));
  $('#reserved').disabled = s.ended;
  if (s.ended) $('#reserved').parentElement.hidden = true;
  readLimits();
}
const cents = id => Math.round(Number($('#' + id).value) * 100);

function readLimits() {
  const diff = cents('budget') - sum(cats, c => cents('lim' + c.i));
  $('#lims').textContent = !cents('budget') ? 'Ei kokonaisrajaa.' : diff === 0 ? 'Luokkarajat vastaavat kokonaisbudjettia.' : `Luokkarajat ovat yhteensä ${euro(Math.abs(diff))} ${diff < 0 ? 'yli kokonaisbudjetin' : 'alle kokonaisbudjetin'}.`;
}

function openDrill(list, title, showCat = false) {
  const total = sum(list);
  modal('detail', title, `<div class="summary">${detail('Menot', euro(total, true))}${detail('Ostoksia', list.length)}${list.length ? detail('Keskiostos', euro(Math.round(total / list.length), true)) : ''}</div>` + (showCat ? cats.map(c => button('drill:' + c.i, `${chip(c.i)}<span>${c.name}</span><b>${euro(sum(list.filter(r => r.cat === c.i)))}</b>${icon('ChevronRight', 18)}`, 'tile')).join('') : [...list].sort((a, b) => b.day - a.day || b.id - a.id).map(row).join('') || notes('Ei vielä ostoksia tässä luokassa.')) + button('new', 'Lisää kulu', 'surface full'));
}

function choosePeriod() {
  const months = availableMonths();
  const item = start => {
    const selected = start === plans.month.start;
    return rowTile('month:' + monthKey(start), selected ? 'CircleCheck' : 'CalendarDays',
      monthLabel(start) + (selected ? ' · valittu' : ''), monthDates(start).period);
  };
  const older = months.slice(3);
  modal('period', 'Valitse kuukausi', months.slice(0, 3).map(item).join('') +
    '<details' + (older.includes(plans.month.start) ? ' open' : '') + '><summary>Aiemmat kuukaudet</summary>' +
    older.map(item).join('') + '</details>');
}

function start(kind = 'cost', id = null, forGoal = false) {
  const row = rows.find(x => x.id === id);
  draft = row ? {
    ...row,
    raw: String(row.amount),
    actual: row.confirmed && row.cur !== 'EUR' ? String(row.eur / 100) : ''
  } : {
    id: null,
    kind,
    forGoal,
    cur: 'EUR',
    raw: '',
    actual: '',
    name: '',
    day: defaultEntryDay(),
    cat: null,
    fixed: false,
    trip: false,
    pay: kind === 'cost' ? lastPay.month : 'Tili'
  };
  if (!row) Object.assign(draft, quoteFor(draft.cur, draft.pay));
  draft.demo ??= false;
  expanded = !!row;
  entry();
}

// A cash exchange rate only applies to cash. Editing a note should keep the saved rate.
function changePayment(pay) {
  const d = draft,
    previous = d.pay;
  d.pay = pay;
  if (d.cur === 'EUR' || d.id && pay !== 'Käteinen' && previous !== 'Käteinen') return;
  const original = d.id && rows.find(r => r.id === d.id && r.cur === d.cur && r.pay === pay);
  if (original) {
    const {
      rate,
      fxDate,
      fxSource,
      demo
    } = original;
    Object.assign(d, {
      rate,
      fxDate,
      fxSource,
      demo
    });
  } else Object.assign(d, quoteFor(d.cur, pay), {
    demo: false
  });
  d.actual = original && original.confirmed && fxDecimal($('#raw').value) === original.amount ? String(original.eur / 100) : '';
  if ($('#actual')) $('#actual').value = d.actual;
  conversion();
}

function readDraft() {
  if (!$('#raw')) return;
  const d = draft;
  const updated = $('#raw').value;
  if (d.id && d.cur !== 'EUR' && d.confirmed && fxDecimal(updated) !== d.amount && $('#actual')?.value === String(d.eur / 100)) $('#actual').value = '';
  d.raw = updated;
  d.name = $('#desc').value;
  d.day = parseDay($('#day').value);
  d.pay = $('#pay').value;
  if ($('#actual')) d.actual = $('#actual').value;
  if ($('#fixed')) d.fixed = $('#fixed').checked;
  if ($('#forGoal')) d.forGoal = $('#forGoal').checked;
  expanded = $('#extras').open;
}

function entry() {
  const d = draft,
    isCost = d.kind === 'cost',
    vn = fxDigits(d.cur) === 0,
    t = d.id ? 'Muokkaa tapahtumaa' : isCost ? 'Lisää kulu' : 'Lisää tapahtuma';
  modal('entry', t, form('entryForm', `<div class="flex amountwrap"><label class="amountfield"><span>Summa</span><input id="raw" aria-label="Summa" type="text" inputmode="${vn ? 'numeric' : 'decimal'}" placeholder="0" autocomplete="off" maxlength="13" value="${esc(d.raw)}"></label>${button('fxEntry', d.cur + icon('ChevronDown', 16), 'surface fxEdit', 'aria-label="Vaihda valuuttaa tai kurssia"')}</div>
 <div class="flex moneyhelp"><span id="convert"></span>${vn ? button('zeros', '000', 'surface', 'aria-label="Lisää kolme nollaa"') : ''}</div>
 ${isCost ? `<div class="categories">${cats.map(c => button('choose:' + c.i, chip(c.i, 36) + c.name, d.cat === c.i ? 'selected' : '', `aria-pressed="${d.cat === c.i}"`)).join('')}</div>` : ''}
 <div class="formrow"><label class="field">Maksutapa<select id="pay">${options(['Käteinen', 'Kortti', 'Tili'].map(v => [v, v]), d.pay)}</select></label><label class="field">Tapahtuma<select id="kind">${options(Object.entries(types), d.kind)}</select></label></div>
 ${goalCheckbox(d)}
 <details id="extras" ${expanded ? 'open' : ''}><summary>Lisätiedot ja päivä</summary>
 <div class="descriptionField"><label class="field">Kuvaus<input id="desc" placeholder="${isCost ? 'Esim. lounas' : 'Valinnainen'}" maxlength="60" value="${esc(d.name)}"></label>
 <button type="button" class="surface" id="editLabel" aria-label="Valitse nimi tai emoji">😊</button></div>
 <label class="field">Päivä<input type="date" id="day" required min="1999-01-01" max="${dstr(todayDay)}" value="${dstr(d.day)}"></label>
 ${isCost ? `<label class="check"><input type="checkbox" id="fixed" ${d.fixed ? 'checked' : ''}>Kiinteä tai kertaluonteinen meno</label>` : ''}
 ${d.cur !== 'EUR' ? `<label class="field">Toteutunut euroveloitus (€)<input type="number" id="actual" value="${esc(d.actual)}" step="0.01" min=".01" max="99999999" placeholder="Valinnainen"></label>${notes('Korvaa muuntoarvion tällä ostoksella. Alkuperäinen valuuttasumma säilyy.')}` : ''}</details>
 ${!isCost ? notes('Kirjaus näkyy valitun päivän kalenterikuukaudella.') : ''}`, d.id ? 'Tallenna muutokset' : isCost ? 'Tallenna kulu' : 'Tallenna tapahtuma') + (d.id ? button('delete:' + d.id, icon('Trash2', 16) + 'Poista tapahtuma', 'link danger full') : ''));
  $('#editLabel').onclick = () => chooseLabel($('#desc').value, value => {
    $('#desc').value = value;
  });
  conversion();
  if (!d.id) $('#raw').focus({
    preventScroll: true
  });
}
const amountVal = () => Number($('#raw').value.replace(/\s/g, '').replace(',', '.'));

function conversion() {
  const d = draft,
    n = fxDecimal($('#raw').value, fxDigits(d.cur)),
    actual = $('#actual')?.value;
  const override = d.cur !== 'EUR' && actual && !(d.id && d.confirmed && n !== d.amount && actual === String(d.eur / 100));
  const converted = override ? Math.round(Number(actual) * 100) : fxCents(n, d.rate);
  $('#convert').textContent = d.cur === 'EUR' ? n > 0 ? euro(converted, true) : 'Euroina' : n > 0 ? (override ? 'Veloitus ' : '≈ ') + euro(converted, true) + (override ? '' : ' · ' + fxPrompt(d.cur, d)) : fxPrompt(d.cur, d);
}

const largeExpense = 10000; // cents

function confirmExpense(record) {
  modal('confirmExpense', 'Vahvista meno',
    (record.name !== cats[record.cat].name ? detail('Kuvaus', esc(record.name)) : '') +
    detail('Luokka', esc(cats[record.cat].name)) +
    detail('Summa', fxFormat(record.amount, record.cur)) +
    (record.cur === 'EUR' ? '' : detail('Budjetista', euro(record.eur, true))) +
    detail('Maksutapa', record.pay) +
    detail('Päivä', dateFI(dstr(record.day), true)) +
    '<button type="button" class="surface full" id="amendExpense">Muokkaa</button>' +
    '<button type="button" class="primary full" id="confirmExpense">Tallenna meno</button>');
  $('#amendExpense').onclick = entry;
  $('#confirmExpense').onclick = () => saveMotion({ ...record, id: ++nextId });
}

function saveEntry() {
  readDraft();
  const d = draft,
    digits = fxDigits(d.cur),
    v = fxDecimal(d.raw, digits),
    foreign = d.cur !== 'EUR';
  if (!fxPossible(v, d.cur)) return err(digits ? 'Syötä positiivinen summa enintään ' + digits + ' desimaalilla.' : 'Syötä positiivinen kokonaisluku.');
  if (d.kind === 'cost' && d.cat === null) return err('Valitse menoluokka.');
  const eur = foreign && d.actual ? fxCents(Number(d.actual), 1) : fxCents(v, d.rate);
  if (!Number.isSafeInteger(eur) || eur > 9999999999) return err('Tarkista summa ja vaihtokurssi.');
  if (eur < 1) return err('Summan on oltava vähintään yhden sentin arvoinen.');
  const record = {
    id: d.id,
    day: d.day,
    kind: d.kind,
    name: d.name.trim() || (d.kind === 'cost' ? cats[d.cat].name : types[d.kind]),
    amount: v,
    cur: d.cur,
    eur,
    rate: d.rate,
    demo: d.demo,
    fxDate: d.fxDate,
    fxSource: d.fxSource,
    confirmed: !foreign || !!d.actual,
    cat: d.cat ?? 0,
    pay: d.pay,
    fixed: d.kind === 'cost' && (d.fixed || d.cat === 4 && !d.id),
    trip: !!d.trip
  };
  if (d.kind === 'saving' && d.forGoal && goal.longTerm) record.forGoal = true;
  if (!d.id && d.kind === 'cost' && (eur >= largeExpense || d.cat === 4)) return confirmExpense(record);
  record.id ??= ++nextId;
  saveMotion(record);
}

function exportModal() {
  const month = rowTile('xlsx:month', 'CalendarDays', monthLabel(), rows.filter(r => here(r, 'month')).length + ' tapahtumaa');
  modal('export', 'Vie Exceliin', `<p>Valitse vietävät tapahtumat. Työkirjassa on yhteenveto ja suodatettava tapahtumaluettelo.</p>
 ${month}${rowTile('xlsx:all', 'ReceiptText', 'Kaikki kuukaudet', rows.length + ' tapahtumaa')}
 ${annualTile()}
 ${notes('Voit tallentaa XLSX-tiedoston puhelimeen. Haku ei rajaa vientiä. Excelissä tehdyt muutokset eivät päivity takaisin Virtaan.')}`);
}

function exportData(ctx) {
  const all = ctx === 'all',
    s = stats('month');
  const entries = rows.filter(r => all || here(r, 'month')).sort((a, b) => a.day - b.day || a.id - b.id);
  const costs = entries.filter(r => r.kind === 'cost');
  return {
    title: (all ? 'Kaikki kuukaudet' : s.label) + ' · Virta' + (isDemo ? ' · Esimerkit' : ''),
    period: (all ? 'Koko historia' : s.period) + ' · Tilanne ' + dateFI(dstr(todayDay), true),
    budget: all || !s.budget ? '–' : s.budget / 100,
    spent: sum(costs) / 100,
    cash: cashFlow(entries),
    reserved: all ? '–' : s.reserved / 100,
    forecast: all || !canForecast(s) ? '–' : s.forecast / 100,
    free: all || !s.budget ? '–' : s.free / 100,
    rows: entries.map(r => ({
      id: 'V-' + r.id,
      date: dstr(r.day),
      type: r.kind === 'cost' && r.fixed ? 'Kiinteä meno' : types[r.kind],
      name: r.name,
      category: r.kind === 'cost' ? cats[r.cat].name : types[r.kind],
      pay: r.pay,
      amount: r.amount,
      currency: r.cur,
      rate: fxAccount(r),
      fxDate: r.fxDate || '',
      source: r.cur === 'EUR' ? 'Euro' : r.demo ? 'Esimerkki' : r.fxSource || 'Oma kurssi',
      originalRate: r.rate,
      eur: r.eur / 100,
      status: r.confirmed ? 'Vahvistettu' : 'Arvio'
    })),
    categories: catData(s).map(c => ({
      name: c.name,
      amount: sum(costs.filter(r => r.cat === c.i)) / 100,
      budget: all || !c.limit ? '–' : c.limit / 100
    }))
  };
}
let exportPort = null,
  exportReply = null,
  exporting = false;
window.addEventListener('message', e => {
  if (e.data !== 'virta:export' || !e.ports[0]) return;
  if (exportReply) exportReply('error');
  if (exportPort) exportPort.close();
  exportPort = e.ports[0];
  exportPort.onmessage = event => {
    if (exportReply) exportReply(event.data);
  };
});

function excelBase64(blob) {
  return new Promise((resolve, reject) => {
    if (blob.size > 8 * 1024 * 1024) return reject(new Error('Excel-tiedosto on liian suuri.'));
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(blob);
  });
}

// Android chooses the destination. Wait for the write result before showing success.
async function writeExcel(blob, name) {
  const b64 = await excelBase64(blob);
  return new Promise((resolve, reject) => {
    if (!exportPort || exportReply) return reject(new Error('Excel-vienti ei ole käytettävissä.'));
    exportReply = status => {
      exportReply = null;
      resolve(status);
    };
    try {
      exportPort.postMessage(JSON.stringify({name, b64}));
    } catch (error) {
      exportReply = null;
      reject(error);
    }
  });
}

async function download(ctx) {
  const annual = ctx === 'annual';
  if (exporting || annual && (isDemo || ledgerLocked)) return;
  exporting = true;
  const buttons = dlg.querySelectorAll('[data-do^="xlsx:"]');
  buttons.forEach(b => b.disabled = true);
  const label = annual ? '12 kuukauden raportti' : ctx === 'all' ? 'Kaikki' : plans.month.label;
  try {
    const blob = annual ? await makeAnnualWorkbook(annualData()) : await makeWorkbook(exportData(ctx));
    const status = await writeExcel(blob, annual ? 'Virta-12kk.xlsx' : 'Virta-' + label + '-' + dstr(todayDay) + '.xlsx');
    if (status === 'cancel') return;
    if (status !== 'saved') throw Error('Tallennus epäonnistui');
    if (activeModal === (annual ? 'annual' : 'export')) close();
    showToast('Excel-tiedosto tallennettu · ' + label);
  } catch {
    modal('err', 'Vienti epäonnistui', notes('Tarkista puhelimen vapaa tila ja kokeile tallentaa tiedosto Lataukset-kansioon.') + button(annual ? 'annual' : 'export', 'Yritä uudelleen', 'primary'));
  } finally {
    exporting = false;
    buttons.forEach(b => b.disabled = false);
  }
}
