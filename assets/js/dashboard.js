const currentRowsAll = () => [...rows].sort((a, b) => b.day - a.day || b.id - a.id);
function timeNow() {
  const date = new Date(dstr(todayDay)).toLocaleDateString('fi-FI', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  });
  return date[0].toUpperCase() + date.slice(1);
}
const periodProgress = s => s.ended ? 'Kuukausi päättynyt' : 'Päivä ' + (s.done + 1) + '/' + s.duration;
const canForecast = s => !s.ended && s.done > 0 && s.past > 0;
const forecastHint = s => s.ended ? 'Kuukausi päättyi ' + dateFI(dstr(s.through - 1), true) + '. Yhteenveto perustuu kirjattuihin menoihin.' : s.left === 1 ? 'Ennuste edellyttää aiempien päivien arkimenoja.' : 'Ennuste tulee näkyviin, kun kuukauden päättyneiltä päiviltä on kirjattu arkimenoja.';

function forecastInfo(s) {
  if (!canForecast(s)) return notes(forecastHint(s));
  return `${detail('Maksettu tähän asti', euro(s.spent, true))}${detail('Varatut menot', euro(s.reserved, true))}${detail('Lisäarvio tälle päivälle', euro(s.pendingToday, true))}${s.left > 1 ? detail(s.left === 2 ? 'Huomenna' : 'Seuraavat ' + (s.left - 1) + ' päivää', euro(s.future, true)) : ''}${detail('Kuukauden menoennuste', euro(s.forecast, true))}
 ${notes(`Arvio perustuu ${s.done === 1 ? 'yhteen päättyneeseen päivään' : s.done + ' päättyneeseen päivään'}. Arkimenot olivat keskimäärin ${euro(Math.round(s.avg), true)} päivässä. Tälle päivälle lisätään vain se osa keskimääräisestä päiväkulutuksesta, jota et ole vielä käyttänyt. Lisäarvio jakautuu luokkiin aiempien arkiostosten suhteessa. Kiinteitä menoja ei toisteta tulevina päivinä.`)}
 ${notes('Katkoviiva yhdistää toteuman arvioituun loppusummaan. Se ei ennusta yksittäisten laskujen maksupäiviä.')}`;
}

function forecastRows(s) {
  if (!canForecast(s)) return '';
  return `<section class="card">${head('Mistä ennuste koostuu?')}${notes('Valitse luokka nähdäksesi laskelman.')}${s.byCat.filter(c => c.planned || c.limit).map(c => button('factor:' + c.i, `${chip(c.i)}<span class="lineText"><b>${c.name}</b><small>${c.limit ? "Raja " + euro(c.limit) : "Ei rajaa"}</small></span><b class="${c.limit && c.planned > c.limit ? 'neg' : ''}">${euro(c.planned)}</b>${icon('ChevronRight', 17)}`, 'transaction')).join('')}${detail('Varattu erikseen', euro(s.reserved))}${detail('Yhteensä', euro(s.forecast, true))}</section>`;
}

function factSheet(s, i) {
  const c = s.byCat[i];
  modal('factor', c.name + ' · ennuste', detail('Maksettu yhteensä', euro(c.amount)) + detail('Siitä kiinteitä menoja', euro(c.paid)) + detail('Keskimäärin päivässä', euro(Math.round(c.avg), true)) + detail('Arvioitu lisämeno tänään', euro(c.pendingToday, true)) + detail('Tämän päivän jälkeen', euro(c.future, true)) + detail('Kuukauden ennuste', euro(c.planned, true)) + detail('Luokan budjetti', c.limit ? euro(c.limit) : 'Ei rajaa') + notes(`Päiväkeskiarvoon sisältyy ${s.done === 1 ? 'yksi kokonainen päivä' : s.done + ' kokonaista päivää'}, ${c.past.length} ${c.past.length === 1 ? 'ostos' : 'ostosta'} ja yhteensä ${euro(sum(c.past))} arkimenoja. Tämän päivän arkimenot ovat ${euro(c.now)}.`) + button('drillAll:' + i, 'Näytä kaikki ostokset', 'surface full'));
}

