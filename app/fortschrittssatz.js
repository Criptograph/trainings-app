// Der Satz über der Statistik: Wirst du stärker? (Konzept, Kapitel 7.3) Hier wird nur gerechnet und formuliert, nichts gespeichert.
// Verglichen wird jede Übung in ihrer Variante und Methode mit sich selbst, siehe trainingsreihen() in reihen.js.
import { verschiebeTag, tageZwischen } from './kalender.js';
import { comebacks } from './langzeit.js';
import { trainingsreihen } from './reihen.js';
import { offeneKrankheit } from './zeitraum.js';

const ABSTAND = 56; // So viele Tage liegen zwischen „heute“ und „früher“, wenn es schon so alte Werte gibt.
const URTEIL_AB = 20; // Mit weniger Vergleichen wäre der Satz nur Zufall.
const WENIGER_AB_TAGEN = 21; // Liegen die Werte im Mittel dichter beieinander, sagt ein Rückgang nichts.
const RUHE_NACH_PAUSE = 4; // So viele Trainings nach einer Pause ruht der Vergleich.
const ANFANG_BIS = 24;

const VERLAUF = ['weniger', 'etwas-weniger', 'gleich', 'eher-staerker', 'staerker'];

// Die geplante Dauer der Übung, zu der ein Punkt gehört. uebungsplatz zählt nur, was wirklich dran war.
function dauerVon({ tatsaechlich }, uebungsplatz) {
  const gruppen = tatsaechlich.filter(({ ausgelassen }) => !ausgelassen).flatMap((gruppe) => gruppe.uebungen.map(() => gruppe));
  return gruppen[uebungsplatz - 1]?.dauerSekunden;
}

// Antwort: { mehr, weniger, gleich, anzahl, tage }. tage: mittlerer Abstand zwischen den verglichenen Werten
export function vergleiche(historie, katalog, heute) {
  const trainings = new Map(historie.map((training) => [training.id, training]));
  const ergebnis = { mehr: 0, weniger: 0, gleich: 0, anzahl: 0, tage: 0 };
  for (const { methode, punkte } of trainingsreihen(historie, katalog)) {
    const neu = punkte.at(-1);
    if (punkte.length < 2 || tageZwischen(neu.datum, heute) > ABSTAND) continue;
    // Beim Stufenintervall zählt das Tempo. Sonst sind Summen nur bei gleicher Dauer vergleichbar.
    const dauer = (punkt) => (methode === 'stufenintervall' ? undefined : dauerVon(trainings.get(punkt.id), punkt.uebungsplatz));
    const fruehere = punkte.slice(0, -1).filter((punkt) => dauer(punkt) === dauer(neu));
    if (fruehere.length === 0) continue;
    const alt = fruehere.findLast(({ datum }) => tageZwischen(datum, neu.datum) >= ABSTAND) ?? fruehere[0];
    const unterschied = (neu.wert - alt.wert) / Math.max(neu.wiederholung, alt.wiederholung);
    const genauigkeit = 1e-9; // Gerundete Kommazahlen dürfen eine ganze Wiederholung nicht verschlucken.
    ergebnis[unterschied >= 1 - genauigkeit ? 'mehr' : unterschied <= genauigkeit - 1 ? 'weniger' : 'gleich'] += 1;
    ergebnis.anzahl += 1;
    ergebnis.tage += tageZwischen(alt.datum, neu.datum);
  }
  return { ...ergebnis, tage: ergebnis.anzahl ? ergebnis.tage / ergebnis.anzahl : 0 };
}

function urteilAus({ mehr, weniger, anzahl }) {
  if (anzahl < URTEIL_AB) return undefined;
  const vorsprung = mehr - weniger;
  if (Math.abs(vorsprung) * 3 < anzahl) return 'gleich';
  const deutlich = Math.abs(vorsprung) * 2 >= anzahl;
  if (vorsprung > 0) return deutlich ? 'staerker' : 'eher-staerker';
  return deutlich ? 'weniger' : 'etwas-weniger';
}

// Ein Rückgang steht erst da, wenn er schon vor dem letzten Training galt. Ein schlechter Tag soll niemanden entmutigen.
function urteil(vergleich, historie, katalog, heute) {
  const jetzt = urteilAus(vergleich);
  if (jetzt === undefined || VERLAUF.indexOf(jetzt) >= VERLAUF.indexOf('gleich')) return jetzt;
  const davor = urteilAus(vergleiche(historie.slice(1), katalog, heute)) ?? 'gleich';
  if (vergleich.tage < WENIGER_AB_TAGEN || VERLAUF.indexOf(davor) >= VERLAUF.indexOf('gleich')) return 'gleich';
  return VERLAUF[Math.max(VERLAUF.indexOf(jetzt), VERLAUF.indexOf(davor))];
}

