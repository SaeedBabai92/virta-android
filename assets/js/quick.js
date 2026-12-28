function quickOpen(state = {}) {
  const amounts = {
      [state.cur ?? lastCurrency[context]]: state.raw ?? ''
    },
    payments = [['Käteinen', 'Banknote'], ['Kortti', 'CreditCard'], ['Tili', 'Landmark']];
  let cur = state.cur ?? lastCurrency[context],
    pay = state.pay ?? lastPay[context],
    busy = false,
    review = null;
  const key = (action, content, cls = '', attrs = '') => button(action, content, cls, attrs).replace(' data-do=', ' data-q=');
  const choice = (name, label, content) => key(name + ':' + label, content, '', 'aria-pressed="false"');
  const keypad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'extra', '0', 'back'];
  const initial = stats(),
    dailyLeft = initial.todayLeft;
  let origin = state.origin || null;
  const alternate = cur === 'EUR' ? origin?.cur ?? (fxForeign[context] === 'EUR' ? 'VND' : fxForeign[context]) : 'EUR';
  const actualInput = () => origin || {
    raw: amounts[cur],
    cur
  };
  const largeLimit = 10000; // sentteinä
  modal('quick', `Pikakirjaus <span class="q-when">${esc(plans[context].label)} · tänään</span>`, `
 <div class="q-sheet">
  <div class="q-top">
   <div class="q-area">
    <output class="q-amount" tabindex="-1" aria-label="Summa" aria-live="polite" aria-atomic="true"></output>
   </div>
   <div class="q-currencies" role="group" aria-label="Valuutta">
    ${key('fx', cur + icon('ChevronDown', 15), 'q-fx', 'aria-label="Valitse valuutta ja muokkaa kurssia" title="Valuutta ja muunnin"')}${choice('cur', alternate, alternate)}
   </div>
  </div>
  <div class="q-help">
   <span class="q-rate" aria-live="polite"></span>
   ${key('clear', 'Tyhjennä', 'q-clear', 'aria-label="Tyhjennä summa"')}
  </div>
  <button type="button" class="quickQuote" data-q="rates" hidden></button>
  <div class="q-pay" role="group" aria-label="Maksutapa">
   ${payments.map(([name, ic]) => choice('pay', name, icon(ic, 17) + name)).join('')}
  </div>
  <div class="q-pad" role="group" aria-label="Numeronäppäimistö">
   ${keypad.map(k => k === 'back' ? key(k, icon('Delete', 22), 'q-fn', 'aria-label="Poista viimeinen merkki"') : k === 'extra' ? key(k, '', 'q-fn') : key(k, k)).join('')}
  </div>
  <div class="q-bottom">
   <div class="q-select">
    <div class="q-instruction" id="qInstruction"><span></span><strong role="alert"></strong></div>
    <div class="q-cats" role="group" aria-labelledby="qInstruction">
     ${cats.map(c => key('cat:' + c.i, chip(c.i, 34) + esc(c.name) + (c.i === 4 ? icon('ChevronRight', 15, 'q-arrow') : ''))).join('')}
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
  ${key('expand', 'Lisätiedot ja muut tapahtumat' + icon('ChevronRight', 16), 'q-expand')}
 </div>`);
  const sheet = dlg.querySelector('.q-sheet'),
    find = s => sheet.querySelector(s);
  const output = find('.q-amount'),
    error = find('.q-instruction strong');
  const value = () => Number(amounts[cur].replace(',', '.'));
  const centsNow = () => fxCents(Number(fxClean(actualInput().raw || '0')), fxRateOf(actualInput().cur, pay));
  function message(text = '') {
    error.textContent = text;
    find('.q-instruction span').hidden = !!text;
    if (text) error.scrollIntoView({
      block: 'nearest'
    });
  }
  function updateImpact() {
    const cost = centsNow(),
      vn = cur !== 'EUR',
      rate = find('.q-rate');
    const fixed = review && find('#qFixed').checked;
    const rest = fixed ? Math.max(0, Math.floor((initial.free + initial.today - cost) / initial.left)) - initial.today : dailyLeft - cost;
    const exchange = vn ? '<strong class="fxEuro">≈ ' + euro(cost, true) + '</strong> <span class="sep">·</span> ' : '';
    const after = (rest < 0 ? 'Yli päivärajan ' : 'Tänään jäisi ') + euro(Math.abs(rest), true);
    rate.innerHTML = !value() ? vn ? fxPrompt(cur, quoteFor(cur, pay)) : (dailyLeft < 0 ? 'Yli päivärajan ' : 'Käytettävissä tänään ') + euro(Math.abs(dailyLeft), true) : cost < 1 ? 'Alle 0,01 €' : exchange + '<b class="' + (rest < 0 ? 'neg' : '') + '">' + after + '</b>';
    const info = find('.quickQuote'),
      sourceCode = actualInput().cur;
    info.hidden = sourceCode === 'EUR';
    if (!info.hidden) {
      const q = quoteFor(sourceCode, pay);
      info.innerHTML = icon(q.fxSource === 'Käteiskurssi' ? 'Banknote' : 'RefreshCw', 14) + '<span>' + (networkOff() ? 'Offline · ' : netError ? 'Haku epäonnistui · ' : '') + quoteLabel(q) + '</span>' + icon('ChevronRight', 14);
      info.classList.toggle('warn', q.fxSource === 'Frankfurter' && stale(q.fxDate));
    }
    if (review) find('.q-effect').textContent = fixed ? 'Pienentää koko jakson käyttövaraa. Ei vaikuta arjen keskiarvoon.' : 'Lasketaan tämän päivän arkimenoihin.';
  }
  find('#qFixed').addEventListener('change', updateImpact);
  function update() {
    const vn = fxDigits(cur) === 0,
      raw = amounts[cur],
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
    find('.q-instruction span').textContent = origin ? 'Kirjausvaluutta ' + origin.cur + ' · ' + fxFormat(fxDecimal(origin.raw), origin.cur) : centsNow() >= largeLimit ? 'Valitse luokka ja vahvista summa.' : 'Luokan valinta tallentaa arkiostoksen.';
    find('.q-review').hidden = true;
    find('.q-select').hidden = false;
    review = null;
    message();
  }
  function type(k) {
    if (review) update();
    const vn = fxDigits(cur) === 0,
      raw = amounts[cur];
    if (k === 'clear') amounts[cur] = '';else if (k === 'back') amounts[cur] = raw.slice(0, -1);else if (k === ',') {
      if (vn) return message('Syötä summa kokonaislukuna.');
      if (raw.includes(',')) return message('Käytä vain yhtä pilkkua.');
      amounts[cur] = (raw || '0') + ',';
    } else {
      const next = (raw + k).replace(/^0+(?=\d)/, '');
      const [whole, fraction] = next.split(',');
      if (whole.length > (vn ? 11 : 8)) return message('Summa on liian suuri. Pienennä sitä.');
      if (fraction?.length > fxDigits(cur)) return message('Käytä enintään ' + fxDigits(cur) + ' desimaalia.');
      amounts[cur] = next;
    }
    origin = null;
    update();
  }
  function save(cat) {
    if (error.textContent) return message(error.textContent);
    if (!value()) return message('Syötä ensin nollaa suurempi summa.');
    if (amounts[cur].endsWith(',')) return message('Syötä sentit tai poista pilkku.');
    if (!fxPossible(value(), cur) || !Number.isSafeInteger(centsNow()) || centsNow() > 9999999999) return message('Tarkista summa ja kurssi.');
    if (centsNow() < 1) return message('Summa pyöristyy alle senttiin.');
    if ((centsNow() >= largeLimit || cat === 4) && !review) {
      review = {
        cat,
        time: performance.now()
      };
      find('.q-review strong').textContent = centsNow() >= largeLimit ? 'Tarkista suuri summa' : 'Tarkista majoituskulu';
      find('#qFixed').checked = cat === 4;
      updateImpact();
      find('.q-select').hidden = true;
      find('.q-review p').textContent = [cats[cat].name, origin ? fxFormat(fxDecimal(origin.raw), origin.cur) + ' ≈ ' + output.textContent : output.textContent, pay].join(' · ');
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
  sheet.addEventListener('click', e => {
    const el = e.target.closest('[data-q]');
    if (!el || busy || !dlg.open || activeModal !== 'quick') return;
    const [action, v] = el.dataset.q.split(':');
    switch (action) {
      case 'rates':
      case 'fx':
        {
          const original = {
            cur,
            pay,
            raw: amounts[cur],
            origin
          };
          return currencySheet({
            source: 'quick',
            pay,
            ...actualInput(),
            onBack: () => quickOpen(original),
            onDone: next => quickOpen({
              ...next,
              pay
            })
          });
        }
      case 'cur':
        {
          const original = amounts[cur];
          if (origin) return quickOpen({
            ...origin,
            pay
          });
          if (original.endsWith(',')) return message('Syötä desimaalit tai poista pilkku.');
          if (!value()) return quickOpen({
            cur: v,
            pay
          });
          if (!Number.isSafeInteger(centsNow()) || centsNow() > 9999999999) return message('Tarkista summa ja kurssi.');
          const converted = v === 'EUR' ? centsNow() / 100 : fxToLocal(value(), fxRateOf(v, pay), v);
          if (!fxPossible(converted, v)) return message('Summa ei mahdu valittuun valuuttaan.');
          return quickOpen({
            cur: v,
            raw: fxLocal(converted.toFixed(fxDigits(v))),
            pay,
            origin: {
              cur,
              raw: original
            }
          });
        }
      case 'pay':
        if (origin && pay !== v) return quickOpen({
          ...origin,
          pay: v
        });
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
        if (review && (!e.detail || performance.now() - review.time > 320)) save(review.cat);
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
    if (e.repeat && (k === 'Enter' || k === ' ')) return e.preventDefault();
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
  quotesChanged = () => {
    if (origin && !review) {
      const n = cur === 'EUR' ? centsNow() / 100 : fxToLocal(fxDecimal(origin.raw), fxRateOf(cur, pay), cur);
      amounts[cur] = fxLocal(n.toFixed(fxDigits(cur)));
      update();
    } else updateImpact();
  };
  update();
  output.focus({
    preventScroll: true
  });
}
