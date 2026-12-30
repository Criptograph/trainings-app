// Statistiken über lange Zeit (Auftrag, Anhang 2, S45 bis S52). Hier wird nur gerechnet, nichts gespeichert.
// historie: gespeicherte Trainings mit ihren Sätzen, das neueste zuerst. zyklen: siehe berechneProgramm() in zyklus.js
import { summeVon, trainierteSekunden } from './auswertung.js';
import { tageZwischen, verschiebeTag } from './kalender.js';
import { mittelVon } from './messwerte.js';
import { bonusZahlen } from './statistik.js';
import { treueVon } from './trainingsstatistik.js';
import { haltenUeberSaetze } from './uebungsstatistik.js';

const KURZ = 90;
const LANG = 365;
const TEMPO_AB = 182; // ein halbes Jahr
const ZYKLEN_AB = 2;
const MEILENSTEIN = 1000;
const MEILENSTEINE_AB = 2;
const PAUSE_AB = 10;

const jahrVon = (tag) => Number(tag.slice(0, 4));
const wiederholungenIn = ({ methode, saetze }, istEinseitig) => summeVon(methode, saetze, istEinseitig);

// S45: Antwort: { kurz, lang, fehlen }, beide { tage, trainings, jeWoche }. Heute zählt als ganzer Tag mit.
// lang reicht höchstens bis zum ersten Training zurück. fehlen: Tage bis zu einem halben Jahr
export function tempovergleich(historie, heute) {
  const seitBeginn = historie.length > 0 ? tageZwischen(historie.at(-1).datum, heute) : 0;
  const zaehle = (tage) => {
    const trainings = historie.filter(({ datum }) => datum > verschiebeTag(heute, -tage)).length;
    return { tage, trainings, jeWoche: trainings / (tage / 7) };
  };
  return { kurz: zaehle(KURZ), lang: zaehle(Math.min(LANG, seitBeginn + 1)), fehlen: Math.max(0, TEMPO_AB - seitBeginn) };
}

// Die Trainings auf den Plätzen eines Blocks. Freie Einheiten, Kurztrainings und doppelt gemachte Einheiten gehören nicht dazu.
const trainingsImBlock = ({ plaetze }, nachId) => plaetze.flatMap(({ training }) => nachId.get(training?.id) ?? []);
const begonnene = (zyklen) => zyklen.filter(({ bloecke }) => bloecke.some(({ plaetze }) => plaetze.some(({ training }) => training)));

// Antwort: { fehlen, bloecke: [rechne(block, [{ zyklus, geplant, trainings }]), …] }, nur Blöcke mit Trainings
function jeBlock(zyklen, historie, rechne) {
  const seine = begonnene(zyklen);
  if (seine.length < ZYKLEN_AB) return { fehlen: ZYKLEN_AB - seine.length, bloecke: [] };
  const nachId = new Map(historie.map((training) => [training.id, training]));
  const teile = seine.flatMap(({ zyklus, bloecke }) => bloecke.map((block) =>
    ({ block, zyklus, geplant: block.plaetze.length, trainings: trainingsImBlock(block, nachId) }))).filter(({ trainings }) => trainings.length > 0);
  return {
    fehlen: 0,
    bloecke: [...Map.groupBy(teile, ({ block }) => block.nummer)].sort(([a], [b]) => a - b)
      .map(([nummer, einige]) => ({ nummer, name: einige[0].block.name, ...rechne(einige) })),
  };
}

// S46: je Block [{ zyklus, einheiten, geplant, treue, wiederholungen, sekunden }]. treue: siehe Plantreue, im Mittel der Trainings
export const zyklenvergleich = (zyklen, historie, istEinseitig) => jeBlock(zyklen, historie, (teile) => ({
  zyklen: teile.map(({ zyklus, geplant, trainings }) => ({
    zyklus, einheiten: trainings.length, geplant,
    treue: mittelVon(trainings.map(treueVon).filter((treue) => treue !== undefined).map(({ gemacht, geplant: vorgesehen }) => gemacht / vorgesehen)),
    wiederholungen: trainings.reduce((summe, training) => summe + wiederholungenIn(training, istEinseitig), 0),
    sekunden: trainings.reduce((summe, { tatsaechlich }) => summe + trainierteSekunden(tatsaechlich), 0),
  })),
}));

