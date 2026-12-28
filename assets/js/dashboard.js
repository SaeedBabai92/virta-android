const currentRowsAll = () => [...rows].sort((a, b) => b.day - a.day || b.id - a.id);
const backTitle = () => page === 'home' ? 'Yleiskuva' : pageNames[page];
const themeBtn = () => ib('theme', dark ? 'Sun' : 'Moon', dark ? 'Vaihda vaaleaan teemaan' : 'Vaihda tummaan teemaan', 'iconBtn theme', 21);

function timeNow() {
  const date = new Date(dstr(todayDay)).toLocaleDateString('fi-FI', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  });
  return date[0].toUpperCase() + date.slice(1);
}
const periodProgress = s => s.ended ? 'Matka päättynyt' : s.upcoming ? 'Matka tulossa' : 'Päivä ' + (s.done + 1) + '/' + s.duration;

function hero(s) {
  if (s.ended || s.upcoming) return '<section class="card tripSummary">' + head(periodProgress(s), more('plan', 'Muokkaa')) + detail('Matkabudjetti', euro(s.budget)) + detail('Käytetty', euro(s.spent, true)) + detail(s.free < 0 ? 'Ylitys' : s.ended ? 'Käyttämättä' : 'Vapaana', euro(Math.abs(s.free), true)) + button('ctx:month', 'Siirry kuukauteen', 'surface full') + '</section>';
  const cur = fxForeign[context],
    val = Math.abs(s.todayLeft),
    other = fxFormat(fxToLocal(val / 100, fxRateOf(cur, lastPay[context]), cur), cur),
    swap = localMoney && cur !== 'EUR',
    major = swap ? other : euro(val, true),
    minor = swap ? euro(val, true) : other;
  return `<section class="today vhero">${landscape()}${button('fx', icon('Calculator', 16) + lastCurrency[context] + icon('ChevronDown', 13), 'fxHero', 'aria-label="Valitse valuutta ja avaa muunnin" title="Valuutta ja muunnin"')}<div class="tcopy"><div class="tlabel">${s.todayLeft < 0 ? 'Yli päivärajan' : 'Tänään käytettävissä'}${ib('calc', 'Info', 'Näytä käyttövaran laskenta', 'mini', 17)}</div>
 <div class="big ${major.length >= 9 ? 'longsum' : ''}">${major}</div>
 ${cur !== 'EUR' ? button('swap', `≈ ${minor} ${icon('ArrowLeftRight', 15)}`, 'convertHero', 'aria-label="Vaihda näytettävä päävaluutta"') : `<span class="submoney">${s.left} ${s.left === 1 ? 'päivä' : 'päivää'} jäljellä</span>`}
 ${fxLabelSmall()}<div class="dailyMeter"><div class="dailyLabel"><span>Päivän menot</span><strong>${euro(s.today)} / ${euro(s.dayBase)}</strong></div><div><i style="width:${s.dayBase ? Math.min(100, s.today / s.dayBase * 100) : s.today ? 100 : 0}%"></i></div></div></div>
 ${button('go:budgets', `<span>${s.free < 0 ? 'Budjetti ylittyy' : context === 'trip' ? 'Matkalle vapaana' : 'Kuukaudelle vapaana'}</span><b>${euro(Math.abs(s.free))}</b>${icon('ChevronRight', 18)}`, 'heroBase')}</section>`;
}
const canForecast = s => !s.ended && s.done > 0 && s.past > 0;
const forecastHint = s => s.ended ? 'Matka päättyi ' + dateFI(dstr(s.through - 1), true) + '. Yhteenveto perustuu kirjattuihin menoihin.' : s.left === 1 ? 'Ennuste edellyttää aiempien päivien arkimenoja.' : 'Ennuste tulee näkyviin, kun jakson päättyneiltä päiviltä on kirjattu arkimenoja.';

