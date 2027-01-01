// Dein Monat als Bild, darunter alle Kalenderwochen mit Trainings, Bonus, Krankheit und Urlaub (Konzept, Kapitel 9.1 und 9.6).
// Antippen öffnet zum Ändern. Hinter der Adresse kann ein Monat stehen: „#/verlauf/2026-12“
import { ladeLevelups } from '../archiv.js';
import { trainierteSekunden } from '../auswertung.js';
import { teileInBereiche } from '../bereiche.js';
import { nenneTraining } from '../bezeichnung.js';
import { schliesseDialog } from '../dialoge.js';
import { aendereBonus, bearbeiteZeitraum, schliesseEintragMeldung } from '../eintraege.js';
import { bearbeitungen } from '../entwurf.js';
import { alsDatum, alsTag, alsUhr, sicher } from '../format.js';
import { beschreibeWoche, beschreibeZeitraum } from '../kalender.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie } from '../laufend.js';
import { schliesseMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { baueMonatsansicht, ZULETZT } from '../monatsansicht.js';
import { beiNeuemTag } from '../neuertag.js';
import { ladeProgramm } from '../programm.js';
import { stelleRueckblickZusammen } from '../rueckblick.js';
import { liesEinstellung } from '../speicher.js';
import { ueberTageslimit, zaehltVoll } from '../streak.js';
import { ladeWochen } from '../wochen.js';
import { SUPERWOCHE } from '../wochenanzeige.js';
import { beschreibeErgebnis } from '../wochentext.js';
import { zeitraumArten } from '../zeitraum.js';
import { beschreibeMenge } from '../zusammenfassung.js';

export function zeige(ort, angabe) {
  ort.innerHTML = '<header class="kopf"><h1>Verlauf</h1></header><div id="verlauf"></div>';
  const bereich = ort.querySelector('#verlauf');
  let stand;
  const gemerkt = { monat: angabe }; // Gewählter Monat, Tag und gewählte Ansicht

  const lade = () => Promise.all([
    liesEinstellung(ZULETZT), ladeWochen(), ladeHistorie(), ladeProgramm(), ladeKatalog(), bearbeitungen.alle(), ladeLevelups(),
  ]).then(([ansicht, wochen, ...angaben]) => {
    if (!bereich.isConnected) return;
    stand = wochen;
    gemerkt.ansicht ??= ansicht;
    bereich.innerHTML = zeichne(wochen, ...angaben);
    teileInBereiche(bereich);
    const monat = bereich.querySelector('#monat');
    if (monat) baueMonatsansicht(monat, wochen, angaben[1].plan, gemerkt);
  })
    .catch((fehler) => {
      bereich.textContent = `Der Verlauf lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });
  lade();
  const raeumeTagAuf = beiNeuemTag(lade);

  bereich.addEventListener('click', ({ target }) => {
    const { zeitraum, bonus } = target.closest('button')?.dataset ?? {};
    const finde = (eintraege, gesucht) => eintraege.find(({ id }) => id === gesucht);
    if (zeitraum) bearbeiteZeitraum(finde(stand.zeitraeume, zeitraum), stand, lade);
    if (bonus) aendereBonus(finde(stand.bonus, bonus), stand, lade);
  });

  return () => {
    raeumeTagAuf();
    schliesseDialog();
    schliesseEintragMeldung();
    schliesseMeldung('verlauf');
  };
}

const inhalt = (name, zeilen, knopf) => `
  <span class="karte-uebungen"><span>${sicher(name)}</span>${zeilen.filter(Boolean).map((zeile) => `<small class="leise">${zeile}</small>`).join('')}</span>
  <span class="karte-dauer"><small>${knopf}</small></span>`;

const trainingszeile = (id, name, zeilen, knopf) => `<li><a href="#/bearbeiten/${sicher(id)}">${inhalt(name, zeilen, knopf)}</a></li>`;

// Die Zykluspause legt die App selbst an, sie lässt sich hier nicht ändern.
function zeichneZeitraum(zeitraum, heute) {
  const { name, tag } = zeitraumArten[zeitraum.art] ?? { name: 'Zeitraum' };
  return `<li><button type="button" ${tag ? `data-zeitraum="${sicher(zeitraum.id)}"` : 'disabled'}>
    ${inhalt(name, [beschreibeZeitraum(zeitraum, heute)], tag ? 'Ändern' : '')}</button></li>`;
}

// Kurztrainings zählen je nach Woche verschieden (Kapitel 6.1).
function beschreibeKurztraining(training, wertung, zeitraeume) {
  if (training.art !== 'kurz') return '';
  if (zaehltVoll(training, zeitraeume)) return 'Zählt im Urlaub als volles Training';
  return wertung?.rueckkehr ? 'Zählt in der Rückkehrwoche für den Streak' : 'Zählt als Bonus, höchstens einmal am Tag';
}

function zeichne(stand, historie, { lage, plan, wiederholungen }, katalog, offene, levelups) {
  const { bonus: alleBonus, zeitraeume, arten, heute } = stand;
  if (lage === 'ohne-plan' && historie.length + alleBonus.length + zeitraeume.length === 0) {
    return '<p class="leer">Hier stehen deine Trainings, sobald du deinen Plan importiert und trainiert hast.</p>';
  }

  const gespeicherte = new Set(historie.map(({ id }) => id));
  const nachtraege = Object.values(offene).filter(({ id }) => !gespeicherte.has(id));
  const zuViel = ueberTageslimit(alleBonus);
  const { geplant, wochen } = stelleRueckblickZusammen({ trainings: historie, bonus: alleBonus, zeitraeume }, stand.wochen, heute);

  const training = (eines, wertung) => {
    const { id, datum, methode, saetze, tatsaechlich, notiz } = eines;
    const aufstiege = levelups.filter(({ trainingId }) => trainingId === id).length;
    return trainingszeile(id, nenneTraining(eines, plan), [
      alsDatum(datum),
      `${methoden[methode].name}, ${alsUhr(trainierteSekunden(tatsaechlich))}`,
      saetze.length > 0 ? beschreibeMenge(methode, saetze, katalog.istEinseitig) : 'keine Zahlen',
      aufstiege > 0 && `<strong>${aufstiege} ${aufstiege === 1 ? 'Level-up' : 'Level-ups'}</strong>`,
      beschreibeKurztraining(eines, wertung, zeitraeume),
      wiederholungen.has(id) && 'War schon erledigt, zählt im Programm nicht noch einmal',
      notiz && `„${sicher(notiz)}“`,
      offene[id] && '<strong>Änderungen noch nicht gespeichert</strong>',
    ], 'Öffnen');
  };
  const bonus = ({ id, artId, datum }) => `
    <li><button type="button" data-bonus="${sicher(id)}">${inhalt(arten.nameVon(artId), [
      `Bonus, ${alsDatum(datum)}`,
      zuViel.has(id) && 'Über dem Tageslimit, zählt nicht für die Superwoche',
    ], 'Ändern')}</button></li>`;
  const zeitraum = (einer) => zeichneZeitraum(einer, heute);
  const liste = (zeilen) => (zeilen.length > 0 ? `<ul class="ergebnisse">${zeilen.join('')}</ul>` : '');

  return `
    ${historie.length + alleBonus.length > 0 ? '<section id="monat" aria-label="Dein Monat"></section>' : ''}
    ${lage === 'ohne-plan' ? '' : '<a class="knopf knopf-ruhig" href="#/nachtragen">Training nachtragen</a>'}
    ${nachtraege.length > 0 ? `
      <h2 class="block">Noch nicht gespeichert</h2>
      ${liste(nachtraege.map((eines) =>
        trainingszeile(eines.id, nenneTraining(eines, plan), [`Nachtrag für ${alsDatum(alsTag(eines.beginn))}`], 'Weiter')))}` : ''}
    ${historie.length === 0 ? '<p class="leer">Noch kein Training gespeichert. Nach deinem ersten Training steht es hier.</p>' : ''}
    ${geplant.length > 0 ? `<h2 class="block">Geplant</h2>${liste(geplant.map(zeitraum))}` : ''}
    ${wochen.map((woche) => `
      <h2 class="block">${beschreibeWoche(woche.montag, heute)} ${woche.wertung?.superwoche ? SUPERWOCHE() : ''}</h2>
      <p class="block-lage leise">${woche.wertung ? beschreibeErgebnis(woche.wertung) : ''}</p>
      ${liste([
        ...woche.zeitraeume.map(zeitraum),
        ...woche.trainings.map((eines) => training(eines, woche.wertung)),
        ...woche.bonus.map(bonus),
      ])}`).join('')}`;
}
