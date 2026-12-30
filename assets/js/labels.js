'use strict';

// Save one ordinary description so old ledgers, exports and searches need no migration.
const emojiSections = [
  'Kasvot ja tunteet', 'Ihmiset ja keho', 'Sävyt ja hiukset', 'Eläimet ja luonto',
  'Ruoka ja juoma', 'Matkat ja paikat', 'Harrastukset', 'Esineet', 'Symbolit', 'Liput'
];
const labelLength = 60;
const labelKey = text => text.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f\uFE0F]/g, '').trim().replace(/\s+/g, ' ');
let labelCatalog;

function getLabelCatalog() {
  if (labelCatalog) return labelCatalog;
  const entry = (mark, title, words, group) =>
    ({ mark, title, group, key: labelKey([title, words, mark].join(' ')) });
  const services = expenseServices.map(([title, mark, words]) => entry(mark, title, words));
  const all = emojiGroups.flatMap((rows, group) => rows.map(([mark, title, words]) => entry(mark, title, words, group)));
  const byMark = new Map(all.map(item => [item.mark, item]));
  const frequent = ['☕','🛒','🍽️','🍕','🍔','🥗','🍜','🍰','🎬','🤖','🎧','📱','🚕','🚌','⛽','🏠','💊','👕','🏋️','✈️','🛍️','💳','💡','🐾'];
  const first = new Set(frequent);
  const emojis = [...frequent.map(m => byMark.get(m)).filter(Boolean), ...all.filter(e => !first.has(e.mark))];
  labelCatalog = { emojis, services, byMark };
  return labelCatalog;
}