function miniForecast(s) {
  if (!s.cost.length || s.ended || s.upcoming) return '';
  if (!canForecast(s)) return button('go:history', `<span class="softIcon">${icon('ReceiptText')}</span><span class="miniText">Maksettu <b>${euro(s.spent)}</b><small>Budjetti ${euro(s.budget)}</small></span>${icon('ChevronRight', 18)}`, 'card miniForecast');
  return button('go:forecast', `<span class="softIcon">${icon('ChartSpline', 21)}</span><span class="miniText">Ennuste <b>${euro(s.forecast)}</b><small>Budjetti ${euro(s.budget)}</small></span>${badge(s.diff === 0 ? 'Budjetissa' : euro(Math.abs(s.diff)) + (s.diff > 0 ? ' alle' : ' yli'), s.diff >= 0 ? 'good' : 'bad')}${icon('ChevronRight', 18)}`, 'card miniForecast');
}

function forecastInfo(s) {
  if (!canForecast(s)) return notes(forecastHint(s));
  return `${detail('Maksettu tähän asti', euro(s.spent, true))}${detail('Varatut menot', euro(s.reserved, true))}${detail('Lisäarvio tälle päivälle', euro(s.pendingToday, true))}${s.left > 1 ? detail(s.left === 2 ? 'Huomenna' : 'Seuraavat ' + (s.left - 1) + ' päivää', euro(s.future, true)) : ''}${detail('Jakson menoennuste', euro(s.forecast, true))}
 ${notes(`Arvio perustuu ${s.done === 1 ? 'yhteen päättyneeseen päivään' : s.done + ' päättyneeseen päivään'}. Arkimenot olivat keskimäärin ${euro(Math.round(s.avg), true)} päivässä. Tämän päivän arvio on kussakin luokassa joko päiväkeskiarvo tai jo käytetty summa sen mukaan, kumpi on suurempi. Kiinteitä menoja ei toisteta tulevina päivinä.`)}
 ${notes('Katkoviiva yhdistää toteuman arvioituun loppusummaan. Se ei ennusta yksittäisten laskujen maksupäiviä.')}`;
}

function forecastRows(s) {
  if (!canForecast(s)) return '';
  return `<section class="card">${head('Mistä ennuste koostuu?')}${notes('Valitse luokka nähdäksesi laskelman.')}${s.byCat.filter(c => c.planned || c.limit).map(c => button('factor:' + c.i, `${chip(c.i)}<span class="lineText"><b>${c.name}</b><small>Raja ${euro(c.limit)}</small></span><b class="${c.planned > c.limit ? 'neg' : ''}">${euro(c.planned)}</b>${icon('ChevronRight', 17)}`, 'transaction')).join('')}${detail('Varattu erikseen', euro(s.reserved))}${detail('Yhteensä', euro(s.forecast, true))}</section>`;
}

function factSheet(s, i) {
  const c = s.byCat[i];
  modal('factor', c.name + ' · ennuste', detail('Maksettu yhteensä', euro(c.amount)) + detail('Siitä kiinteitä menoja', euro(c.paid)) + detail('Keskimäärin päivässä', euro(Math.round(c.avg), true)) + detail('Arvioitu lisämeno tänään', euro(c.pendingToday, true)) + detail('Tämän päivän jälkeen', euro(c.future, true)) + detail('Jakson ennuste', euro(c.planned, true)) + detail('Luokan budjetti', euro(c.limit)) + notes(`Päiväkeskiarvoon sisältyy ${s.done === 1 ? 'yksi kokonainen päivä' : s.done + ' kokonaista päivää'}, ${c.past.length} ${c.past.length === 1 ? 'ostos' : 'ostosta'} ja yhteensä ${euro(sum(c.past))} arkimenoja. Tämän päivän arkimenot ovat ${euro(c.now)}.`) + button('drillAll:' + i, 'Näytä kaikki ostokset', 'surface full'));
}

function habitTarget(s) {
  return s.byCat.filter(c => c.past.length || c.now > 0).sort((a, b) => b.planned - b.limit - (a.planned - a.limit))[0];
}

