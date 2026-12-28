function landscape() {
  return `<svg class="art" viewBox="0 0 360 224" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
 <defs>
 <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fff5c8"/><stop offset="1" stop-color="#ffb57d"/></linearGradient>
 <linearGradient id="water" x2="0" y2="1"><stop stop-color="#afa3fc"/><stop offset="1" stop-color="#7364de"/></linearGradient>
 <linearGradient id="haze"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".48" stop-color="#fff"/></linearGradient>
 <mask id="fade"><rect width="360" height="224" fill="url(#haze)"/></mask>
 </defs><g mask="url(#fade)">
 <circle cx="238" cy="90" r="77" fill="#efb3ff" opacity=".11"/><circle cx="238" cy="90" r="55" fill="#fac5f3" opacity=".16"/><circle cx="238" cy="90" r="39" fill="url(#sun)"/>
 <path d="M92 137L132 104L170 118L195 104L209 115L225 110L252 126L285 86L315 92L360 64V153H92Z" fill="#b69bec"/>
 <path d="M0 121L101 110Q125 110 147 90Q155 78 165 80T177 92L182 116L202 124L209 135L233 136L249 151H0Z" fill="#8073de"/>
 <path fill="#6657ce" d="M113 145Q138 134 144 116L153 110L162 86L168 94L173 114L180 124L187 135L203 147Z"/>
 <path d="M193 148Q232 138 246 128T272 114L281 89L286 90L290 76L299 70L308 77L315 98L330 105L360 93V159Z" fill="#7359d2"/>
 <path d="M264 139L280 119L288 96L295 99L301 88L309 103L313 120L328 115L360 99V153H264Z" fill="#5842bc"/>
 <path d="M0 143Q100 149 175 142T360 143V224H0Z" fill="url(#water)"/>
 <g fill="none" stroke="#ffe0bd" stroke-width="2.2" stroke-linecap="round" opacity=".85"><path d="M212 147h48m-36 5h24m-40 5h40m-23 5h32m-40 5h16m10 5h10m-38 7h27"/></g>
 <path d="M360 55L347 60L341 71L334 70L322 92L318 113L311 121L309 134L283 144L274 151Q306 149 323 154T360 153Z" fill="#4532a0"/>
 <path d="M360 99L350 96L345 110L339 115L337 137L320 145L312 158L299 160L292 166H360Z" fill="#372581"/>
 <g fill="none" stroke="#ded0fe" stroke-linecap="round" opacity=".7"><path d="M284 172h44m-58 6h25m-178-12h59m-39 6h22m-14-19h32m90 46h24m-41 6h43m-92-15h25m-62 7h21m85-44h16"/></g>
 <g fill="#38266e"><path d="M166 182Q192 186 220 181L211 188H174Z"/><path d="M178 180v-6h23l6 7z"/><path d="M192 142h1v41h-1zM201 159h1v20h-1z"/></g>
 <path d="M190 144L189 172L169 172Q172 156 190 144" fill="#ffc48b"/><path d="M195 150L196 172H208Q207 164 195 150" fill="#fff2cb"/>
 <path d="M193 188l-19 4 26 2 14-4" fill="#5541b7" opacity=".55"/>
 <g stroke="#443292" stroke-width="1.7" fill="none" stroke-linecap="round"><path d="M163 49q6-1 9 4 2-6 8-7m1-12q5-1 8 3 2-5 7-5m-8 29q4-1 7 3 1-4 5-5"/></g>
 <path d="M360 171Q344 170 334 183L323 184L312 196L292 201L273 218L239 224H360Z" fill="#42309a"/>
 <path d="M360 185L332 200L322 201L303 213L280 224H360Z" fill="#33246f"/>
 </g></svg>`;
}

function budgetCard(s) {
  const all = Math.max(1, s.budget, s.spent + s.reserved),
    data = [['Käytetty', s.spent, '#7355df'], ['Varattu', s.reserved, '#b8a9f9'], [s.free < 0 ? 'Ylitys' : 'Vapaana', Math.abs(s.free), s.free < 0 ? '#d04456' : '#cbd2e0']];
  return `<section class="card budgetcard">${head(context === 'trip' ? 'Matkabudjetti' : 'Kuukausibudjetti', button('plan', icon('Pencil', 16) + 'Muokkaa', 'editlink'))}
 <div class="btotal"><strong>${euro(s.spent)}</strong><span> / ${euro(s.budget)}</span><small>${periodProgress(s)}</small></div>
 <div class="track" aria-hidden="true"><i style="width:${s.spent / all * 100}%"></i><i style="width:${s.reserved / all * 100}%"></i></div>
 <div class="brow">${data.map(([label, amount, c]) => `<div><small><i class="dot" style="background:${c}"></i>${label}</small><b class="${label === 'Ylitys' ? 'neg' : ''}">${euro(amount)}</b></div>`).join('')}</div>
 </section>`;
}

