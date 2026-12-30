function landscape() {
  return `<svg class="scenery" viewBox="0 0 530 285" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <defs><linearGradient id="wave"><stop stop-color="#6c4ede"/><stop offset="1" stop-color="#b3a5fd"/></linearGradient></defs>
    <circle cx="450" cy="93" r="115" fill="#ffffff0b"/><circle cx="450" cy="93" r="79" fill="#ffffff10"/><circle cx="450" cy="93" r="48" fill="#ffffff21"/>
    <path d="M75 277Q183 197 285 169T448 119T566 79V299H0Z" fill="#c6bcff" opacity=".27"/>
    <path d="M0 267C138 226 218 146 360 159S465 82 530 84V300H0Z" fill="url(#wave)" opacity=".74"/>
    <path d="M0 256Q132 189 287 198T530 119V300H0Z" fill="#6548d1" opacity=".69"/>
    <path d="M0 276C212 202 286 243 380 205S471 185 530 148V300H0Z" fill="#4a30af" opacity=".7"/>
  </svg>`;
}

function budgetCard(s) {
  const all = Math.max(1, s.budget, s.spent + s.reserved),
    data = [['Käytetty', s.spent, '#7355df'], ['Varattu', s.reserved, '#b8a9f9'], [s.free < 0 ? 'Ylitys' : 'Vapaana', Math.abs(s.free), s.free < 0 ? '#d04456' : '#cbd2e0']];
  return `<section class="card budgetcard">${head('Kuukausibudjetti', button('plan', icon('Pencil', 16) + 'Muokkaa', 'editlink'))}
 <div class="btotal"><strong>${euro(s.spent)}</strong><span> / ${euro(s.budget)}</span><small>${periodProgress(s)}</small></div>
 <div class="track" aria-hidden="true"><i style="width:${s.spent / all * 100}%"></i><i style="width:${s.reserved / all * 100}%"></i></div>
 <div class="brow">${data.map(([label, amount, c]) => `<div><small><i class="dot" style="background:${c}"></i>${label}</small><b class="${label === 'Ylitys' ? 'neg' : ''}">${euro(amount)}</b></div>`).join('')}</div>
 </section>`;
}


function ringSegments(items, total) {
  let offset = 0;
  return items.map(({ amount, color, action }) => {
    const share = amount / total * 100;
    const gap = items.length === 1 ? 0 : Math.min(1.45, share * .28);
    const start = offset + gap / 2;
    offset += share;
    return `<circle data-do="${action}" cx="90" cy="90" r="75" pathLength="100" stroke="${color}"
      stroke-dasharray="${share - gap} ${100 - share + gap}" stroke-dashoffset="${-start}" />`;
  }).join('');
}

function categoryRing(data, total, home) {
  if (!data.length) return '<p class="empty">Ei menoja tällä rajauksella.</p>';
  const fold = home ? data.length > 4 : data.length > 5;
  const rest = {
    action: home ? 'go:analysis' : 'overview:categories',
    name: 'Muut luokat', color: '#adb3cd', amount: sum(data.slice(4), c => c.amount)
  };
  const top = [...data.slice(0, 4), rest];
  const legend = (item, cls = '') => {
    const share = pct(item.amount, total);
    return button(item.action, `<i style="background:${item.color}"></i><span>${esc(item.name)}</span>
      ${home ? '' : `<small>${share || '&lt;1'} %</small>`}<b>${euro(item.amount)}</b>`,
    'legendRow ' + cls, `title="${esc(item.name)}"`);
  };
  const toggle = !home && fold ? button('overview:categories',
    `<span class="summaryOnly">Näytä kaikki luokat (${data.length}) ${icon('ChevronDown', 17)}</span>
     <span class="fullOnly">Näytä suurimmat luokat ${icon('ChevronDown', 17, 'up')}</span>`, 'link', 'aria-expanded="false"') : '';
  return `<div class="categoryRing${home ? ' compact' : fold ? ' foldable' : ''}">
    <div>${data.slice(0, 4).map(c => legend(c)).join('')}
      ${fold ? legend(rest, 'summaryOnly') : ''}
      ${home ? '' : data.slice(4).map(c => legend(c, 'fullOnly')).join('')}</div>
    <div class="ring"><svg viewBox="0 0 180 180" aria-hidden="true" fill="none" stroke-width="22">
      <g transform="rotate(-90 90 90)">${fold ? `<g class="summaryOnly">${ringSegments(top, total)}</g>` : ''}
        ${home && fold ? '' : `<g class="fullOnly">${ringSegments(data, total)}</g>`}</g>
    </svg><div><small>Menot</small><b style="--chars:${euro(total).length}">${euro(total)}</b></div></div>
    ${toggle}</div>`;
}

function donut(s, home = false, comparison = '') {
  const variable = !home && mode === 'variable';
  const data = s.byCat.map(c => ({
    ...c, amount: c.amount - (variable ? c.paid : 0), action: 'category:' + c.i
  })).filter(c => c.amount > 0).sort((a, b) => b.amount - a.amount);
  const title = home ? head('Mihin rahat menivät?', more('go:analysis', 'Analyysi' + icon('ChevronRight', 16)))
    : head('Menot luokittain') + seg([['all', 'Kaikki menot'], ['variable', 'Arjen menot']], mode, 'mode')
      + `<p class="chartNote">${variable ? 'Ilman kiinteitä ja kertaluonteisia menoja.' : comparison}</p>`;
  return `<section class="card breakdown">${title}
    ${categoryRing(data, variable ? sum(s.variable) : s.spent, home)}
    ${!home && data.length ? '<small class="ringHint">Valitse luokka nähdäksesi sen tapahtumat.</small>' : ''}
  </section>`;
}

