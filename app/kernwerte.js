// Die Kernwerte der Studie: ihre Linien, der Vergleich mit dem Startwert und was die App dazu sagt
// (Auftrag, Anhang 1, Teile 1, 6 und 7). Alles entsteht jedes Mal neu, nichts davon wird gespeichert.
//
// Eine Reihe enthält nur Werte, die sich vergleichen lassen: { test, stufe, messart, punkte }, der älteste Punkt zuerst.
// Ein Punkt: { terminId, art, rolle, beginn, datum, protokollversion, wert, seiten, nummer, gewertet }
// nummer und gewertet gibt es nur in der Startphase. Mit zwei Seiten zählt die schwächere, seiten hält beide fest.
import { tageZwischen } from './kalender.js';
import { MINDESTENS, aufgerundet, grenzenVon, schwellenVon } from './messrauschen.js';
import { mittelVon } from './messwerte.js';
import { ROLLEN, startterminVon } from './starttermine.js';
import { hatAnderenAufbau } from './testaufbau.js';
import { kernmessgroesse, SEITEN, TERMINARTEN, TESTS } from './testkatalog.js';
import { beschreibeKurz, ergebnisseVon } from './testwertung.js';

// So genau, wie der Wert auch dasteht. Sonst läge 9,97 außerhalb, obwohl „10“ zu lesen ist.
export const gerundet = (wert) => Math.round(wert * 10) / 10;

// Der Kernwert aus den Ergebnissen eines Termins. ergebnisse: gleiche Stufe und Messart, je Seite eines
function kernwertAus(name, ergebnisse) {
  if (!TESTS[name].seiten) return { wert: gerundet(ergebnisse[0].wert) };
  const seiten = Object.fromEntries(ergebnisse.map(({ seite, wert }) => [seite, gerundet(wert)]));
  // Fehlt eine Seite, weiß niemand, welche die schwächere ist.
  return SEITEN.every((seite) => seiten[seite] !== undefined) ? { wert: Math.min(...Object.values(seiten)), seiten } : undefined;
}

const passendeTermine = (termine, linie) => termine.filter(({ art }) => TERMINARTEN[art]?.linie === linie).sort((a, b) => (a.beginn < b.beginn ? -1 : 1));

// linie: 'gross' für Startphase, Großen Test und Nachtest, sonst 'kurztest' oder 'zusatztag'
export function kernreihen(name, termine, versuche, linie = 'gross') {
  const nachTermin = Map.groupBy(versuche.filter(({ test, messgroesse }) => test === name && messgroesse === kernmessgroesse(name)), ({ terminId }) => terminId);
  const punkte = passendeTermine(termine, linie).flatMap((termin) => {
    const { id, art, rolle, beginn, datum, protokollversion } = termin;
    const ergebnisse = Map.groupBy(ergebnisseVon(nachTermin.get(id) ?? []), ({ stufe, messart }) => `${stufe}|${messart ?? ''}`);
    return [...ergebnisse.values()].flatMap((seine) => {
      const kernwert = kernwertAus(name, seine);
      const [{ stufe, messart }] = seine;
      return kernwert ? [{ stufe, messart, punkt: { terminId: id, art, rolle, beginn, datum, protokollversion, ...startterminVon(termin, termine), ...kernwert } }] : [];
    });
  });
  return [...Map.groupBy(punkte, ({ stufe, messart }) => `${stufe}|${messart ?? ''}`).values()].map((einige) =>
    ({ test: name, stufe: einige[0].stufe, ...(einige[0].messart && { messart: einige[0].messart }), punkte: einige.map(({ punkt }) => punkt) }));
}

// Werte, aus denen der Startwert entsteht. Eine schwerere Stufe gab es in der Startphase meist noch nicht.
// Dann sind es die Termine, an denen beide Stufen gemessen wurden.
function startpunkte({ stufe, punkte }) {
  const gewertete = punkte.filter(({ gewertet }) => gewertet);
  return gewertete.length > 0 || stufe === 1 ? gewertete : punkte.filter(({ rolle }) => rolle === 'ueberlappung').slice(0, MINDESTENS);
}

// Welche Reihe gilt gerade? Die zuletzt benutzte. Bei zwei Stufen am selben Tag die schwerere, sobald sie einen Startwert hat.
export function hauptreihe(reihen) {
  const rang = (reihe) => (startpunkte(reihe).length >= MINDESTENS ? reihe.stufe : 0);
  return reihen.reduce((beste, reihe) => {
    if (!beste) return reihe;
    const [bisher, neu] = [beste, reihe].map(({ punkte }) => punkte.at(-1).beginn);
    if (bisher !== neu) return neu > bisher ? reihe : beste;
    return rang(reihe) > rang(beste) ? reihe : beste;
  }, undefined);
}