function donut(s) {
  const ar = mode === 'variable' ? s.variable : s.cost,
    total = sum(ar),
    data = cats.map(c => ({
      ...c,
      val: sum(ar.filter(r => r.cat === c.i))
    })).filter(c => c.val > 0).sort((a, b) => b.val - a.val);
  let start = 0;
  const arcs = data.map(c => {
    let a = c.val / total * 100,
      begin = start;
    start += a;
    const gap = data.length === 1 ? 0 : Math.min(1.05, a * .28);
    return `<circle data-do="drill:${c.i}" cx="100" cy="100" r="83" pathLength="100" stroke="${c.color}" stroke-width="25" fill="none" stroke-dasharray="${a - gap} ${100 - a + gap}" stroke-dashoffset="${-begin - gap / 2}" transform="rotate(-90 100 100)"><title>${c.name} ${euro(c.val)}</title></circle>`;
  }).join('');
  return `<section class="card breakdown">${head('Mihin rahat menivät?', seg([['variable', 'Arki'], ['all', 'Kaikki']], mode, 'mode'))}
 ${data.length ? `<div class="splitDonut"><div class="ring ${euro(total).length > 6 ? 'tight' : ''}"><svg viewBox="0 0 200 200" aria-hidden="true">${arcs}</svg><div><small>${mode === 'all' ? 'Yhteensä' : 'Arkimenot'}</small><b>${euro(total)}</b></div></div>
 <div class="legend">${data.map(c => button('drill:' + c.i, `<i class="dot" style="background:${c.color}"></i><span>${c.name}</span><b>${euro(c.val)}</b><small>${pct(c.val, total)} %</small>`, 'legendRow')).join('')}</div></div>` : `<p class="empty">Tällä rajauksella ei ole vielä menoja.</p>`}
 ${data.length ? `<div class="cardFoot"><span>${mode === 'all' ? 'Kaikki maksetut menot' : 'Ilman kiinteitä ja kertamenoja'}</span>${more('categoryList', 'Erittele kulut')}</div>` : ''}</section>`;
}

function graph(s, extra = false) {
  if (!canForecast(s)) return '';
  const compact = innerWidth < 500 || innerWidth >= 761 && innerWidth < 1090,
    w = compact ? 342 : 430,
    H = extra ? 202 : 145,
    l = 44,
    r = w - 14,
    b = H - 24,
    t = 14,
    max = Math.ceil(Math.max(s.forecast, s.budget, s.spent, 100) / 100 / 100) * 10000;
  const X = d => l + (r - l) * (d - 1) / Math.max(1, s.duration - 1),
    Y = n => b - (b - t) * n / max;
  const ticks = Math.min(5, s.duration),
    xvals = Array.from({
      length: ticks
    }, (_, i) => 1 + Math.round(i * (s.duration - 1) / Math.max(1, ticks - 1)));
  const actual = Array.from({
    length: s.done + 1
  }, (_, i) => sum(s.cost.filter(z => z.day <= s.start + i)));
  const path = actual.map((n, i) => `${i ? 'L' : 'M'}${X(i + 1)} ${Y(n)}`).join(' '),
    x = X(s.done + 1),
    y = Y(s.spent),
    periodDay = d => daystr(s.start + d - 1);
  return `<svg class="graph" role="img" aria-label="Menojen kertymä. Toteuma ${euro(s.spent)}, ennuste ${euro(s.forecast)}, raja ${euro(s.budget)}." viewBox="0 0 ${w} ${H}">
 <defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#a595ff" stop-opacity=".46"/><stop offset="1" stop-color="#a595ff" stop-opacity=".04"/></linearGradient></defs>
 ${[0, 0.5, 1].map(f => `<path d="M${l} ${Y(max * f)}H${r}" stroke="var(--line)" stroke-dasharray="${f ? '3 3' : 'none'}"/><text x="${l - 7}" y="${Y(max * f) + 4}" text-anchor="end">${fi(max * f / 100)}</text>`).join('')}
 <path d="M${l} ${Y(s.budget)}H${r}" stroke="#a9afbf" stroke-dasharray="4 4" stroke-width="1.5"/>
 <path d="${path}V${b}H${l}Z" fill="url(#area)"/>
 <path d="${path}" fill="none" stroke="var(--curve)" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.2"/>
 <path d="M${x} ${y} L${r} ${Y(s.forecast)}" stroke="var(--curve)" stroke-width="2.6" stroke-dasharray="5 6" stroke-linecap="round"/>
 <path d="M${x} ${y}V${b}" stroke="#b09bff" stroke-dasharray="3 3"/>
 <circle cx="${x}" cy="${y}" r="5.5" stroke="white" fill="#6642e5" stroke-width="2"/><circle cx="${r}" cy="${Y(s.forecast)}" r="4" fill="white" stroke="var(--curve)" stroke-width="2.5"/>
 ${actual.map((n, j) => `<circle cx="${X(j + 1)}" cy="${Y(n)}" r="6.8" class="sample" stroke="transparent" fill="transparent"><title>${periodDay(j + 1)} · yhteensä ${euro(n, true)}</title></circle>`).join('')}
 ${xvals.map((d, i) => `<text x="${X(d)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle'}">${periodDay(d)}</text>`).join('')}</svg>`;
}

function projection(s, large = false) {
  if (!s.cost.length) return '';
  if (!canForecast(s)) return `<section class="card project">${head('Jakson menot', more('go:history', 'Tapahtumat'))}
 ${detail('Maksettu', euro(s.spent, true))}${detail('Budjetti', euro(s.budget))}${notes(forecastHint(s))}</section>`;
  return `<section class="card project">${head('Menoennuste', large ? ib('why', 'Info', 'Miten ennuste lasketaan?') : more('go:forecast', 'Kokeile muutosta'))}
 <div class="estimate"><strong>${euro(s.forecast)}</strong>${badge(s.diff === 0 ? 'Budjetissa' : euro(Math.abs(s.diff)) + (s.diff > 0 ? ' alle rajan' : ' yli rajan'), s.diff >= 0 ? 'good' : 'bad')}</div>
 ${graph(s, large)}<div class="graphKeys"><span><i></i>Toteuma</span><span><i></i>Ennuste</span><span><i></i>Budjetti</span></div></section>`;
}