function graph(s) {
  const days = s.ended ? s.duration : Math.min(s.done + 1, s.duration);
  const daily = Array(days).fill(0);
  for (const r of s.cost) {
    if (r.day >= s.start && r.day < s.start + days) daily[r.day - s.start] += r.eur;
  }
  const estimate = canForecast(s) && s.forecast > s.spent;
  const max = Math.max(s.budget, s.spent, estimate ? s.forecast : 0, 100);
  const unit = 10 ** Math.floor(Math.log10(max / 4));
  const top = Math.ceil(max / (unit * 4)) * 4 * unit;
  const point = (day, value) => [300 * day / s.duration, 140 - 140 * value / top];
  let total = 0;
  const path = 'M0,140' + daily.map((amount, i) => 'L' + point(i + 1, total += amount)).join('');
  const [x, y] = point(days, total);
  const key = (label, amount, cls = '') => `<span class="${cls}">${label}<b>${euro(amount)}</b></span>`;
  const ticks = [0, 1, 2, 3, 4].map(i => euro(top * i / 4));
  return `<div class="trend"><div class="plot" aria-hidden="true" style="--axis:${Math.max(...ticks.map(t => t.length))}ch">
    ${ticks.map((tick, i) => `<span style="bottom:${25 * i}%">${tick}</span>`).join('')}
    <svg viewBox="0 0 300 140" preserveAspectRatio="none" fill="none" stroke="var(--accent)" stroke-width="2.8" stroke-linejoin="round">
      <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".24"/>
        <stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      <path d="${path}V140Z" fill="url(#fade)" stroke="none"/>
      ${s.budget ? `<path d="M${point(0, s.budget)}h300" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="6 4"/>` : ''}
      <path d="${path}"/>
      ${estimate ? `<path d="M${x},${y}L${point(s.duration, s.forecast)}" stroke-dasharray="1 6" stroke-linecap="round"/>` : ''}
      <circle cx="${x}" cy="${y}" r="4" fill="var(--paper)"/>
    </svg><div><span>1.</span><span>${Math.ceil(s.duration / 2)}.</span><span>${s.duration}.</span></div>
  </div><div class="trendKeys">${key('Menot', s.spent)}${estimate ? key('Ennuste', s.forecast, 'estimated') : ''}
    ${s.budget ? key('Budjetti', s.budget, 'ceiling') : ''}</div></div>`;
}

function monthForecast(s, compact = false) {
  const title = s.ended ? 'Kuukauden toteuma' : 'Menoennuste';
  const ready = s.ended || canForecast(s);
  const link = ready ? more('overview:forecast', 'Laskelma' + icon('ChevronRight', 16)) : '';
  const total = s.ended ? s.spent : s.forecast;
  const diff = s.budget - total;
  const status = !s.budget ? '' : badge(icon(diff < 0 ? 'ChartSpline' : 'CircleCheck', 16)
    + (diff ? euro(Math.abs(diff)) + (diff < 0 ? ' yli rajan' : ' alle rajan') : 'Tasan budjetissa'),
  diff < 0 ? 'bad' : 'good');
  return `<section class="card monthForecast${compact ? ' compactTrend' : ''}">${head(title, link)}
    ${ready ? `<div class="flex"><strong class="chartAmount">${euro(total)}</strong>${status}</div>`
    : notes('Ennuste näkyy, kun kuukauden aiemmilta päiviltä on kirjattu arkimenoja.')}
    ${s.cost.length ? graph(s) : ''}</section>`;
}

function overviewForecast(s) {
  const total = s.ended ? s.spent : s.forecast;
  const diff = s.budget - total;
  modal('overviewForecast', s.ended ? 'Kuukauden toteuma' : 'Menoennuste',
    detail('Menot', euro(s.spent)) + detail('Varattu', euro(s.reserved)) +
    (s.ended ? '' : detail('Arvio tulevista arjen menoista', euro(total - s.spent - s.reserved))) +
    detail('Yhteensä', euro(total)) +
    (s.budget ? detail('Kuluraja', euro(s.budget)) + detail(diff < 0 ? 'Yli rajan' : 'Alle rajan', euro(Math.abs(diff))) : '') +
    (s.ended ? '' : notes('Ennuste perustuu tämän kuun aiempien päivien keskimääräisiin arkimenoihin. Kiinteät menot ja varaukset lasketaan mukaan kerran.') +
    more('go:forecast', 'Näytä tarkempi laskelma')) + button('close', 'Selvä', 'primary full'));
}

function projection(s) {
  return `<section class="card monthForecast">${head('Menoennuste', ib('why', 'Info', 'Miten ennuste lasketaan?'))}
    <strong class="chartAmount">${euro(s.forecast)}</strong>${graph(s)}</section>`;
}
