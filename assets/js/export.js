async function makeWorkbook(data) {
  const zip = new JSZip();
  const schema = 'http://schemas.openxmlformats.org/';
  const main = schema + 'spreadsheetml/2006/main';
  const rel = schema + 'officeDocument/2006/relationships';
  const names = ['Yhteenveto', 'Tapahtumat'];
  const write = (path, xml) => zip.file(path, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + xml);
  const links = items => `<Relationships xmlns="${schema}package/2006/relationships">` + items.map(([kind, target], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${kind}" Target="${target}"/>`).join('') + '</Relationships>';
  const content = (path, kind) => `<Override PartName="/xl/${path}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${kind}+xml"/>`;
  write('[Content_Types].xml', `<Types xmlns="${schema}package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    ${content('workbook', 'sheet.main')}${content('styles', 'styles')}
    ${names.map((_, i) => content(`worksheets/sheet${i + 1}`, 'worksheet')).join('')}</Types>`);
  write('_rels/.rels', links([['officeDocument', 'xl/workbook.xml']]));
  write('xl/_rels/workbook.xml.rels', links([['worksheet', 'worksheets/sheet1.xml'], ['worksheet', 'worksheets/sheet2.xml'], ['styles', 'styles.xml']]));
  write('xl/workbook.xml', `<workbook xmlns="${main}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets>` + names.map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>');
  const font = (rgb, size, bold) => `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF${rgb}"/><name val="Calibri"/></font>`;
  const fill = rgb => `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
  const styles = [[0, 0], [1, 2], [2, 2], [3, 3], [3, 4], [3, 3, 164], [3, 4, 164], ...[0, 5].flatMap(bg => [0, 164, 165, 166, 167].map(fmt => [0, bg, fmt]))];
  write('xl/styles.xml', `<styleSheet xmlns="${main}">
    <numFmts count="4">
      <numFmt numFmtId="164" formatCode='#,##0.00" €"'/>
      <numFmt numFmtId="165" formatCode="dd.mm.yyyy"/>
      <numFmt numFmtId="166" formatCode="#,##0"/>
      <numFmt numFmtId="167" formatCode="#,##0.00######"/>
    </numFmts>
    <fonts count="4">${font('292840', 10, false)}${font('FFFFFF', 14, true)}${font('FFFFFF', 10, true)}${font('2E2856', 10, true)}</fonts>
    <fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
      ${['302657', 'E7E1FC', 'FFAE69', 'F6F4FC'].map(fill).join('')}</fills>
    <borders count="1"><border/></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="${styles.length}">${styles.map(([f, bg, fmt = 0]) => `<xf numFmtId="${fmt}" fontId="${f}" fillId="${bg}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" horizontal="${fmt ? 'right' : 'left'}" indent="1"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);

  // Vain ohjelman antamat luvut ovat numerosoluja. Myös "=" merkillä alkava syöte on tekstiä.
  const escape = value => String(value ?? '').slice(0, 32767).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uD800-\uDFFF\uFFFE\uFFFF]/gu, '').replace(/_x([0-9a-f]{4})_/gi, '_x005F_x$1_').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const column = i => String.fromCharCode(66 + i);
  const row = (n, values, format, ht = 20) => `<row r="${n}" ht="${ht}" customHeight="1">` + values.map((value, i) => {
    const s = Array.isArray(format) ? format[i] : format;
    const c = `<c r="${column(i)}${n}" s="${s}"`;
    return Number.isFinite(value) ? `${c}><v>${value}</v></c>` : `${c} t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
  }).join('') + '</row>';
  const day = iso => {
    const ms = Date.parse(iso + 'T00:00:00Z');
    return Number.isFinite(ms) ? ms / 86400000 + 25569 : iso;
  };
  function sheet(i, widths, rows, filter) {
    const last = column(widths.length - 1);
    const cols = [2, ...widths].map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('');
    write(`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${main}">
      <sheetPr><tabColor rgb="${i ? 'FFFFAE69' : 'FF302657'}"/><pageSetUpPr fitToPage="1"/></sheetPr>
      <sheetViews><sheetView workbookViewId="0" showGridLines="0">
      ${i ? '<pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="B6" sqref="B6"/>' : ''}
      </sheetView></sheetViews><cols>${cols}</cols><sheetData>
      ${row(2, [data.title], 1, 32)}${row(3, [names[i], data.period], 3, 23)}${rows}</sheetData>
      ${filter ? `<autoFilter ref="${filter}"/>` : ''}
      <mergeCells count="2"><mergeCell ref="B2:${last}2"/><mergeCell ref="C3:${last}3"/></mergeCells>
      <pageSetup orientation="${i ? 'landscape' : 'portrait'}" paperSize="9" fitToWidth="1" fitToHeight="0"/>
    </worksheet>`);
  }
  sheet(0, [30, 21, 21, 21, 23], row(5, ['Budjetti', 'Käytetty', 'Varattu', 'Ennuste', 'Käytettävissä'], [2, 2, 2, 2, 4], 24) + row(6, [data.budget, data.spent, data.reserved, data.forecast, data.free], [5, 5, 5, 5, 6], 26) + row(8, ['Kategoria', 'Kulut', 'Budjetti'], 2, 24) + data.categories.map((cat, i) => {
    const t = i % 2 ? 12 : 7;
    return row(i + 9, [cat.name, cat.amount, cat.budget], [t, t + 1, t + 1]);
  }).join(''), data.categories.length ? `B8:D${8 + data.categories.length}` : '');
  sheet(1, [17, 33, 23, 19, 21, 24, 21, 15, 22, 20, 20, 22, 21, 26, 23], row(5, ['Päivä', 'Tapahtuma', 'Kategoria', 'Tyyppi', 'Maksutapa', 'Matka', 'Summa', 'Valuutta', 'Kurssi / EUR', 'Euroina', 'Tila', 'Tunniste', 'Kurssipäivä', 'Kurssin lähde', 'Alkuperäinen kurssi'], 2, 24) + data.rows.map((r, i) => {
    const t = i % 2 ? 12 : 7;
    return row(i + 6, [day(r.date), r.name, r.category, r.type, r.pay, r.trip, r.amount, r.currency, r.rate, r.eur, r.status, r.id, r.fxDate ? day(r.fxDate) : '', r.source, r.originalRate], [t + 2, t, t, t, t, t, r.currency === 'EUR' ? t + 1 : fxDigits(r.currency) === 0 ? t + 3 : t + 4, t, t + 4, t + 1, t, t, r.fxDate ? t + 2 : t, t, t + 4]);
  }).join(''), data.rows.length ? `B5:P${5 + data.rows.length}` : '');
  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}
