// Statistik zum Training (Auftrag, Anhang 2, S2 bis S8, S15 und S16, dazu die Bonusaktivitäten).
// Gerechnet wird in trainingsstatistik.js, bei jedem Öffnen frisch aus den Rohdaten.
import { zeichneBalken, zeichneRaster, zeichneSaeulen } from '../balkenbild.js';
import { alsKurzdatum, alsUhr, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { baueKurve } from '../kurvenbild.js';
import { ladeHistorie } from '../laufend.js';
import { methoden } from '../methoden.js';
import { beiNeuemTag } from '../neuertag.js';
import { beschreibeLeistungswert, zirkelreihen } from '../reihen.js';
import { zeichneAuswahl } from '../skala.js';
import { bonusZahlen } from '../statistik.js';
import { alsWerte, angabe, ENTDECKUNG, noch, prozent, zeichneKopf } from '../statistikteile.js';
import {
  bereicheZuletzt, lieblingszeit, methodenmix, plantreue, rundenzeiten, TAGE_ZULETZT, trainingsJeWoche, wiederholungenJeMonat, zeitJe,
} from '../trainingsstatistik.js';
import { ladeWochen } from '../wochen.js';

const SAEULEN = { woche: 8, monat: 6 }; // Mehr passen auf dem iPhone nicht beschriftet nebeneinander. Alles steht in der Tabelle.
const BEREICHE_AB = 4;
const MIX_AB = 10;
const ZIRKEL_AB = 2;
const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

const zahl = (wert) => wert.toLocaleString('de-DE');
const abschnitt = (titel, inhalt) => `<h2 class="abschnitt">${titel}</h2>${inhalt}`;
const nenneMonat = (ab, laenge) => new Date(`${ab}T12:00:00`).toLocaleDateString('de-DE', { month: laenge, ...(laenge === 'long' && { year: 'numeric' }) });
const kurzerTag = (tag) => `${Number(tag.slice(8))}.${Number(tag.slice(5, 7))}.`;

export function zeige(ort) {
  ort.innerHTML = `${zeichneKopf('Training')}<div id="trainingsstatistik"></div>`;
  const bereich = ort.querySelector('#trainingsstatistik');
  let abbauen = [];
  let zeitraum = 'woche';
  let stand;

  const lade = () => Promise.all([ladeWochen(), ladeHistorie(), ladeKatalog()]).then(([wochen, historie, katalog]) => {
    if (!bereich.isConnected) return;
    abbauen.forEach((baueAb) => baueAb());
    stand = { ...wochen, historie, katalog };
    bereich.innerHTML = zeichne(stand, zeitraum);
    abbauen = zeichneKurven(bereich, stand);
  }).catch((fehler) => {
    bereich.textContent = `Die Statistik lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  const raeumeTagAuf = beiNeuemTag(lade);

  bereich.addEventListener('click', ({ target }) => {
    const { name, wert } = target.closest('button')?.dataset ?? {};
    if (name !== 'zeitraum') return;
    zeitraum = wert;
    bereich.querySelector('#uebungszeit').innerHTML = zeichneZeit(stand, zeitraum);
    bereich.querySelector(`#zeitraum-${wert}`).focus({ preventScroll: true });
  });

  return () => {
    raeumeTagAuf();
    abbauen.forEach((baueAb) => baueAb());
  };
}

// Alle Zahlen unter den Säulen, der neueste Abschnitt zuerst
const alsTabelle = (spalten, zeilen) => `
  <details class="woche"><summary>Als Tabelle</summary>
    <table class="tabelle"><thead><tr>${spalten.map((spalte) => `<th scope="col">${spalte}</th>`).join('')}</tr></thead>
      <tbody>${zeilen.toReversed().map((zeile) => `<tr>${zeile.map((zelle) => `<td>${sicher(zelle)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  </details>`;

// S7
function zeichnePlantreue(historie) {
  const treue = plantreue(historie);
  if (!treue) return '';
  const { letzte: { gemacht, geplant }, mittel, zahl: trainings } = treue;
  return abschnitt('Plantreue', `
    <p class="kernaussage">Zuletzt <strong>${zahl(gemacht)} von ${zahl(geplant)}</strong> geplanten Übungen gemacht.</p>
    <p class="leise">${trainings === 1 ? 'Ab dem zweiten Training steht hier auch dein Mittel.' : `Im Mittel der letzten ${trainings} Trainings: ${prozent(mittel)}.`} Getauschte Übungen gelten als erledigt.</p>`);
}

// S3
function zeichneZeit({ historie, heute }, art) {
  const abschnitte = zeitJe(art, historie, heute);
  const alsMinuten = (sekunden) => Math.round(sekunden / 60);
  const nenne = (ab) => (art === 'woche' ? `Woche ab ${alsKurzdatum(ab)}` : nenneMonat(ab, 'long'));
  return `
    ${zeichneAuswahl({ name: 'zeitraum', frage: 'Minuten je', optionen: [['woche', 'Woche'], ['monat', 'Monat']], gewaehlt: art })}
    ${zeichneSaeulen({ name: 'Übungszeit in Minuten', saeulen: abschnitte.slice(-SAEULEN[art]).map(({ ab, sekunden }) => ({
      name: art === 'woche' ? kurzerTag(ab) : nenneMonat(ab, 'short'), langname: nenne(ab), text: zahl(alsMinuten(sekunden)), wert: sekunden,
    })) })}
    ${alsTabelle([art === 'woche' ? 'Woche' : 'Monat', 'Minuten'], abschnitte.map(({ ab, sekunden }) => [nenne(ab), zahl(alsMinuten(sekunden))]))}`;
}

// S4
function zeichneWiederholungen({ historie, katalog, heute }) {
  const monate = wiederholungenJeMonat(historie, katalog.istEinseitig, heute);
  if (monate.length < 2) return '<p class="leer">Noch 1 Monat bis zum Vergleich mit dem Vormonat.</p>';
  const [vorher, dieser] = monate.slice(-2);
  const mitZirkel = monate.some(({ zirkel }) => zirkel > 0);
  const satz = ({ ab, summe, zirkel }, zusatz = '') =>
    angabe(`${nenneMonat(ab, 'long')}${zusatz}`, `${zahl(summe)}${zirkel > 0 ? `, davon ${zahl(zirkel)} im Zirkel laut Plan` : ''}`);
  return `
    <dl class="lage">${satz(dieser, ' bisher')}${satz(vorher)}</dl>
    ${zeichneSaeulen({ name: 'Wiederholungen je Monat', saeulen: monate.slice(-SAEULEN.monat).map(({ ab, summe, zirkel }) => ({
      name: nenneMonat(ab, 'short'), langname: nenneMonat(ab, 'long'), text: zahl(summe), wert: summe, davon: zirkel,
    })) })}
    ${mitZirkel ? '<p class="leise">Blasser Teil: im Zirkel laut Plan, nicht einzeln gezählt.</p>' : ''}
    ${alsTabelle(['Monat', 'Gesamt', 'Zirkel'], monate.map(({ ab, summe, zirkel }) => [nenneMonat(ab, 'long'), zahl(summe), zahl(zirkel)]))}`;
}

// S6
function zeichneBereiche({ historie, katalog, heute }) {
  const { trainings, bereiche } = bereicheZuletzt(historie, katalog, heute);
  if (trainings < BEREICHE_AB) return noch(BEREICHE_AB - trainings, 'Training', 'Trainings', `in ${TAGE_ZULETZT} Tagen bis zur Verteilung`);
  return `
    <p>So oft war jeder Bereich in den letzten ${TAGE_ZULETZT} Tagen dran.</p>
    ${zeichneBalken(bereiche.map(({ bereich, zahl: wie }) => ({ name: bereich, wert: wie, text: `${wie}×` })))}
    <p class="leise">Jede Übung zählt einmal je Training.</p>`;
}

// S8
const zeichneMix = ({ historie }) => (historie.length < MIX_AB
  ? noch(MIX_AB - historie.length, 'Training', 'Trainings', 'bis zu deinem Methodenmix')
  : zeichneBalken(methodenmix(historie).map(({ methode, zahl: wie, anteil }) =>
    ({ name: methoden[methode].name, wert: wie, text: `${prozent(anteil)} · ${wie}×` }))) + ENTDECKUNG);

// S5
function zeichneLieblingszeit({ historie }) {
  const { felder, haeufigste, fehlen } = lieblingszeit(historie);
  if (fehlen > 0) return noch(fehlen, 'Training', 'Trainings', 'mit Uhrzeit bis zu deiner Lieblingszeit');
  const nenne = ({ tag, stunde }) => `${WOCHENTAGE[tag]} zwischen ${stunde} und ${stunde + 1}\u00a0Uhr`;
  const text = haeufigste.length > 3 ? 'Eine klare Lieblingszeit gibt es noch nicht.'
    : `Am häufigsten beginnst du am ${haeufigste.map(nenne).join(' und am ')}: ${haeufigste.length > 1 ? 'je ' : ''}${zahl(haeufigste[0].zahl)}-mal.`;
  return `<p>${text}</p>${zeichneRaster(felder, `Beginn deiner Trainings. ${text}`)}
    <p class="leise">Nachgetragene Trainings fehlen, bei ihnen ist die Uhrzeit geschätzt.</p>${ENTDECKUNG}`;
}

// S16. Antwort: { html, kurven: [[platz, Angaben für baueKurve()]] }
function zirkelteil({ historie, katalog }) {
  const reihen = zirkelreihen(historie);
  const genug = reihen.filter(({ punkte }) => punkte.length >= ZIRKEL_AB).sort((a, b) => (a.punkte.at(-1).beginn < b.punkte.at(-1).beginn ? 1 : -1));
  const inhalt = ({ gruppen }) => gruppen.flatMap(({ uebungen }) => uebungen)
    .map(({ varianteId, wiederholungen }) => [wiederholungen && katalog.nenneMenge(varianteId, wiederholungen), katalog.nameVon(varianteId)].filter(Boolean).join(' ')).join(', ');
  return {
    html: genug.length === 0
      ? `<p class="leer">${reihen.length === 0 ? 'Noch 2 Zirkel' : 'Noch 1 Zirkel'} mit gleichem Inhalt und gleicher Dauer bis zur Kurve.</p>`
      : genug.map((reihe, stelle) => `<div data-kurve="zirkel-${stelle}"></div><p class="leise">${sicher(inhalt(reihe))}</p>`).join(''),
    kurven: genug.map(({ sekunden, punkte }, stelle) => [`zirkel-${stelle}`, {
      name: `Runden in ${alsUhr(sekunden)} Minuten`, werte: alsWerte(punkte), schritt: 1, beschreibe: (wert) => beschreibeLeistungswert({ methode: 'zirkel' }, wert),
    }]),
  };
}

// S15: der letzte Zirkel und der letzte Supersatz, bei denen es Uhrzeiten gibt
function zeichneRundenzeiten({ historie }) {
  const teile = ['zirkel', 'supersatz'].flatMap((methode) => {
    const letztes = historie.find((training) => training.methode === methode && rundenzeiten(training).length > 0);
    if (!letztes) return [];
    const gruppen = rundenzeiten(letztes);
    const istZirkel = methode === 'zirkel';
    return [`
      <h3 class="unterteilung">${istZirkel ? 'Letzter Zirkel' : 'Letzter Supersatz'}, ${sicher(alsKurzdatum(letztes.datum))}</h3>
      ${gruppen.map(({ sekunden, median }, nummer) => `
        <p>${gruppen.length > 1 ? `${istZirkel ? 'Zirkel' : 'Paar'} ${nummer + 1}: ` : ''}im Mittel <strong>${alsUhr(Math.round(median))}</strong> ${istZirkel ? 'je Runde' : 'von Eintrag zu Eintrag'}</p>
        ${zeichneSaeulen({ name: istZirkel ? 'Zeit je Runde' : 'Zeit von Eintrag zu Eintrag', saeulen: sekunden.map((wert, stelle) => ({
          name: String(stelle + 2), langname: `${istZirkel ? 'Runde' : 'Eintrag'} ${stelle + 2}`, wert, text: alsUhr(wert),
        })) })}
        ${sekunden.length > 8 ? alsTabelle([istZirkel ? 'Runde' : 'Eintrag', 'Zeit'], sekunden.map((wert, stelle) => [String(stelle + 2), alsUhr(wert)])) : ''}`).join('')}`];
  });
  if (teile.length === 0) return '<p class="leer">Nach deinem ersten Zirkel oder Supersatz mit zwei Einträgen steht hier, wie viel Zeit dazwischen lag.</p>';
  return `${teile.join('')}<p class="leise">Gemessen von Eintrag zu Eintrag. Pausen und das Eintippen stecken mit drin.</p>${ENTDECKUNG}`;
}

function zeichneBonus({ bonus, arten }) {
  const zahlen = bonusZahlen(bonus, arten);
  return zahlen.length === 0 ? '<p class="leer">Noch keine. Du trägst sie über den Plus-Knopf auf dem Startbildschirm ein.</p>'
    : `<dl class="lage">${zahlen.map(({ name, zahl: wie }) => angabe(name, `${zahl(wie)}×`)).join('')}</dl>`;
}

function zeichne(stand, zeitraum) {
  const { historie } = stand;
  const bonus = abschnitt('Bonusaktivitäten', zeichneBonus(stand));
  if (historie.length === 0) return `<p class="leer">Nach deinem ersten Training siehst du hier deine Übungszeit und mehr.</p>${bonus}`;
  const { fehlen } = trainingsJeWoche(stand);
  return [
    abschnitt('Übungszeit', `<div id="uebungszeit">${zeichneZeit(stand, zeitraum)}</div>`),
    abschnitt('Trainings je Woche', fehlen > 0 ? noch(fehlen, 'abgeschlossene Woche', 'abgeschlossene Wochen', 'bis zur Kurve') : `
      <div data-kurve="wochen"></div>
      <p class="leise">Mittel der letzten 8 abgeschlossenen Wochen. Wochen, in denen du ganz krank warst oder Zykluspause hattest, fehlen.</p>`),
    abschnitt('Wiederholungen je Monat', zeichneWiederholungen(stand)),
    abschnitt('Drücken, Ziehen, Beine, Core', zeichneBereiche(stand)),
    zeichnePlantreue(historie),
    abschnitt('Runden im Zirkel', zirkelteil(stand).html),
    abschnitt('Zeit je Runde', zeichneRundenzeiten(stand)),
    abschnitt('Methodenmix', zeichneMix(stand)),
    abschnitt('Lieblingszeit', zeichneLieblingszeit(stand)),
    bonus,
  ].join('');
}

// Antwort: Funktionen zum Aufräumen
function zeichneKurven(bereich, stand) {
  if (stand.historie.length === 0) return [];
  const { punkte } = trainingsJeWoche(stand);
  const kurven = [...(punkte.length > 0 ? [['wochen', {
    name: 'Trainings je Woche', ueberschrift: false, werte: punkte, spalte: 'Woche ab',
    beschreibe: (wert) => `${(Math.round(wert * 10) / 10).toLocaleString('de-DE')} je\u00a0Woche`,
  }]] : []), ...zirkelteil(stand).kurven];
  return kurven.map(([platz, angaben]) => baueKurve(bereich.querySelector(`[data-kurve="${platz}"]`), angaben));
}
