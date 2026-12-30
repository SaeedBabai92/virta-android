// One rate is expressed in foreign units per euro. Saved entries always own their rate.
// Offline reference snapshot from Frankfurter v2. Each quote keeps its own date.
const bundledFx = {
  "AED": {
    "rate": 3.9267,
    "date": "2026-12-28"
  },
  "AFN": {
    "rate": 71.912,
    "date": "2026-12-28"
  },
  "ALL": {
    "rate": 89.35,
    "date": "2026-12-28"
  },
  "AMD": {
    "rate": 381.57,
    "date": "2026-12-28"
  },
  "ANG": {
    "rate": 1.9139,
    "date": "2026-12-23"
  },
  "AOA": {
    "rate": 981.72,
    "date": "2026-12-28"
  },
  "ARS": {
    "rate": 1741.63,
    "date": "2026-12-28"
  },
  "AUD": {
    "rate": 1.6429,
    "date": "2026-12-28"
  },
  "AWG": {
    "rate": 1.9139,
    "date": "2026-12-28"
  },
  "AZN": {
    "rate": 1.8176,
    "date": "2026-12-28"
  },
  "BAM": {
    "rate": 1.9558,
    "date": "2026-12-28"
  },
  "BBD": {
    "rate": 2.1384,
    "date": "2026-12-28"
  },
  "BDT": {
    "rate": 133.84,
    "date": "2026-12-28"
  },
  "BHD": {
    "rate": 0.40202,
    "date": "2026-12-28"
  },
  "BIF": {
    "rate": 3227.49,
    "date": "2026-12-28"
  },
  "BMD": {
    "rate": 1.0692,
    "date": "2026-12-28"
  },
  "BND": {
    "rate": 1.3897,
    "date": "2026-12-28"
  },
  "BOB": {
    "rate": 12.4846,
    "date": "2026-12-28"
  },
  "BRL": {
    "rate": 6.0487,
    "date": "2026-12-28"
  },
  "BSD": {
    "rate": 1.0792,
    "date": "2026-12-28"
  },
  "BTN": {
    "rate": 99.42,
    "date": "2026-12-28"
  },
  "BWP": {
    "rate": 15.157,
    "date": "2026-12-28"
  },
  "BYN": {
    "rate": 3.2144,
    "date": "2026-12-28"
  },
  "BZD": {
    "rate": 2.1384,
    "date": "2026-12-28"
  },
  "CAD": {
    "rate": 1.5347,
    "date": "2026-12-28"
  },
  "CDF": {
    "rate": 2443.48,
    "date": "2026-12-28"
  },
  "CHF": {
    "rate": 0.92431,
    "date": "2026-12-28"
  },
  "CHZ": {
    "rate": 167.81,
    "date": "2026-12-27"
  },
  "CLP": {
    "rate": 1085.44,
    "date": "2026-12-28"
  },
  "CNY": {
    "rate": 7.1452,
    "date": "2026-12-28"
  },
  "COP": {
    "rate": 3634.03,
    "date": "2026-12-28"
  },
  "CRC": {
    "rate": 476.76,
    "date": "2026-12-28"
  },
  "CUP": {
    "rate": 25.661,
    "date": "2026-12-28"
  },
  "CVE": {
    "rate": 110.26,
    "date": "2026-12-28"
  },
  "CZK": {
    "rate": 24.494,
    "date": "2026-12-28"
  },
  "DJF": {
    "rate": 189.73,
    "date": "2026-12-28"
  },
  "DKK": {
    "rate": 7.4772,
    "date": "2026-12-28"
  },
  "DOP": {
    "rate": 65.712,
    "date": "2026-12-28"
  },
  "DZD": {
    "rate": 149.91,
    "date": "2026-12-28"
  },
  "EGP": {
    "rate": 57.607,
    "date": "2026-12-28"
  },
  "ERN": {
    "rate": 16.2512,
    "date": "2026-12-28"
  },
  "ETB": {
    "rate": 172.86,
    "date": "2026-12-28"
  },
  "EUR": {
    "rate": 1,
    "date": "2026-12-28"
  },
  "FJD": {
    "rate": 2.4761,
    "date": "2026-12-28"
  },
  "FKP": {
    "rate": 0.83643,
    "date": "2026-12-28"
  },
  "GBP": {
    "rate": 0.83643,
    "date": "2026-12-28"
  },
  "GEL": {
    "rate": 2.7637,
    "date": "2026-12-28"
  },
  "GHS": {
    "rate": 12.7584,
    "date": "2026-12-28"
  },
  "GIP": {
    "rate": 0.84804,
    "date": "2026-12-28"
  },
  "GMD": {
    "rate": 78.794,
    "date": "2026-12-28"
  },
  "GNF": {
    "rate": 9595,
    "date": "2026-12-28"
  },
  "GTQ": {
    "rate": 8.1818,
    "date": "2026-12-28"
  },
  "GYD": {
    "rate": 225.9,
    "date": "2026-12-28"
  },
  "HKD": {
    "rate": 8.3868,
    "date": "2026-12-28"
  },
  "HNL": {
    "rate": 28.7,
    "date": "2026-12-28"
  },
  "HTG": {
    "rate": 140.13,
    "date": "2026-12-28"
  },
  "HUF": {
    "rate": 366.12,
    "date": "2026-12-28"
  },
  "IDR": {
    "rate": 19705,
    "date": "2026-12-28"
  },
  "ILS": {
    "rate": 3.5417,
    "date": "2026-12-28"
  },
  "INR": {
    "rate": 99.42,
    "date": "2026-12-28"
  },
  "IQD": {
    "rate": 1618.35,
    "date": "2026-12-28"
  },
  "IRR": {
    "rate": 2175084,
    "date": "2026-12-28"
  },
  "ISK": {
    "rate": 135.8,
    "date": "2026-12-28"
  },
  "JMD": {
    "rate": 168.44,
    "date": "2026-12-28"
  },
  "JOD": {
    "rate": 0.75807,
    "date": "2026-12-28"
  },
  "JPY": {
    "rate": 173.44,
    "date": "2026-12-28"
  },
  "KES": {
    "rate": 138.89,
    "date": "2026-12-28"
  },
  "KGS": {
    "rate": 93.51,
    "date": "2026-12-28"
  },
  "KHR": {
    "rate": 4362.74,
    "date": "2026-12-28"
  },
  "KMF": {
    "rate": 492.46,
    "date": "2026-12-28"
  },
  "KPW": {
    "rate": 139.01,
    "date": "2026-12-28"
  },
  "KRW": {
    "rate": 1430.14,
    "date": "2026-12-28"
  },
  "KWD": {
    "rate": 0.33217,
    "date": "2026-12-28"
  },
  "KYD": {
    "rate": 0.89514,
    "date": "2026-12-28"
  },
  "KZT": {
    "rate": 488.9,
    "date": "2026-12-28"
  },
  "LAK": {
    "rate": 23991,
    "date": "2026-12-28"
  },
  "LBP": {
    "rate": 95910,
    "date": "2026-12-28"
  },
  "LKR": {
    "rate": 356.39,
    "date": "2026-12-28"
  },
  "LRD": {
    "rate": 172.25,
    "date": "2026-12-28"
  },
  "LSL": {
    "rate": 19.0778,
    "date": "2026-12-28"
  },
  "LYD": {
    "rate": 6.9865,
    "date": "2026-12-28"
  },
  "MAD": {
    "rate": 11.0146,
    "date": "2026-12-28"
  },
  "MDL": {
    "rate": 20.074,
    "date": "2026-12-28"
  },
  "MGA": {
    "rate": 4944.79,
    "date": "2026-12-28"
  },
  "MKD": {
    "rate": 61.598,
    "date": "2026-12-28"
  },
  "MMK": {
    "rate": 2244.85,
    "date": "2026-12-28"
  },
  "MNT": {
    "rate": 3874.54,
    "date": "2026-12-28"
  },
  "MOP": {
    "rate": 8.6384,
    "date": "2026-12-28"
  },
  "MRU": {
    "rate": 43.737,
    "date": "2026-12-28"
  },
  "MUR": {
    "rate": 50.752,
    "date": "2026-12-28"
  },
  "MVR": {
    "rate": 16.4615,
    "date": "2026-12-28"
  },
  "MWK": {
    "rate": 1853.59,
    "date": "2026-12-28"
  },
  "MXN": {
    "rate": 21.29,
    "date": "2026-12-28"
  },
  "MYR": {
    "rate": 4.4483,
    "date": "2026-12-28"
  },
  "MZN": {
    "rate": 68.193,
    "date": "2026-12-28"
  },
  "NAD": {
    "rate": 19.0699,
    "date": "2026-12-28"
  },
  "NGN": {
    "rate": 1497.9,
    "date": "2026-12-28"
  },
  "NIO": {
    "rate": 39.159,
    "date": "2026-12-28"
  },
  "NOK": {
    "rate": 10.6433,
    "date": "2026-12-28"
  },
  "NPR": {
    "rate": 159.18,
    "date": "2026-12-28"
  },
  "NZD": {
    "rate": 1.9857,
    "date": "2026-12-28"
  },
  "OMR": {
    "rate": 0.41111,
    "date": "2026-12-28"
  },
  "PAB": {
    "rate": 1.0688,
    "date": "2026-12-28"
  },
  "PEN": {
    "rate": 3.7314,
    "date": "2026-12-28"
  },
  "PGK": {
    "rate": 4.8494,
    "date": "2026-12-28"
  },
  "PHP": {
    "rate": 68.72,
    "date": "2026-12-28"
  },
  "PKR": {
    "rate": 295.85,
    "date": "2026-12-28"
  },
  "PLN": {
    "rate": 4.4324,
    "date": "2026-12-28"
  },
  "PYG": {
    "rate": 6613,
    "date": "2026-12-28"
  },
  "QAR": {
    "rate": 3.8919,
    "date": "2026-12-28"
  },
  "RON": {
    "rate": 5.3513,
    "date": "2026-12-28"
  },
  "RSD": {
    "rate": 117.73,
    "date": "2026-12-28"
  },
  "RUB": {
    "rate": 87.77,
    "date": "2026-12-28"
  },
  "RWF": {
    "rate": 1581.87,
    "date": "2026-12-28"
  },
  "SAR": {
    "rate": 4.0095,
    "date": "2026-12-28"
  },
  "SBD": {
    "rate": 8.7427,
    "date": "2026-12-28"
  },
  "SCR": {
    "rate": 15.6154,
    "date": "2026-12-28"
  },
  "SDG": {
    "rate": 641.56,
    "date": "2026-12-28"
  },
  "SEK": {
    "rate": 11.2378,
    "date": "2026-12-28"
  },
  "SGD": {
    "rate": 1.3897,
    "date": "2026-12-28"
  },
  "SHP": {
    "rate": 0.83643,
    "date": "2026-12-28"
  },
  "SLE": {
    "rate": 25.179,
    "date": "2026-12-28"
  },
  "SOS": {
    "rate": 609.99,
    "date": "2026-12-28"
  },
  "SRD": {
    "rate": 39.889,
    "date": "2026-12-28"
  },
  "SSP": {
    "rate": 6470,
    "date": "2026-12-28"
  },
  "STN": {
    "rate": 24.5,
    "date": "2026-12-28"
  },
  "SVC": {
    "rate": 9.3352,
    "date": "2026-12-28"
  },
  "SYP": {
    "rate": 130.52,
    "date": "2026-12-28"
  },
  "SZL": {
    "rate": 19.0662,
    "date": "2026-12-28"
  },
  "THB": {
    "rate": 36.392,
    "date": "2026-12-28"
  },
  "TJS": {
    "rate": 9.8922,
    "date": "2026-12-28"
  },
  "TMT": {
    "rate": 3.7422,
    "date": "2026-12-28"
  },
  "TND": {
    "rate": 3.3321,
    "date": "2026-12-28"
  },
  "TOP": {
    "rate": 2.6298,
    "date": "2026-12-28"
  },
  "TRY": {
    "rate": 55.18,
    "date": "2026-12-28"
  },
  "TTD": {
    "rate": 7.2318,
    "date": "2026-12-28"
  },
  "TWD": {
    "rate": 35.338,
    "date": "2026-12-28"
  },
  "TZS": {
    "rate": 2994.81,
    "date": "2026-12-28"
  },
  "UAH": {
    "rate": 48.034,
    "date": "2026-12-28"
  },
  "UGX": {
    "rate": 4631.29,
    "date": "2026-12-28"
  },
  "USD": {
    "rate": 1.0692,
    "date": "2026-12-28"
  },
  "UYU": {
    "rate": 44.206,
    "date": "2026-12-28"
  },
  "UZS": {
    "rate": 12909,
    "date": "2026-12-28"
  },
  "VES": {
    "rate": 1012.14,
    "date": "2026-12-28"
  },
  "VND": {
    "rate": 27770,
    "date": "2026-12-28"
  },
  "VUV": {
    "rate": 130.96,
    "date": "2026-12-28"
  },
  "WST": {
    "rate": 3.0245,
    "date": "2026-12-28"
  },
  "XAF": {
    "rate": 655.96,
    "date": "2026-12-28"
  },
  "XCD": {
    "rate": 2.9246,
    "date": "2026-12-28"
  },
  "XCG": {
    "rate": 1.9211,
    "date": "2026-12-28"
  },
  "XOF": {
    "rate": 655.96,
    "date": "2026-12-28"
  },
  "XPF": {
    "rate": 119.4,
    "date": "2026-12-28"
  },
  "YER": {
    "rate": 252.72,
    "date": "2026-12-28"
  },
  "ZAR": {
    "rate": 19.0015,
    "date": "2026-12-28"
  },
  "ZMW": {
    "rate": 24.303,
    "date": "2026-12-28"
  },
  "ZWG": {
    "rate": 28.284,
    "date": "2026-12-28"
  }
};
const availableFx = Object.keys(bundledFx).sort();
const fxNames = Intl.DisplayNames ? new Intl.DisplayNames(['fi'], {
  type: 'currency'
}) : null;
const fxDigits = code => new Intl.NumberFormat('fi-FI', {
  style: 'currency',
  currency: code
}).resolvedOptions().maximumFractionDigits;
const fxUnit = code => code === 'EUR' ? '€' : code === 'VND' ? '₫' : code;
const fxFormat = (amount, code) => fi(amount, fxDigits(code)) + '\u00a0' + fxUnit(code);
const fxRateText = rate => rate.toLocaleString('fi-FI', {
  maximumFractionDigits: 8
});
const fxRateOf = (code, pay = 'Kortti') => quoteFor(code, pay).rate;
// A bank fee can change the effective rate. Keep the original quote for comparison.
const fxAccount = r => r.cur === 'EUR' ? 1 : r.confirmed ? r.amount * 100 / r.eur : r.rate;
const fxClean = v => String(v ?? '').replace(/\s/g, '').replace(',', '.');
const fxLocal = v => String(v ?? '').replace('.', ',');