function focusCard(s) {
  if (!canForecast(s)) return '';
  const c = habitTarget(s),
    ch = challenge[context];
  if (!c) return '';
  const difference = c.planned - c.limit,
    remaining = c.limit - c.amount,
    available = Math.floor(Math.max(0, remaining) / s.left);
  const sub = remaining < 0 ? `Luokkaraja on ylittynyt ${euro(-remaining)}. Voit tarkistaa ostokset tai muuttaa luokkarajaa.` : difference > 0 ? `Budjetista on jäljellä ${euro(remaining)}. Se riittää ${s.left === 1 ? "tälle päivälle." : "keskimäärin " + euro(available, true) + " päivässä, kun tämä päivä lasketaan mukaan."}` : `Luokassa on vielä ${euro(remaining)} käyttövaraa. Viime päivien tahti mahtuu tavoitteeseesi.`;
  return `<section class="card focus">
 <div class="hintTitle">${icon('Lightbulb', 18)} Oma kulutustahti</div>
 <h2>${c.name} · ${difference > 0 ? 'ennuste ' + euro(difference) + ' yli rajan' : 'ennuste on budjetissa'}</h2>
 <p>${sub}</p>
 <div class="costCompare"><div><small>Nykytahti</small><b>${euro(Math.round(c.avg), true)}<small> / pv</small></b></div><div><small>Jakson arvio</small><b>${euro(c.planned)}</b></div></div>
 <div class="focusActions">${button('factor:' + c.i, 'Mistä luku tulee?', 'link')}${button(ch ? 'goTrial' : 'experiment:' + c.i, ch ? 'Avaa kokeilu' : 'Kokeile viikko', 'surface')}</div></section>`;
}

function weekReport(s) {
  const n = Math.min(7, s.done);
  if (!n) return '';
  const days = Array.from({
    length: n
  }, (_, i) => s.through - n + i);
  const roll = days.map(d => sum(s.variable.filter(r => r.day === d))),
    hi = Math.max(...roll),
    a = sum(roll, x => x);
  if (!a) return '';
  const prev = sum(s.variable.filter(r => r.day < s.through - 7 && r.day >= s.through - 14)),
    diff = a - prev;
  return `<section class="card report">
 ${head(n === 7 ? 'Viikon arkimenot' : 'Arkimenot', badge(n === 1 ? daystr(days[0]) : range(days[0], s.through - 1)))}
 <div class="estimate"><strong>${euro(a)}</strong><small>${euro(Math.round(a / n), true)} / päivä</small></div>
 <div class="weekBars" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${roll.map((amt, i) => button('day:' + days[i], `<b>${euro(amt)}</b><span><i style="height:${amt / hi * 100}%"></i></span><small>${daystr(days[i])}</small>`, 'dayCol' + (amt === hi ? ' peak' : ''), `aria-label="Avaa ${daystr(days[i])} ${euro(amt)}"`)).join('')}</div>
 ${notes(s.done >= 14 && prev ? `Edelliset seitsemän päivää ${euro(prev)}. ${diff ? 'Menot ' + (diff > 0 ? 'kasvoivat ' : 'pienenivät ') + euro(Math.abs(diff)) + '.' : 'Menot pysyivät samoina.'}` : 'Mukana ovat vain päättyneet päivät.')}
 </section>`;
}
const comparisonLength = s => Math.min(7, Math.floor(s.done / 2));
const periodCaption = (start, n) => n === 1 ? daystr(start) : range(start, start + n - 1);

