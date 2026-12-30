// A spending limit is a target. Only recorded income counts as money received.
function cashDetails(s) {
  const c = s.cash;
  const left = c.remaining - s.reserved;
  modal('cash', 'Kuukauden rahatilanne',
    detail('Tulot', euro(c.income, true)) +
    detail('Menot', euro(c.cost, true)) +
    detail('Säästöön', euro(c.saving, true)) +
    detail('Sijoituksiin', euro(c.invest, true)) +
    detail('Tuloista jäljellä', euro(c.remaining, true)) +
    detail('Tulevat kuukausimenot', euro(s.pending, true)) +
    detail('Muut varaukset', euro(s.reserved - s.pending, true)) +
    detail('Käytettävissä', euro(left, true)) +
    notes('Laskelma käyttää tämän kuukauden kirjauksia. Aiempi tilin saldo ja omien tilien väliset siirrot eivät sisälly siihen.') +
    button('income', 'Kirjaa tulo', 'primary full') +
    button('targets', 'Säästöt ja sijoitukset', 'surface full'));
}


function monthHero(s, daily, monthly) {
  const hasLimit = s.budget > 0;
  daily = daily && !s.ended && hasLimit;
  const showCash = !hasLimit && s.cash.income > 0;
  const amount = daily ? Math.max(0, s.todayLeft) : hasLimit ? s.free : showCash ? s.cash.remaining - s.reserved : s.spent;
  const warning = daily && s.todayLeft < 0
    ? `<span class="overLimit">Päiväraja ylittyi ${euro(-s.todayLeft, true)}</span>` : '';
  const title = daily ? 'Päivän budjettia jäljellä'
    : hasLimit ? (amount < 0 ? 'Kuluraja ylittynyt' : 'Kulurajasta jäljellä')
    : showCash ? (amount < 0 ? 'Alijäämä' : 'Käytettävissä') : 'Kuukauden menot';
  const subtitle = daily ? 'Tänään käytetty ' + euro(s.today) : showCash || hasLimit ? 'Menot ' + euro(s.spent) : 'Kulurajaa ei ole asetettu';
  const footer = monthly && daily ? `<span class="monthFoot">
    <span class="flex"><span>${s.free < 0 ? 'Kuluraja ylittynyt' : 'Kuukauden budjetista jäljellä'}</span>
    <b class="${s.free < 0 ? 'overLimit' : ''}">${euro(s.free)}</b></span>${monthMeter(s.spent, s.budget, s.reserved)}</span>`
    : `<span class="monthLabel">${hasLimit || s.ended ? 'Näytä budjetti' : 'Aseta kuluraja'} ${icon('ChevronRight', 18)}</span>`;
  return button(hasLimit || s.ended ? 'go:budgets' : 'plan', landscape() + `<span>
    <span class="monthLabel">${title} ${icon('Info', 17)}</span>
    <strong class="${Math.abs(amount) > 9999999 ? 'long' : ''}">${euro(amount, true)}</strong>
    ${warning}
    <small>${subtitle}</small>
    ${s.pending ? `<small>Tulevat kuukausimenot ${euro(s.pending)}</small>` : ''}</span>${footer}`, 'monthAmount');
}

function monthMeter(paid, limit, reserved = 0) {
  const used = Math.min(100, paid / limit * 100);
  const held = Math.min(100 - used, reserved / limit * 100);
  return `<span class="monthMeter" aria-hidden="true"><i style="width:${used}%"></i>${held ? `<i style="width:${held}%"></i>` : ''}</span>`;
}

function monthTotals(s) {
  const blocks = [
    ['income', 'Tulot', 'Banknote'], ['cost', 'Menot', 'Wallet'],
    ['saving', 'Säästöt', 'PiggyBank'], ['invest', 'Sijoitukset', 'ChartSpline']
  ];
  return `<section class="card moneyGrid">${blocks.map(([kind, name, ic]) =>
    button('kind:' + kind, `<i>${icon(ic)}</i><span><small>${name}</small><b>${euro(s.cash[kind])}</b></span>`, 'moneyItem')
  ).join('')}</section>`;
}