function fxDecimal(text, digits = 8) {
  const cleaned = fxClean(text);
  if (!/^\d{1,12}(?:\.\d{1,8})?$/.test(cleaned) || (cleaned.split('.')[1]?.length || 0) > digits) return NaN;
  return Number(cleaned);
}

function fxBig(n, digits) {
  const [a, b = ''] = String(n).split('.');
  return BigInt(a + b.padEnd(digits, '0').slice(0, digits));
}

// Keep the rate precise until the final rounding step. For VND, divide dong by dong per euro.
function fxCents(source, rate) {
  if (!Number.isFinite(rate) || rate < 0.0001 || !Number.isFinite(source) || source < 0 || source > 999999999999) return NaN;
  const den = fxBig(rate, 8);
  return Number((fxBig(source, 8) * 100n + den / 2n) / den);
}

function fxToLocal(euros, rate, cur) {
  const div = 10000000000n;
  return Number((fxBig(euros, 2) * fxBig(rate, 8) * 10n ** BigInt(fxDigits(cur)) + div / 2n) / div) / 10 ** fxDigits(cur);
}
const fxRateGood = n => Number.isFinite(n) && n >= .0001 && n <= 99999999;
const fxPossible = (amount, cur) => Number.isFinite(amount) && amount > 0 && amount <= (fxDigits(cur) === 0 ? 99999999999 : 99999999);
const fxPrompt = (code, q) => code === 'EUR' ? 'Euro' : '1 € = ' + fxRateText(q.rate) + ' ' + fxUnit(code) + ' · ' + quoteLabel(q);
let fxExit = null;