function weeklyCheck(s) {
  const n = comparisonLength(s);
  if (!n) return '';
  const a0 = s.through - 2 * n,
    b0 = s.through - n;
  const figures = cats.map(c => {
    const a = comparisonRows(s, 0, c.i),
      b = comparisonRows(s, 1, c.i);
    return {
      ...c,
      a,
      b,
      diff: sum(b) - sum(a)
    };
  }).filter(c => c.a.length && c.b.length).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  const target = figures[0];
  if (!target) return '';
  const {
    a,
    b,
    diff
  } = target;
  const aMean = Math.round(sum(a) / a.length),
    bMean = Math.round(sum(b) / b.length);
  const change = a.length === b.length ? 'Ostosten määrä pysyi samana.' : `Ostoksia oli ${Math.abs(b.length - a.length) === 1 ? "yksi" : Math.abs(b.length - a.length)} ${b.length > a.length ? 'enemmän' : 'vähemmän'}.`;
  const desc = aMean !== bMean ? ` Keskiostos ${bMean > aMean ? 'kasvoi' : 'pieneni'} ${euro(Math.abs(bMean - aMean), true)}.` : '';
  const first = (i, list, d, avg) => button('compareDrill:' + i + ':' + target.i, `<small>${periodCaption(d, n)}</small><b>${euro(sum(list))}</b><small>${list.length} ${list.length === 1 ? 'ostos' : 'ostosta'}</small><small>Keskiostos ${euro(avg, true)}</small>`, 'periodStat');
  const items = [...a, ...b],
    mixed = items.some(r => r.trip) && items.some(r => !r.trip);
  return `<section class="card report habitReport">${head('Mikä muuttui?', badge(`${n} + ${n} päivää`))}<h3>${target.name} · ${diff ? (diff > 0 ? '+' : '−') + euro(Math.abs(diff)) : 'sama summa'}</h3>
 <div class="periodComp">${first(0, a, a0, aMean)}${first(1, b, b0, bMean)}</div>
 <p class="note">${change}${desc} ${mixed ? 'Vertailussa on myös matkakuluja.' : ''}</p>
 ${more('compareAll', 'Vertaa kaikkia luokkia')}</section>`;
}

function compareAll(s) {
  const n = comparisonLength(s),
    split = s.through - n;
  if (!n) return;
  const table = cats.map(c => {
    const amounts = [0, 1].map(j => sum(comparisonRows(s, j, c.i)));
    if (!amounts.some(Boolean)) return '';
    return `<span>${c.name}</span>` + amounts.map((amount, j) => amount ? button('compareDrill:' + j + ':' + c.i, euro(amount), 'link') : '<b>–</b>').join('');
  }).join('');
  modal('compare', 'Arkimenojen vertailu', notes('Valitse summa nähdäksesi ostokset.') + `<div class="compareTable"><b>Luokka</b><b>${periodCaption(split - n, n)}</b><b>${periodCaption(split, n)}</b>${table}</div>`);
}

function comparisonRows(s, j, cat) {
  const n = comparisonLength(s),
    start = s.through - (2 - j) * n;
  return s.variable.filter(r => r.cat === cat && r.day >= start && r.day < start + n);
}

function settings() {
  modal('settings', 'Virta · asetukset', rowTile('theme', dark ? 'Sun' : 'Moon', dark ? 'Vaihda vaaleaan teemaan' : 'Vaihda tummaan teemaan') + rowTile('fx', 'Calculator', 'Valuutta ja muunnin', 'Kirjausvaluutta · ' + lastCurrency[context]) + rowTile('period', 'CalendarDays', 'Jakso', plans[context].label) + rowTile('plan', 'Wallet', 'Budjetti ja luokkarajat') + rowTile('go:history', 'ReceiptText', 'Tapahtumahistoria') + rowTile('export', 'FileSpreadsheet', 'Vie Exceliin') + rowTile('profile', 'Shapes', isDemo ? 'Takaisin omiin tietoihin' : 'Kokeile esimerkkitiedoilla', 'Omat kirjaukset ja esimerkit säilyvät erillään.') + (isDemo ? rowTile('reset', 'RotateCcw', 'Palauta esimerkkitiedot') : '') + `<div class="summary"><b>${isDemo ? 'Esimerkkitiedot' : 'Omat tiedot'} · ${dateFI(dstr(todayDay), true)}</b>${notes(storedText() + ' Virta hakee viitekurssit Frankfurterista. Kurssin päivitys ei muuta aiempia kirjauksia.')}</div>`);
}
