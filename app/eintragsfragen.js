// Fenster zum Eintragen und Ändern von Bonus, Krankheit, Urlaub, Körpergewicht, Bonusarten und eigenen Übungen. Gespeichert wird in eintraege.js.
import { liesGewicht } from './bausteine.js';
import { frage } from './dialoge.js';
import { sicher } from './format.js';
import { regler } from './regler.js';
import { BEREICHE } from './uebungen.js';
import { zeitraumArten } from './zeitraum.js';

const HOECHSTES_TAGESLIMIT = 10;

// Der Titel bekommt den Fokus. Sonst ginge auf dem iPhone sofort die Datumsauswahl auf.
export const titel = (text) => `<h2 id="frage-titel" tabindex="-1" autofocus>${text}</h2>`;

export const knoepfe = (loeschbar, name = 'Speichern') => `
  <p class="hindernis" role="alert"></p>
  <button class="knopf" type="submit">${name}</button>
  ${loeschbar ? '<button class="knopf knopf-ruhig" type="button" data-antwort="loeschen">Löschen</button>' : ''}
  <button class="knopf knopf-ruhig" type="button" data-antwort="">Abbrechen</button>`;

// lies(felder) liefert die Angaben, pruefe(angaben) sagt, was daran nicht stimmt. Gespeichert wird nur ohne Hindernis.
export function pruefeBeimSpeichern(dialog, beende, lies, pruefe) {
  const formular = dialog.querySelector('form');
  const hindernis = dialog.querySelector('.hindernis');
  formular.addEventListener('submit', (ereignis) => {
    ereignis.preventDefault();
    const angaben = lies(formular.elements);
    hindernis.textContent = pruefe(angaben);
    if (!hindernis.textContent) beende(angaben);
  });
  formular.addEventListener('input', () => { hindernis.textContent = ''; });
}

// zeitraum: { id, art, beginn, ende }, ohne id ist er neu. Antwort: { beginn, ende }, 'loeschen' oder undefined
export async function frageZeitraum({ zeitraum, pruefe }) {
  const { id, art, beginn, ende } = zeitraum;
  const { name, tag, erklaerung } = zeitraumArten[art];
  const krank = art === 'krankheit';
  return await frage(`
    ${titel(`${name} ${id ? 'ändern' : 'eintragen'}`)}
    <p>${erklaerung}</p>
    <form novalidate>
      <label class="feld">Erster ${tag} <input type="date" name="beginn" value="${sicher(beginn)}"></label>
      ${krank ? `<label class="haken"><input type="checkbox" name="offen" ${ende ? '' : 'checked'}> Ich bin noch krank</label>` : ''}
      <label class="feld" id="ende">Letzter ${tag} <input type="date" name="ende" value="${sicher(ende ?? '')}"></label>
      ${knoepfe(id)}
    </form>`, (dialog, beende) => {
    const felder = dialog.querySelector('form').elements;
    const { offen } = felder;
    const zeigeEnde = () => {
      dialog.querySelector('#ende').hidden = Boolean(offen?.checked);
      if (offen && !offen.checked && !felder.ende.value) felder.ende.value = felder.beginn.value;
    };
    offen?.addEventListener('change', zeigeEnde);
    zeigeEnde();
    const lies = () => ({ beginn: felder.beginn.value, ende: offen?.checked ? undefined : felder.ende.value });
    pruefeBeimSpeichern(dialog, beende, lies, (angaben) =>
      (krank && !offen.checked && !angaben.ende ? `Trage den letzten ${tag} ein.` : pruefe(angaben)));
  }) || undefined;
}

// arten: Auswahl, darin auch die bisherige Art, falls sie inzwischen gelöscht ist. Antwort: { artId, datum }, 'loeschen' oder undefined
export async function frageBonus({ eintrag, arten, heute, pruefe }) {
  return await frage(`
    ${titel('Bonusaktivität ändern')}
    <form novalidate>
      <label class="feld">Aktivität <select name="art">${arten.map(({ id, name }) =>
        `<option value="${sicher(id)}" ${id === eintrag.artId ? 'selected' : ''}>${sicher(name)}</option>`).join('')}</select></label>
      <label class="feld">Datum <input type="date" name="datum" value="${sicher(eintrag.datum)}" max="${heute}"></label>
      ${knoepfe(true)}
    </form>`, (dialog, beende) =>
    pruefeBeimSpeichern(dialog, beende, ({ art, datum }) => ({ artId: art.value, datum: datum.value }), pruefe)) || undefined;
}