// Most ISO currency codes begin with a country code. Shared currencies need all
// their regions so e.g. searches for both "Suomi" and "Saksa" find EUR offline.
function currencyIndex() {
  const regions = {
    ANG: '', CHZ: '', AUD: 'AU CC CX KI NF NR TV', CHF: 'CH LI', DKK: 'DK FO GL',
    EUR: 'FI AD AT AX BE BG BL CY DE EE ES FR GF GP GR HR IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM VA XK YT',
    GBP: 'GB GG IM JE', ILS: 'IL PS', NOK: 'NO SJ', NZD: 'NZ CK NU PN TK',
    USD: 'US AS BQ EC FM GU IO MH MP PR PW SV TC TL UM VG VI ZW',
    XAF: 'CF CG CM GA GQ TD', XCD: 'AG AI DM GD KN LC MS VC', XCG: 'CW SX',
    XOF: 'BF BJ CI GW ML NE SN TG', XPF: 'NC PF WF', ZAR: 'ZA LS'
  };
  const aliases = {
    EUR: 'euroalue suomi €', VND: 'vietnam viet nam dong ₫', THB: 'thaimaa baht ฿',
    USD: 'usa yhdysvallat amerikka $', GBP: 'uk englanti britannia punta £',
    JPY: 'japani yen jeni ¥', AED: 'dubai arabiemiraatit', TRY: 'turkki turkiye'
  };
  const display = (locale, type) => Intl.DisplayNames && new Intl.DisplayNames(locale, { type });
  const country = display('fi', 'region'), countryEn = display('en', 'region'), english = display('en', 'currency');
  return availableFx.map(code => {
    const name = fxNames?.of(code) || code;
    const places = (regions[code] ?? code.slice(0, 2)).split(' ').filter(Boolean).map(id => ({
      name: country?.of(id) || id,
      key: fxSearchKey([country?.of(id), countryEn?.of(id)].join(' '))
    }));
    const key = fxSearchKey([code, name, english?.of(code), aliases[code], ...places.map(p => p.key)].join(' '));
    return { code, name, key, places };
  }).sort((a, b) => a.name.localeCompare(b.name, 'fi'));
}