// War die letzte Pause vor so kurzer Zeit, dass der Vergleich noch ruht?
function istZurueck(historie, zeitraeume) {
  const ohneTraining = zeitraeume.filter(({ beginn, ende }) => !historie.some(({ datum }) => datum >= beginn && datum <= (ende ?? datum)));
  const [letzte] = comebacks(historie, ohneTraining, []);
  return letzte !== undefined && letzte.einheiten < RUHE_NACH_PAUSE;
}

// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst. levelups: alle gespeicherten, siehe ladeLevelups()
// Antwort: { lage, trainings, vergleich, zuletzt: { trainings, levelups } }
// lage: 'leer', 'krank', 'zurueck', 'anfang', 'gleich', 'staerker', 'eher-staerker', 'weniger' oder 'etwas-weniger'
export function beurteileFortschritt({ historie, katalog, zeitraeume, levelups, heute }) {
  const vergleich = vergleiche(historie, katalog, heute);
  const seit = verschiebeTag(heute, -ABSTAND);
  const kuerzlich = historie.filter(({ datum }) => datum > seit);
  const ids = new Set(kuerzlich.map(({ id }) => id));
  const zuletzt = { trainings: kuerzlich.length, levelups: levelups.filter(({ trainingId }) => ids.has(trainingId)).length };
  let lage = 'leer';
  if (offeneKrankheit(zeitraeume)) lage = 'krank';
  else if (historie.length > 0) lage = istZurueck(historie, zeitraeume) ? 'zurueck' : urteil(vergleich, historie, katalog, heute) ?? 'anfang';
  return { lage, trainings: historie.length, vergleich, zuletzt };
}

const zaehle = (anzahl, eins, viele) => `${anzahl}\u00a0${anzahl === 1 ? eins : viele}`;
const nenneLevelups = (anzahl) => zaehle(anzahl, 'Level-up', 'Level-ups');

// Antwort: { satz, dazu }. Nie mit „nur“, „leider“ oder einer behaupteten Ursache.
export function formuliereFortschritt({ lage, trainings, vergleich, zuletzt }) {
  const { mehr, weniger, gleich, anzahl, tage } = vergleich;
  const zahlen = `Von ${anzahl} Vergleichen mit früher sind ${mehr} höher, ${weniger} niedriger und ${gleich} gleich.`;
  const mitLevelups = zuletzt.levelups > 0 ? ` Dazu ${nenneLevelups(zuletzt.levelups)} in den letzten 8 Wochen.` : '';
  const nenneTrainings = zaehle(trainings, 'Training', 'Trainings');
  switch (lage) {
    case 'leer':
      return { satz: 'Hier siehst du, ob du stärker wirst.', dazu: 'Nach deinem ersten Training geht es los.' };
    case 'krank':
      return { satz: 'Gute Besserung.', dazu: 'Der Vergleich ruht, bis du wieder gesund bist.' };
    case 'zurueck':
      return { satz: 'Schön, dass du wieder da bist.', dazu: `Nach einer Pause sind weniger Wiederholungen normal. Der Vergleich ruht bis zu deinem ${RUHE_NACH_PAUSE}. Training.` };
    case 'anfang':
      return {
        satz: trainings <= ANFANG_BIS ? `Guter Anfang: ${nenneTrainings}.` : `Schon ${nenneTrainings}.`,
        dazu: anzahl === 0
          ? 'Sobald du eine Übung wiederholst, vergleicht die App sie mit dem Mal davor.'
          : `${anzahl === 1 ? 'Ein Vergleich' : `${anzahl} Vergleiche`} mit früher ${anzahl === 1 ? 'ist' : 'sind'} schon möglich. Ab ${URTEIL_AB} steht hier, ob du stärker wirst.`,
      };
    case 'staerker':
      return { satz: 'Du wirst stärker.', dazu: `Bei ${mehr} von ${anzahl} Vergleichen schaffst du mehr als früher${weniger > 0 ? `, bei ${weniger} weniger` : ''}.${mitLevelups}` };
    case 'eher-staerker':
      return { satz: 'Es sieht nach Fortschritt aus.', dazu: `${zahlen}${mitLevelups}` };
    case 'etwas-weniger':
      return { satz: 'Gerade etwas weniger als früher.', dazu: `${zahlen} Das kann Schwankung sein.${mitLevelups}` };
    case 'weniger':
      return { satz: 'Zurzeit schaffst du weniger als früher.', dazu: `${zahlen} Das kommt vor.${mitLevelups}` };
    default: {
      const geschafft = [zuletzt.levelups > 0 && nenneLevelups(zuletzt.levelups), zaehle(zuletzt.trainings, 'Training', 'Trainings')].filter(Boolean).join(' und ');
      return {
        satz: `${geschafft} in 8 Wochen.`,
        dazu: `Du bist etwa auf deinem Niveau. ${zahlen}${tage < WENIGER_AB_TAGEN ? ' Dazwischen liegt noch wenig Zeit.' : ''}`,
      };
    }
  }
}
