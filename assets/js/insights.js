'use strict';


function monthComparison(s) {
  const prior = parseDay(dstr(s.start - 1).slice(0, 8) + '01');
  const days = Math.min(todayDay - s.start + 1, s.duration, s.start - prior);
  const expenses = first => rows.filter(r => r.kind === 'cost' && r.day >= first && r.day < first + days);
  const current = expenses(s.start), previous = expenses(prior);
  const dates = first => days === 1 ? daystr(first) : '1.–' + daystr(first + days - 1);
  const total = (first, list) => {
    const amount = list.length ? `<b>${euro(sum(list))}</b>` : '<small>Ei kirjauksia</small>';
    return `<div><small>${dates(first)}</small>${amount}</div>`;
  };
  const amounts = `<div class="costCompare">${total(s.start, current)}${total(prior, previous)}</div>`;
  if (!current.length || !previous.length) {
    return { title: 'Kuukauden toteutuneet menot', details: head('Kirjatut menot') + amounts };
  }
  const change = diff => euro(Math.abs(diff)) + (diff > 0 ? ' enemmän' : ' vähemmän');
  const difference = sum(current) - sum(previous);
  const label = difference ? change(difference) : 'Sama summa';
  const changes = cats.map(c => {
    const now = sum(current.filter(r => r.cat === c.i));
    const before = sum(previous.filter(r => r.cat === c.i));
    return { name: c.name, now, before, diff: now - before };
  }).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  // An absent category can reflect missing records, not a change in habits.
  const comparable = changes.find(c => c.diff && c.now > 0 && c.before > 0);
  const title = (todayDay - s.start + 1 > days && days < s.duration ? dates(s.start) + ' ' : '') +
    label + ' kuin ' + dates(prior);
  return {
    title,
    category: comparable && { ...comparable, dates: dates(s.start), prior: dates(prior) },
    details: head('Kirjatut menot', badge(label)) + amounts +
      (comparable ? notes('Suurin muutos vertailukelpoisissa luokissa · ' +
        esc(comparable.name) + ' · ' + change(comparable.diff)) : '')
  };
}

function monthlySubscriptions(s) {
  const subscriptions = cats.find(c => c.name === 'Tilaukset');
  if (!subscriptions) return [];
  return s.cost.filter(r => r.cat === subscriptions.i);
}

function spendingNotes(s, comparison) {
  const items = [];
  function note(title, text, action = '') {
    items.push(`<div class="observation"><b>${esc(title)}</b><p>${esc(text)}</p>${action}</div>`);
  }
  const c = comparison.category;
  if (c) {
    const percent = Math.round(Math.abs(c.diff) * 100 / c.before);
    const difference = percent ? fi(percent) + ' %' : euro(Math.abs(c.diff));
    note(c.name + ' · ' + difference + (c.diff > 0 ? ' enemmän' : ' vähemmän'),
      c.dates + ' kirjattu ' + euro(c.now) + ' · ' + c.prior + ' kirjattu ' + euro(c.before));
  }
  const amount = sum(monthlySubscriptions(s));
  if (amount > 0) {
    note('Tilaukset · ' + euro(amount),
      'Jos summa pysyy samana, vuodessa kuluisi ' + euro(amount * 12) + '.',
      more('insight:subscriptions', 'Näytä tilaukset' + icon('ChevronRight', 16)));
  }
  if (s.budget && canForecast(s)) {
    const gap = s.budget - s.forecast;
    const difference = euro(Math.abs(gap)).replace('€', 'eurolla');
    const result = gap ? (gap < 0 ? 'Ylittäisit' : 'Alittaisit') + ' kulurajan ' + difference
      : 'Päätyisit täsmälleen kulurajaan';
    note(result, 'Nykyisellä tahdilla kuukauden menot olisivat ' + euro(s.forecast) +
      '. Kulurajasi on ' + euro(s.budget) + '.');
  }
  return items.length ? `<section class="card spendingNotes">${head('Huomiot')}${items.join('')}</section>` : '';
}

function monthOutlook(s) {
  if (s.ended) return head('Kuukauden rahatilanne') + detail('Menot', euro(s.spent)) +
    (s.cash.income ? detail('Tuloista jäljellä', euro(s.cash.remaining)) : '');
  if (!canForecast(s)) return notes('Ennuste edellyttää kirjattuja arkimenoja tämän kuun aiemmilta päiviltä.');
  const { income, saving, invest } = s.cash;
  const remaining = income - saving - invest - s.forecast;
  return `${head('Kuun lopussa', more('go:forecast', 'Näytä laskelma'))}
    <div class="costCompare">
      <div><small>Menoennuste</small><b>${euro(s.forecast)}</b></div>
      ${income > 0 ? `<div><small>Tuloista jäljellä</small><b class="${remaining < 0 ? 'neg' : ''}">${euro(remaining)}</b></div>` : ''}
    </div>`;
}

