function row(r) {
  const expense = r.kind === 'cost';
  const date = archive && page === 'history' ? dateFI(dstr(r.day), true) : r.day === todayDay ? 'Tänään' : daystr(r.day);
  return button('edit:' + r.id, `${expense ? chip(r.cat) : `<span class="chip neutral">${icon({
    income: 'Wallet',
    invest: 'ChartSpline',
    saving: 'PiggyBank',
    transfer: 'ArrowLeftRight'
  }[r.kind])}</span>`}
 <span class="lineText"><b>${esc(r.name)}</b><small>${[expense ? cats[r.cat].name : types[r.kind], r.pay, date].filter((v,i) => i || v !== r.name).map(esc).join(' · ')}</small></span>
 <span class="amount ${r.kind === 'income' ? 'pos' : ''}"><b>${expense ? '−' : r.kind === 'income' ? '+' : ''}${euro(r.eur, true)}</b>${r.cur !== 'EUR' ? `<small>${fxFormat(r.amount, r.cur)}${r.confirmed ? ' ✓' : r.demo ? ' · esimerkki' : r.fxSource === 'Käteiskurssi' ? ' · oma kurssi' : ' · arvio'}</small>` : ''}</span>`, 'transaction');
}

function limits(s) {
  const limits = s.byCat.filter(c => c.amount || c.limit).map(c => {
    const difference = c.limit - c.amount;
    const over = c.limit && difference < 0;
    const progress = !c.limit ? '' :
      `<span class="gauge"><i style="background:${c.color};width:${Math.min(100, c.usage)}%"></i></span>`;
    return button('drillAll:' + c.i, `${chip(c.i)}<span class="lbody">
      <span class="flex"><b>${c.name}</b><span>${euro(c.amount)}${c.limit ? ' / ' + euro(c.limit) : ''}</span></span>
      ${progress}<small class="${over ? 'neg' : ''}">${!c.limit ? 'Ei rajaa' : over ? 'Yli ' + euro(-difference) : 'Jäljellä ' + euro(difference)}</small></span>`, 'limitRow');
  }).join('');
  return `<section class="card limits">${head('Kulut luokittain', more('plan', 'Muokkaa rajoja'))}
    ${limits || notes('Voit asettaa oman rajan esimerkiksi ruokakaupalle.')}</section>`;
}

function compare(s) {
  if (!s.variable.length) return '';
  return `<section class="card">${head('Ostokerrat ja keskiostos')}${notes('Valitun kuukauden arkimenot.')}
 ${cats.map(c => {
    const a = s.variable.filter(x => x.cat === c.i);
    return a.length ? button('drillVar:' + c.i, `${chip(c.i)}<span class="lineText"><b>${c.name}</b><small>${a.length} ${a.length === 1 ? 'ostos' : 'ostosta'} · keskimäärin ${euro(Math.round(sum(a) / a.length), true)}</small></span><b>${euro(sum(a))}</b>`, 'transaction') : '';
  }).join('')}</section>`;
}

function scenarioView(s) {
  const change = s.left === 1 ? 0 : Math.max(-Math.floor(s.avg / 100) * 100, scenario * 100),
    res = s.forecast + Math.round(change * (s.left - 1)),
    diff = s.budget - res;
  return `<div class="what"><span>Uusi arvio</span><strong>${euro(res)}</strong>${!s.budget ? '' : badge(euro(Math.abs(diff)) + (diff >= 0 ? ' alle rajan' : ' yli rajan'), diff >= 0 ? 'good' : 'bad')}</div>
 ${detail('Muutos päivässä', (change > 0 ? '+' : '') + euro(Math.round(change), true))}${detail('Muutos tässä kuussa', (change > 0 ? '+' : '') + euro(res - s.forecast, true))}`;
}

function simulator(s) {
  if (!canForecast(s)) return '';
  if (s.left === 1) return '<section class="card"><h2>Kuukauden viimeinen päivä</h2><p class="note">Ensi jakson menoja voi arvioida uudella budjetilla.</p></section>';
  return `<section class="card simulator">${head('Entä jos…', icon('SlidersHorizontal'))}<p>Kokeile, miten päiväkulujen muutos huomisesta alkaen vaikuttaisi ennusteeseen.</p>
 <label for="delta">Muutos päivässä</label><input id="delta" type="range" min="${-Math.min(10, Math.floor(s.avg / 100))}" max="10" step=".5" value="${scenario}">
 <div class="flex"><small>Vähemmän</small>${more('zero', 'Nollaa')}<small>Enemmän</small></div>
 <div id="result" aria-live="polite">${scenarioView(s)}</div></section>`;
}

