// Learn from the active ledger only. Automatic bills are always fixed entries.
function quickRepeats(day) {
  const groups = new Map();
  for (const row of rows) {
    const { name, amount, cur, cat, pay } = row;
    if (row.kind !== 'cost' || row.fixed || row.day > day || (!isDemo && row.demo) ||
        typeof name !== 'string' || !name.trim() || !cats[cat]) continue;
    const key = JSON.stringify([name, amount, cur, cat, pay]);
    const item = groups.get(key) || { name, amount, cur, cat, pay, count: 0, last: 0 };
    item.count++;
    item.last = Math.max(item.last, row.id);
    groups.set(key, item);
  }
  return [...groups.values()].filter(item => item.count >= 2)
    .sort((a, b) => b.count - a.count || b.last - a.last).slice(0, 2);
}

function quickBudget(month, cost, day) {
  if (!month.budget) return 'Kulurajaa ei ole asetettu';
  const after = month.free - cost;
  const remaining = cents => cents < 0 ? '<em>ylitys ' + euro(-cents) + '</em>' : euro(cents);
  const line = (label, now, next, unit = '') =>
    `<div><span>${label}</span> <b>${remaining(now)}${cost ? ' → ' + remaining(next) : ''}${unit}</b></div>`;
  const monthLine = line('Kuukaudelle', month.free, after);
  if (!month.left) return monthLine;
  const average = cents => Math.max(0, Math.round(cents / month.left));
  const last = month.start + month.duration - 1;
  return monthLine + line(day === last ? daystr(day) : range(day, last), average(month.free), average(after), '/pv');
}