function fxSearchKey(text) {
  return text.toLowerCase().replaceAll('đ', 'd').normalize('NFD').replace(/\p{M}/gu, '').trim();
}

let fxIndex;
const currencySearch = '<label class="field">Maa tai valuutta' +
  '<input id="fxSearch" type="search" autocomplete="off" placeholder="Esim. Vietnam tai VND"></label>' +
  '<div id="fxResults"></div>';

function pickCurrency(cur, onPick, onBack, input = '') {
  modal('fx', 'Valitse valuutta', currencySearch);
  fxExit = () => {
    fxExit = null;
    onBack();
  };
  enableCurrencySearch(cur, code => {
    fxExit = null;
    onPick(code);
  }, input);
}

function enableCurrencySearch(cur, onPick, input = '') {
  fxIndex ??= currencyIndex();
  const search = $('#fxSearch'), results = $('#fxResults');
  const shortcuts = [...new Set([fxForeign.month, 'EUR', 'VND', 'THB', 'USD', 'GBP'])];
  function show() {
    const key = fxSearchKey(search.value), words = key.split(/\s+/);
    const matches = [];
    for (const item of fxIndex) {
      if (!words.every(word => item.key.includes(word))) continue;
      const { code, name, places } = item;
      const place = key && places.find(p => p.key.split(' ').some(w => w.startsWith(key)));
      const country = place?.name || (code === 'EUR' ? 'Euroalue' : places[0]?.name);
      const rank = code.toLowerCase() === key ? 0 : place ? 1 : item.key.split(' ').some(w => w.startsWith(key)) ? 2 : 3;
      const label = country ? esc(country) + '<small>' + esc(name) + '</small>' : esc(name);
      const html = '<button type="button" data-fx="' + code + '" aria-pressed="' + (code === cur) + '">' +
        '<b>' + code + '</b><span>' + label + '</span>' + (code === cur ? icon('CircleCheck') : '') + '</button>';
      matches.push({ code, rank, html });
    }
    if (!key) {
      const choices = shortcuts.map(code => matches.find(m => m.code === code)?.html).join('');
      results.innerHTML = '<h3>Pikavalinnat</h3>' + choices + '<h3>Muut valuutat</h3>' +
        matches.filter(m => !shortcuts.includes(m.code)).map(m => m.html).join('');
    } else {
      results.innerHTML = matches.sort((a, b) => a.rank - b.rank).map(m => m.html).join('') ||
        '<p role="status">Ei osumia. Kokeile esimerkiksi VND tai Vietnam.</p>';
    }
    results.scrollTop = 0;
  }
  results.onclick = e => {
    const choice = e.target.closest('[data-fx]');
    if (choice) onPick(choice.dataset.fx);
  };
  search.oninput = show;
  search.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      results.querySelector('button')?.click();
    }
  };
  search.value = input;
  show();
  search.focus();
}