function recentCosts(s) {
  const latest = s.cost.slice().sort((a, b) => b.day - a.day || b.id - a.id).slice(0, 3);
  return `<section class="card recent">${head('Viimeisimmät menot', more('go:history', 'Näytä kaikki' + icon('ChevronRight', 16)))}
    ${latest.map(row).join('') || '<p class="empty">Ei menoja tässä kuussa.</p>'}</section>`;
}


const overviewNames = {
  hero: 'Budjettinäkymä', forecast: 'Ennuste', recent: 'Viimeisimmät menot',
  ring: 'Menot luokittain', totals: 'Tulot ja säästöt', week: 'Viikon arjen menot',
  daily: 'Päivän budjetti', monthly: 'Kuukauden kuluraja'
};
const overviewDefaults = () => ({
  order: ['hero', 'forecast', 'recent', 'ring', 'totals', 'week'], hidden: ['week']
});
const overviewKey = () => 'virta.fi.overview.' + (isDemo ? 'demo' : 'own') + '.v1';
const overviewSession = new Map();

function overviewLayout() {
  const key = overviewKey();
  if (overviewSession.has(key)) return overviewSession.get(key);
  let layout = overviewDefaults();
  try {
    const saved = JSON.parse(getSaved(key));
    if (Array.isArray(saved?.order) && Array.isArray(saved.hidden) &&
        saved.order.length === layout.order.length && layout.order.every(k => saved.order.includes(k)) &&
        saved.hidden.every(k => Object.hasOwn(overviewNames, k))) layout = saved;
  } catch {
    // Invalid view preferences cannot prevent access to the ledger.
  }
  overviewSession.set(key, layout);
  return layout;
}

function overviewEditor(focus = '', saved = true) {
  const { order, hidden } = overviewLayout();
  const top = activeModal === 'overview' ? dlg.scrollTop : 0;
  const toggle = key => button('overview:toggle:' + key, '<span></span>', 'overviewToggle',
    `role="switch" aria-label="${overviewNames[key]}" aria-checked="${!hidden.includes(key)}"`);
  const items = order.map((key, index) => {
    const move = up => button(`overview:move:${key}:${up ? -1 : 1}`, icon('ChevronDown', 21, up ? 'up' : ''), 'overviewArrow',
      `aria-label="Siirrä ${up ? 'ylemmäs' : 'alemmas'} – ${overviewNames[key]}" ${index === (up ? 0 : order.length - 1) ? 'disabled' : ''}`);
    const extra = key === 'hero' && !hidden.includes(key) ? ['daily', 'monthly'].map(part =>
      `<div class="overviewRow sub"><span>${overviewNames[part]}</span>${toggle(part)}</div>`).join('') : '';
    return `<div class="overviewRow"><b>${overviewNames[key]}</b>${move(true)}${move(false)}${toggle(key)}</div>${extra}`;
  }).join('');
  modal('overview', 'Muokkaa kotinäkymää',
    '<p class="muted">Valitse näkyvät tiedot ja vaihda järjestystä nuolilla.</p>' +
    (saved ? '' : '<p role="alert">Muutokset säilyvät vain tämän avauksen ajan.</p>') + items +
    rowTile('favorites', 'Shapes', 'Pikakirjauksen suosikit') +
    more('overview:defaults', 'Palauta oletusnäkymä') +
    '<div class="overviewDone">' + button('close', 'Valmis', 'primary full') + '</div>');
  dlg.scrollTop = top;
  if (focus) {
    const control = dlg.querySelector(`[data-do="${focus}"]:not(:disabled)`) ||
      dlg.querySelector(`[data-do="overview:toggle:${focus.split(':')[2]}"]`) ||
      dlg.querySelector('[data-do="overview:toggle:hero"]');
    control?.focus({ preventScroll: true });
    control?.scrollIntoView({ block: 'nearest' });
  }
}

