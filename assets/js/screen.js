const weekRows = () => rows.filter(r => r.kind === 'cost' && !r.fixed && (context === 'month' || r.trip));

function baseline(s, cat) {
  const prev = weekRows().filter(r => r.day >= weekStart() - 7 && r.day < weekStart());
  return prev.length ? sum(prev.filter(r => r.cat === cat)) : null;
}

function habitForm(cat) {
  const current = challenge[context],
    s = stats(),
    id = current?.cat ?? cat ?? habitTarget(s)?.i ?? 0;
  modal('experiment', 'Viikon kokeilu', form('testForm', `<p>Valitse yksi arjen kululuokka ja sille sopiva tavoite ajalle ${range(weekStart(), weekStart() + 6)}</p>
 <label class="field">Menoluokka<select id="trialCat">${options(cats.map(c => [c.i, c.name]), id)}</select></label>
 <div id="baseline"></div>${num('trialAmount', 'Seitsemän päivän tavoite (€)', current ? current.amount / 100 : Math.max(1, Math.floor(s.limits[id] / s.duration * 7 / 100)), '0.01', .01)}
 <div id="changeExample"></div>`, current ? 'Päivitä kokeilu' : 'Aloita kokeilu'));
  showBaseline();
}

function showBaseline() {
  const s = stats(),
    cat = Number($('#trialCat').value),
    old = baseline(s, cat),
    amount = cents('trialAmount'),
    d = old - amount;
  $('#baseline').innerHTML = old === null ? notes('Edelliseltä viikolta ei ole vielä kirjauksia.') : notes(`Edellisten seitsemän päivän arkimenot tässä luokassa olivat ${euro(old)}. Yhden päivän keskiarvo oli ${euro(Math.round(old / 7), true)}.`);
  $('#changeExample').innerHTML = notes(`Tavoite vastaa ${euro(Math.round(amount / 7), true)} päivässä.` + (old && d ? ' Se on ' + euro(Math.abs(d)) + (d > 0 ? ' vähemmän' : ' enemmän') + ' viikossa.' : ''));
}

function experiment(s) {
  const ch = challenge[context];
  if (!ch) return `<section class="card test">${head('Viikon kokeilu', icon('Flag'))}<p>Valitse yksi tapa, johon haluat vaikuttaa. Kokeile esimerkiksi, miltä ruokailuun varattu 6 € päivässä tuntuisi.</p>${button('experiment', 'Valitse viikkotavoite', 'primary')}</section>`;
  const amount = sum(weekRows().filter(r => r.cat === ch.cat && r.day >= weekStart() && r.day < weekStart() + 7)),
    left = ch.amount - amount,
    before = baseline(s, ch.cat),
    difference = amount - before;
  return `<section class="card test">${head('Viikon kokeilu', badge(simulated ? 'Esimerkkitulos' : todayDay > weekStart() + 6 ? 'Päättynyt' : 'Päivä ' + (todayDay - weekStart() + 1) + '/7'))}<h3>${cats[ch.cat].name} · ${range(weekStart(), weekStart() + 6)}</h3>
 ${detail('Käytetty', euro(amount, true) + ' / ' + euro(ch.amount))}
 <div class="gauge"><i style="width:${Math.min(100, pct(amount, ch.amount))}%;background:var(--curve)"></i></div>
 ${detail(left >= 0 ? 'Kokeilussa jäljellä' : 'Tavoite ylittynyt', euro(Math.abs(left), true))}${detail('Edellinen viikko', before === null ? 'Ei kirjauksia' : euro(before, true))}
 ${simulated || todayDay > weekStart() + 6 ? `<p>${before === null ? '' : difference ? 'Viikon menot olivat ' + euro(Math.abs(difference)) + (difference > 0 ? ' suuremmat' : ' pienemmät') + ' kuin edellisellä viikolla.' : 'Viikon menot olivat samat kuin edellisellä viikolla.'} ${left >= 0 ? 'Pysyit tavoitteessa.' : 'Haluaisitko muuttaa tavoitetta?'}</p>` : `<p class="note">Mukana ovat valitun luokan arkiostokset kokeilun ajalta.</p>`}
 ${isDemo ? button(simulated ? 'rollback' : 'previewWeek', simulated ? 'Palaa lähtöpäivään' : 'Näytä esimerkkiviikko', 'primary full') : ''}
 <div class="flex trialBtns">${more('experiment', 'Muuta tavoitetta')}${button('endTest', 'Lopeta kokeilu', 'link danger')}</div></section>`;
}

function trialPage(s) {
  return `<div class="grid"><div class="stack">${experiment(s)}${simulated ? weeklyCheck(s) : compare(s)}</div><div class="stack">${simulated ? `<section class="card">${head('Kokeiluviikon arkimenot')}${detail('Yhteensä', euro(sum(s.variable.filter(r => r.day >= 25))))}${s.variable.filter(r => r.day >= 25).sort((a, b) => b.day - a.day || b.id - a.id).map(row).join('')}</section>` : focusCard(s)}</div></div>`;
}

