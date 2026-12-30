function longGoalCard() {
  const project = goal.longTerm;
  if (!project) return `<section class="card longGoal">${rowTile('longGoal:edit', 'Target',
    'Luo säästötavoite', 'Seuraa säästöjäsi kuukaudesta toiseen')}</section>`;
  const {name, target, opening} = project;
  const contributions = sum(rows.filter(r => r.kind === 'saving' && r.forGoal === true));
  const saved = opening + contributions;
  const percent = Math.min(100, Math.floor(saved * 100 / target));
  return `<section class="card longGoal">
    ${head(esc(name), more('longGoal:edit', 'Muokkaa'))}
    <div class="goalProgress"><b>${euro(saved)} / ${euro(target)}</b><strong>${percent} %</strong></div>
    <div class="gauge"><i style="width:${percent}%"></i></div>
    ${notes(saved >= target ? 'Tavoite saavutettu' : 'Tavoitteesta puuttuu ' + euro(target - saved))}
    ${notes(`Alkusaldo ${euro(opening)} · Kirjatut säästöt ${euro(contributions)} kaikilta kuukausilta`)}
    ${goalImpact(stats())}
    ${button('longGoal:add', 'Kirjaa säästö tavoitteelle', 'primary full')}
  </section>`;
}

function goalImpact({cash, reserved}) {
  if (!cash.income) return notes('Kirjaa valitun kuukauden tulot, niin näet, paljonko voisit säästää lisää.');
  const left = cash.remaining - reserved;
  const before = Math.max(0, left + cash.cost);
  return `<div class="goalImpact">
    <small>${monthLabel()}</small>
    ${detail('Mahdollinen lisäsäästö', euro(Math.max(0, left)))}
    ${notes(`Menot ${euro(cash.cost)}. Ilman menoja säästöön jäisi ${euro(before)}.
      Säästöt, sijoitukset ja varaukset on jo vähennetty tuloista.`)}
  </div>`;
}

function goalCheckbox(draft) {
  if (draft.kind !== 'saving' || !goal.longTerm) return '';
  return `<label class="check goalCheck"><input type="checkbox" id="forGoal" ${draft.forGoal ? 'checked' : ''}>
    ${esc(goal.longTerm.name)}</label>` +
    notes('Valitse tavoite, jos haluat lisätä tämän säästön sen kertymään. Kirjaus ei siirrä rahaa.');
}

function longGoalAction(action) {
  const project = goal.longTerm;
  if (action === 'add' && project) return start('saving', null, true);
  if (action === 'remove' && project) {
    return modal('removeGoal', 'Poistetaanko säästötavoite?',
      notes('Tavoite ja sen alkusaldo poistuvat. Kaikki säästökirjaukset ja kuukauden tavoitteet säilyvät.') +
      button('longGoal:confirm', 'Poista tavoite', 'primary full red') +
      button('close', 'Peruuta', 'surface full'));
  }
  if (action === 'confirm' && project) {
    delete goal.longTerm;
    for (const row of rows) delete row.forGoal;
    close();
    render();
    return showToast(storeProblem || 'Säästötavoite poistettu');
  }
  if (action === 'edit') {
    modal('longGoal', project ? 'Muokkaa säästötavoitetta' : 'Luo säästötavoite',
      form('longGoalForm', `<label class="field">Tavoitteen nimi<input id="goalName" maxlength="50"
        required placeholder="Esim. Matkakassa" value="${esc(project?.name)}"></label>
        <label class="field">Tavoitesumma (€)<input id="goalTarget" inputmode="decimal" required
          value="${project ? fxLocal(project.target / 100) : ''}"></label>
        <label class="field">Alkusaldo (€)<input id="goalOpening" inputmode="decimal" placeholder="0"
          value="${project ? fxLocal(project.opening / 100) : ''}"></label>` +
        notes('Alkusaldo ei muuta kuukauden rahavirtaa. Jätä siitä pois tavoitteelle merkityt säästökirjaukset.')) +
      (project ? button('longGoal:remove', 'Poista tavoite', 'link danger full') : ''));
  }
}

function longGoalError(project) {
  if (typeof project?.name !== 'string' || !project.name.trim() || project.name.length > 50) return 'Anna tavoitteelle nimi.';
  const amount = n => Number.isSafeInteger(n) && n >= 0 && n <= 9999999999;
  if (!amount(project.target) || !project.target) return 'Anna tavoitesumma väliltä 0,01–99 999 999,99 €.';
  if (!amount(project.opening)) return 'Anna alkusaldo väliltä 0–99 999 999,99 €.';
  return '';
}

function saveLongGoal() {
  const name = $('#goalName').value.trim();
  const target = fxCents(fxDecimal($('#goalTarget').value, 2), 1);
  const opening = fxCents(fxDecimal($('#goalOpening').value.trim() || '0', 2), 1);
  const error = longGoalError({name, target, opening});
  if (error) return err(error);
  goal.longTerm = {name, target, opening};
  return true;
}