const NACHTEST_TAGE = { von: 2, bis: 7 };
export const gehoertZusammen = (grosser, nachtest) => {
  const tage = tageZwischen(grosser.datum, nachtest.datum);
  return grosser.art === 'grosserTest' && !grosser.nummer && nachtest.art === 'nachtest' && tage >= NACHTEST_TAGE.von && tage <= NACHTEST_TAGE.bis;
};

const paareIn = (punkte) => punkte.slice(1).flatMap((punkt, stelle) => (gehoertZusammen(punkte[stelle], punkt) ? [punkt.wert - punkte[stelle].wert] : []));

// Liegt ein Wert außerhalb des Bandes? Antwort: 'im', 'besser' oder 'schlechter'
export function lageVon(wert, { besserAb, schlechterAb }, wenigerIstBesser) {
  if (wenigerIstBesser ? wert <= besserAb : wert >= besserAb) return 'besser';
  return (wenigerIstBesser ? wert >= schlechterAb : wert <= schlechterAb) ? 'schlechter' : 'im';
}

// Der eine Satz zu den letzten Werten nach dem Start. punkte: mit lage, der älteste zuerst
// beschreibe(wert): der Wert als Text. messung: wie eine einzelne Messung heißt
export function formuliere(punkte, startwert, { wenigerIstBesser, beschreibe, andererAufbau, messung = 'Test' }) {
  const [davor, letzter] = [punkte.at(-2), punkte.at(-1)];
  if (!letzter) return undefined;
  const { lage, wert } = letzter;
  const zweimal = davor?.lage === lage;
  const [darueber, darunter] = wenigerIstBesser ? ['unter', 'über'] : ['über', 'unter'];
  if (lage === 'im') return 'Im üblichen Bereich.';
  if (lage === 'schlechter') {
    return zweimal ? `Zweimal ${darunter} deinem Startbereich. Schau auf Schlaf, Pausen und Belastung.` : `Im üblichen Bereich schwankt das. Der nächste ${messung} zeigt mehr.`;
  }
  if (!zweimal) return `Einmal ${darueber} der Schwelle. Der nächste ${messung} zeigt, ob es bleibt.`;
  const statt = `${beschreibe(wert)} statt ${beschreibe(startwert)}.`;
  return andererAufbau
    ? `Zweimal ${darueber} der Schwelle: ${statt} Dein Testaufbau ist aber anders als in der Startphase, der Unterschied kann auch daran liegen.`
    : `Echter Fortschritt: ${statt}`;
}

// aufbauten: alle Versionen des Testaufbaus
// Antwort: die Reihe, dazu startwerte (Zahl der gewerteten Werte), nachtests (Paare, die das Rauschen verfeinern), startmittel, band { von, bis }, besserAb und schlechterAb,
// start, zwischen, seiten, eigene, grob und s aus schwellenVon(), andererAufbau und aussage. Ohne Startwert fehlt das meiste.
// Jeder Punkt nach der Startphase hat eine lage: 'im', 'besser' oder 'schlechter'.
export function beurteile(reihe, aufbauten = []) {
  const { test, punkte } = reihe;
  const gewertete = startpunkte(reihe);
  const paare = paareIn(punkte);
  const schwellen = schwellenVon(test, {
    werte: gewertete.map(({ wert }) => wert), paare, termine: punkte.length, ...(gewertete.length === 0 && { bezug: punkte.at(-1).wert }),
  });
  if (gewertete.length === 0) return { ...reihe, startwerte: 0, andererAufbau: false, ...schwellen };

  const { wenigerIstBesser } = TESTS[test];
  const startmittel = mittelVon(gewertete.map(({ wert }) => wert));
  const grenzen = grenzenVon(test, startmittel, schwellen.start);
  const letzterStart = gewertete.at(-1);
  // Ein abgebrochener Starttermin steht nur da. Er wird wiederholt.
  const istDanach = ({ beginn, rolle }) => beginn > letzterStart.beginn && !ROLLEN.includes(rolle);
  const mitLage = punkte.map((punkt) => (istDanach(punkt) ? { ...punkt, lage: lageVon(punkt.wert, grenzen, wenigerIstBesser) } : punkt));
  const spaetere = mitLage.filter(istDanach);
  const andererAufbau = spaetere.length > 0 && hatAnderenAufbau(test, letzterStart.protokollversion, spaetere.at(-1).protokollversion, aufbauten);
  return {
    ...reihe, punkte: mitLage, startwerte: gewertete.length, nachtests: paare.length, startmittel, ...schwellen, ...grenzen,
    band: { von: startmittel - schwellen.start, bis: startmittel + schwellen.start },
    andererAufbau, aussage: formuliere(spaetere, startmittel, { wenigerIstBesser, andererAufbau, beschreibe: (wert) => beschreibeKurz(test, wert) }),
  };
}

