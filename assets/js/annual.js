'use strict';

async function makeAnnualWorkbook(data) {
  const [year, month] = data.today.split('-').map(Number);
  const fields = ['income', 'cost', 'saving', 'invest', 'reserved'];
  const type = new Map([
    ['Tulo', 'income'], ['Meno', 'cost'], ['Kiinteä meno', 'cost'], ['Säästö', 'saving'], ['Sijoitus', 'invest']
  ]);
  const totals = { income: 0, cost: 0, saving: 0, invest: 0, reserved: 0 };
  const months = Array.from({ length: 12 }, (_, i) => {
    const first = new Date(Date.UTC(year, month - 12 + i, 1));
    return {
      ...totals,
      key: first.toISOString().slice(0, 7),
      label: (first.getUTCMonth() + 1) + '/' + first.getUTCFullYear()
    };
  });
  const calendar = new Map(months.map(m => [m.key, m]));
  const categories = new Map();
  const previous = months[10];
  const current = months[11];
  current.reserved = Math.round(data.reserved * 100);
  // Tapahtumariveillä summat ovat euroina. Laske tallennetuilla senteillä myös valuuttaostokset.
  for (const entry of data.rows) {
    const m = calendar.get(entry.date.slice(0, 7));
    const key = type.get(entry.type);
    if (!m || !key || entry.date > data.today) continue;
    const cents = Math.round(entry.eur * 100);
    m[key] += cents;
    if (key === 'cost') {
      const category = categories.get(entry.category) || { name: entry.category, total: 0, count: 0, prior: 0, now: 0 };
      category.total += cents;
      category.count++;
      if (m === previous) category.prior += cents;
      if (m === current) category.now += cents;
      categories.set(entry.category, category);
    }
  }
  for (const m of months) {
    for (const key of fields) totals[key] += m[key];
  }
  function amounts(m) {
    const remaining = m.income - m.cost - m.saving - m.invest - m.reserved;
    return [...fields.map(key => m[key] / 100), remaining / 100];
  }
  return makeWorkbook(data, book => {
    const { sheet, row, percent } = book;
    const series = months.map(m => [m.label, ...amounts(m)]);
    const headings = ['Tulot', 'Menot', 'Säästöt', 'Sijoitukset', 'Varaukset', 'Käyttövara'];
    const first = 24;
    const categoryStart = first + months.length + 3;
    const categoryRows = [...categories.values()].sort((a, b) => b.total - a.total).map((c, i) => {
      const t = i % 2 ? 12 : 7;
      const share = totals.cost ? c.total / totals.cost : 0;
      return row(categoryStart + i, [c.name, c.total / 100, share, c.count, c.prior / 100, c.now / 100, (c.now - c.prior) / 100],
        [t, t + 1, percent[i % 2], t + 3, t + 1, t + 1, t + 1]);
    }).join('');
    const rows = row(5, ['Jakso', ...headings], 2, 24) +
      row(6, ['Tämä kuu  ·  ' + current.label, ...amounts(current)], [3, 5, 5, 5, 5, 5, 6], 26) +
      row(7, ['12 kk yhteensä', ...amounts(totals)], [12, 13, 13, 13, 13, 13, 13], 24) +
      row(9, ['Tulot ja menot (€)', '', '', 'Säästöt, sijoitukset ja käyttövara (€)'], 2, 24) +
      row(first - 1, ['Kuukausi', ...headings], 2, 24) +
      series.map((values, i) => {
        const t = i % 2 ? 12 : 7;
        return row(first + i, values, i === 11 ? [3, 5, 5, 5, 5, 5, 6] : [t, t + 1, t + 1, t + 1, t + 1, t + 1, t + 1]);
      }).join('') +
      row(categoryStart - 2, ['Menot kategorioittain  ·  Muutos edellisestä kuukaudesta'], 3, 25) +
      row(categoryStart - 1, ['Kategoria', '12 kk yhteensä', 'Osuus', 'Menoja (kpl)', previous.label, current.label, 'Muutos'], 2, 24) +
      (categoryRows || row(categoryStart, ['Ei kirjattuja menoja'], 7));
    sheet(0, [29, 19, 18, 19, 18, 18, 20], rows, '', {
      title: `Virta    /    12 kuukauden vertailu     ·     ${months[0].label} – ${current.label}`,
      caption: ['Koottu ' + data.generated, 'Kuluva kuukausi on kesken. Käyttövarasta on vähennetty myös tämän kuun varaukset.'],
      merges: ['B9:D9', 'E9:H9', `B${categoryStart - 2}:H${categoryStart - 2}`],
      drawing: true,
      rules: categories.size ? `<conditionalFormatting sqref="D${categoryStart}:D${categoryStart + categories.size - 1}">
        <cfRule type="dataBar" priority="1"><dataBar minLength="0" maxLength="100">
          <cfvo type="num" val="0"/><cfvo type="num" val="1"/><color rgb="FF9FD9D1"/>
        </dataBar></cfRule></conditionalFormatting>` : ''
    });
    annualCharts(book, { rows: series, first, headings, labels: months.map(m => m.key.slice(-2)) });
  });
}