function contents(s) {
  const top = `<div class="grid top">${hero(s)}${miniForecast(s)}${projection(s)}</div>`;
  const second = `<div class="grid mid">${donut(s)}${focusCard(s)}</div>`;
  if (page === 'home') return top + (!isDemo && !s.ended && !s.upcoming && !s.cost.length ? '<section class="card intro">' + rowTile('plan', 'Wallet', s.label + ' · ' + euro(s.budget), s.period + ' · Muokkaa budjettia') + button('new', icon('Plus', 20) + 'Lisää ensimmäinen kulu', 'primary full') + '</section>' : second + recent());
  if (page === 'analysis') return `<div class="grid">${weekReport(s)}${weeklyCheck(s)}</div><div class="grid">${donut(s)}${compare(s)}</div>${recent()}`;
  if (page === 'history') return historyPage();
  if (page === 'forecast' && !canForecast(s)) return '<section class="card">' + head('Ennuste') + notes('Ennuste näkyy, kun aiemmilta päiviltä on arkimenoja.') + button('go:home', 'Palaa kotiin', 'surface full') + '</section>';
  if (page === 'forecast') return `<div class="grid wide">${projection(s, true)}${simulator(s)}</div><div class="grid">${forecastRows(s)}<section class="card">${head('Miten arvio lasketaan?')}${forecastInfo(s)}</section></div>`;
  if (page === 'budgets') return `<div class="grid wide"><div class="stack">${budgetCard(s)}${limits(s)}</div><div class="stack">${projection(s)}<section class="card">${head('Käyttövaran laskenta')}${calculation(s)}</section></div></div>`;
  if (page === 'goals') return `<div class="tabrow">${seg([['week', 'Viikkokokeilu'], ['cash', 'Säästöt ja sijoitukset']], goalPanel, 'goaltab')}</div>` + (goalPanel === 'week' ? trialPage(s) : goalPage());
}

function render(top = false) {
  persistLedger();
  const savedPos = top ? 0 : window.scrollY,
    s = stats();
  scenario = Math.max(-Math.floor(s.avg / 100), scenario);
  document.title = `Virta · ${pageNames[page]}`;
  const nav = k => {
    const a = page === k || page === 'forecast' && k === 'budgets';
    return button('go:' + k, icon(navIcons[k]) + '<span>' + pageNames[k] + '</span>', 'navitem' + (a ? ' active' : ''), 'title="' + pageNames[k] + '" ' + (a ? 'aria-current="page"' : ''));
  };
  const isMoney = page === 'goals' && goalPanel === 'cash';
  const tool = (a, ic, t) => button(a, icon(ic) + '<span>' + t + '</span>', 'navitem', 'title="' + t + '"');
  const title = page === 'home' ? timeNow() : backTitle();
  const sel = isMoney ? `<span class="monthFix">${icon('CalendarDays', 18)} ${plans.month.label} ${dstr(todayDay).slice(0, 4)}</span>` : periodBtn();
  root.innerHTML = `<aside>${logo()}<nav aria-label="Päävalikko">${screens.map(nav).join('')}</nav><div class="utilities">${nav('history')}${tool('export', 'FileSpreadsheet', 'Vie Exceliin')}${tool('settings', 'Settings', 'Asetukset')}</div>
 <div class="asideBottom"><span class="avatar">${icon('Shapes', 20)}</span><div><b>Virta</b><small>${isDemo ? 'Esimerkkitiedot' : 'Omat tiedot'}</small></div>${ib('profile', 'Shapes', 'Vaihda näkymää', 'mini', 18)}</div></aside>
 <main><div class="mobilehead">${logo()}${isDemo ? button('profile', 'Demo', 'demoTag', 'aria-label="Palaa omiin tietoihin"') : ''}${sel}${ib('settings', 'Settings', 'Asetukset')}</div>
 <header><div><h1>${title}</h1><p>${isMoney ? 'Kaikki tilit · ' + plans.month.label : s.period + '  ·  ' + periodProgress(s)}</p></div>
 <div class="actions">${themeBtn()}${sel}${primary()}</div></header>
 ${simulated ? `<div class="demoBar"><span>${icon('CalendarDays', 18)} Kokeilu · ei tallennu</span>${more('rollback', 'Palaa alkuun')}</div>` : ''}
 <div id="storageNote" role="status" ${storeProblem ? '' : 'hidden'}>${storeProblem}</div>
 <div class="stack mainbody${top ? ' newpage' : ''}">${contents(s)}</div>
 <footer>${icon('Info', 15)} Virta · ${isDemo ? 'Esimerkkitiedot · ' : ''}${dateFI(dstr(todayDay), true)}. ${simulated ? 'Esimerkkiviikon muutokset ovat tilapäisiä.' : storedText()}</footer>
 </main>
 <nav class="phoneNav" aria-label="Puhelinvalikko">${nav('home')}${nav('analysis')}${ib('new', 'Plus', 'Lisää kulu', 'plus', 27)}${nav('budgets')}${nav('goals')}</nav>`;
  window.scrollTo(0, savedPos);
}