function currencySheet({
  source = 'home',
  cur = fxForeign.month,
  raw = '',
  pay = 'Käteinen',
  rate = fxRateOf(cur, pay),
  onDone,
  onBack
} = {}) {
  const editing = source === 'entry',
    quick = source === 'quick',
    returnToSheet = editing || quick;
  const code = cur;
  let reverse = false,
    edited = {},
    kept = {},
    lastCode = cur,
    amount = fxLocal(raw);
  const cash = pay === 'Käteinen',
    useMarket = {};
  const isLocked = c => editing && c === code && !useMarket[c] && !(c in edited);
  const custom = c => c !== 'EUR' && !useMarket[c] && (c in edited || !isLocked(c) && cash && !!fxRates[c]);
  const selectedQuote = c => {
    if (isLocked(c)) return {
      rate,
      fxDate: draft.fxDate || '',
      fxSource: draft.fxSource,
      demo: draft.demo
    };
    if (c in edited) return {
      rate: fxDecimal(edited[c]),
      fxDate: localDay(),
      fxSource: editing ? 'Oma kurssi' : 'Käteiskurssi'
    };
    return quoteFor(c, useMarket[c] ? 'Kortti' : pay);
  };
  const pickLabel = c => c + ' · ' + (fxNames?.of(c) || c);
  const shortcuts = [...new Set(['EUR', 'VND', 'THB', 'USD', 'GBP'])];
  const codeList = [...new Set([...shortcuts, ...availableFx])];
  const presets = codeList.map(c => `<option value="${c}" ${c === cur ? 'selected' : ''}>${esc(pickLabel(c))}</option>`).join('');
  modal('fx', 'Valuutta ja muunnin', `<form id="fxForm" novalidate>
 <label class="field fx-select">Valuutta<select id="fxCode">${presets}</select></label>
 <details id="fxLookup"><summary>Hae maata tai valuuttaa</summary>${currencySearch}</details>
 <div class="fx-chips" aria-label="Pikavalinnat">${shortcuts.map(c => `<button type="button" data-code="${c}">${c}</button>`).join('')}</div>
 <div class="fx-converter">
  <div class="fx-side"><label for="fxAmount" id="fxFrom">Summa</label>
   <div><input id="fxAmount" autocomplete="off" inputmode="decimal" maxlength="17" placeholder="0" value="${esc(amount)}"><b id="fxInputCode">${cur}</b></div></div>
  <div class="fx-rule"><button id="fxReverse" type="button" aria-label="Vaihda muunnoksen suunta" title="Vaihda suunta">${icon('ArrowUpDown', 18)}</button></div>
  <div class="fx-side"><span id="fxTo">Euroina</span><div><output id="fxResult" for="fxAmount fxRate" aria-live="polite"></output><b id="fxOutputCode">EUR</b></div></div>
 </div>
 <div class="syncBox">
 <div><b id="fxFeed"></b><span id="fxSync" role="status"></span></div>
 <button id="fxRefresh" type="button" class="surface">${icon('RefreshCw', 16)}Päivitä</button>
 </div>
 <div id="fxRateArea">
 <div class="fx-row"><label for="fxRate">Vaihtokurssi</label><span id="fxStatus"></span></div>
 <div class="fx-line"><span>1 € =</span><input id="fxRate" type="text" inputmode="decimal" autocomplete="off" maxlength="18" aria-describedby="fxHelp" placeholder="Syötä kurssi"><b id="fxSymbol"></b></div>
 <p class="note" id="fxHelp"></p>
 <button type="button" id="fxAuto" class="link" hidden>Käytä taas päiväkurssia</button></div>
 <p class="formerr" role="alert"></p>
 <div class="fx-buttons"><button id="fxBack" type="button" class="surface">Peruuta</button><button type="submit" class="primary">${returnToSheet ? 'Käytä valintaa' : 'Tallenna valinta'}</button></div>
 <p class="note fx-hint">${editing ? 'Muutos koskee vain tätä tapahtumaa.' : quick ? 'Seuraava kirjaus alkaa taas euroista. Vanhat ostokset eivät muutu.' : 'Uusi kirjaus alkaa aina euroista. Muu valuutta näkyy pikavalintana. Muunnos ei kirjaa ostosta.'}</p>
 </form>`);
  const form = $('#fxForm'),
    sel = $('#fxCode'),
    field = $('#fxAmount'),
    rateField = $('#fxRate'),
    error = form.querySelector('.formerr');
  const currentRate = () => sel.value === 'EUR' ? 1 : fxDecimal(rateField.value);
  function resetRate() {
    const c = sel.value;
    rateField.value = fxLocal(c in edited ? edited[c] : selectedQuote(c).rate);
  }
  function status(c) {
    const spot = rates[c],
      button = $('#fxRefresh');
    $('#fxFeed').textContent = c === 'EUR' ? 'Frankfurter · EUR' : 'Frankfurter · ' + dateFI(spot.date, true);
    $('#fxSync').textContent = currentStatus(c);
    $('#fxSync').classList.toggle('warn', !!netError || c !== 'EUR' && stale(spot.date));
    button.disabled = !!rateJob || networkOff();
    button.setAttribute('aria-busy', String(!!rateJob));
    button.classList.toggle('loading', !!rateJob);
  }
  function show() {
    const c = sel.value,
      eur = c === 'EUR',
      r = currentRate(),
      src = reverse ? 'EUR' : c,
      dst = reverse ? c : 'EUR',
      digits = fxDigits(src);
    const a = fxDecimal(field.value || '0', digits),
      valid = fxRateGood(r),
      ok = Number.isFinite(a);
    const out = valid && ok ? reverse ? fxToLocal(a, r, c) : fxCents(a, r) / 100 : NaN;
    error.textContent = '';
    $('#fxFrom').textContent = reverse ? 'Euroina' : eur ? 'Summa euroina' : 'Paikallinen summa';
    $('#fxTo').textContent = reverse ? 'Paikallinen summa' : 'Euroina';
    $('#fxInputCode').textContent = src;
    $('#fxOutputCode').textContent = dst;
    $('#fxResult').textContent = Number.isFinite(out) ? fi(out, fxDigits(dst)) : '–';
    $('#fxResult').classList.toggle('long', $('#fxResult').textContent.length > 11);
    field.inputMode = digits ? 'decimal' : 'numeric';
    $('#fxSymbol').textContent = c;
    $('#fxRateArea').hidden = eur;
    $('#fxReverse').hidden = eur;
    $('.fx-converter').classList.toggle('euro-only', eur);
    status(c);
    rateField.readOnly = !cash && !editing;
    $('#fxStatus').textContent = !valid ? 'Tarkista kurssi' : isLocked(c) ? 'Tallennettu kurssi' : custom(c) ? editing ? 'Oma kurssi' : 'Käteiskurssi' : 'Päiväkurssi';
    const actual = selectedQuote(c);
    $('#fxHelp').textContent = isLocked(c) ? quoteLabel(actual, true) + ' · Alkuperäinen kurssi säilyy, kunnes vaihdat sen itse.' : editing ? 'Tämä kurssi koskee vain yhtä ostosta.' : custom(c) ? 'Oma kurssi koskee vain käteistä. Päivitys ei muuta sitä.' : cash ? 'Jos vaihdoit käteistä, voit syöttää tähän saamasi kurssin. Se koskee vain käteismaksuja.' : 'Kortin tai tilin kurssi on arvio. Voit vahvistaa tarkan veloituksen ostoksen tiedoissa.';
    $('#fxAuto').hidden = !(isLocked(c) || custom(c) || c in edited);
    $('#fxAuto').textContent = 'Käytä päiväkurssia · ' + fxRateText(rates[c].rate) + ' ' + c;
    form.querySelectorAll('[data-code]').forEach(el => el.setAttribute('aria-pressed', el.dataset.code === c));
    if (!ok && field.value) error.textContent = digits ? 'Syötä summa enintään ' + digits + ' desimaalilla.' : 'Syötä summa kokonaislukuna.';
    return {
      r,
      out,
      a,
      ok,
      valid,
      src,
      dst,
      c
    };
  }
  function choose(c) {
    if (lastCode === c) return;
    if (c === 'EUR' && lastCode !== 'EUR' && !reverse && field.value) {
      const old = fxDecimal(field.value, fxDigits(lastCode)),
        oldRate = fxDecimal(rateField.value);
      if (Number.isFinite(old) && fxRateGood(oldRate)) field.value = fxLocal((fxCents(old, oldRate) / 100).toFixed(2));
    }
    sel.value = c;
    lastCode = c;
    if (c === 'EUR') reverse = false;
    resetRate();
    show();
  }
  form.querySelectorAll('[data-code]').forEach(el => el.onclick = () => choose(el.dataset.code));
  sel.onchange = () => choose(sel.value);
  const lookup = $('#fxLookup');
  lookup.ontoggle = () => {
    if (lookup.open) enableCurrencySearch(sel.value, code => {
      choose(code);
      lookup.open = false;
      sel.focus();
    });
  };
  field.oninput = show;
  rateField.oninput = () => {
    delete useMarket[sel.value];
    edited[sel.value] = rateField.value;
    show();
  };
  $('#fxAuto').onclick = () => {
    delete edited[sel.value];
    useMarket[sel.value] = true;
    resetRate();
    show();
  };
  $('#fxRefresh').onclick = () => refreshRates(true);
  quotesChanged = () => {
    if (!form.isConnected) return;
    if (!isLocked(sel.value) && !(sel.value in edited)) resetRate();
    show();
  };
  $('#fxReverse').onclick = () => {
    const {
      out,
      valid,
      ok,
      dst
    } = show();
    if (!valid) {
      error.textContent = 'Syötä ensin vaihtokurssi.';
      rateField.focus();
      return;
    }
    if (!ok) return;
    if (out === 0 && fxDecimal(field.value) > 0) {
      error.textContent = 'Summa on liian pieni suunnan vaihtamiseen.';
      return;
    }
    const cache = kept;
    const key = [sel.value, currentRate(), reverse, field.value].join('|');
    const next = cache[key] ?? (field.value ? fxLocal(out.toFixed(fxDigits(dst))) : '');
    kept = {
      [[sel.value, currentRate(), !reverse, next].join('|')]: field.value
    };
    reverse = !reverse;
    field.value = next;
    show();
  };
  const cancel = () => {
    fxExit = null;
    if (onBack) onBack();else close();
  };
  $('#fxBack').onclick = cancel;
  fxExit = cancel;
  form.addEventListener('submit', e => {
    e.preventDefault();
    e.stopPropagation();
    const {
      r,
      out,
      a,
      ok,
      valid,
      c
    } = show();
    if (!valid) {
      error.textContent = 'Syötä yhden euron kurssi väliltä 0,0001–99 999 999.';
      rateField.focus();
      return;
    }
    if (!ok) {
      field.focus();
      return;
    }
    const local = reverse ? out : a;
    if (a > 0 && (!fxPossible(local, c) || fxCents(local, r) > 9999999999)) {
      error.textContent = 'Tarkista summa ja vaihtokurssi.';
      field.focus();
      return;
    }
    if (!editing) {
      if (c !== 'EUR') {
        if (cash && useMarket[c]) delete fxRates[c];else if (cash && c in edited) fxRates[c] = {
          rate: r,
          date: localDay()
        };
        if (!quick) fxForeign.month = c;
      }
      localMoney = false;
    }
    fxExit = null;
    const next = {
      cur: c,
      demo: false,
      ...selectedQuote(c),
      rate: r,
      raw: !field.value ? '' : reverse ? fxLocal(local.toFixed(fxDigits(c))) : fxLocal(fxClean(field.value))
    };
    if (!editing) render();
    if (onDone) return onDone(next);
    close();
    showToast(c === 'EUR' ? 'Muunnin suljettu' : 'Pikavalinta · ' + c);
  });
  resetRate();
  show();
}
