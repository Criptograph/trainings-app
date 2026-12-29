// Was vor einem Testtermin gilt: Welche Stationen kommen, mit welcher Seite geht es los, und spricht etwas gegen heute?
// (Auftrag, Anhang 1, Teile 1, 3 und 4). Hier wird nur gerechnet. Die App rät, der Nutzer entscheidet.
//
// termine und versuche: alle gespeicherten Einträge aus den Bereichen „testtermine“ und „testversuche“
import { verschiebeTag } from './kalender.js';
import { SEITEN, TERMINARTEN, TESTS } from './testkatalog.js';

const STUNDE_MS = 60 * 60 * 1000;
const ABSTAND_STUNDEN = 48;
const GROSSER_TEST_TAGE = 10;
const WENIG_SCHLAF = 6;
const UEBERLAPPUNGEN = 3; // So oft werden alte und neue Stufe zusammen gemessen.

// buchtests: die Tests vor und nach einem Zyklus. Sie haben keine Uhrzeit, deshalb zählt der Mittag.
// Antwort: { art: 'training' oder 'test', zeit } oder undefined, wenn der Abstand reicht
function juengsteBelastung({ trainings, termine, buchtests }, jetzt) {
  return [
    ...trainings.map(({ ende }) => ({ art: 'training', zeit: Date.parse(ende) })),
    ...termine.map(({ ende }) => ({ art: 'test', zeit: Date.parse(ende) })),
    ...buchtests.map(({ datum }) => ({ art: 'test', zeit: new Date(`${datum}T12:00:00`).getTime() })),
  ].filter(({ zeit }) => jetzt - zeit < ABSTAND_STUNDEN * STUNDE_MS)
    .reduce((letzte, eine) => (letzte && letzte.zeit >= eine.zeit ? letzte : eine), undefined);
}

// Antwort: { art, stunden } oder undefined, wenn der Abstand reicht
export function letzteBelastung(belastungen, jetzt) {
  const letzte = juengsteBelastung(belastungen, jetzt);
  return letzte && { art: letzte.art, stunden: Math.max(0, Math.floor((jetzt - letzte.zeit) / STUNDE_MS)) };
}

// Ab wann ein Test wieder gut vergleichbar ist, in Millisekunden. undefined heißt: ab sofort
export function fruehesterBeginn(belastungen, jetzt) {
  const letzte = juengsteBelastung(belastungen, jetzt);
  return letzte && letzte.zeit + ABSTAND_STUNDEN * STUNDE_MS;
}

export function beschreibeAbstand({ art, stunden }) {
  const wer = art === 'training' ? 'Dein letztes Training' : 'Dein letzter Test';
  const wann = stunden === 0 ? 'noch keine Stunde' : `erst ${stunden} ${stunden === 1 ? 'Stunde' : 'Stunden'}`;
  return `${wer} ist ${wann} her. Mit mindestens ${ABSTAND_STUNDEN} Stunden Abstand sind die Werte besser vergleichbar.`;
}

// Antwort: was heute gegen den Test spricht, als ganze Sätze
export const verschiebeGruende = ({ infekt, schlafStunden }) => [
  infekt && 'Mit einem Infekt solltest du nicht testen. Verschieb den Termin, bis du wieder gesund bist.',
  typeof schlafStunden === 'number' && schlafStunden <= WENIG_SCHLAF
    && `Du hast höchstens ${WENIG_SCHLAF} Stunden geschlafen. An einem ausgeschlafenen Tag sind die Werte aussagekräftiger, verschieb den Termin lieber.`,
].filter(Boolean);

// Antwort: { lage: 'gemacht', 'entfaellt' oder 'offen', datum }
export function kurztestLage(termine, heute) {
  const fertige = (art) => termine.filter((termin) => termin.art === art && !termin.abgebrochen);
  const gemacht = fertige('kurztest').find(({ datum }) => datum.slice(0, 7) === heute.slice(0, 7));
  if (gemacht) return { lage: 'gemacht', datum: gemacht.datum };
  const nah = fertige('grosserTest').find(({ datum }) =>
    datum >= verschiebeTag(heute, -GROSSER_TEST_TAGE) && datum <= verschiebeTag(heute, GROSSER_TEST_TAGE));
  return nah ? { lage: 'entfaellt', datum: nah.datum } : { lage: 'offen' };
}

// Der jüngste Versuch, auf den die Bedingung passt. Versuche ohne ihren Termin zählen nicht.
function letzterVersuch(termine, versuche, bedingung) {
  const beginn = new Map(termine.map((termin) => [termin.id, termin.beginn]));
  return versuche.filter((versuch) => beginn.has(versuch.terminId) && bedingung(versuch))
    .reduce((letzter, versuch) => (!letzter || beginn.get(versuch.terminId) > beginn.get(letzter.terminId) ? versuch : letzter), undefined);
}

// Mit derselben Seite beginnen hieße, dass immer dieselbe ausgeruht ist. Antwort: undefined bei Tests ohne Seiten
export function naechsteStartseite(test, termine, versuche) {
  if (!TESTS[test].seiten) return undefined;
  const letzter = letzterVersuch(termine, versuche, (versuch) => versuch.test === test && versuch.startseite);
  return SEITEN.find((seite) => seite !== letzter?.startseite);
}

export const letzteMessart = (termine, versuche) => letzterVersuch(termine, versuche, ({ messart }) => messart)?.messart ?? 'gezaehlt';

function zaehleUeberlappungen(test, versuche) {
  const stufen = Map.groupBy(versuche.filter((versuch) => versuch.test === test), ({ terminId }) => terminId);
  return [...stufen.values()].filter((einige) => [1, 2].every((stufe) => einige.some((versuch) => versuch.stufe === stufe))).length;
}

// startrolle: 'uebung' oder 'start' bei Terminen der Startphase, siehe startphase.js
// Antwort: { rolle, stationen: [{ name, stufe, startseite }] }. Stationen ohne Messung haben nur einen Namen.
export function planeStationen(art, aufbau, termine, versuche, startrolle) {
  const stationen = TERMINARTEN[art].stationen.flatMap((name) => {
    if (!Object.hasOwn(TESTS, name)) return [{ name }];
    const schwerer = aufbau.stufen?.[name] === 2;
    const stufen = !schwerer ? [1] : zaehleUeberlappungen(name, versuche) < UEBERLAPPUNGEN ? [1, 2] : [2];
    const startseite = naechsteStartseite(name, termine, versuche);
    return stufen.map((stufe) => ({ name, stufe, ...(startseite && { startseite }) }));
  });
  const mitBeiden = stationen.some(({ name }, stelle) => stelle > 0 && stationen[stelle - 1].name === name);
  return { rolle: startrolle ?? (mitBeiden ? 'ueberlappung' : 'regulaer'), stationen };
}