function quickOpen(state = {}) {
  const cur = state.cur ?? 'EUR';
  const payments = [['Kortti', 'CreditCard'], ['Käteinen', 'Banknote'], ['Tili', 'Landmark']];
  let name = state.name ?? '',
    raw = state.raw ?? '',
    pay = state.pay ?? lastPay.month,
    busy = false,
    review = null;
  const key = (action, content, cls = '', attrs = '') => button(action, content, cls, attrs).replace(' data-do=', ' data-q=');
  const choice = (name, label, content) => key(name + ':' + label, content, '', 'aria-pressed="false"');
  const keypad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'extra', '0', 'back'];
  const day = defaultEntryDay(),
    repeats = quickRepeats(day),
    initial = stats(),
    dailyLeft = initial.todayLeft;
  const alternate = cur === 'EUR' ? fxForeign.month : 'EUR';
  const actualInput = () => ({ raw, cur, name });
  function categoryButtons(expanded = false) {
    const visible = expanded ? [...cats.slice(builtInCount).reverse(), ...standardCategories]
      : quickCategories().map(i => cats[i]);
    const more = expanded ? ''
      : key('allCats', icon('Shapes', 22) + 'Kaikki luokat', 'q-new');
    return visible.map(c =>
      key('cat:' + c.i, icon(c.ic, 23) + esc(c.name) + (c.i === 4 ? icon('ChevronRight', 15, 'q-arrow') : ''),
        'q-category', 'style="--category:' + c.color + '"')
    ).join('') + more;
  }
  modal('quick', 'Pikakirjaus', `
 <div class="q-sheet">
  <div class="q-top">
   <div class="q-area">
    <span class="q-when">${day === todayDay ? monthLabel() + ' · tänään' : dateFI(dstr(day), true)}</span>
    <output class="q-amount" tabindex="-1" aria-label="Summa" aria-live="polite" aria-atomic="true"></output>
   </div>
   ${key('clear', icon('RotateCcw', 18), 'q-clear', 'aria-label="Tyhjennä summa"')}
   <div class="q-currencies" role="group" aria-label="Valuutta">
    ${key('fx', cur + icon('ChevronDown', 15), 'q-fx', 'aria-label="Vaihda valuuttaa, nyt ' + cur + '"')}
    ${alternate !== cur ? choice('cur', alternate, alternate) : ''}
   </div>
  </div>
  <div class="q-help">
   <span class="q-rate" aria-live="polite"></span>
  </div>
  <div class="q-budget" role="group" aria-label="Jäljellä nyt ja oston jälkeen" aria-live="polite"></div>
  <button type="button" class="quickQuote" data-q="rates" hidden></button>
  <div class="q-pay" role="group" aria-label="Maksutapa">
   ${payments.map(([name, ic]) => choice('pay', name, icon(ic, 17) + name)).join('')}
   ${key('expand', 'Lisätiedot' + icon('ChevronRight', 15), 'q-expand')}
  </div>
  <div class="q-names">
   ${key('label', icon('Pencil', 17) + '<span></span>', 'q-label')}
   ${key('addOwn', icon('Plus', 16) + 'Oma luokka', 'q-addOwn')}
  </div>
  <div class="q-pad" role="group" aria-label="Numeronäppäimistö">
   ${keypad.map(k => k === 'back' ? key(k, icon('Delete', 22), 'q-fn', 'aria-label="Poista viimeinen merkki"') : k === 'extra' ? key(k, '', 'q-fn') : key(k, k)).join('')}
  </div>
  <div class="q-bottom">
   <div class="q-select">
    <div class="q-instruction" id="qInstruction"><span></span><strong role="alert"></strong>
     <div class="q-repeats" hidden>
      ${repeats.map(({ name, amount, cur, cat, pay }, i) => {
        const price = fxFormat(amount, cur);
        const label = ['Toista', name, price, cats[cat].name, pay].join(', ');
        return key('repeat:' + i, icon('RefreshCw', 14) + '<span>' + esc(name) + '</span> ' + price,
          '', 'aria-label="' + esc(label) + '"');
      }).join('')}
     </div>
    </div>
    <div class="q-back" hidden>${key('fewerCats', 'Takaisin', 'link')}${key('favorites', 'Suosikit', 'link')}${key('newCat', icon('Plus', 16) + 'Oma luokka', 'link')}</div>
    <div class="q-cats" role="group" aria-label="Menoluokat" aria-describedby="qInstruction">
     ${categoryButtons()}
    </div>
   </div>
   <div class="q-create" hidden>
    <label class="field">Uuden luokan nimi
      <input id="qCatName" maxlength="${categoryNameLength}" autocomplete="off" placeholder="Esim. Lemmikit" aria-describedby="qCatError">
    </label>
    <p id="qCatError" role="alert"></p>
    <div>
     ${key('cancelCat', 'Peruuta', 'surface')}
     ${key('addCat', 'Lisää luokka', 'primary')}
    </div>
   </div>
   <div class="q-review" hidden>
    <strong>Tarkista suuri summa</strong>
    <p></p>
    <label class="q-once"><input type="checkbox" id="qFixed">Kiinteä tai kertaluonteinen meno</label>
    <small class="q-effect"></small>
    <div>
     ${key('edit', 'Muokkaa', 'surface')}
     ${key('save', 'Tallenna kulu', 'primary')}
    </div>
   </div>
  </div>
 </div>`);
  const header = dlg.querySelector('.modalhead');
  header.querySelector('h2').insertAdjacentHTML('afterend',
    `<select id="qKind" aria-label="Tapahtuma">${options(Object.entries(types), 'cost')}</select>`);
  header.querySelector('#qKind').addEventListener('change', e => {
    quickExpand({ ...actualInput(), pay: 'Tili', kind: e.target.value });
  });
  const sheet = dlg.querySelector('.q-sheet'),
    find = s => sheet.querySelector(s);
  const output = find('.q-amount'),
    create = find('.q-create'),
    categoryInput = find('#qCatName'),
    error = find('.q-instruction strong');
  function updateName() {
    const trigger = find('.q-label');
    trigger.querySelector('span').textContent = name || 'Nimi tai emoji';
    trigger.classList.toggle('hasName', Boolean(name));
    trigger.setAttribute('aria-label', name ? 'Muokkaa nimeä ja emojia, ' + name : 'Lisää nimi tai emoji');
  }
  updateName();
  function toggleCategories(expanded) {
    find('.q-pad').hidden = expanded;
    find('.q-addOwn').hidden = expanded;
    find('.q-back').hidden = !expanded;
    find('.q-cats').innerHTML = categoryButtons(expanded);
    message(error.textContent);
    dlg.scrollTop = 0;
  }
  function toggleEditor(open) {
    create.hidden = !open;
    find('.q-select').hidden = open;
    find('#qCatError').textContent = '';
    if (open) categoryInput.focus();
    else categoryInput.value = '';
  }
  function addCategory() {
    const name = categoryInput.value.normalize().trim().replace(/ +/g, ' ');
    const names = [...customNames, name];
    const issue = categoryNameError(names);
    if (issue) {
      find('#qCatError').textContent = issue;
      categoryInput.focus();
      return;
    }
    resetCategories(names);
    plans.month.limits.push(0);
    plans.trip.limits.push(0);
    render();
    toggleEditor(false);
    toggleCategories(true);
    find('.q-cats button').focus();
  }
  const value = () => Number(fxClean(raw));
  const centsNow = () => fxCents(value(), fxRateOf(cur, pay));
  function message(text = '') {
    error.textContent = text;
    const suggest = repeats.length && !text && !name && !raw && cur === 'EUR' && !find('.q-pad').hidden;
    find('.q-repeats').hidden = !suggest;
    find('.q-instruction span').hidden = !!text || !!suggest;
    if (text) error.scrollIntoView({
      block: 'nearest'
    });
  }
  function updateImpact() {
    const cost = centsNow(),
      vn = cur !== 'EUR',
      rate = find('.q-rate');
    const fixed = review && find('#qFixed').checked;
    const showLimit = initial.budget > 0 && initial.left > 0;
    const impact = [];
    if (value() && cost < 1) impact.push('Alle 0,01 €');
    else {
      if (vn) impact.push(value() ? '<strong class="fxEuro">≈ ' + euro(cost, true) + '</strong>' : fxPrompt(cur, quoteFor(cur, pay)));
      if (showLimit && (!vn || value())) {
        const rest = fixed ? Math.max(0, Math.floor((initial.free + initial.today - cost) / initial.left)) - initial.today : dailyLeft - cost;
        const label = rest < 0 ? 'Yli päivärajan ' : value() ? 'Tänään jäisi ' : 'Käytettävissä tänään ';
        impact.push('<b class="' + (rest < 0 ? 'neg' : '') + '">' + label + euro(Math.abs(rest), true) + '</b>');
      }
    }
    rate.innerHTML = impact.join(' <span class="sep">·</span> ');
    find('.q-budget').innerHTML = quickBudget(initial, cost, day);
    const info = find('.quickQuote');
    info.hidden = cur === 'EUR';
    if (!info.hidden) {
      const q = quoteFor(cur, pay);
      info.innerHTML = icon(q.fxSource === 'Käteiskurssi' ? 'Banknote' : 'RefreshCw', 14) + '<span>' + (networkOff() ? 'Offline · ' : netError ? 'Haku epäonnistui · ' : '') + quoteLabel(q) + '</span>' + icon('ChevronRight', 14);
      info.classList.toggle('warn', q.fxSource === 'Frankfurter' && stale(q.fxDate));
    }
    if (review) find('.q-effect').textContent = fixed ? 'Ei vaikuta arjen keskiarvoon.' : 'Lasketaan arkimenoihin.';
  }
  find('#qFixed').addEventListener('change', updateImpact);
  function update() {
    const vn = fxDigits(cur) === 0,
      [whole, fraction] = raw.split(',');
    const digits = fi(whole) + (fraction === undefined ? '' : ',' + fraction);
    output.textContent = digits + '\u00a0' + fxUnit(cur);
    output.style.setProperty('--q-length', output.textContent.length);
    review = null;
    updateImpact();
    const extra = find('[data-q="extra"]');
    extra.textContent = vn ? '000' : ',';
    extra.setAttribute('aria-label', vn ? 'Lisää kolme nollaa' : 'Desimaalipilkku');
    sheet.querySelectorAll('[aria-pressed]').forEach(el => {
      el.setAttribute('aria-pressed', el.dataset.q === 'cur:' + cur || el.dataset.q === 'pay:' + pay);
    });
    find('.q-instruction span').textContent = centsNow() >= largeExpense ? 'Valitse luokka ja vahvista summa.' : 'Tallenna valitsemalla luokka';
    find('.q-review').hidden = true;
    find('.q-select').hidden = !create.hidden;
    review = null;
    find('.q-addOwn').hidden = find('.q-pad').hidden;
    message();
  }
  function type(k) {
    if (review) update();
    const vn = fxDigits(cur) === 0;
    if (k === 'clear') raw = '';
    else if (k === 'back') raw = raw.slice(0, -1);
    else if (k === ',') {
      if (vn) return message('Syötä summa kokonaislukuna.');
      if (raw.includes(',')) return message('Käytä vain yhtä pilkkua.');
      raw = (raw || '0') + ',';
    } else {
      const next = (raw + k).replace(/^0+(?=\d)/, '');
      const [whole, fraction] = next.split(',');
      if (whole.length > (vn ? 11 : 8)) return message('Summa on liian suuri. Pienennä sitä.');
      if (fraction?.length > fxDigits(cur)) return message('Käytä enintään ' + fxDigits(cur) + ' desimaalia.');
      raw = next;
    }
    update();
  }
  function save(cat, repeat = false) {
    if (error.textContent) return message(error.textContent);
    if (!value()) return message('Syötä ensin nollaa suurempi summa.');
    if (raw.endsWith(',')) return message('Syötä sentit tai poista pilkku.');
    if (!Number.isFinite(fxDecimal(raw, fxDigits(cur)))) return message('Tarkista valitun valuutan desimaalit.');
    if (!fxPossible(value(), cur) || !Number.isSafeInteger(centsNow()) || centsNow() > 9999999999) return message('Tarkista summa ja kurssi.');
    if (centsNow() < 1) return message('Summa pyöristyy alle senttiin.');
    if ((repeat || centsNow() >= largeExpense || cat === 4) && !review) {
      review = {
        cat,
        quickRepeat: repeat && centsNow() < largeExpense && cat !== 4,
        time: performance.now()
      };
      find('.q-review strong').textContent = centsNow() >= largeExpense ? 'Tarkista suuri summa'
        : cat === 4 ? 'Tarkista majoituskulu' : 'Toista ostos';
      find('#qFixed').checked = cat === 4;
      find('#qFixed').disabled = cat === 4;
      updateImpact();
      if (find('.q-pad').hidden) toggleCategories(false);
      find('.q-select').hidden = true;
      find('.q-review p').textContent = [cats[cat].name, output.textContent, pay].join(' · ');
      find('.q-addOwn').hidden = true;
      find('.q-review').hidden = false;
      find('[data-q="edit"]').focus();
      return;
    }
    busy = true;
    commitQuick({
      ...actualInput(),
      pay,
      cat,
      fixed: !!review && find('#qFixed').checked
    });
  }
  function chooseCurrency(input = '') {
    pickCurrency(cur, code => quickOpen({ cur: code, pay, raw, name }), () => quickOpen({ cur, pay, raw, name }), input);
  }
  sheet.addEventListener('click', e => {
    const el = e.target.closest('[data-q]');
    if (!el || busy || !dlg.open || activeModal !== 'quick') return;
    const [action, v] = el.dataset.q.split(':');
    switch (action) {
      case 'repeat': {
        const { name, amount, cur, cat, pay } = repeats[v];
        return quickOpen({ name, raw: fxLocal(amount), cur, pay, repeatCat: cat });
      }
      case 'label':
        return chooseLabel(name, value => {
          name = value;
          updateName();
          message(error.textContent);
        });
      case 'addOwn':
        toggleCategories(true);
        return toggleEditor(true);
      case 'allCats':
        return toggleCategories(true);
      case 'fewerCats':
        return toggleCategories(false);
      case 'newCat':
        return toggleEditor(true);
      case 'favorites':
        return favoriteSheet(() => quickOpen({ cur, pay, raw, name }));
      case 'cancelCat':
        toggleEditor(false);
        return find('.q-back [data-q="newCat"]').focus();
      case 'addCat':
        return addCategory();
      case 'fx':
        return chooseCurrency();
      case 'rates':
        {
          return currencySheet({
            source: 'quick',
            pay,
            ...actualInput(),
            onBack: () => quickOpen({ cur, pay, raw, name }),
            onDone: next => quickOpen({
              ...next,
              name,
              pay
            })
          });
        }
      case 'cur':
        return quickOpen({ cur: v, pay, raw, name });
      case 'pay':
        pay = v;
        return update();
      case 'expand':
        busy = true;
        return quickExpand({
          ...actualInput(),
          pay,
          cat: review?.cat ?? null,
          fixed: !!review && find('#qFixed').checked
        });
      case 'cat':
        if (!review) save(Number(v));
        return;
      case 'save':
        if (review && (review.quickRepeat || !e.detail || performance.now() - review.time > 320)) save(review.cat);
        return;
      case 'edit':
        update();
        output.focus({
          preventScroll: true
        });
        return;
      case 'extra':
        return type(fxDigits(cur) === 0 ? '000' : ',');
      default:
        type(action);
    }
  });
  function handleKey(e) {
    if (activeModal !== 'quick' || !dlg.open || !sheet.isConnected || busy || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    const k = e.key;
    if (e.target === categoryInput) {
      if (k === 'Enter' && !e.repeat) {
        e.preventDefault();
        addCategory();
      }
      return;
    }
    if (e.repeat && (k === 'Enter' || k === ' ')) return e.preventDefault();
    if (/^[a-z]$/i.test(k)) {
      e.preventDefault();
      return chooseCurrency(k);
    }
    const action = /^\d$/.test(k) ? k : k === 'Backspace' ? 'back' : k === 'Delete' ? 'clear' : k === ',' || k === '.' ? ',' : null;
    if (!action) return;
    e.preventDefault();
    if (e.repeat && action !== 'back') return;
    type(action);
    output.focus({
      preventScroll: true
    });
  }
  sheet.addEventListener('keydown', handleKey);
  quotesChanged = updateImpact;
  update();
  if (state.repeatCat != null) return save(state.repeatCat, true);
  output.focus({
    preventScroll: true
  });
}