// Ab hier ist ein Unterschied zwischen zwei einzelnen Tests mehr als das übliche Schwanken.
export const unterschiedAb = (name, zwischen) => aufgerundet(name, zwischen);

// Zwei einzelne Ergebnisse derselben Linie aus ergebnisseVon(). undefined heißt: Für diesen Test gibt es keine Schwelle.
export function istMehrAlsSchwanken(neues, frueheres, termine, versuche) {
  const { test, stufe, messart, messgroesse, einheit } = neues;
  if (test === 'stufentest' && messgroesse !== kernmessgroesse(test)) return undefined;
  const reihe = TESTS[test].kernwert && kernreihen(test, termine, versuche).find((eine) => eine.stufe === stufe && eine.messart === messart);
  const schwellen = schwellenVon(test, {
    werte: reihe ? startpunkte(reihe).map(({ wert }) => wert) : [], paare: reihe ? paareIn(reihe.punkte) : [], bezug: frueheres.wert, einheit,
    termine: new Set(versuche.filter((versuch) => versuch.test === test && versuch.gueltig).map(({ terminId }) => terminId)).size,
  });
  return schwellen && gerundet(Math.abs(neues.wert - frueheres.wert)) >= unterschiedAb(test, schwellen.zwischen);
}

// Rechts und links

// In Prozent des größeren Werts. Über null liegt rechts vorn.
export function unterschiedDerSeiten({ links, rechts }) {
  const groesser = Math.max(links, rechts);
  return groesser > 0 ? ((rechts - links) / groesser) * 100 : 0;
}

const HINWEIS = { termine: 3, prozent: 15 };

// Erst wenn dieselbe Seite dreimal nacheinander deutlich vorn liegt, und um mehr als das eigene Rauschen.
// beurteilung: aus beurteile(). Antwort: { seite, prozent } vom letzten Termin oder undefined
export function seitenhinweis({ punkte, seiten: schwelle }) {
  const letzte = punkte.filter(({ nummer }) => nummer !== 1).slice(-HINWEIS.termine);
  if (letzte.length < HINWEIS.termine || !letzte.every(({ seiten }) => seiten)) return undefined;
  const vorn = letzte.map(({ seiten }) => {
    const prozent = unterschiedDerSeiten(seiten);
    const deutlich = Math.abs(prozent) >= HINWEIS.prozent && Math.abs(seiten.rechts - seiten.links) > schwelle;
    return deutlich ? { seite: prozent > 0 ? 'rechts' : 'links', prozent: Math.round(Math.abs(prozent)) } : undefined;
  });
  return vorn.every((einer) => einer && einer.seite === vorn[0]?.seite) ? vorn.at(-1) : undefined;
}

// Pulserholung (S42): Puls direkt danach minus Puls nach 60 Sekunden, getrennt nach Messart
// Antwort: [{ messart, punkte: [{ terminId, beginn, datum, wert }] }]
export function pulserholung(termine, versuche) {
  const punkte = passendeTermine(termine, 'gross').flatMap(({ id, beginn, datum }) => {
    const ergebnisse = ergebnisseVon(versuche.filter(({ terminId, test }) => terminId === id && test === 'stufentest'));
    const pulsVon = (groesse) => ergebnisse.find(({ messgroesse }) => messgroesse === groesse);
    const [sofort, nach60] = ['pulsSofort', 'pulsNach60'].map(pulsVon);
    return sofort && nach60 ? [{ messart: nach60.messart, punkt: { terminId: id, beginn, datum, wert: sofort.wert - nach60.wert } }] : [];
  });
  return [...Map.groupBy(punkte, ({ messart }) => messart)].map(([messart, einige]) => ({ messart, punkte: einige.map(({ punkt }) => punkt) }));
}