function goalPage() {
  const monthRows = currentRowsAll().filter(r => here(r, 'month'));
  const values = cashFlow(monthRows);
  return `${longGoalCard()}<div class="grid"><section class="card">${head('Kuukauden rahavirta', ib('income', 'Plus', 'Lisää tulo tai siirto'))}${notes(plans.month.period + '')}
 ${detail('Tulot', euro(values.income))}${detail('Kulutus', euro(values.cost))}${detail('Ylijäämä', euro(values.income - values.cost))}${detail('Säästöön', euro(values.saving))}${detail('Sijoituksiin', euro(values.invest))}<div class="highlight">${detail('Kohdentamatta', euro(values.remaining))}</div>${notes('Kohdentamatta jäävä osuus lasketaan tämän kuukauden tuloista. Siinä ei ole mukana aiempaa tilin saldoa.')}</section>
 <section class="card">${head('Kuukauden tavoitteet', more('goalset', 'Muokkaa'))}${['saving', 'invest'].map(t => {
    const progress = goal[t] ? `<div class="gauge"><i style="background:${t === 'saving' ? '#7656ed' : '#25aa95'};width:${Math.min(100, pct(values[t], goal[t]))}%"></i></div>${notes(values[t] >= goal[t] ? 'Tavoite saavutettu' : 'Tavoitteesta puuttuu ' + euro(goal[t] - values[t]))}` : more('goalset', 'Aseta tavoite');
    return `<div class="targetrow">${detail(t === 'saving' ? 'Säästöön' : 'Sijoituksiin', euro(values[t]) + (goal[t] ? ' / ' + euro(goal[t]) : ''))}${progress}${button('move:' + t, t === 'saving' ? 'Kirjaa säästö' : 'Kirjaa sijoitus', 'surface')}</div>`;
  }).join('')}</section></div>
 <section class="card">${head('Tulot ja siirrot')}${monthRows.filter(x => x.kind !== 'cost').map(row).join('') || notes('Ei tapahtumia.')}</section>`;
}

function filtered() {
  const source = archive ? currentRowsAll() : currentRows();
  const query = filters.q.trim().toLowerCase(),
    kind = filters.kind;
  return source.filter(r => (!filters.variable || !r.fixed) && (filters.cat === 'any' || r.kind === 'cost' && r.cat === Number(filters.cat)) && (kind === 'any' || kind === r.kind) && [r.name, r.pay, r.cur, types[r.kind], r.kind === 'cost' ? cats[r.cat].name : '', r.amount].join(' ').toLowerCase().includes(query));
}

function historyRows() {
  const list = filtered();
  const kind = filters.kind === 'any' ? 'cost' : filters.kind;
  const labels = {cost: 'Menot', income: 'Tulot', saving: 'Säästöt', invest: 'Sijoitukset', transfer: 'Siirrot'};
  const total = sum(list.filter(r => r.kind === kind));
  const groups = list.map((r, i) => {
    const heading = list[i - 1]?.day === r.day ? '' :
      `<h3 class="dayHeading">${r.day === todayDay ? 'Tänään · ' : ''}${dateFI(dstr(r.day), true)}</h3>`;
    return heading + row(r);
  }).join('');
  return `<div class="flex listTotal"><span>${list.length} ${list.length === 1 ? 'tapahtuma' : 'tapahtumaa'}${filters.variable ? ' · Arjen menot' : ''}</span><b>${labels[kind]} ${euro(total, true)}</b></div>` +
    (groups || '<p class="empty">Tällä rajauksella ei löytynyt tapahtumia.</p>');
}

function options(arr, val) {
  return arr.map(([k, n]) => `<option value="${k}" ${String(k) === String(val) ? 'selected' : ''}>${n}</option>`).join('');
}

function historyPage() {
  const current = plans.month.label;
  return `<section class="card history">${head('Tapahtumahaku', more('export', 'Vie Exceliin'))}
 <div class="flex"><b>${archive ? 'Kaikki kuukaudet' : current}</b>${more('archive', archive ? 'Palaa kuukauteen · ' + current : 'Kaikki kuukaudet')}</div>
 <div class="tools"><label class="search">${icon('Search', 19)}<input type="search" aria-label="Hae tapahtumia" id="search" placeholder="Hae tapahtumaa tai valuuttaa" value="${esc(filters.q)}"></label>
 <select aria-label="Suodata luokka" id="filterCat">${options([['any', 'Kaikki luokat'], ...cats.map(c => [c.i, esc(c.name)])], filters.cat)}</select>
 <select aria-label="Suodata tyyppi" id="filterKind">${options([['any', 'Kaikki tyypit'], ...Object.entries(types)], filters.kind)}</select>
 ${button('clear', 'Tyhjennä', 'link')}</div>
 <div id="list">${historyRows()}</div></section>`;
}
