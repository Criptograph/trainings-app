// Alle Trainings nach Kalenderwochen (Konzept, Kapitel 9.1 und 9.6). Antippen öffnet ein Training zum Ansehen und Ändern.
import { summeVon, trainierteSekunden } from '../auswertung.js';
import { nenneTraining } from '../bezeichnung.js';
import { bearbeitungen } from '../entwurf.js';
import { alsDatum, alsTag, alsUhr, sicher } from '../format.js';
import { beschreibeWoche, nachWochen } from '../kalender.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie } from '../laufend.js';
import { schliesseMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { ladeProgramm } from '../programm.js';

export function zeige(ort) {
  ort.innerHTML = '<header class="kopf"><h1>Verlauf</h1></header><div id="verlauf"></div>';
  const bereich = ort.querySelector('#verlauf');

  Promise.all([ladeHistorie(), ladeProgramm(), ladeKatalog(), bearbeitungen.alle()])
    .then((angaben) => { bereich.innerHTML = zeichne(...angaben); })
    .catch((fehler) => {
      bereich.textContent = `Der Verlauf lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
    });

  return () => schliesseMeldung('verlauf');
}

const eintrag = (id, name, zeilen, knopf) => `
  <li><a href="#/bearbeiten/${sicher(id)}">
    <span class="karte-uebungen"><span>${sicher(name)}</span>${zeilen.filter(Boolean).map((zeile) => `<small class="leise">${zeile}</small>`).join('')}</span>
    <span class="karte-dauer"><small>${knopf}</small></span>
  </a></li>`;

function zeichne(historie, { lage, plan, wiederholungen }, katalog, offene) {
  if (lage === 'ohne-plan' && historie.length === 0) {
    return '<p class="leer">Hier stehen deine Trainings, sobald du deinen Plan importiert und trainiert hast.</p>';
  }

  const gespeicherte = new Set(historie.map(({ id }) => id));
  const nachtraege = Object.values(offene).filter(({ id }) => !gespeicherte.has(id));
  const training = (eines) => {
    const { id, datum, methode, saetze, tatsaechlich, notiz } = eines;
    const summe = summeVon(methode, saetze, katalog.istEinseitig);
    return eintrag(id, nenneTraining(eines, plan), [
      alsDatum(datum),
      `${methoden[methode].name}, ${alsUhr(trainierteSekunden(tatsaechlich))}`,
      saetze.length > 0 ? `${summe.toLocaleString('de-DE')} ${summe === 1 ? 'Wiederholung' : 'Wiederholungen'}` : 'keine Zahlen',
      wiederholungen.has(id) && 'War schon erledigt, zählt im Programm nicht noch einmal',
      notiz && `„${sicher(notiz)}“`,
      offene[id] && '<strong>Änderungen noch nicht gespeichert</strong>',
    ], 'Öffnen');
  };

  return `
    ${lage === 'ohne-plan' ? '' : '<a class="knopf knopf-ruhig" href="#/nachtragen">Training nachtragen</a>'}
    ${nachtraege.length > 0 ? `
      <h2 class="block">Noch nicht gespeichert</h2>
      <ul class="ergebnisse">${nachtraege.map((eines) =>
        eintrag(eines.id, nenneTraining(eines, plan), [`Nachtrag für ${alsDatum(alsTag(eines.beginn))}`], 'Weiter')).join('')}</ul>` : ''}
    ${historie.length === 0 ? '<p class="leer">Noch kein Training gespeichert. Nach deinem ersten Training steht es hier.</p>' : ''}
    ${nachWochen(historie).map(({ montag, trainings }) => `
      <h2 class="block">${beschreibeWoche(montag, alsTag(Date.now()))}</h2>
      <p class="block-lage leise">${trainings.length} ${trainings.length === 1 ? 'Training' : 'Trainings'}</p>
      <ul class="ergebnisse">${trainings.map(training).join('')}</ul>`).join('')}`;
}