const dailyChoices = [200, 500, 1000];
let dailySaving = 500;

function yearlySaving(amount) {
  return `<b>${euro(amount)} vähemmän päivässä</b><span>${euro(amount * 365)} säästöä 365 päivässä</span>`;
}

function insightAction(code) {
  if (code === 'insight:subscriptions') return openDrill(monthlySubscriptions(stats()), 'Tilaukset');
  const amount = Number(code.split(':')[1]);
  if (!dailyChoices.includes(amount)) return;
  dailySaving = amount;
  for (const option of document.querySelectorAll('.savingExample button')) {
    const active = option.dataset.do === code;
    option.classList.toggle('on', active);
    option.setAttribute('aria-pressed', active);
  }
  $('.savingExample output').innerHTML = yearlySaving(amount);
}

function monthInsights(s, comparison = monthComparison(s)) {
  if (context !== 'month') return '';
  return `<section class="card insights">
    <div>${comparison.details}</div>
    <div>${monthOutlook(s)}</div>
    <div class="savingExample">
      <output aria-live="polite">${yearlySaving(dailySaving)}</output>
      <div role="group" aria-label="Päivittäinen säästö">
        ${seg(dailyChoices.map(amount => [amount, euro(amount)]), dailySaving, 'insight')}
      </div>
    </div>
  </section>`;
}


function monthWeek(s) {
  const end = Math.min(todayDay, s.start + s.duration - 1);
  const start = Math.max(s.start, end - 6);
  const values = Array.from({ length: end - start + 1 }, (_, i) =>
    sum(s.variable.filter(r => r.day === start + i)));
  const total = sum(values, v => v), peak = Math.max(1, ...values);
  const prior = sum(s.variable.filter(r => r.day >= start - 7 && r.day < start));
  const diff = total - prior;
  const change = diff ? euro(Math.abs(diff)) + (diff > 0 ? ' enemmän' : ' vähemmän') : 'Sama summa';
  const compare = start >= s.start + 7 && prior && total ? change + ' kuin edeltävällä viikolla' : '';
  const dates = start === end ? daystr(end) : Number(dstr(start).slice(-2)) + '.–' + daystr(end);
  const bars = values.map((value, i) => {
    const day = start + i;
    const label = daystr(day) + ' · ' + euro(value);
    return button('day:' + day, `<b>${euro(value)}</b><i style="height:${95 * value / peak}px"></i>
      <span>${Number(dstr(day).slice(-2))}.</span>`, value === peak ? 'peak' : '',
    `aria-label="${label}" title="${label}"`);
  }).join('');
  return `<section class="card monthWeek">${head('Arjen menot', badge(dates))}
    <strong class="chartAmount">${euro(total)}</strong>${compare ? `<p class="chartNote">${compare}</p>` : ''}
    <div class="dailyBars">${bars}</div><small>Ilman kiinteitä ja kertaluonteisia menoja.</small></section>`;
}

function monthlyBars(s) {
  // Keep the selected month visible even when browsing beyond the last three months.
  const last = Math.min(monthStart(todayDay), monthStart(s.start, 2));
  const data = [-2, -1, 0].map(offset => {
    const start = monthStart(last, offset), next = monthStart(start, 1);
    const total = sum(rows.filter(r => r.kind === 'cost' && r.day >= start && r.day < next));
    const partial = next > todayDay + 1;
    const dates = (todayDay === start ? '' : '1.–') + daystr(todayDay);
    return { start, total, name: monthLabel(start) + (partial ? ' · ' + dates : '') };
  });
  const max = Math.max(1, ...data.map(m => m.total));
  const months = data.map(m => button('month:' + monthKey(m.start),
    `<span class="flex"><span>${m.name}</span><b>${m.total ? euro(m.total) : 'Ei kirjauksia'}</b></span>
       ${monthMeter(m.total, max)}`, 'monthBar', s.start === m.start ? 'aria-current="true"' : '')
  ).join('');
  return `<section class="card monthlyBars">${head('Kuukausivertailu')}${months}</section>`;
}

function purchaseStats(s) {
  const count = s.cost.length;
  const largest = s.cost.reduce((max, r) => Math.max(max, r.eur), 0);
  return `<section class="card purchaseStats">${head('Ostokertoja')}
    ${detail('Kirjatut menot', count + ' kpl')}
    ${detail('Keskiostos', count ? euro(Math.round(s.spent / count), true) : '–')}
    ${detail('Suurin meno', count ? euro(largest) : '–')}</section>`;
}

function monthAnalysis(s) {
  const comparison = monthComparison(s);
  return `<div class="analysisGrid">
    <div class="stack">${donut(s, false, comparison.title)}${spendingNotes(s, comparison)}${monthlyBars(s)}</div>
    <div class="stack">${monthForecast(s)}${monthWeek(s)}${purchaseStats(s)}</div>
  </div>${monthInsights(s, comparison)}${compare(s)}`;
}
