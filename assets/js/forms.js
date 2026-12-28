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
  modal('plan', 'Muokkaa budjettia', form('planForm', `<p>${s.label} · ${s.period}</p>${tripFields(s)}<div class="formrow">${num('budget', 'Kuluraja (€)', s.budget / 100, '0.01', .01)}${num('reserved', 'Varattu (€)', plans[context].reserved / 100)}</div>${notes('Varaa rahaa tuleviin kertamenoihin. Kun kirjaat varatun menon maksetuksi, pienennä varausta täällä samalla summalla. Luokkarajat ovat erillisiä tavoitteita.')}
 <div class="formrow">${cats.map(c => num('lim' + c.i, c.name + ' (€)', s.limits[c.i] / 100)).join('')}</div>
 <p class="note" id="lims"></p>`));
  readLimits();
}
const cents = id => Math.round(Number($('#' + id).value) * 100);

function readLimits() {
  const diff = cents('budget') - sum(cats, c => cents('lim' + c.i));
  $('#lims').textContent = diff === 0 ? 'Luokkarajat vastaavat kokonaisbudjettia.' : `Luokkarajat ovat yhteensä ${euro(Math.abs(diff))} ${diff < 0 ? 'yli kokonaisbudjetin' : 'alle kokonaisbudjetin'}.`;
}

function openDrill(list, title, showCat = false) {
  const total = sum(list);
  modal('detail', title, `<div class="summary">${detail('Menot', euro(total, true))}${detail('Ostoksia', list.length)}${list.length ? detail('Keskiostos', euro(Math.round(total / list.length), true)) : ''}</div>` + (showCat ? cats.map(c => button('drill:' + c.i, `${chip(c.i)}<span>${c.name}</span><b>${euro(sum(list.filter(r => r.cat === c.i)))}</b>${icon('ChevronRight', 18)}`, 'tile')).join('') : [...list].sort((a, b) => b.day - a.day || b.id - a.id).map(row).join('') || notes('Ei vielä ostoksia tässä luokassa.')) + button('new', 'Lisää kulu', 'surface full'));
}

function choosePeriod() {
  modal('period', 'Valitse jakso', Object.keys(plans).map(k => rowTile('ctx:' + k, k === 'trip' ? 'Plane' : 'CalendarDays', plans[k].label + (k === context ? ' · valittu' : ''), plans[k].period)).join('') + notes('Kuukausi sisältää kaikki kuluvan kuukauden tapahtumat. Vietnam sisältää vain matkalle kohdistetut menot. Yksi osto voi näkyä molemmissa.'));
}

