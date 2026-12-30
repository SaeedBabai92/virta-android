let budgetTab = 'summary';

function navTo(k, tab = 'week') {
  if (k === 'budgets') budgetTab = 'summary';
  if (k === 'analysis' && page === 'home') mode = 'all';
  if (k === 'goals') goalPanel = tab;
  if (k !== 'history') archive = false;
  if (k === 'history' && page !== k) filters = {
    q: '',
    cat: 'any',
    kind: 'any'
  };
  page = k;
  close();
  render(true);
}

function perform(code) {
  const [act, v] = code.split(':'),
    s = stats(),
    i = Number(v);
  if (!isDemo && ['advance', 'previewWeek', 'restore', 'rollback', 'reset', 'resetOK'].includes(act)) return;
  switch (act) {
    case 'month':
      return selectMonth(v);
    case 'favorites':
      return favoriteSheet();
    case 'overview':
      return overviewAction(code);
    case 'bill':
      return billAction(code);
    case 'insight':
      return insightAction(code);
    case 'cash':
      return cashDetails(s);
    case 'targets':
      return navTo('goals', 'cash');
    case 'profile':
      if (!persistLedger()) return modal('storage', 'Kirjauksia on tallentamatta', notes(storeProblem) + button('export', 'Vie Exceliin', 'primary full') + button('close', 'Palaa omiin tietoihin', 'surface full'));
      isDemo = !isDemo;
      openLedger();
      navTo('home');
      return queueAnnualReport();
    case 'archive':
      archive = !archive;
      return render();
    case 'allCategories':
      mode = 'all';
      return navTo('analysis');
    case 'go':
      return navTo(v);
    case 'theme':
      setTheme(!dark);
      render();
      if (dlg.open) settings();
      return;
    case 'swap':
      localMoney = !localMoney;
      return render();
    case 'factor':
      return factSheet(s, i);
    case 'day':
      return openDrill(s.variable.filter(r => r.day === i), 'Arkimenot ' + daystr(i));
    case 'compareAll':
      return compareAll(s);
    case 'compareDrill':
      {
        const k = +code.split(':')[2],
          n = comparisonLength(s),
          start = s.through - (2 - i) * n;
        return openDrill(comparisonRows(s, i, k), cats[k].name + ' ' + periodCaption(start, n));
      }
    case 'goaltab':
      goalPanel = v;
      return render(true);
    case 'goTrial':
      return navTo('goals');
    case 'previewWeek':
      return modal('week', 'Kokeile viikkoa', `<p>Lisätään 16 kuvitteellista ostosta (25.–31.1.) ja siirrytään kuun viimeiseen päivään. Aiemmat kirjaukset säilyvät. Näet, miten viikon tavoite toteutui.</p>` + button('advance', 'Näytä tulos', 'primary full') + button('close', 'Peruuta', 'surface full'));
    case 'advance':
      updateDay();
      close();
      return navTo('goals');
    case 'rollback':
      return modal('rollback', 'Palataanko 25. päivään?', `<p>Palautetaan kokeilua edeltävä tilanne. Esimerkkiviikon ostokset ja sen aikana tekemäsi muutokset poistuvat.</p>` + button('restore', 'Palauta aiempi tilanne', 'primary full') + button('close', 'Peruuta', 'surface full'));
    case 'restore':
      undoWeek();
      close();
      return render(true);
    case 'category':
    case 'kind':
      archive = false;
      filters = {
        q: '',
        cat: act === 'category' ? String(i) : 'any',
        kind: act === 'category' ? 'cost' : v,
        variable: act === 'category' && page === 'analysis' && mode === 'variable'
      };
      page = 'history';
      close();
      return render(true);
    case 'budgetTab':
      budgetTab = v;
      return render(true);
    case 'settings':
      return settings();
    case 'period':
      return choosePeriod();
    case 'plan':
      return openPlan();
    case 'calc':
      return modal('calc', 'Päivän käyttövara', calculation(s) + button('plan', 'Muokkaa budjettia', 'surface full'));
    case 'why':
      return modal('why', 'Ennusteen laskenta', forecastInfo(s));
    case 'mode':
      mode = v;
      return render();
    case 'categoryList':
      return openDrill(mode === 'variable' ? s.variable : s.cost, mode === 'variable' ? 'Arkimenot' : 'Kaikki menot', true);
    case 'drillVar':
    case 'drillAll':
    case 'drill':
      return openDrill((act === 'drillVar' || act === 'drill' && mode === 'variable' ? s.variable : s.cost).filter(x => x.cat === i), cats[i].name);
    case 'clear':
      archive = false;
      filters = {
        q: '',
        cat: 'any',
        kind: 'any'
      };
      return render();
    case 'income':
      return start('income');
    case 'move':
      return start(v);
    case 'new':
      syncDay();
      return quickOpen();
    case 'edit':
      return start('cost', i);
    case 'fx':
      return currencySheet({
        onBack: activeModal === 'settings' ? settings : null
      });
    case 'fxEntry':
      {
        readDraft();
        const d = draft;
        return currencySheet({
          source: 'entry',
          cur: d.cur,
          raw: d.raw,
          pay: d.pay,
          rate: d.rate,
          onBack: entry,
          onDone: next => {
            if (next.cur !== d.cur || next.rate !== d.rate || fxDecimal(next.raw) !== fxDecimal(d.raw)) d.actual = '';
            Object.assign(d, next);
            entry();
          }
        });
      }
    case 'zeros':
      if ($('#raw').value.length <= 10) $('#raw').value += '000';
      conversion();
      return $('#raw').focus();
    case 'choose':
      draft.cat = i;
      document.querySelectorAll('.categories button').forEach((el, j) => {
        el.classList.toggle('selected', i === j);
        el.setAttribute('aria-pressed', j === i);
      });
      $('.formerr').textContent = '';
      return;
    case 'delete':
      {
        const r = rows.find(x => x.id === i);
        return modal('delete', 'Poistetaanko tapahtuma?', `<p>${esc(r.name)} · ${euro(r.eur, true)}</p>` + button('confirm:' + i, 'Poista tapahtuma', 'primary full red') + button('edit:' + i, 'Peruuta', 'surface full'));
      }
    case 'confirm':
      {
        const old = rows;
        rows = rows.filter(x => x.id !== i);
        close();
        render();
        return showToast('Tapahtuma poistettu', () => {
          rows = old;
          render();
        });
      }
    case 'zero':
      scenario = 0;
      $('#delta').value = 0;
      $('#result').innerHTML = scenarioView(s);
      return;
    case 'experiment':
      return habitForm(v === undefined ? undefined : i);
    case 'endTest':
      {
        const saved = challenge[context],
          ctx = context;
        delete challenge[context];
        render();
        return showToast('Kokeilu lopetettu', () => {
          challenge[ctx] = saved;
          render();
        });
      }
    case 'longGoal':
      return longGoalAction(v);
    case 'goalset':
      return modal('goals', 'Kuukauden tavoitteet', form('goalsForm', num('saving', 'Säästöön (€)', goal.saving / 100, '0.01', 0) + num('invest', 'Sijoituksiin (€)', goal.invest / 100, '0.01', 0)));
    case 'export':
      return exportModal();
    case 'annual':
      return annualModal();
    case 'sync':
      return syncAction(v);
    case 'xlsx':
      return download(v);
    case 'reset':
      return modal('reset', 'Palautetaanko esimerkit?', `<p>Kaikki tässä mallissa tekemäsi muutokset poistuvat.</p>` + button('resetOK', 'Palauta esimerkkitiedot', 'primary full') + button('close', 'Peruuta', 'surface full'));
    case 'resetOK':
      ledgerLocked = false;
      ledgerPrevious = getSaved(ledgerKey);
      storeProblem = '';
      seed();
      initializeMonths();
      context = 'month';
      mode = 'all';
      goalPanel = 'week';
      localMoney = false;
      navTo('home');
      return showToast('Esimerkkitiedot palautettu');
    case 'undo':
      if (latestUndo) latestUndo();
      latestUndo = null;
      notify.hidden = true;
      return;
    case 'dismiss':
      notify.hidden = true;
      return;
    case 'close':
      return close();
  }
}
document.addEventListener('click', e => {
  const item = e.target.closest('[data-do]');
  if (item) {
    e.preventDefault();
    perform(item.dataset.do);
    return;
  }
  if (e.target === dlg) {
    let box = dlg.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
  }
});
dlg.addEventListener('cancel', e => {
  e.preventDefault();
  close();
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'raw' || id === 'actual') conversion();
  if (id === 'trialAmount') showBaseline();
  if (id === 'search') {
    filters.q = e.target.value;
    $('#list').innerHTML = historyRows();
  }
  if (id === 'delta') {
    scenario = Number(e.target.value);
    $('#result').innerHTML = scenarioView(stats());
  }
  if (activeModal === 'plan') readLimits();
});
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'pay' && activeModal === 'entry') {
    changePayment(e.target.value);
    return;
  }
  if (id === 'kind') {
    readDraft();
    draft.kind = e.target.value;
    entry();
  }
  if (id === 'trialCat') {
    $('#trialAmount').value = Math.max(1, Math.floor(stats().limits[Number(e.target.value)] / stats().duration * 7 / 100));
    showBaseline();
  }
  if (id === 'filterCat' || id === 'filterKind') {
    filters[id === 'filterCat' ? 'cat' : 'kind'] = e.target.value;
    filters.variable = false;
    if (id === 'filterCat' && filters.cat !== 'any') filters.kind = $('#filterKind').value = 'cost';
    if (id === 'filterKind' && filters.kind !== 'cost') filters.cat = $('#filterCat').value = 'any';
    $('#list').innerHTML = historyRows();
  }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const p = plans[context];
  switch (e.target.id) {
    case 'billForm':
      return billSubmit();
    case 'entryForm':
      saveEntry();
      return;
    case 'planForm':
      p.budget = cents('budget');
      if (!$('#reserved').disabled) p.reserved = cents('reserved');
      rememberMonth(p.start);
      p.limits = cats.map(c => cents('lim' + c.i));
      break;
    case 'longGoalForm':
      if (!saveLongGoal()) return;
      break;
    case 'goalsForm':
      goal = {
        ...goal,
        saving: cents('saving'),
        invest: cents('invest')
      };
      break;
    case 'testForm':
      {
        const cat = Number($('#trialCat').value);
        challenge[context] = {
          cat,
          start: weekStart(),
          amount: cents('trialAmount'),
          avg: catData(stats())[cat].avg
        };
        page = 'goals';
        goalPanel = 'week';
        window.scrollTo(0, 0);
        break;
      }
  }
  close();
  render();
  showToast(storeProblem || 'Muutokset tallennettu');
});
startLocal();