function annualCharts({ write, links, schema, rel }, { rows, first, headings, labels }) {
  const drawing = schema + 'drawingml/2006/';
  const fill = color => `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`;
  // Tiedot ovat sekä soluviittauksina että välimuistissa Excelin esikatselua varten.
  const points = values => `<c:ptCount val="${values.length}"/>` +
    values.map((value, i) => `<c:pt idx="${i}"><c:v>${value}</c:v></c:pt>`).join('');
  const axisLabels = `<c:strLit>${points(labels)}</c:strLit>`;
  function source(index) {
    const col = String.fromCharCode(66 + index);
    const ref = `Vertailu!$${col}$${first}:$${col}$${first + rows.length - 1}`;
    return `<c:numRef><c:f>${ref}</c:f><c:numCache><c:formatCode>General</c:formatCode>
      ${points(rows.map(row => row[index]))}
    </c:numCache></c:numRef>`;
  }
  function chart(id, type, columns) {
    const line = type === 'lineChart';
    const series = columns.map(([index, color, marker], i) => {
      const paint = fill(color);
      const ink = line ? `<a:ln w="26000">${paint}<a:round/></a:ln>` : paint;
      const symbol = marker ? `<c:marker><c:symbol val="${marker}"/><c:size val="5"/>
        <c:spPr>${paint}<a:ln>${paint}</a:ln></c:spPr></c:marker>` : '';
      return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${headings[index - 1]}</c:v></c:tx>
        <c:spPr>${ink}</c:spPr>${symbol}<c:cat>${axisLabels}</c:cat><c:val>${source(index)}</c:val>
      </c:ser>`;
    }).join('');
    const group = line ? '<c:grouping val="standard"/>' : '<c:barDir val="col"/><c:grouping val="clustered"/>';
    const numberFormat = columns.some(([i]) => rows.some(r => Math.abs(r[i]) >= 10)) ? '0' : '0.00';
    const axisText = `<c:txPr><a:bodyPr/><a:lstStyle/><a:p>
      <a:pPr><a:defRPr sz="900">${fill('454064')}</a:defRPr></a:pPr><a:endParaRPr lang="fi-FI"/>
    </a:p></c:txPr>`;
    write(`xl/charts/chart${id}.xml`, `<c:chartSpace xmlns:c="${drawing}chart" xmlns:a="${drawing}main">
      <c:lang val="fi-FI"/><c:chart><c:autoTitleDeleted val="1"/><c:plotArea><c:layout/>
        <c:${type}>${group}${series}<c:axId val="1"/><c:axId val="2"/></c:${type}>
        <c:catAx><c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling>
          <c:delete val="0"/><c:axPos val="b"/><c:majorTickMark val="none"/><c:tickLblPos val="low"/>
          ${axisText}<c:crossAx val="2"/><c:crosses val="autoZero"/><c:tickLblSkip val="1"/>
        </c:catAx>
        <c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/></c:scaling>
          <c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln w="9525">${fill('E7E1F7')}</a:ln></c:spPr></c:majorGridlines>
          <c:numFmt formatCode="${numberFormat}" sourceLinked="0"/><c:majorTickMark val="none"/><c:tickLblPos val="low"/>
          ${axisText}<c:crossAx val="1"/><c:crosses val="autoZero"/><c:crossBetween val="between"/>
        </c:valAx>
      </c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/>${axisText}</c:legend>
      <c:plotVisOnly val="1"/><c:dispBlanksAs val="zero"/></c:chart>
      <c:spPr>${fill('FFFFFF')}<a:ln>${fill('E7E1F7')}</a:ln></c:spPr>
    </c:chartSpace>`, 'drawingml.chart');
  }
  chart(1, 'barChart', [[1, '0A867B'], [2, 'F58144']]);
  chart(2, 'lineChart', [[3, '0A867B', 'circle'], [4, 'DA681C', 'triangle'], [6, '6246E5', 'square']]);
  const corner = (tag, col, row) => `<xdr:${tag}><xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff>
    <xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${tag}>`;
  const anchor = (id, name, from, to) => `<xdr:twoCellAnchor>
    ${corner('from', from, 9)}${corner('to', to, first - 3)}
    <xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${id + 1}" name="${name}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic><a:graphicData uri="${drawing}chart"><c:chart r:id="rId${id}"/></a:graphicData></a:graphic>
    </xdr:graphicFrame><xdr:clientData/>
  </xdr:twoCellAnchor>`;
  write('xl/worksheets/_rels/sheet1.xml.rels', links([['drawing', '../drawings/drawing1.xml']]));
  write('xl/drawings/drawing1.xml', `<xdr:wsDr xmlns:xdr="${drawing}spreadsheetDrawing" xmlns:a="${drawing}main" xmlns:c="${drawing}chart" xmlns:r="${rel}">
    ${anchor(1, 'Tulot ja menot', 1, 4)}${anchor(2, 'Säästöt, sijoitukset ja käyttövara', 4, 8)}
  </xdr:wsDr>`, 'drawing');
  write('xl/drawings/_rels/drawing1.xml.rels', links([['chart', '../charts/chart1.xml'], ['chart', '../charts/chart2.xml']]));
}
