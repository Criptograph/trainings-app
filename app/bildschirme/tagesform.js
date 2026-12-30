// Statistik zur Tagesform (Auftrag, Anhang 2, S28 bis S34).
// Gerechnet wird in tagesformstatistik.js, bei jedem Öffnen frisch aus den Rohdaten.
import { zeichneBalken, zeichneSaeulen } from '../balkenbild.js';
import { teileInBereiche } from '../bereiche.js';
import { alsKurzdatum, alsTag, alsTagUndMonat, sicher } from '../format.js';
import { nenneLage } from '../gruppenvergleich.js';
import { ladeKatalog } from '../katalog.js';
import { baueKurve } from '../kurvenbild.js';
import { ladeHistorie } from '../laufend.js';
import { methoden } from '../methoden.js';
import { beiNeuemTag } from '../neuertag.js';
import { alle } from '../speicher.js';
import { abschnitt, alsTabelle, alsWerte, ENTDECKUNG, noch, zeichneKopf, zeichneVergleich } from '../statistikteile.js';
import {
  bisZurTagesform, formenVon, haerteBeiGleicherArbeit, muskelkaterkarte, nachEnergie, nachRuhetagen, nachSchlaf, trainingslast,
} from '../tagesformstatistik.js';

const SAEULEN = 8; // Mehr Wochen passen auf dem iPhone nicht beschriftet nebeneinander. Alle stehen in der Tabelle.
const LAST_AB = 2;
const HAERTE_AB = 8;
const KATER_AB = 15;
const KATER_HOECHSTENS = 5;

const zahl = (wert) => wert.toLocaleString('de-DE');
const eineStelle = (wert) => (Math.round(wert * 10) / 10).toLocaleString('de-DE');
// „+0,8, deutlich darüber“
const beschreibeForm = (wert) => `${Math.round(wert * 10) > 0 ? '+' : ''}${eineStelle(Math.round(wert * 10) === 0 ? 0 : wert)}, ${nenneLage(wert, true)}`;

