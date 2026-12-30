// Wie die Zyklen aufeinander folgen (Konzept, Kapitel 3.4, 6.2 und 8.3). Hier wird nur gerechnet, nichts gespeichert.
//
// Gespeichert ist nur: wann ein Zyklus abgeschlossen wurde, seine Pause und bei jedem Training ab dem zweiten Zyklus die Nummer.
// Alles andere entsteht jedes Mal neu. So stimmt es auch, wenn sich alte Trainings ändern, fehlen oder dazukommen.
import { berechneFortschritt, persoenlicherPlan, zyklusVon } from './fortschritt.js';
import { erreichteVariante } from './levelup.js';
import { letzterPausentag } from './streak.js';
import { pruefeTag } from './zeitraum.js';

// Zu welchem Zyklus gehört ein Training? Freie Einheiten und Kurztrainings zählen zu dem, der gerade lief.
function ordneZyklenZu(trainings) {
  const imProgramm = trainings.filter(({ art }) => art === 'programm');
  const beginne = [...Map.groupBy(imProgramm, zyklusVon)].map(([zyklus, seine]) =>
    ({ zyklus, beginn: seine.map(({ beginn }) => beginn).sort()[0] }));
  const zyklusDesTrainings = (training) => (training.art === 'programm'
    ? zyklusVon(training)
    : Math.max(1, ...beginne.filter(({ beginn }) => beginn <= training.beginn).map(({ zyklus }) => zyklus)));
  return new Map(trainings.map((training) => [training.id, zyklusDesTrainings(training)]));
}

// Setzt die zuletzt erreichten Varianten ein. levelups: nur die, die für diesen Plan zählen
const uebernimmErreichte = (gruppen, levelups, varianteVon) => (levelups.length === 0 ? gruppen : gruppen.map((gruppe) => ({
  ...gruppe,
  uebungen: gruppe.uebungen.map((uebung) => {
    const varianteId = erreichteVariante(levelups, uebung.varianteId, varianteVon);
    if (!varianteId) return uebung;
    const { buchtext, ...uebrige } = uebung; // Der Buchtext beschreibt die alte Variante.
    return { ...uebrige, varianteId };
  }),
})));

// Antwort: alles aus berechneFortschritt() für den Zyklus, aus dem die nächste Einheit kommt, dazu
// plan: persönlicher Plan in diesem Zyklus
// begonnen: false in der Zeit zwischen dem Abschluss und der ersten Einheit des neuen Zyklus
// zyklen: alle bisherigen einzeln, der neueste zuletzt. Jeder hat plan und abschluss, den gespeicherten Eintrag { nummer, ende }
// imBild: der Zyklus, zu dem das wachsende Bild gehört
// wiederholungen: aus allen Zyklen
export function berechneProgramm({ buchplan, abweichungen, entscheidungen, trainings, zyklen: abschluesse, levelups, varianten }) {
  const nachVariante = new Map(varianten.map((variante) => [variante.id, variante]));
  const zyklusDesTrainings = ordneZyklenZu(trainings);
  const abschlussVon = (zyklus) => abschluesse.find(({ nummer }) => nummer === zyklus);
  const letzter = Math.max(1, ...trainings.filter(({ art }) => art === 'programm').map(zyklusVon), ...abschluesse.map(({ nummer }) => nummer));
  const begonnen = !abschlussVon(letzter);

  const zyklen = Array.from({ length: begonnen ? letzter : letzter + 1 }, (_, stelle) => {
    const zyklus = stelle + 1;
    // Was im laufenden Zyklus erreicht wird, ändert seinen Plan nicht. Es gilt erst ab dem nächsten.
    const uebernimm = (gruppen, abZyklus) => uebernimmErreichte(gruppen, levelups.filter(({ trainingId }) => {
      const erreichtIn = zyklusDesTrainings.get(trainingId);
      return erreichtIn >= abZyklus && erreichtIn < zyklus;
    }), (id) => nachVariante.get(id));
    const plan = persoenlicherPlan(buchplan, abweichungen, { zyklus, uebernimm });
    return { plan, abschluss: abschlussVon(zyklus), ...berechneFortschritt(plan, entscheidungen, trainings, zyklus) };
  });

  return {
    ...zyklen.at(-1),
    begonnen,
    zyklen,
    imBild: zyklen[letzter - 1],
    wiederholungen: new Set(zyklen.flatMap(({ wiederholungen }) => [...wiederholungen])),
  };
}

// Abschließen und wieder öffnen. Antwort: was zu speichern ist, [[bereich, eintrag], …]
// Die festen Kennungen verhindern doppelte Einträge auf zwei Geräten.

export const zyklusanker = (nummer) => `zyklus-${nummer}`;
const kennungen = (nummer) => ({ zyklen: zyklusanker(nummer), zeitraeume: `zykluspause-${nummer}` });

export const schliesseZyklus = (nummer, tag) => [
  ['zyklen', { id: kennungen(nummer).zyklen, nummer, ende: tag }],
  ['zeitraeume', { id: kennungen(nummer).zeitraeume, art: 'zykluspause', zyklus: nummer, beginn: tag, ende: letzterPausentag(tag) }],
];

// gespeicherte: { zyklen, zeitraeume }
export const oeffneZyklus = (nummer, gespeicherte) => Object.entries(kennungen(nummer)).flatMap(([bereich, id]) =>
  gespeicherte[bereich].filter((eintrag) => eintrag.id === id).map((eintrag) => [bereich, { ...eintrag, geloescht: true }]));

// Tag des letzten Trainings in einem Zyklus oder undefined
export const letzterTrainingstag = ({ bloecke }) => bloecke.flatMap(({ plaetze }) => plaetze)
  .flatMap(({ training }) => (training ? [training.datum] : [])).sort().at(-1);

// Antwort: was am Tag des Abschlusses nicht stimmt, sonst leer
export function pruefeAbschluss(tag, zyklus, heute) {
  const zuFrueh = tag < (letzterTrainingstag(zyklus) ?? '') ? 'Dieser Tag liegt vor deinem letzten Training in diesem Zyklus.' : '';
  return pruefeTag(tag, heute) || zuFrueh;
}

// Der Abschlusstest schließt den Zyklus ab (Kapitel 3.4). Die Pause beginnt am Tag des Tests.
// Ändert sich später sein Datum, zieht sie mit. bisher: der Test, wie er gespeichert war, bei einem neuen undefined
export function abschlussDurchTest(programm, { vorZyklus, datum }, bisher) {
  const nummer = vorZyklus - 1;
  const zyklus = programm.zyklen.find((einer) => einer.zyklus === nummer);
  if (zyklus?.lage !== 'geschafft' && !zyklus?.abschluss) return [];
  const pausenbeginn = (tag) => [tag, letzterTrainingstag(zyklus) ?? tag].sort().at(-1);
  const neu = pausenbeginn(datum);
  if (zyklus.abschluss) {
    const durchDiesenTest = bisher && zyklus.abschluss.ende === pausenbeginn(bisher.datum);
    if (!durchDiesenTest || zyklus.abschluss.ende === neu) return [];
  }
  return schliesseZyklus(nummer, neu);
}
