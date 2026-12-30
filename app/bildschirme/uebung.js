// Verlauf einer Übung, getrennt nach Variante und Methode (Konzept, Kapitel 7.3, und Auftrag, Anhang 2, S11 bis S14 und S19 bis S24).
import { ladeLevelups } from '../archiv.js';
import { zeichneSaeulen } from '../balkenbild.js';
import { teileInBereiche } from '../bereiche.js';
import { beschreibeBestwert } from '../bestwerte.js';
import { alsDatum, alsKurzdatum, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { baueKurve } from '../kurvenbild.js';
import { ladeHistorie } from '../laufend.js';
import { methoden } from '../methoden.js';
import { BAND_AB, bewerteReihe } from '../rauschband.js';
import { beschreibeLeistungswert, medianVon, nenneReihe, STAND_AB, standVerlauf, trainingsreihen } from '../reihen.js';
import { reihenAus, verlaufVon } from '../statistik.js';
import { alsWerte, angabe, ENTDECKUNG, mehrzahl, noch, prozent, zeichneKopf } from '../statistikteile.js';
import { standardGriffeVon } from '../uebungen.js';
import {
  einstiegswerte, haltenUeberSaetze, letztePyramide, levelupWeg, reserveVerlauf, seitenvergleich, zeitBisLevelup,
} from '../uebungsstatistik.js';
import { beschreibeReihe, nenneWert } from '../zahlen.js';

const HALTEZEIT_AB = 5; // Bei Halteübungen beginnt der Stand später (S23).
const HALTEN_AB = 5;
const RESERVE_AB = 8;
const SEITEN_AB = 10;
const UEBERSICHT = ['#/uebungsstatistik', 'Übungen'];

export function zeige(ort, uebungId) {
  ort.innerHTML = `${zeichneKopf('Übung', UEBERSICHT)}<div id="uebung"></div>`;
  const bereich = ort.querySelector('#uebung');
  let raeumeAuf = () => {};

  Promise.all([ladeHistorie(), ladeKatalog(), ladeLevelups()]).then(([historie, katalog, levelups]) => {
    if (!bereich.isConnected) return;
    const uebung = katalog.alleUebungen.find(({ id }) => id === uebungId);
    if (uebung) raeumeAuf = zeichne(bereich, uebung, { historie, katalog, levelups });
    else location.replace(UEBERSICHT[0]);
  }).catch((fehler) => {
    bereich.textContent = `Die Übung lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  return () => raeumeAuf();
}

// Jeder Teil unten gibt { html, kurven } zurück. kurven: [[platz, Angaben für baueKurve()]], platz steht im html als data-kurve.
const ohneEinheit = (wert) => beschreibeLeistungswert({}, wert);
const NICHTS = { html: '', kurven: [] };
const fuegeZusammen = (teile) => ({ html: teile.map(({ html }) => html).join(''), kurven: teile.flatMap(({ kurven }) => kurven) });

// S11 und bei Halteübungen S23: Punkte, Stand und üblicher Bereich
function standteil(reihe, platz) {
  const { art, punkte } = reihe;
  const standAb = art === 'sekunden' ? HALTEZEIT_AB : STAND_AB;
  const stand = standVerlauf(punkte, standAb);
  const { baender, fehlen, aussage } = bewerteReihe(punkte);
  const beschreibe = (wert) => beschreibeLeistungswert(reihe, wert);
  const letztes = baender.at(-1);
  // Nach einem Sprung gilt das alte Band nicht mehr, das neue entsteht erst.
  const gilt = letztes && fehlen === 0;
  const fehlend = [
    stand.length === 0 && `${mehrzahl(standAb - punkte.length, 'Einheit', 'Einheiten')} bis zum Stand`,
    fehlen > 0 && `${mehrzahl(fehlen, 'Einheit', 'Einheiten')} bis ${letztes ? 'zu deinem neuen' : 'zum'} üblichen Bereich`,
  ].filter(Boolean).join(' und ');
  return {
    html: `
      <div data-kurve="${platz}"></div>
      ${aussage ? `<p class="kernaussage"><strong>${aussage}.</strong></p>` : ''}
      ${stand.length === 0 ? '' : `<dl class="lage">${angabe('Stand', beschreibe(stand.at(-1).wert))}${gilt ? angabe('Üblicher Bereich', `${ohneEinheit(Math.max(0, letztes.von))} bis ${beschreibe(letztes.bis)}`) : ''}</dl>`}
      ${fehlend ? `<p class="leer">Noch ${fehlend}.</p>` : ''}
      ${stand.length === 0 ? '' : `<p class="leise">${stand.length === 1 ? 'Dein Stand ist' : 'Punkte sind deine Trainings, die Linie ist dein Stand:'} der Median der letzten 5${stand.length === 1 ? ' Trainings' : ''}.${baender.length > 0 ? ' Der getönte Bereich zeigt, wie stark deine Werte von allein schwanken.' : ''}</p>`}`,
    kurven: [[platz, {
      name: nenneReihe(reihe), werte: alsWerte(punkte), beschreibe, baender,
      schritt: art === 'sekunden' || reihe.methode !== 'stufenintervall' ? 1 : 0.5,
      ...(stand.length > 0 && { linie: { name: 'Stand', werte: alsWerte(stand) } }),
    }]],
  };
}

// S12
function haltenteil(historie, varianteId, platz) {
  const punkte = haltenUeberSaetze(historie, varianteId);
  if (punkte.length === 0) return NICHTS;
  const { anteil, alleVoll } = punkte.at(-1);
  const genug = punkte.length >= HALTEN_AB;
  return {
    html: `
      <h3 class="unterteilung">Halten über die Sätze</h3>
      <p>Zuletzt war Satz 3 bei <strong>${prozent(anteil)}</strong> von Satz 1.</p>
      ${alleVoll ? '<p class="hinweis">Alle Sätze voll. Zeit für die nächste Variante?</p>' : ''}
      ${genug ? `<div data-kurve="${platz}"></div>` : noch(HALTEN_AB - punkte.length, 'Einheit', 'Einheiten', 'mit drei Sätzen bis zur Kurve')}`,
    kurven: genug ? [[platz, { name: 'Satz 3 im Vergleich zu Satz 1', werte: alsWerte(punkte, 'anteil').map((punkt) => ({ ...punkt, wert: punkt.wert * 100 })), schritt: 5, beschreibe: (wert) => prozent(wert / 100) }]] : [],
  };
}

// S24. Gefragt wird nur bei Übungen, die in der Plan-Datei dafür vorgesehen sind.
function reserveteil(historie, varianteId, platz, wirdGefragt) {
  const punkte = reserveVerlauf(historie, varianteId);
  if (punkte.length === 0 && !wirdGefragt) return NICHTS;
  const genug = punkte.length >= RESERVE_AB;
  const mittlere = (feld) => medianVon(punkte.map((punkt) => punkt[feld])).toLocaleString('de-DE');
  const kurve = (name, feld) => [`${platz}-${feld}`, { name, werte: alsWerte(punkte, feld), schritt: 1, beschreibe: (wert) => wert.toLocaleString('de-DE') }];
  return {
    html: `
      <h3 class="unterteilung">Reserve im letzten Satz</h3>
      ${genug ? `
        <p>Im Mittel wären nach Satz 3 noch <strong>${mittlere('reserve')}</strong> gegangen, bei ${mittlere('wiederholungen')} Wiederholungen.</p>
        <div data-kurve="${platz}-reserve"></div><div data-kurve="${platz}-wiederholungen"></div>${ENTDECKUNG}`
      : noch(RESERVE_AB - punkte.length, 'Antwort', 'Antworten', 'zur Reserve bis zur Kurve')}`,
    kurven: genug ? [kurve('Reserve nach Satz 3', 'reserve'), kurve('Wiederholungen in Satz 3', 'wiederholungen')] : [],
  };
}

// S13 und S14
function pyramidenteil(historie, varianteId, platz, einseitig) {
  const pyramide = letztePyramide(historie, varianteId);
  if (!pyramide) return NICHTS;
  const { datum, stufen, hoechste, zeiten, aufwaerts, abwaerts } = pyramide;
  const alsSekunden = (wert) => `${Math.round(wert)}\u00a0s`;
  const mittlere = [[aufwaerts, 'aufwärts'], [abwaerts, 'abwärts']].filter(([wert]) => wert !== undefined);
  return {
    html: `
      <h3 class="unterteilung">Deine Pyramide, ${sicher(alsKurzdatum(datum))}</h3>
      ${zeichneSaeulen({ name: `Stufen vom ${alsKurzdatum(datum, 'long')}${einseitig ? ', Zahl je Seite' : ''}`, hervor: stufen.findIndex(({ nummer }) => nummer === hoechste),
        saeulen: stufen.map((stufe) => ({ name: String(stufe.nummer), langname: `Stufe ${stufe.nummer}`, wert: stufe.wert, text: nenneWert(stufe) })) })}
      <p class="leise">${sicher(beschreibeReihe('stufenintervall', stufen, einseitig))}</p>
      <h3 class="unterteilung">Zeit von Stufe zu Stufe</h3>
      ${zeiten.length === 0 ? '<p class="leer">Dafür braucht es ein Stufenintervall, das du während des Trainings eingetragen hast.</p>' : `
        ${mittlere.length > 0 ? `<dl class="lage">${mittlere.map(([wert, richtung]) => angabe(`Im Mittel ${richtung}`, alsSekunden(wert))).join('')}</dl>` : ''}
        <div data-kurve="${platz}"></div>
        <p class="leise">Enthält deine Pause und das Eintippen.</p>${ENTDECKUNG}`}`,
    kurven: zeiten.length === 0 ? [] : [[platz, {
      name: 'Sekunden seit der Stufe davor', schritt: 5, beschreibe: alsSekunden, spalte: 'Stufe',
      werte: zeiten.map(({ nummer, sekunden }) => ({ zeit: nummer, name: `Stufe ${nummer}`, wert: sekunden })),
    }]],
  };
}

// Stufe und Runden stehen neben dem Stand, weil sie eine eigene Skala haben.
const DAZU = ['stufe', 'runden'];
const dazuteil = (methode, punkte, platz) => fuegeZusammen(reihenAus(methode, punkte).filter(({ groesse }) => DAZU.includes(groesse)).map(({ groesse, name, werte }) => ({
  html: `<div data-kurve="${platz}-${groesse}"></div>`,
  kurven: [[`${platz}-${groesse}`, { name, werte, schritt: 1, beschreibe: (wert) => beschreibeBestwert({ [groesse]: wert }) }]],
})));

function methodenteil({ methode, beste, punkte }, { varianteId, offen, platz, uebung, historie, reihen }) {
  const seine = reihen.filter((reihe) => reihe.varianteId === varianteId && reihe.methode === methode);
  const inhalt = fuegeZusammen([
    ...seine.map((reihe, stelle) => standteil(reihe, `${platz}-stand-${stelle}`)),
    dazuteil(methode, punkte, platz),
    ...(methode === 'intervallsatz' ? [haltenteil(historie, varianteId, `${platz}-halten`), reserveteil(historie, varianteId, `${platz}-reserve`, uebung.reserve)] : []),
    ...(methode === 'stufenintervall' ? [pyramidenteil(historie, varianteId, `${platz}-zeiten`, uebung.einseitig)] : []),
  ]);
  return {
    html: `
      <details class="woche" ${offen ? 'open' : ''}>
        <summary>${methoden[methode].name} <span class="leise">${punkte.length}×</span></summary>
        <p>Bestwert: <strong>${beschreibeBestwert(beste)}</strong></p>
        ${inhalt.html}
      </details>`,
    kurven: inhalt.kurven,
  };
}

// S22
function seitenteil(uebung, historie, katalog) {
  if (!uebung.einseitig) return NICHTS;
  const varianten = new Set(katalog.varianten.filter(({ uebungId }) => uebungId === uebung.id).map(({ id }) => id));
  const { saetze, median, anteil, punkte, hinweis } = seitenvergleich(historie, varianten);
  const kopf = '<h2 class="abschnitt">Links und rechts</h2>';
  if (saetze < SEITEN_AB) return { html: kopf + noch(SEITEN_AB - saetze, 'Satz', 'Sätze', 'mit Zahlen für beide Seiten bis zum Vergleich'), kurven: [] };
  const einheit = (wert) => (uebung.zaehlart === 'sekunden' ? `${wert.toLocaleString('de-DE')}\u00a0s` : mehrzahl(wert, 'Wiederholung', 'Wiederholungen'));
  const nenne = (wert) => (wert === 0 ? 'beide Seiten gleich' : `${wert > 0 ? 'links' : 'rechts'} ${einheit(Math.abs(wert))} mehr`);
  return {
    html: `${kopf}
      <p>Im Mittel über ${saetze.toLocaleString('de-DE')} Sätze: <strong>${nenne(median)}</strong>${median === 0 ? '' : `, das sind ${prozent(Math.abs(anteil))}`}.</p>
      <div data-kurve="seiten"></div>
      ${hinweis ? `<p class="hinweis">In den letzten drei Trainings lag ${hinweis.seite} jedes Mal deutlich vorn, zuletzt um ${hinweis.prozent}\u00a0%. Gib der anderen Seite etwas mehr Aufmerksamkeit.</p>`
        : '<p class="leise">Ein Hinweis erscheint erst, wenn dieselbe Seite dreimal nacheinander deutlich vorn liegt.</p>'}${ENTDECKUNG}`,
    kurven: [['seiten', { name: 'Links minus rechts', werte: alsWerte(punkte), schritt: 1, beschreibe: nenne }]],
  };
}

// S19 bis S21
function wegteil(uebung, { historie, levelups, katalog, reihen }) {
  const weg = levelupWeg(levelups, historie, uebung.id);
  if (weg.length === 0) return '';
  const dauer = (levelup) => {
    const { wochen, einheiten } = zeitBisLevelup(levelup, historie) ?? {};
    return einheiten && `nach ${wochen === 0 ? 'weniger als einer Woche' : mehrzahl(wochen, 'Woche', 'Wochen')} und ${mehrzahl(einheiten, 'Einheit', 'Einheiten')} mit der Variante davor`;
  };
  const einstiege = (levelup) => einstiegswerte(levelup, reihen).map((einer) => (einer.fehlen > 0
    ? `${nenneReihe(einer)}: noch ${mehrzahl(einer.fehlen, 'Einheit', 'Einheiten')} bis zum Einstiegswert`
    : `Einstieg, ${nenneReihe(einer)}: ${beschreibeLeistungswert(einer, einer.neu)}, bei der Variante davor ${beschreibeLeistungswert(einer, einer.alt)}`));
  return `
    <h2 class="abschnitt">Dein Weg</h2>
    <ol class="leiter">${weg.map(({ varianteId, datum, levelup }, stelle) => `
      <li><strong>${sicher(katalog.nameVon(varianteId))}</strong>
        ${[datum && `${levelup ? 'Level-up' : 'Erstes Training'}: ${alsDatum(datum)}`, ...(levelup ? [
          // Führt der Weg nicht von der Stufe darüber weiter, steht da, von welcher Variante er kommt.
          levelup.alteVarianteId !== weg[stelle - 1].varianteId && `vorher ${katalog.nameVon(levelup.alteVarianteId)}`,
          dauer(levelup), ...einstiege(levelup)] : [])]
          .filter(Boolean).map((zeile) => `<span class="leise">${sicher(zeile)}</span>`).join('')}</li>`).join('')}
    </ol>
    <p class="leise">Der Einstiegswert ist der Median der ersten drei Trainings. Verschiedene Varianten lassen sich nicht umrechnen. Wie lange ein Level-up gedauert hat, kann Zufall sein.</p>`;
}

// Zwischen zwei Varianten steht das Level-up, das sie verbindet.
const levelupHinweis = (varianteId, levelups, katalog) => levelups.filter(({ neueVarianteId }) => neueVarianteId === varianteId)
  .map(({ datum, alteVarianteId }) => `<p class="leise">Level-up am ${sicher(alsDatum(datum))}, vorher ${sicher(katalog.nameVon(alteVarianteId))}</p>`).join('');

// Antwort: Funktion zum Aufräumen
function zeichne(bereich, uebung, { historie, katalog, levelups }) {
  const verlauf = verlaufVon(historie, uebung.id, katalog);
  const reihen = trainingsreihen(historie, katalog, new Set([uebung.id]));
  const angaben = [uebung.bereich, uebung.einseitig && 'gezählt wird die kleinere Seite mal zwei', standardGriffeVon(uebung)].filter(Boolean).join(', ');

  const varianten = fuegeZusammen(verlauf.map(({ varianteId, methoden: seineMethoden }, variante) => {
    const teile = fuegeZusammen(seineMethoden.map((eine, stelle) =>
      methodenteil(eine, { varianteId, offen: variante + stelle === 0, platz: `${variante}-${stelle}`, uebung, historie, reihen })));
    return {
      ...teile,
      html: `
        <section class="${variante === 0 ? '' : 'abschnitt'}">
          <h2 class="variante">${sicher(katalog.nameVon(varianteId))}</h2>
          ${teile.html}
          ${levelupHinweis(varianteId, levelups, katalog)}
        </section>`,
    };
  }));
  const seiten = seitenteil(uebung, historie, katalog);

  bereich.innerHTML = `
    <h2>${sicher(uebung.name)}</h2>
    <p class="leise vorschau-angaben">${sicher(angaben)}</p>
    ${verlauf.length === 0 ? '<p class="leer">Für diese Übung hast du noch keine Zahlen eingetragen.</p>' : ''}
    ${varianten.html}
    ${seiten.html}
    ${wegteil(uebung, { historie, levelups, katalog, reihen })}`;

  teileInBereiche(bereich);

  const abbauen = [...varianten.kurven, ...seiten.kurven].map(([platz, kurve]) => baueKurve(bereich.querySelector(`[data-kurve="${platz}"]`), kurve));
  return () => abbauen.forEach((baueAb) => baueAb());
}