function habitTarget(s, requireLimit = false) {
  return s.byCat.filter(c => (!requireLimit || c.limit) && (c.past.length || c.now > 0)).sort((a, b) => b.planned - b.limit - (a.planned - a.limit))[0];
}

function focusCard(s) {
  if (!canForecast(s)) return '';
  const c = habitTarget(s, true),
    ch = challenge[context];
  if (!c || !c.limit) return '';
  const difference = c.planned - c.limit,
    remaining = c.limit - c.amount,
    available = Math.floor(Math.max(0, remaining) / s.left);
  const sub = remaining < 0 ? `Luokkaraja on ylittynyt ${euro(-remaining)}. Voit tarkistaa ostokset tai muuttaa luokkarajaa.` : difference > 0 ? `Budjetista on jäljellä ${euro(remaining)}. Se riittää ${s.left === 1 ? "tälle päivälle." : "keskimäärin " + euro(available, true) + " päivässä, kun tämä päivä lasketaan mukaan."}` : `Luokassa on vielä ${euro(remaining)} käyttövaraa. Viime päivien tahti mahtuu tavoitteeseesi.`;
  return `<section class="card focus">
 <div class="hintTitle">${icon('Lightbulb', 18)} Oma kulutustahti</div>
 <h2>${c.name} · ${difference > 0 ? 'ennuste ' + euro(difference) + ' yli rajan' : 'ennuste on budjetissa'}</h2>
 <p>${sub}</p>
 <div class="costCompare"><div><small>Nykytahti</small><b>${euro(Math.round(c.avg), true)}<small> / pv</small></b></div><div><small>Kuukauden arvio</small><b>${euro(c.planned)}</b></div></div>
 <div class="focusActions">${button('factor:' + c.i, 'Mistä luku tulee?', 'link')}${button(ch ? 'goTrial' : 'experiment:' + c.i, ch ? 'Avaa kokeilu' : 'Kokeile viikko', 'surface')}</div></section>`;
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
  return `<section class="card report habitReport">${head('Mikä muuttui?', badge(`${n} + ${n} päivää`))}<h3>${target.name} · ${diff ? (diff > 0 ? '+' : '−') + euro(Math.abs(diff)) : 'sama summa'}</h3>
 <div class="periodComp">${first(0, a, a0, aMean)}${first(1, b, b0, bMean)}</div>
 <p class="note">${change}${desc}</p>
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
  const appearance = rowTile('overview:custom', 'SlidersHorizontal', 'Muokkaa kotinäkymää', 'Näkyvät tiedot ja järjestys') +
    rowTile('favorites', 'Shapes', 'Pikakirjauksen suosikit', 'Valitse 1–8 luokkaa ja niiden järjestys') +
    rowTile('theme', dark ? 'Sun' : 'Moon', dark ? 'Vaihda vaaleaan teemaan' : 'Vaihda tummaan teemaan');
  const finance = rowTile('fx', 'Calculator', 'Valuutta ja muunnin', 'Uuden kirjauksen oletus on euro') +
    rowTile('period', 'CalendarDays', 'Kuukausi', monthLabel()) +
    rowTile('plan', 'Wallet', 'Budjetti ja luokkarajat') +
    rowTile('go:history', 'ReceiptText', 'Tapahtumahistoria') +
    rowTile('export', 'FileSpreadsheet', 'Vie Exceliin') + annualTile();
  const profile = rowTile('profile', 'Shapes', isDemo ? 'Takaisin omiin tietoihin' : 'Kokeile esimerkkitiedoilla',
    'Omat kirjaukset ja esimerkit säilyvät erillään.') +
    (isDemo ? rowTile('reset', 'RotateCcw', 'Palauta esimerkkitiedot') : '');
  modal('settings', 'Asetukset', appearance + finance + profile +
    `<div class="summary"><b>${isDemo ? 'Esimerkkitiedot' : 'Omat tiedot'} · ${dateFI(dstr(todayDay), true)}</b>
    ${notes(storedText() + ' Virta hakee viitekurssit Frankfurterista. Kurssin päivitys ei muuta aiempia kirjauksia.')}</div>`);
}
