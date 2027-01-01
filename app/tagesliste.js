// Was an einem Tag war, im Jahreskalender und im Monat gleich. tag: siehe baueJahr() in jahreskalender.js
import { nenneTraining } from './bezeichnung.js';
import { alsDatum, sicher } from './format.js';
import { linkzeile, textzeile } from './statistikteile.js';
import { SUPERWOCHE } from './wochenanzeige.js';
import { zeitraumArten } from './zeitraum.js';

export const istGold = (tag) => tag.superwoche && tag.trainings.length + tag.bonus.length > 0;

// stand: Ergebnis von ladeWochen(). plan: Einheiten für die Namen. beschreibe(training): Text unter dem Namen
export const zeichneTagesliste = (tag, { arten }, plan, beschreibe = () => '') => `
  <h3 class="unterteilung">${sicher(alsDatum(tag.tag))} ${istGold(tag) ? SUPERWOCHE() : ''}</h3>
  <ul class="ergebnisse">
    ${tag.trainings.map((training) => linkzeile(`#/bearbeiten/${encodeURIComponent(training.id)}`, nenneTraining(training, plan), beschreibe(training), 'Öffnen')).join('')}
    ${tag.bonus.map(({ artId }) => textzeile(arten.nameVon(artId), 'Bonus')).join('')}
    ${tag.zeitraum ? textzeile(zeitraumArten[tag.zeitraum].name) : ''}
  </ul>`;