// eintrag: { id, datum, kg }, ohne id ist er neu. Antwort: { datum, kg }, 'loeschen' oder undefined
export async function frageGewicht({ eintrag, heute, pruefe }) {
  return await frage(`
    ${titel(`Körpergewicht ${eintrag.id ? 'ändern' : 'eintragen'}`)}
    <form novalidate>
      <label class="feld">Gewicht in kg <input type="text" inputmode="decimal" name="kg" value="${eintrag.kg?.toLocaleString('de-DE') ?? ''}" maxlength="6" autocomplete="off" enterkeyhint="done"></label>
      <label class="feld">Datum <input type="date" name="datum" value="${sicher(eintrag.datum)}" max="${heute}"></label>
      ${knoepfe(eintrag.id)}
    </form>`, (dialog, beende) =>
    pruefeBeimSpeichern(dialog, beende, ({ datum, kg }) => ({ datum: datum.value, kg: liesGewicht(kg.value) }), pruefe)) || undefined;
}

// nummer: Zyklus, der zu Ende ist. datum: Vorschlag. Antwort: { datum } oder undefined
export async function frageZyklusAbschluss({ nummer, datum, heute, pruefe }) {
  return await frage(`
    ${titel(`Zyklus ${nummer} abschließen?`)}
    <p>Ab diesem Tag ist dein Streak bis zu 14 Tage geschützt. Mit deiner nächsten Programmeinheit beginnt Zyklus ${nummer + 1} wieder bei Einheit 1.</p>
    <form novalidate>
      <label class="feld">Abgeschlossen am <input type="date" name="datum" value="${sicher(datum)}" max="${heute}"></label>
      ${knoepfe(false, 'Abschließen')}
    </form>`, (dialog, beende) =>
    pruefeBeimSpeichern(dialog, beende, ({ datum: feld }) => ({ datum: feld.value }), pruefe)) || undefined;
}

// art: { id, name, tageslimit }, ohne id ist sie neu. Antwort: { name, tageslimit }, 'loeschen' oder undefined
export async function frageBonusart({ art, pruefe }) {
  let limit = art.tageslimit;
  return await frage(`
    ${titel(art.id ? 'Bonusaktivität ändern' : 'Eigene Bonusaktivität')}
    <form novalidate>
      <label class="feld">Name <input type="text" name="name" value="${sicher(art.name)}" maxlength="40" autocomplete="off" enterkeyhint="done"></label>
      <p>Wie oft am Tag zählt sie höchstens?</p>
      ${regler('limit', 0, limit, 'am Tag', ['Einmal weniger', 'Einmal mehr'])}
      ${art.id ? '<p class="leise">Ein neues Tageslimit gilt ab heute. Nach dem Löschen bleiben alte Einträge im Verlauf und zählen weiter.</p>' : ''}
      ${knoepfe(art.id)}
    </form>`, (dialog, beende) => {
    dialog.querySelector('.regler').addEventListener('click', ({ target }) => {
      const richtung = Number(target.closest('button')?.dataset.richtung ?? 0);
      limit = Math.min(HOECHSTES_TAGESLIMIT, Math.max(1, limit + richtung));
      dialog.querySelector('output').innerHTML = `${limit}<small>am Tag</small>`;
    });
    pruefeBeimSpeichern(dialog, beende, ({ name }) => ({ name: name.value, tageslimit: limit }), pruefe);
  }) || undefined;
}

// uebung: { id, name, bereich, einseitig, zaehlart }, ohne id ist sie neu. Antwort: { name, bereich, einseitig, halteuebung }, 'loeschen' oder undefined
export async function frageEigeneUebung({ uebung, pruefe }) {
  return await frage(`
    ${titel(uebung.id ? 'Eigene Übung ändern' : 'Eigene Übung anlegen')}
    <form novalidate>
      <label class="feld">Name <input type="text" name="name" value="${sicher(uebung.name)}" maxlength="60" autocomplete="off" enterkeyhint="done"></label>
      <label class="feld">Bereich <select name="bereich">${BEREICHE.map((bereich) =>
        `<option ${bereich === uebung.bereich ? 'selected' : ''}>${bereich}</option>`).join('')}</select></label>
      <label class="haken"><input type="checkbox" name="einseitig" ${uebung.einseitig ? 'checked' : ''}> Rechts und links einzeln</label>
      <p class="leise">Zum Beispiel beim Ausfallschritt. Du trägst dann erst links, dann rechts ein, die Summe zählt beide Seiten.</p>
      <label class="haken"><input type="checkbox" name="halteuebung" ${uebung.zaehlart === 'sekunden' ? 'checked' : ''}> Halteübung</label>
      <p class="leise">Du trägst dann Sekunden ein statt Wiederholungen. Sie zählen nicht bei den Wiederholungen mit.</p>
      ${uebung.id ? '<p class="leise">Änderungen gelten auch für alte Trainings. Nach dem Löschen bleiben sie im Verlauf stehen.</p>' : ''}
      ${knoepfe(uebung.id)}
    </form>`, (dialog, beende) =>
    pruefeBeimSpeichern(dialog, beende, ({ name, bereich, einseitig, halteuebung }) =>
      ({ name: name.value, bereich: bereich.value, einseitig: einseitig.checked, halteuebung: halteuebung.checked }), pruefe)) || undefined;
}