// The nested dialog leaves the amount, dates, currency and confirmation step untouched.
function chooseLabel(value, onDone) {
  const { emojis, services, byMark } = getLabelCatalog();
  const first = value.split(' ')[0];
  let mark = byMark.has(first) ? first : '';
  const picker = document.createElement('dialog');
  picker.id = 'labelPicker';
  picker.setAttribute('aria-labelledby', 'labelTitle');
  picker.innerHTML = `
    <div class="labelHeader">
      <div class="labelTop">
        <button type="button" class="iconBtn" id="cancelLabel" aria-label="Peruuta" autofocus>${icon('X', 20)}</button>
        <h2 id="labelTitle">Nimi ja emoji</h2>
        <button type="button" id="labelDone" class="primary">Valmis</button>
      </div>
      <div class="labelInput">
        <button id="labelMark" type="button"></button>
        <input id="labelText" aria-label="Tapahtuman nimi" type="search" autocomplete="off" maxlength="${labelLength}" placeholder="Nimi (valinnainen)">
      </div>
      <div id="labelError" role="alert"></div>
      <div class="labelSearch">${icon('Search',19)}
        <input id="emojiQuery" type="search" autocomplete="off" placeholder="Hae palvelua tai emojia" aria-label="Hae palvelua tai emojia">
      </div>
    </div>
    <div class="labelScroll">
      <section id="namedLabels">
        <div class="labelSub"><h3>Pikavalinnat</h3><button type="button" id="allServices" class="link"></button></div>
        <div class="labelChoices"></div>
      </section>
      <section>
        <div class="labelSub">
          <h3 id="emojiCount" aria-live="polite"></h3>
          <select aria-label="Emojiryhmä" id="emojiGroup">
            <option value="">Kaikki ryhmät</option>
            ${emojiSections.map((name,i) => '<option value="' + i + '">' + name + '</option>').join('')}
          </select>
        </div>
        <div class="emojiGrid"></div>
        <button type="button" class="surface full" id="moreEmoji">Näytä lisää</button>
        <p class="note" id="noLabels" hidden>Ei osumia. Kokeile toista hakusanaa tai kirjoita oma nimi yläkenttään.</p>
      </section>
    </div>`;
  document.body.append(picker);
  const find = sel => picker.querySelector(sel);
  const name = find('#labelText'), search = find('#emojiQuery'), preview = find('#labelMark');
  const group = find('#emojiGroup'), grid = find('.emojiGrid'), scroll = find('.labelScroll');
  const choices = find('.labelChoices'), expand = find('#allServices'), more = find('#moreEmoji');
  const description = () => [mark, name.value.trim()].filter(Boolean).join(' ');
  name.value = mark ? value.slice(mark.length).trimStart() : value;
  let expanded = false, matches = [], visible = 0;

  function previewLabel() {
    preview.textContent = mark || '＋';
    preview.disabled = !mark;
    preview.setAttribute('aria-label', mark ? 'Poista emoji ' + mark : 'Ei emojia');
    const tooLong = description().length > labelLength;
    find('#labelError').textContent = tooLong ? 'Lyhennä nimeä, jotta emoji mahtuu mukaan.' : '';
    find('#labelDone').disabled = tooLong;
    for (const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.emoji === mark);
    for (const b of choices.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.preset === description());
  }

  function appendPage() {
    const next = matches.slice(visible, visible + 84);
    grid.insertAdjacentHTML('beforeend', next.map(({ mark: symbol, title }) =>
      `<button type="button" data-emoji="${esc(symbol)}" aria-label="${esc(title)}" title="${esc(title)}" aria-pressed="${mark === symbol}">${esc(symbol)}</button>`).join(''));
    visible += next.length;
    more.hidden = visible >= matches.length;
  }

  function draw() {
    const query = labelKey(search.value);
    const words = query.split(' ');
    const hit = item => words.every(w => item.key.includes(w));
    const named = services.filter(hit);
    const recommended = new Set(query ? named.map(item => item.mark) : []);
    matches = emojis.filter(item => (!group.value || item.group === Number(group.value)) &&
      (hit(item) || recommended.has(item.mark)));
    if (query) {
      const exact = item => Number(labelKey(item.title) === query || labelKey(item.mark) === query);
      named.sort((a,b) => exact(b) - exact(a));
      matches.sort((a,b) => exact(b) - exact(a) || Number(recommended.has(b.mark)) - Number(recommended.has(a.mark)));
    }
    const showServices = !group.value && named.length > 0;
    find('#namedLabels').hidden = !showServices;
    expand.hidden = named.length <= 8;
    expand.textContent = expanded ? 'Näytä vähemmän' : 'Näytä kaikki (' + named.length + ')';
    expand.setAttribute('aria-expanded', expanded);
    choices.innerHTML = named.slice(0, expanded ? named.length : 8).map(item =>
      `<button type="button" data-preset="${esc(item.mark + ' ' + item.title)}">
        <span>${esc(item.mark)}</span> <b>${esc(item.title)}</b></button>`).join('');
    find('#emojiCount').textContent = 'Emojit (' + matches.length.toLocaleString('fi-FI') + ')';
    find('#noLabels').hidden = matches.length > 0 || showServices;
    grid.replaceChildren();
    visible = 0;
    appendPage();
    previewLabel();
    scroll.scrollTop = 0;
  }
  search.oninput = () => { expanded = false; group.value = ''; draw(); };
  group.onchange = () => { expanded = false; draw(); };
  expand.onclick = () => { expanded = !expanded; draw(); };
  more.onclick = appendPage;
  name.oninput = previewLabel;
  preview.onclick = () => { mark = ''; previewLabel(); };
  choices.onclick = e => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    const preset = b.dataset.preset;
    mark = preset.split(' ')[0];
    name.value = preset.slice(mark.length + 1);
    previewLabel();
  };
  grid.onclick = e => {
    const selected = e.target.closest('[data-emoji]')?.dataset.emoji;
    if (!selected) return;
    mark = selected === mark ? '' : selected;
    previewLabel();
  };
  find('#cancelLabel').onclick = () => picker.close();
  find('#labelDone').onclick = () => {
    const text = description();
    if (text.length > labelLength) return;
    picker.close();
    onDone(text);
  };
  picker.onclose = () => picker.remove();
  picker.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && e.target === name) find('#labelDone').click();
  };
  draw();
  picker.showModal();
}