// S47: je Block über alle Zyklen { trainings, wiederholungen, halten, reihen }
// wiederholungen: je Training. halten: Satz 3 als Teil von Satz 1, im Mittel, undefined ohne Intervallsätze. reihen: so viele stecken darin
export const blockprofil = (zyklen, historie, istEinseitig) => jeBlock(zyklen, historie, (teile) => {
  const trainings = teile.flatMap((teil) => teil.trainings);
  const varianten = new Set(trainings.flatMap(({ saetze }) => saetze.map(({ varianteId }) => varianteId)));
  const anteile = [...varianten].flatMap((varianteId) => haltenUeberSaetze(trainings, varianteId)).map(({ anteil }) => anteil);
  return {
    trainings: trainings.length,
    wiederholungen: mittelVon(trainings.map((training) => wiederholungenIn(training, istEinseitig))),
    halten: anteile.length > 0 ? mittelVon(anteile) : undefined, reihen: anteile.length,
  };
});

// S49: Antwort: { fehlen, punkte: [{ ziel, datum, beginn, wert }] }. wert: Wochen seit dem Tausend davor oder dem ersten Training
export function meilensteine(historie, istEinseitig) {
  let [summe, seit] = [0, historie.at(-1)?.datum];
  const punkte = historie.toReversed().flatMap((training) => {
    const { datum, beginn } = training;
    const davor = Math.floor(summe / MEILENSTEIN);
    summe += wiederholungenIn(training, istEinseitig);
    return Array.from({ length: Math.floor(summe / MEILENSTEIN) - davor }, (_, stelle) => {
      const wert = tageZwischen(seit, datum) / 7;
      seit = datum;
      return { ziel: (davor + stelle + 1) * MEILENSTEIN, datum, beginn, wert };
    });
  });
  return { fehlen: Math.max(0, MEILENSTEINE_AB * MEILENSTEIN - summe), punkte };
}

// S50: Pausen durch Krankheit, Urlaub oder mindestens zehn Tage ohne Training, die neueste zuerst
// Antwort: [{ arten, beginn, ende, einheiten, fertig }]. Liegt kein Training dazwischen, ist es eine einzige Pause.
// einheiten: Trainings danach, bis die Tagesform wieder bei null oder darüber liegt. fertig: false, solange das noch nicht so ist
export function comebacks(historie, zeitraeume, formen) {
  const trainings = historie.toReversed();
  const luecken = trainings.slice(1).map(({ datum }, stelle) =>
    ({ beginn: verschiebeTag(trainings[stelle].datum, 1), ende: verschiebeTag(datum, -1), arten: [] }))
    .filter(({ beginn, ende }) => tageZwischen(beginn, ende) + 1 >= PAUSE_AB);
  const eingetragene = zeitraeume.filter(({ art, ende }) => ['krankheit', 'urlaub'].includes(art) && ende)
    .map(({ art, beginn, ende }) => ({ beginn, ende, arten: [art] }));

  const pausen = [];
  for (const pause of [...luecken, ...eingetragene].sort((a, b) => (a.beginn < b.beginn ? -1 : 1))) {
    const letzte = pausen.at(-1);
    if (!letzte || trainings.some(({ datum }) => datum > letzte.ende && datum < pause.beginn)) pausen.push({ ...pause });
    else Object.assign(letzte, { ende: [letzte.ende, pause.ende].sort().at(-1), arten: [...new Set([...letzte.arten, ...pause.arten])] });
  }

  const formVon = new Map(formen.map(({ id, wert }) => [id, wert]));
  return pausen.flatMap(({ arten, beginn, ende }) => {
    const danach = trainings.filter(({ datum }) => datum > ende);
    if (danach.length === 0 || !trainings.some(({ datum }) => datum < beginn)) return [];
    const stelle = danach.findIndex(({ id }) => formVon.get(id) >= 0);
    return [{ arten, beginn, ende, einheiten: stelle === -1 ? danach.length : stelle + 1, fertig: stelle !== -1 }];
  }).reverse();
}

// Eine Woche gehört zu dem Monat und Jahr, in dem die meisten ihrer Tage liegen. Das entscheidet der Donnerstag.
export const mitteDerWoche = ({ montag }) => verschiebeTag(montag, 3);

// S51: [{ jahr, zahl }], das neueste Jahr zuerst. Jahre ohne Superwoche fehlen.
export const superwochenJeJahr = (wochen) => [...Map.groupBy(wochen.filter(({ superwoche }) => superwoche), (woche) => jahrVon(mitteDerWoche(woche)))]
  .map(([jahr, seine]) => ({ jahr, zahl: seine.length })).sort((a, b) => b.jahr - a.jahr);

// S52: [{ jahr, arten: [{ name, zahl }] }], das neueste Jahr zuerst, darin die häufigste Art zuerst
export const bonusJeJahr = (bonus, arten) => [...Map.groupBy(bonus, ({ datum }) => jahrVon(datum))]
  .map(([jahr, seine]) => ({ jahr, arten: bonusZahlen(seine, arten) })).sort((a, b) => b.jahr - a.jahr);