function start(kind = 'cost', id = null) {
  const row = rows.find(x => x.id === id);
  draft = row ? {
    ...row,
    raw: String(row.amount),
    actual: row.confirmed && row.cur !== 'EUR' ? String(row.eur / 100) : ''
  } : {
    id: null,
    kind,
    cur: kind === 'cost' ? lastCurrency[context] : 'EUR',
    raw: '',
    actual: '',
    name: '',
    day: todayDay,
    cat: null,
    fixed: false,
    trip: kind === 'cost' && context === 'trip',
    pay: kind === 'cost' ? lastPay[context] : 'Tili'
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
  if ($('#trip')) d.trip = $('#trip').checked;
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
 <details id="extras" ${expanded ? 'open' : ''}><summary>Lisätiedot ja päivä</summary>
 <label class="field">Kuvaus<input id="desc" placeholder="${isCost ? 'Esim. lounas' : 'Valinnainen'}" maxlength="60" value="${esc(d.name)}"></label>
 <label class="field">Päivä<input type="date" id="day" required min="${isDemo ? '2027-01-01' : '1999-01-01'}" max="${dstr(todayDay)}" value="${dstr(d.day)}"></label>
 ${isCost ? `<label class="check"><input type="checkbox" id="trip" ${d.trip ? 'checked' : ''}>Kuuluu Vietnamin matkaan</label><label class="check"><input type="checkbox" id="fixed" ${d.fixed ? 'checked' : ''}>Kiinteä tai kertaluonteinen meno</label>` : ''}
 ${d.cur !== 'EUR' ? `<label class="field">Toteutunut euroveloitus (€)<input type="number" id="actual" value="${esc(d.actual)}" step="0.01" min=".01" max="99999999" placeholder="Valinnainen"></label>${notes('Korvaa muuntoarvion tällä ostoksella. Alkuperäinen valuuttasumma säilyy.')}` : ''}</details>
 ${!isCost ? notes('Tulo ja siirto näkyvät tapahtumakuukaudella. Ne eivät muuta matkan kulubudjettia.') : ''}`, d.id ? 'Tallenna muutokset' : isCost ? 'Tallenna kulu' : 'Tallenna tapahtuma') + (d.id ? button('delete:' + d.id, icon('Trash2', 16) + 'Poista tapahtuma', 'link danger full') : ''));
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

function saveEntry() {
  readDraft();
  const d = draft,
    digits = fxDigits(d.cur),
    v = fxDecimal(d.raw, digits),
    foreign = d.cur !== 'EUR';
  if (!fxPossible(v, d.cur)) return err(digits ? 'Syötä positiivinen summa enintään ' + digits + ' desimaalilla.' : 'Syötä positiivinen kokonaisluku.');
  if (d.kind === 'cost' && d.cat === null) return err('Valitse menoluokka.');
  if (d.kind === 'cost' && d.trip && !inPeriod(d.day, plans.trip)) {
    $('#extras').open = true;
    return err('Matkan ajankohta on ' + plans.trip.period + '. Poista matkavalinta tai vaihda päivää.');
  }
  const eur = foreign && d.actual ? fxCents(Number(d.actual), 1) : fxCents(v, d.rate);
  if (!Number.isSafeInteger(eur) || eur > 9999999999) return err('Tarkista summa ja vaihtokurssi.');
  if (eur < 1) return err('Summan on oltava vähintään yhden sentin arvoinen.');
  const record = {
    id: d.id || ++nextId,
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
    fixed: d.kind === 'cost' && d.fixed,
    trip: d.kind === 'cost' && d.trip
  };
  saveMotion(record);
}

function exportModal() {
  const item = k => rowTile('xlsx:' + k, k === 'trip' ? 'Plane' : 'CalendarDays', plans[k].label + ' · ' + plans[k].period, rows.filter(r => here(r, k)).length + ' tapahtumaa');
  modal('export', 'Vie Exceliin', `<p>Valitse vietävät tapahtumat. Työkirjassa on yhteenveto ja suodatettava tapahtumaluettelo.</p>
 ${item('trip')}${item('month')}${rowTile('xlsx:all', 'ReceiptText', 'Kaikki kuukaudet', rows.length + ' tapahtumaa')}
 ${notes('Voit tallentaa XLSX-tiedoston puhelimeen. Haku ei rajaa vientiä. Excelissä tehdyt muutokset eivät päivity takaisin Virtaan.')}`);
}

function exportData(ctx) {
  const all = ctx === 'all',
    s = stats(all ? 'month' : ctx);
  const entries = rows.filter(r => all || here(r, ctx)).sort((a, b) => a.day - b.day || a.id - b.id);
  const costs = entries.filter(r => r.kind === 'cost');
  return {
    title: (all ? 'Kaikki kuukaudet' : s.label) + ' · Virta' + (isDemo ? ' · Esimerkit' : ''),
    period: (all ? 'Koko historia' : s.period) + ' · Tilanne ' + dateFI(dstr(todayDay), true),
    budget: all ? '–' : s.budget / 100,
    spent: sum(costs) / 100,
    reserved: all ? '–' : s.reserved / 100,
    forecast: all || !canForecast(s) ? '–' : s.forecast / 100,
    free: all ? '–' : s.free / 100,
    rows: entries.map(r => ({
      id: 'V-' + r.id,
      date: dstr(r.day),
      type: r.kind === 'cost' && r.fixed ? 'Kiinteä meno' : types[r.kind],
      name: r.name,
      category: r.kind === 'cost' ? cats[r.cat].name : types[r.kind],
      pay: r.pay,
      trip: r.trip ? 'Vietnam' : '',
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
      budget: all ? '–' : c.limit / 100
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

// Android chooses the destination. Wait for the write result before showing success.
function writeExcel(blob, name) {
  return new Promise((resolve, reject) => {
    if (blob.size > 8 * 1024 * 1024 || !exportPort || exportReply) return reject(new Error('Excel-vienti ei ole käytettävissä.'));
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      exportReply = status => {
        exportReply = null;
        resolve(status);
      };
      try {
        exportPort.postMessage(JSON.stringify({
          name,
          b64: reader.result.split(',')[1]
        }));
      } catch (error) {
        exportReply = null;
        reject(error);
      }
    };
    reader.readAsDataURL(blob);
  });
}

async function download(ctx) {
  if (exporting) return;
  exporting = true;
  const buttons = dlg.querySelectorAll('[data-do^="xlsx:"]');
  buttons.forEach(b => b.disabled = true);
  const label = ctx === 'all' ? 'Kaikki' : plans[ctx].label;
  try {
    const blob = await makeWorkbook(exportData(ctx));
    const status = await writeExcel(blob, 'Virta-' + label + '-' + dstr(todayDay) + '.xlsx');
    if (status === 'cancel') return;
    if (status !== 'saved') throw Error('Tallennus epäonnistui');
    if (activeModal === 'export') close();
    showToast('Excel-tiedosto tallennettu · ' + label);
  } catch {
    modal('err', 'Vienti epäonnistui', notes('Tarkista puhelimen vapaa tila ja kokeile tallentaa tiedosto Lataukset-kansioon.') + button('export', 'Yritä uudelleen', 'primary'));
  } finally {
    exporting = false;
    buttons.forEach(b => b.disabled = false);
  }
}
