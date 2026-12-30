'use strict';

let bills = [];

// Clamp a short month without changing the chosen day of later months.
function billDue(reference, day, offset = 0) {
  const date = new Date(epoch + reference * msDay);
  date.setUTCMonth(date.getUTCMonth() + offset + 1, 0);
  date.setUTCDate(Math.min(day, date.getUTCDate()));
  return (date.getTime() - epoch) / msDay;
}

// Keep the next occurrence independently from editable and removable transactions.
function applyBills() {
  for (const bill of bills) {
    const { name, cat, eur } = bill;
    while (bill.next <= todayDay) {
      rows.push({
        id: ++nextId,
        name, cat, eur,
        day: bill.next,
        amount: eur / 100,
        cur: 'EUR',
        rate: 1,
        confirmed: true,
        demo: false,
        pay: 'Tili',
        kind: 'cost',
        fixed: true,
        trip: false
      });
      bill.next = billDue(bill.next, bill.day, 1);
    }
  }
}

function pendingBills() {
  const nextMonth = monthStart(todayDay, 1);
  return sum(bills.filter(b => b.next > todayDay && b.next < nextMonth));
}

function currentReserved(pending = pendingBills()) {
  return monthlyAmounts(todayDay).reserved + pending;
}

function validBills(list, categoryCount) {
  return Array.isArray(list) && list.every(b =>
    typeof b?.name === 'string' && b.name.trim().length > 0 && b.name.length <= 60 &&
    Number.isInteger(b.eur) && b.eur >= 1 && b.eur <= 9999999900 &&
    Number.isInteger(b.cat) && b.cat >= 0 && b.cat < categoryCount &&
    Number.isInteger(b.day) && b.day >= 1 && b.day <= 31 &&
    Number.isInteger(b.next) && b.next >= -11000 && b.next <= 30031 &&
    b.next === billDue(b.next, b.day));
}

function billCard() {
  const items = bills.map((bill, i) => ({ bill, i }))
    .sort((a, b) => a.bill.next - b.bill.next)
    .map(({ bill, i }) => button('bill:edit:' + i,
      `${chip(bill.cat, 32)}<span class="lineText"><b>${esc(bill.name)}</b><small>Seuraava erä ${dateFI(dstr(bill.next), true)}</small></span>
       <span class="amount"><b>${euro(bill.eur, true)}</b><small>Muokkaa</small></span>`, 'transaction')).join('');
  return `<section class="card">${head('Toistuvat laskut')}
    ${items ? detail(monthLabel(todayDay) + ' · tulevat erät', euro(pendingBills(), true)) + items : ''}
    ${notes('Virta kirjaa menon kuukausittain eräpäivälle. Maksa lasku itse pankissa.')}
    ${button('bill:new', icon('Plus', 18) + 'Lisää lasku', 'surface full')}</section>`;
}

// An edit can change the next unpaid month, never a month already recorded.
function firstBillDay(bill, day) {
  const next = billDue(bill?.next ?? todayDay, day);
  return next < todayDay ? billDue(todayDay, day, 1) : next;
}

function billForm(index) {
  const bill = bills[index];
  const days = Array.from({ length: 31 }, (_, i) => {
    const day = i + 1;
    return [day, day + '. päivä · ' + dateFI(dstr(firstBillDay(bill, day)), true)];
  });
  const selected = bill?.day ?? Number(dstr(todayDay).slice(-2));
  modal('bill', bill ? 'Muokkaa laskua' : 'Lisää toistuva lasku', form('billForm', `
    <label class="field">Laskun nimi<input id="billName" required maxlength="60" placeholder="Esim. vuokra" value="${esc(bill?.name)}"></label>
    <div class="formrow">
      <label class="field">Summa (€)<input id="billAmount" inputmode="decimal" required maxlength="13" placeholder="0,00" value="${bill ? fxLocal((bill.eur / 100).toFixed(2)) : ''}"></label>
      <label class="field">Menoluokka<select id="billCat">${options(cats.map(c => [c.i, esc(c.name)]), bill?.cat ?? 7)}</select></label>
    </div>
    <label class="field">Kuukausittainen eräpäivä ja ${bill ? 'seuraava' : 'ensimmäinen'} erä
      <select id="billDay" data-index="${index}" data-today="${todayDay}">${options(days, selected)}</select>
    </label>
    ${notes('Jos valittua päivää ei ole, Virta kirjaa menon kuukauden viimeiselle päivälle.')}
    ${bill ? notes('Aiemmat kirjaukset säilyvät.') : ''}`, bill ? 'Tallenna muutokset' : 'Tallenna lasku') +
    (bill ? button('bill:stop:' + index, 'Lopeta toisto', 'link danger full') : ''));
}

function finishBill(message) {
  close();
  render();
  showToast(storeProblem || message);
}

function billAction(code) {
  syncDay();
  const [, action, id] = code.split(':');
  if (action === 'new') return billForm(-1);
  const index = Number(id), bill = bills[index];
  if (!bill) return;
  if (action === 'edit') return billForm(index);
  if (action === 'stop') {
    return modal('billStop', 'Lopetetaanko toisto?', `<p>${esc(bill.name)} · ${euro(bill.eur, true)}</p>` +
      notes('Tulevat erät poistuvat. Aiemmat kirjaukset säilyvät.') +
      button('bill:confirm:' + index, 'Lopeta toisto', 'primary full red') +
      button('bill:edit:' + index, 'Peruuta', 'surface full'));
  }
  if (action === 'confirm' && activeModal === 'billStop') {
    bills.splice(index, 1);
    finishBill('Toisto lopetettu');
  }
}

function billSubmit() {
  if (activeModal !== 'bill') return;
  syncDay();
  const select = $('#billDay'), index = Number(select.dataset.index);
  if (Number(select.dataset.today) !== todayDay) return err('Päivä vaihtui. Avaa lasku uudelleen ja tarkista eräpäivä.');
  const name = $('#billName').value.trim(), cat = Number($('#billCat').value);
  if (!name) return err('Anna laskulle nimi.');
  const amount = fxDecimal($('#billAmount').value, 2);
  if (!fxPossible(amount, 'EUR')) return err('Anna positiivinen summa enintään kahdella desimaalilla.');
  const day = Number(select.value), next = firstBillDay(bills[index], day);
  const bill = { name, cat, day, next, eur: fxCents(amount, 1) };
  if (!validBills([bill], cats.length)) return err('Tarkista laskun tiedot.');
  if (index === -1) bills.push(bill);
  else bills[index] = bill;
  finishBill(next === todayDay ? 'Lasku kirjattu tämän päivän menoihin' : 'Seuraava erä ' + dateFI(dstr(next), true));
}
