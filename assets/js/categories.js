'use strict';

// Rows store a numeric category index, so the first six entries must never move.
const standardCategories = cats.slice();
for (const [name, ic, color] of [
  ['Asuminen', 'House', '#7255df'],
  ['Laskut', 'ReceiptText', '#d2586a'],
  ['Ruokakauppa', 'ShoppingBag', '#169771'],
  ['Ravintolat', 'Utensils', '#eb7c36'],
  ['Vaatteet', 'ShoppingBag', '#a463d0'],
  ['Hyvinvointi', 'Sun', '#d65191'],
  ['Tilaukset', 'RefreshCw', '#347ad7'],
  ['Matkat', 'Plane', '#118aa7'],
  ['Auto ja polttoaine', 'Car', '#3074bd']
]) {
  standardCategories.push({ name, ic, color, i: standardCategories.length });
}
const builtInCount = standardCategories.length;
const customNames = [];
const categoryNameLength = 24;

function categoryNameError(names) {
  const normalize = s => s.normalize().replace(/ +/g, ' ').toLocaleLowerCase('fi');
  const taken = new Set(standardCategories.map(c => normalize(c.name)));
  for (const name of names) {
    if (typeof name !== 'string' || name.length > categoryNameLength ||
        !/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .-]*$/u.test(name) || name.trim() !== name) {
      return 'Aloita kirjaimella tai numerolla. Voit käyttää myös välejä, pisteitä ja yhdysmerkkejä.';
    }
    const key = normalize(name);
    if (taken.has(key)) return 'Luokka on jo olemassa. Valitse toinen nimi.';
    taken.add(key);
  }
  return '';
}

function validCustomNames(names) {
  return Array.isArray(names) && !categoryNameError(names);
}

function resetCategories(names = []) {
  if (!validCustomNames(names)) return false;
  const saved = names.slice();
  customNames.length = 0;
  cats.splice(0, cats.length, ...standardCategories);
  const colors = ['#3683d0', '#a463d0', '#169771', '#d2586a', '#eb7c36'];
  saved.forEach((name, index) => {
    customNames.push(name);
    const coffee = name.toLocaleLowerCase('fi') === 'kahvila';
    cats.push({ name, ic: coffee && $('#iCoffee') ? 'Coffee' : 'Shapes', color: coffee ? '#a26549' : colors[index % colors.length], i: cats.length });
  });
  return true;
}
resetCategories();

// Favorites contain only existing category IDs. Changing their order must never
// reorder stored limits or change the category attached to an old purchase.
let favoriteCats = null;
const favoriteLimit = 8;

function resetFavorites(ids) {
  const valid = Array.isArray(ids) && ids.length > 0 && ids.length <= favoriteLimit &&
    ids.every(i => Number.isInteger(i) && cats[i]) && new Set(ids).size === ids.length;
  favoriteCats = valid ? ids.slice() : null;
}

function quickCategories() {
  const coffee = cats.find(c => c.name.toLocaleLowerCase('fi') === 'kahvila');
  return favoriteCats ?? [8, 9, coffee?.i ?? 0, 1, 3];
}

function favoriteSheet(onDone = close) {
  const selected = quickCategories().slice();
  modal('favorites', 'Pikakirjauksen suosikit', `
    <p class="note">Valitse 1–8 luokkaa. Vaihda niiden järjestystä nuolilla.</p>
    <div id="favoriteList"></div>
    <div class="favoriteFooter"><button type="button" class="primary full">Valmis</button></div>`);
  const list = $('#favoriteList');
  function draw() {
    const remaining = cats.map(c => c.i).filter(i => !selected.includes(i));
    list.innerHTML = [...selected, ...remaining].map(i => {
      const { name } = cats[i], index = selected.indexOf(i), active = index >= 0;
      const arrow = (direction, label, disabled) =>
        `<button type="button" data-move="${direction}" aria-label="${label}, ${esc(name)}" ${disabled ? 'disabled' : ''}>
          ${icon('ChevronDown', 20)}</button>`;
      const limitReached = active ? selected.length === 1 : selected.length === favoriteLimit;
      return `<div class="favoriteRow" data-favorite="${i}">
        ${chip(i, 30)}<span>${esc(name)}</span>
        ${active ? arrow(-1, 'Siirrä ylemmäs', index === 0) + arrow(1, 'Siirrä alemmas', index === selected.length - 1) : ''}
        <button type="button" role="switch" aria-label="${esc(name)}" aria-checked="${active}" ${limitReached ? 'disabled' : ''}></button>
      </div>`;
    }).join('');
  }
  list.onclick = e => {
    const control = e.target.closest('button');
    if (!control || control.disabled) return;
    const id = Number(control.closest('[data-favorite]').dataset.favorite);
    const index = selected.indexOf(id), direction = Number(control.dataset.move);
    if (direction) {
      selected.splice(index, 1);
      selected.splice(index + direction, 0, id);
    } else if (index >= 0) selected.splice(index, 1);
    else selected.push(id);
    draw();
    const row = list.querySelector('[data-favorite="' + id + '"]');
    const same = row.querySelector('[data-move="' + direction + '"]:enabled');
    (same || row.querySelector('button:enabled'))?.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
  };
  $('.favoriteFooter button').onclick = () => {
    resetFavorites(selected);
    render();
    onDone();
  };
  draw();
}