function overviewAction(code) {
  const [, action, key, step] = code.split(':');
  if (action === 'custom') return overviewEditor();
  if (action === 'forecast') return overviewForecast(stats());
  if (action === 'categories') {
    const ring = $('.categoryRing');
    const expanded = ring.classList.toggle('expanded');
    ring.querySelector('.link').setAttribute('aria-expanded', expanded);
    $('.breakdown').scrollIntoView({ block: 'start' });
    return;
  }
  let layout = overviewLayout();
  if (action === 'defaults') {
    layout = overviewDefaults();
  } else if (action === 'toggle' && Object.hasOwn(overviewNames, key)) {
    const hidden = new Set(layout.hidden);
    if (hidden.has(key)) hidden.delete(key);
    else hidden.add(key);
    if (hidden.has('daily') && hidden.has('monthly')) {
      hidden.add('hero');
      hidden.delete('daily');
      hidden.delete('monthly');
    }
    layout.hidden = [...hidden];
  } else if (action === 'move' && layout.order.includes(key) && ['1', '-1'].includes(step)) {
    const order = layout.order, from = order.indexOf(key), to = from + Number(step);
    if (!order[to]) return;
    [order[from], order[to]] = [order[to], order[from]];
  } else return;
  overviewSession.set(overviewKey(), layout);
  const saved = putSaved(overviewKey(), JSON.stringify(layout));
  if (activeModal === 'overview') overviewEditor(code, saved);
  const grid = $('.overviewGrid');
  if (grid) grid.innerHTML = overviewContent(stats());
}

function overviewContent(s) {
  const { order, hidden } = overviewLayout();
  const show = key => !hidden.includes(key);
  const widgets = {
    hero: () => !show('monthly') && s.ended ? '' : monthHero(s, show('daily'), show('monthly')),
    forecast: () => monthForecast(s, true),
    recent: () => recentCosts(s),
    ring: () => donut(s, true),
    totals: () => monthTotals(s),
    week: () => monthWeek(s)
  };
  return order.filter(show).map(key => widgets[key]()).join('') ||
    `<section class="card">${head('Muokkaa kotinäkymää')}<p>Valitse tiedot, jotka haluat nähdä tässä.</p>
      ${more('overview:custom', 'Valitse näkyvät tiedot')}</section>`;
}

function monthHome(s) {
  return `<div class="overviewGrid">${overviewContent(s)}</div>
    ${more('overview:custom', icon('Settings', 18) + 'Muokkaa kotinäkymää')}`;
}

function monthBudget(s) {
  const tabs = [['summary', 'Tilanne'], ['limits', 'Rajat'], ['bills', 'Laskut'], ['savings', 'Säästöt']];
  const bar = '<div class="budgetTabs">' + seg(tabs, budgetTab, 'budgetTab') + '</div>';
  if (budgetTab === 'limits') return bar + limits(s);
  if (budgetTab === 'bills') return bar + billCard();
  if (budgetTab === 'savings') return bar + goalPage();
  const budget = s.budget ? budgetCard(s) +
    (!s.ended ? `<section class="card dayPlan">${head('Päivän budjetti', more('calc', 'Laskelma'))}
      ${detail('Päivän tavoite', euro(s.dayBase, true))}
      ${detail('Tänään käytetty', euro(s.today, true))}
      ${detail(s.todayLeft < 0 ? 'Yli päiväbudjetin' : 'Päivälle jäljellä', euro(Math.abs(s.todayLeft), true))}</section>` : '') : `<section class="card firstSteps">
    ${head('Kuukauden kuluraja')}
    <p>Voit seurata menojasi myös ilman kulurajaa.</p>
    ${button('plan', 'Aseta kuluraja', 'surface full')}
  </section>`;
  const c = s.cash;
  const cash = `<section class="card">${head('Kuukauden rahatilanne', more('cash', 'Erittely'))}
    ${detail('Tulot', euro(c.income))}${detail('Menot', euro(c.cost))}
    ${detail('Säästöt ja sijoitukset', euro(c.saving + c.invest))}
    ${detail('Varaukset', euro(s.reserved))}
    ${detail('Tuloista käytettävissä', euro(c.remaining - s.reserved, true))}
    ${notes('Tuloista jäljellä oleva summa voi poiketa asettamastasi kulurajasta.')}
    ${button('income', icon('Plus') + 'Kirjaa tulo', 'surface full')}</section>`;
  const goals = `<section class="card setupBills">
    ${rowTile('budgetTab:savings','PiggyBank','Säästöt ja sijoitukset','Tavoitteet ja kirjaukset')}
    ${!s.ended ? rowTile('go:goals','Target','Viikon kokeilu','Valitse luokka ja tavoite') : ''}
  </section>`;
  return bar + `<div class="grid"><div class="stack">${budget}${goals}</div>
    <div class="stack">${monthForecast(s)}${cash}</div></div>`;
}
