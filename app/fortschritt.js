// Fortschritt im Programm und persönlicher Plan (Konzept, Kapitel 3).
//
// Alles entsteht aus Buchplan, Abweichungen, Block-Entscheidungen und Trainings. Gespeichert wird der Fortschritt nie,
// deshalb stimmt er auch nach Korrekturen und nach einem Import.
//
// Ein Block besteht aus Plätzen. Jeder Platz ist eine Einheit in einer Runde: Runde 1 steht im Buch, ab Runde 2 sind es
// Zusatz-Einheiten aus einer Verlängerung. Ein Training ohne Runde gehört zu Runde 1.
import { weichtAb } from './einheit.js';

const SUCHE_BIS = 200; // So weit wird nach erledigten Zusatz-Einheiten gesucht, das reicht für 40 Planwochen.

// Kennung eines Platzes, zum Beispiel „einheit-05“ oder „einheit-05/2“. Außerhalb des Programms: „frei“ oder „kurz“
export function schluesselVon({ art = 'programm', einheitId, runde = 1 }) {
  if (art !== 'programm') return art;
  return runde > 1 ? `${einheitId}/${runde}` : einheitId;
}

// Persönlicher Plan

// Der Buchplan bleibt als buchGruppen erhalten.
export function persoenlicherPlan(buchplan, abweichungen) {
  const nachEinheit = new Map(abweichungen.map((abweichung) => [abweichung.einheitId, abweichung.gruppen]));
  return buchplan.toSorted((a, b) => a.nummer - b.nummer).map((einheit) => ({
    ...einheit,
    buchGruppen: einheit.gruppen,
    gruppen: nachEinheit.get(einheit.id) ?? einheit.gruppen,
    angepasst: nachEinheit.has(einheit.id),
  }));
}

// Was zu speichern ist, damit die Einheit ab jetzt so aussieht. Antwort: [[bereich, eintrag]], höchstens einer
export function planAenderung({ id, buchGruppen, angepasst }, gruppen) {
  const eintrag = { id: `abweichung-${id}`, einheitId: id, gruppen };
  if (weichtAb(buchGruppen, gruppen)) return [['planabweichungen', eintrag]];
  return angepasst ? [['planabweichungen', { ...eintrag, geloescht: true }]] : [];
}

// Fortschritt

// Zusatz-Einheiten wiederholen die letzte Planwoche des Blocks, so oft wie nötig.
const zusatzPlatz = (woche, stelle) => ({
  einheit: woche[stelle % woche.length], runde: 2 + Math.floor(stelle / woche.length), stelle,
});

function baueBlock(nummer, einheiten, { zusatz = 0, abgeschlossen = false } = {}, trainingVon) {
  const woche = einheiten.filter(({ planwoche }) => planwoche === einheiten.at(-1).planwoche);
  const fertig = ({ einheit, runde, ...mehr }) => {
    const schluessel = schluesselVon({ einheitId: einheit.id, runde });
    return { schluessel, einheit, runde, ...mehr, training: trainingVon(schluessel) };
  };

  const plaetze = einheiten.map((einheit) => fertig({ einheit, runde: 1 }));
  // Erledigte Zusatz-Einheiten bleiben stehen, auch wenn die Verlängerung zurückgenommen ist.
  for (let stelle = 0; stelle < SUCHE_BIS; stelle += 1) {
    const platz = fertig(zusatzPlatz(woche, stelle));
    if (stelle < zusatz || platz.training) plaetze.push(platz);
  }
  return {
    nummer, name: einheiten[0].blockName, zusatz, abgeschlossen, plaetze,
    wochenlaenge: woche.length,
    offen: plaetze.filter(({ training }) => !training),
  };
}

// lage: 'ohne-plan', 'laeuft', 'blockende' (alles erledigt, noch nicht entschieden) oder 'geschafft'
// aktuell: Block, in dem der Nutzer gerade ist. folgender: der Block danach
// naechster: Platz, den die App vorschlägt
// wiederholungen: Kennungen der Trainings, deren Platz schon durch ein früheres erledigt war
export function berechneFortschritt(plan, entscheidungen, trainings) {
  const imProgramm = trainings.filter(({ art }) => art === 'programm').toSorted((a, b) => (a.beginn < b.beginn ? -1 : 1));
  const nachPlatz = Map.groupBy(imProgramm, schluesselVon);
  const nachBlock = new Map(entscheidungen.map((entscheidung) => [entscheidung.block, entscheidung]));

  const bloecke = [...Map.groupBy(plan, ({ block }) => block)].map(([nummer, einheiten]) =>
    baueBlock(nummer, einheiten, nachBlock.get(nummer), (schluessel) => nachPlatz.get(schluessel)?.[0]));
  const aktuell = bloecke.find(({ abgeschlossen }) => !abgeschlossen);
  const folgender = bloecke[bloecke.indexOf(aktuell) + 1];
  const naechster = aktuell?.offen[0];

  let lage = 'geschafft';
  if (plan.length === 0) lage = 'ohne-plan';
  else if (naechster) lage = 'laeuft';
  else if (aktuell && folgender) lage = 'blockende';

  const ausDemBuch = bloecke.flatMap(({ plaetze }) => plaetze).filter(({ runde }) => runde === 1);
  return {
    lage, bloecke, aktuell, naechster,
    folgender: aktuell && folgender,
    erledigt: ausDemBuch.filter(({ training }) => training).length,
    gesamt: plan.length,
    wiederholungen: new Set([...nachPlatz.values()].flatMap((gleiche) => gleiche.slice(1).map(({ id }) => id))),
  };
}

// Neuer Wert für „zusatz“, damit genau so viele offene Zusatz-Einheiten dazukommen, wie der Nutzer will.
export function neuerZusatz({ plaetze, zusatz }, zahl) {
  const erledigt = new Set(plaetze.filter(({ runde, training }) => runde > 1 && training).map(({ stelle }) => stelle));
  let neu = zusatz;
  for (let fehlen = zahl; fehlen > 0; neu += 1) {
    if (!erledigt.has(neu)) fehlen -= 1;
  }
  return neu;
}