export function zeige(ort) {
  ort.innerHTML = `${zeichneKopf('Tagesform')}<div id="tagesform"></div>`;
  const bereich = ort.querySelector('#tagesform');
  let abbauen = [];
  const lade = () => Promise.all([ladeHistorie(), ladeKatalog(), alle('tageswerte')]).then(([historie, katalog, tageswerte]) => {
    if (!bereich.isConnected) return;
    abbauen.forEach((baueAb) => baueAb());
    const { html, kurven } = zeichne({ historie, katalog, tageswerte, formen: formenVon(historie, katalog), heute: alsTag(Date.now()) });
    bereich.innerHTML = html;
    teileInBereiche(bereich);
    abbauen = kurven.map(([platz, angaben]) => baueKurve(bereich.querySelector(`[data-kurve="${platz}"]`), angaben));
  }).catch((fehler) => {
    bereich.textContent = `Die Statistik lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  const raeumeTagAuf = beiNeuemTag(lade);
  return () => {
    raeumeTagAuf();
    abbauen.forEach((baueAb) => baueAb());
  };
}

// S28
const zeichneVerlauf = ({ formen, historie, katalog }) => (formen.length === 0
  ? noch(bisZurTagesform(historie, katalog), 'Training', 'Trainings', 'mit derselben Übung und Methode bis zu deiner ersten Tagesform')
  : `<div data-kurve="tagesform"></div>
    <p class="leise">Die gestrichelte Linie ist dein Übliches: der Median der fünf Male davor, für jede Übung einzeln. Jeder Wert ist ein Training.</p>${ENTDECKUNG}`);

// S30. In einer Woche mit Trainings, aber ohne Anstrengung ist die Last unbekannt, nicht null.
function zeichneLast({ historie, heute }) {
  const wochen = trainingslast(historie, heute);
  const mit = wochen.filter(({ last }) => last > 0).length;
  if (mit < LAST_AB) return noch(LAST_AB - mit, 'Woche', 'Wochen', 'mit einer Angabe zur Anstrengung bis zur Trainingslast');
  const alsText = (last) => (last === undefined ? '–' : zahl(last));
  const ohne = wochen.reduce((summe, woche) => summe + woche.ohne, 0);
  return `
    ${zeichneSaeulen({ name: 'Trainingslast je Woche', saeulen: wochen.slice(-SAEULEN).map(({ ab, last }) => ({
      name: alsTagUndMonat(ab), langname: `Woche ab ${alsKurzdatum(ab)}`, text: alsText(last), wert: last ?? 0,
    })) })}
    <p class="leise">Anstrengung mal Minuten Übungszeit, zum Beispiel 6 × 40 = 240.${ohne > 0 ? ' Trainings ohne Angabe zur Anstrengung fehlen darin, sie stehen in der Tabelle.' : ''}</p>
    ${alsTabelle(['Woche', 'Last', ...(ohne > 0 ? ['Ohne Angabe'] : [])], wochen.map(({ ab, last, ohne: fehlende }) =>
      [`Woche ab ${alsKurzdatum(ab)}`, alsText(last), ...(ohne > 0 ? [zahl(fehlende)] : [])]))}`;
}

// S31. Antwort: { html, kurven }
function haerteteil({ historie, katalog }) {
  const reihen = haerteBeiGleicherArbeit(historie, katalog.istEinseitig);
  const genug = reihen.filter(({ punkte }) => punkte.length >= HAERTE_AB);
  if (genug.length === 0) {
    return { kurven: [], html: noch(HAERTE_AB - (reihen[0]?.punkte.length ?? 0), 'Training', 'Trainings', 'mit gleichem Inhalt, ähnlicher Gesamtzahl und einer Angabe zur Anstrengung bis zur Kurve') };
  }
  return {
    html: `${genug.map(({ methode, varianten, gesamtzahl }, stelle) => `
      <div data-kurve="haerte-${stelle}"></div>
      <p class="leise">${sicher(`${methoden[methode].name}: ${varianten.map(katalog.nameVon).join(', ')}`)}. Jeweils rund ${zahl(gesamtzahl)} Wiederholungen, höchstens 5\u00a0% mehr oder weniger.</p>`).join('')}${ENTDECKUNG}`,
    kurven: genug.map(({ punkte }, stelle) => [`haerte-${stelle}`, {
      name: 'Anstrengung', werte: alsWerte(punkte), feste: [0, 5, 10], beschreibe: (wert) => `${zahl(wert)} von 10`,
    }]),
  };
}

// S34
function zeichneMuskelkater({ historie, katalog }) {
  const { zahl: werte, bereiche } = muskelkaterkarte(historie, katalog.uebungVon);
  if (werte < KATER_AB) return noch(KATER_AB - werte, 'Angabe', 'Angaben', 'zum Muskelkater, höchstens 3 Tage nach einem Training, bis zur Übersicht');
  return `
    <p>So stark war dein Muskelkater im Mittel, wenn dieser Bereich beim letzten Training dran war:</p>
    ${zeichneBalken(bereiche.map(({ bereich, zahl: wie, mittel }) => ({ name: bereich, wert: mittel, text: `${mittel.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} · ${wie}×` })), KATER_HOECHSTENS)}
    <p class="leise">1 heißt keiner, 5 heißt stark. Ein Training mit mehreren Bereichen zählt bei jedem davon.</p>${ENTDECKUNG}`;
}

function zeichne(stand) {
  const { historie, formen, tageswerte } = stand;
  if (historie.length === 0) return { kurven: [], html: '<p class="leer">Noch 6 Trainings mit derselben Übung und Methode bis zu deiner ersten Tagesform.</p>' };
  const haerte = haerteteil(stand);
  return {
    kurven: [...(formen.length > 0 ? [['tagesform', {
      name: 'Tagesform', ueberschrift: false, werte: alsWerte(formen), beschreibe: beschreibeForm, mitte: 0,
    }]] : []), ...haerte.kurven],
    html: [
      `<p>Die Tagesform sagt, wie ein Training im Vergleich zu deinem Üblichen lief. So lassen sich ganz verschiedene Übungen vergleichen.</p>${zeichneVerlauf(stand)}`,
      abschnitt('Ruhetage davor', zeichneVergleich(nachRuhetagen(formen, historie), 'mit Tagesform')),
      abschnitt('Energie vor dem Training', zeichneVergleich(nachEnergie(formen, historie), 'mit Tagesform und Energie')),
      abschnitt('Schlaf', zeichneVergleich(nachSchlaf(formen, tageswerte), 'mit Tagesform und Schlafdauer')),
      abschnitt('Trainingslast je Woche', zeichneLast(stand)),
      abschnitt('Gleiche Arbeit, wie anstrengend?', haerte.html),
      abschnitt('Muskelkater', zeichneMuskelkater(stand)),
    ].join(''),
  };
}
