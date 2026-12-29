// Prüft den Ablauf eines Zyklus: Programmende, Abschluss, Pause und Neubeginn (Konzept, Kapitel 3.4, 6.2 und 8.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueVariante, OHNE_BAUSTEINE } from '../../app/bausteine.js';
import { berechneBildstand } from '../../app/bildstand.js';
import { planAenderung, schluesselVon } from '../../app/fortschritt.js';
import { bewerteWochen, wirksameZeitraeume } from '../../app/streak.js';
import {
  abschlussDurchTest, berechneProgramm, letzterTrainingstag, oeffneZyklus, pruefeAbschluss, schliesseZyklus,
} from '../../app/zyklus.js';

const V = {
  normal: neueVariante('uebung-liegestuetz', OHNE_BAUSTEINE),
  kg5: neueVariante('uebung-liegestuetz', { gewichtKg: 5 }),
  kg10: neueVariante('uebung-liegestuetz', { gewichtKg: 10 }),
  dip: neueVariante('uebung-dip', OHNE_BAUSTEINE),
};
const gruppen = (variante) => [{ dauerSekunden: 450, uebungen: [{ varianteId: variante.id, buchtext: 'aus dem Buch', hinweis: 'im Wechsel' }] }];

// Zwei Blöcke mit je zwei Planwochen zu zwei Einheiten: e1 bis e4 und e5 bis e8
const BUCH = Array.from({ length: 8 }, (_, i) => ({
  id: `e${i + 1}`, nummer: i + 1, block: i < 4 ? 1 : 2, blockName: i < 4 ? 'Ausdauer' : 'Kraft',
  planwoche: Math.floor(i / 2) + 1, tag: (i % 2) + 1, methode: 'stufenintervall', gruppen: gruppen(i % 2 ? V.dip : V.normal),
}));

// tag: 1 ist der 1. Januar 2026, ein Donnerstag
const alsTag = (tag) => new Date(Date.UTC(2026, 0, tag)).toISOString().slice(0, 10);
const training = (platz, tag, mehr) => {
  const [einheitId, runde] = platz.split('/');
  return {
    id: `t-${platz}-${tag}`, art: 'programm', einheitId, ...(runde && { runde: Number(runde) }),
    datum: alsTag(tag), beginn: `${alsTag(tag)}T17:00:00.000Z`, ...mehr,
  };
};
const ALLE = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8'];
const ersterZyklus = () => ALLE.map((platz, i) => training(platz, i + 1)); // 1. bis 8. Januar
const zweiter = (platz, tag) => training(platz, tag, { zyklus: 2 });
const block = (nummer, mehr, zyklus = 1) => ({ id: `zyklus-${zyklus}-block-${nummer}`, zyklus, block: nummer, zusatz: 0, abgeschlossen: false, ...mehr });
const WEITER = block(1, { abgeschlossen: true });

const programm = (mehr = {}) => berechneProgramm({
  buchplan: BUCH, abweichungen: [], entscheidungen: [WEITER], trainings: ersterZyklus(), zyklen: [], levelups: [],
  varianten: Object.values(V), ...mehr,
});
const aus = (bereich, eintraege) => eintraege.filter(([name]) => name === bereich).map(([, eintrag]) => eintrag);
const abschluss = (nummer, tag) => aus('zyklen', schliesseZyklus(nummer, alsTag(tag)));
const pause = (nummer, tag) => aus('zeitraeume', schliesseZyklus(nummer, alsTag(tag)));

// Der laufende erste Zyklus

test('ohne Angabe gehören Trainings und Entscheidungen zum ersten Zyklus', () => {
  const alt = programm({ trainings: ersterZyklus().slice(0, 3), entscheidungen: [] });
  assert.deepEqual([alt.zyklus, alt.begonnen, alt.lage, alt.naechster.schluessel, alt.erledigt], [1, true, 'laeuft', 'e4', 3]);
  const ohneAngabe = programm({ entscheidungen: [{ id: 'zyklus-1-block-1', block: 1, abgeschlossen: true }], trainings: ersterZyklus().slice(0, 4) });
  assert.equal(ohneAngabe.naechster.schluessel, 'e5');
});

test('ganz am Anfang läuft der erste Zyklus, eine Pause gibt es nicht', () => {
  const { zyklus, begonnen, naechster } = programm({ trainings: [], entscheidungen: [] });
  assert.deepEqual([zyklus, begonnen, naechster.schluessel], [1, true, 'e1']);
});

test('ohne Plan bleibt die App beim Hinweis zum Importieren', () => {
  assert.equal(programm({ buchplan: [], trainings: [], entscheidungen: [] }).lage, 'ohne-plan');
});

test('Level-ups ändern den Plan im laufenden Zyklus nicht', () => {
  const { plan } = programm({ trainings: ersterZyklus().slice(0, 3), levelups: [aufstieg('t-e3-3', V.normal, V.kg5)] });
  assert.ok(plan.every((einheit) => einheit.gruppen === einheit.buchGruppen));
});

// Programm geschafft

test('nach der letzten Einheit ist das Programm geschafft, der Zyklus aber noch nicht abgeschlossen', () => {
  const { lage, zyklus, begonnen, naechster } = programm();
  assert.deepEqual([lage, zyklus, begonnen, naechster], ['geschafft', 1, true, undefined]);
});

test('ein verlängerter letzter Block hält das Programm offen, bis auch die Zusatz-Einheiten erledigt sind', () => {
  const entscheidungen = [WEITER, block(2, { zusatz: 1 })];
  assert.deepEqual([programm({ entscheidungen }).lage, programm({ entscheidungen }).naechster.schluessel], ['laeuft', 'e7/2']);
  assert.equal(programm({ entscheidungen, trainings: [...ersterZyklus(), training('e7/2', 9)] }).lage, 'geschafft');
});

test('auch ein früher abgeschlossener letzter Block beendet das Programm', () => {
  const entscheidungen = [WEITER, block(2, { abgeschlossen: true })];
  assert.equal(programm({ entscheidungen, trainings: ersterZyklus().slice(0, 5) }).lage, 'geschafft');
});

// Abschluss und Pause

test('der Abschluss speichert das Ende des Zyklus und 14 Tage Pause, beides mit fester Kennung', () => {
  assert.deepEqual(schliesseZyklus(1, '2026-01-10'), [
    ['zyklen', { id: 'zyklus-1', nummer: 1, ende: '2026-01-10' }],
    ['zeitraeume', { id: 'zykluspause-1', art: 'zykluspause', zyklus: 1, beginn: '2026-01-10', ende: '2026-01-23' }],
  ]);
});

test('nach dem Abschluss schlägt die App die erste Einheit des neuen Zyklus vor, begonnen hat er noch nicht', () => {
  const neu = programm({ zyklen: abschluss(1, 10) });
  assert.deepEqual([neu.zyklus, neu.begonnen, neu.lage, neu.erledigt], [2, false, 'laeuft', 0]);
  assert.equal(neu.naechster.schluessel, 'zyklus-2/e1');
  assert.equal(neu.naechster.einheit.zyklus, 2);
  assert.equal(neu.aktuell.offen.length, 4);
});

test('mit der ersten Programmeinheit hat der neue Zyklus begonnen', () => {
  const neu = programm({ zyklen: abschluss(1, 10), trainings: [...ersterZyklus(), zweiter('e1', 15)] });
  assert.deepEqual([neu.zyklus, neu.begonnen, neu.naechster.schluessel, neu.erledigt], [2, true, 'zyklus-2/e2', 1]);
});

test('freie Einheiten und Kurztrainings beginnen keinen neuen Zyklus', () => {
  const frei = { id: 'frei', art: 'frei', datum: alsTag(12), beginn: `${alsTag(12)}T17:00:00.000Z` };
  assert.equal(programm({ zyklen: abschluss(1, 10), trainings: [...ersterZyklus(), frei] }).begonnen, false);
});

test('Block-Entscheidungen gelten nur in ihrem Zyklus', () => {
  const trainings = [...ersterZyklus(), ...['e1', 'e2', 'e3', 'e4'].map((platz, i) => zweiter(platz, 15 + i))];
  const offen = programm({ zyklen: abschluss(1, 10), trainings });
  assert.equal(offen.lage, 'blockende');
  assert.equal(offen.aktuell.zyklus, 2);
  const weiter = programm({ zyklen: abschluss(1, 10), trainings, entscheidungen: [WEITER, block(1, { abgeschlossen: true }, 2)] });
  assert.equal(weiter.naechster.schluessel, 'zyklus-2/e5');
});

test('nach dem zweiten Zyklus folgt der dritte', () => {
  const trainings = [...ersterZyklus(), ...ALLE.map((platz, i) => zweiter(platz, 20 + i))];
  const entscheidungen = [WEITER, block(1, { abgeschlossen: true }, 2)];
  assert.equal(programm({ zyklen: abschluss(1, 10), trainings, entscheidungen }).lage, 'geschafft');
  const dritter = programm({ zyklen: [...abschluss(1, 10), ...abschluss(2, 30)], trainings, entscheidungen });
  assert.deepEqual([dritter.zyklus, dritter.begonnen, dritter.naechster.schluessel], [3, false, 'zyklus-3/e1']);
});

test('jeder Platz ist auch über die Zyklen hinweg eindeutig, der erste behält seine alte Kennung', () => {
  assert.equal(schluesselVon({ einheitId: 'e3', zyklus: 1 }), 'e3');
  assert.equal(schluesselVon({ einheitId: 'e3', zyklus: 2 }), 'zyklus-2/e3');
  assert.equal(schluesselVon({ einheitId: 'e3', zyklus: 2, runde: 3 }), 'zyklus-2/e3/3');
  assert.equal(schluesselVon({ art: 'frei', zyklus: 2 }), 'frei');
});

// Korrekturen nach dem Zykluswechsel

test('ein gelöschtes Training aus dem alten Zyklus wirft den neuen nicht zurück', () => {
  const trainings = [...ersterZyklus().slice(1), zweiter('e1', 15)];
  const neu = programm({ zyklen: abschluss(1, 10), trainings });
  assert.deepEqual([neu.zyklus, neu.naechster.schluessel], [2, 'zyklus-2/e2']);
  assert.equal(neu.zyklen[0].erledigt, 7);
  assert.equal(programm({ zyklen: abschluss(1, 10), trainings: ersterZyklus().slice(1) }).zyklus, 2);
});

test('wird die einzige Einheit des neuen Zyklus gelöscht, hat er noch nicht begonnen', () => {
  assert.equal(programm({ zyklen: abschluss(1, 10), trainings: ersterZyklus() }).begonnen, false);
});

test('Trainings des neuen Zyklus zählen auch, wenn der Abschluss auf diesem Gerät fehlt', () => {
  const neu = programm({ trainings: [...ersterZyklus(), zweiter('e1', 15)] });
  assert.deepEqual([neu.zyklus, neu.begonnen], [2, true]);
});

test('dieselbe Einheit in zwei Zyklen ist keine Wiederholung, zweimal im selben schon', () => {
  const doppelt = training('e2', 9);
  const { wiederholungen } = programm({ zyklen: abschluss(1, 10), trainings: [...ersterZyklus(), doppelt, zweiter('e1', 15), zweiter('e1', 16)] });
  assert.deepEqual([...wiederholungen].sort(), [doppelt.id, 't-e1-16'].sort());
});

test('jeder Zyklus lässt sich einzeln ansehen, der neueste steht zuletzt', () => {
  const { zyklen } = programm({ zyklen: abschluss(1, 10), trainings: [...ersterZyklus(), zweiter('e1', 15)] });
  assert.deepEqual(zyklen.map(({ zyklus, erledigt, abschluss: eintrag }) => [zyklus, erledigt, eintrag?.ende]), [[1, 8, '2026-01-10'], [2, 1, undefined]]);
});

test('wieder öffnen nimmt Abschluss und Pause zurück', () => {
  const eintraege = schliesseZyklus(1, '2026-01-10').map(([bereich, eintrag]) => [bereich, { ...eintrag, geaendert: 'x' }]);
  const daten = { zyklen: aus('zyklen', eintraege), zeitraeume: [{ id: 'anderer', art: 'urlaub' }, ...aus('zeitraeume', eintraege)] };
  assert.deepEqual(oeffneZyklus(1, daten).map(([bereich, { id, geloescht }]) => [bereich, id, geloescht]),
    [['zyklen', 'zyklus-1', true], ['zeitraeume', 'zykluspause-1', true]]);
});

// Tag des Abschlusses

test('abschließen geht vom letzten Training bis heute', () => {
  assert.equal(letzterTrainingstag(programm()), '2026-01-08');
  assert.equal(pruefeAbschluss('2026-01-08', programm(), '2026-01-12'), '');
  assert.equal(pruefeAbschluss('2026-01-12', programm(), '2026-01-12'), '');
  assert.match(pruefeAbschluss('2026-01-13', programm(), '2026-01-12'), /Zukunft/);
  assert.match(pruefeAbschluss('2026-01-07', programm(), '2026-01-12'), /letzten Training/);
  assert.match(pruefeAbschluss('', programm(), '2026-01-12'), /Datum/);
  assert.match(pruefeAbschluss('0026-01-12', programm(), '2026-01-12'), /Jahr/);
});

const ablage = (datum, vorZyklus) => ({ id: `test-${vorZyklus}`, art: 'test', vorZyklus, datum });

test('der Abschlusstest schließt den Zyklus ab, die Pause beginnt am Tag des Tests', () => {
  assert.deepEqual(abschlussDurchTest(programm(), ablage('2026-01-11', 2)), schliesseZyklus(1, '2026-01-11'));
});

test('liegt der Test vor dem letzten Training, beginnt die Pause mit dem letzten Training', () => {
  assert.deepEqual(abschlussDurchTest(programm(), ablage('2026-01-05', 2)), schliesseZyklus(1, '2026-01-08'));
});

test('ein Starttest schließt nichts ab, auch nicht nach der letzten Einheit', () => {
  assert.deepEqual(abschlussDurchTest(programm(), ablage('2026-01-11', 1)), []);
  assert.deepEqual(abschlussDurchTest(programm({ trainings: [], entscheidungen: [] }), ablage('2026-01-01', 1)), []);
});

test('ein nachgetragener Abschlusstest ändert die Pause nicht', () => {
  const inDerPause = programm({ zyklen: abschluss(1, 10) });
  assert.deepEqual(abschlussDurchTest(inDerPause, ablage('2026-01-12', 2)), []);
  const imNeuen = programm({ zyklen: abschluss(1, 10), trainings: [...ersterZyklus(), zweiter('e1', 15)] });
  assert.deepEqual(abschlussDurchTest(imNeuen, ablage('2026-01-12', 2)), []);
});

test('bekommt der Abschlusstest ein anderes Datum, zieht die Pause mit', () => {
  const fertig = programm({ zyklen: abschluss(1, 11) });
  assert.deepEqual(abschlussDurchTest(fertig, ablage('2026-01-09', 2), ablage('2026-01-11', 2)), schliesseZyklus(1, '2026-01-09'));
  assert.deepEqual(abschlussDurchTest(fertig, ablage('2026-01-11', 2), ablage('2026-01-11', 2)), []);
});

test('wurde ohne Test abgeschlossen, bleibt die Pause, auch wenn der nachgetragene Test sein Datum ändert', () => {
  const fertig = programm({ zyklen: abschluss(1, 10) });
  assert.deepEqual(abschlussDurchTest(fertig, ablage('2026-01-14', 2), ablage('2026-01-12', 2)), []);
});

// Wie lange die Pause schützt

const wirksam = (zeitraeume, trainings) => wirksameZeitraeume(zeitraeume, trainings).map(({ beginn, ende }) => [beginn, ende]);

test('ohne neues Training dauert die Pause 14 Tage', () => {
  assert.deepEqual(wirksam(pause(1, 10), ersterZyklus()), [['2026-01-10', '2026-01-23']]);
});

test('die nächste Programmeinheit beendet die Pause, der Tag davor ist der letzte', () => {
  assert.deepEqual(wirksam(pause(1, 10), [...ersterZyklus(), zweiter('e2', 17), zweiter('e1', 15)]), [['2026-01-10', '2026-01-14']]);
});

test('freie Trainings und nachgetragene aus dem alten Zyklus beenden die Pause nicht', () => {
  const frei = { id: 'frei', art: 'frei', datum: alsTag(12) };
  assert.deepEqual(wirksam(pause(1, 10), [...ersterZyklus(), frei, training('e8', 13)]), [['2026-01-10', '2026-01-23']]);
});

test('beginnt der neue Zyklus am Tag des Abschlusses, gibt es keine Pause', () => {
  assert.deepEqual(wirksam(pause(1, 10), [...ersterZyklus(), zweiter('e1', 10)]), []);
});

test('die Pause nach dem zweiten Zyklus bleibt von den Trainings des zweiten unberührt', () => {
  const trainings = [...ersterZyklus(), zweiter('e1', 15), { ...zweiter('e1', 40), zyklus: 3 }];
  assert.deepEqual(wirksam([...pause(1, 10), ...pause(2, 30)], trainings), [['2026-01-10', '2026-01-14'], ['2026-01-30', '2026-02-08']]);
});

test('Krankheit und Urlaub bleiben, wie sie sind', () => {
  const andere = [{ id: 'a', art: 'krankheit', beginn: '2026-01-10' }, { id: 'b', art: 'urlaub', beginn: '2026-01-10', ende: '2026-03-10' }];
  assert.deepEqual(wirksameZeitraeume(andere, ersterZyklus()), andere);
});

const ergebnisse = (zeitraeume, trainings, heute) => bewerteWochen({ trainings, bonus: [], zeitraeume }, alsTag(heute)).wochen.map(({ ergebnis }) => ergebnis);

test('die Pause friert den Streak ein, danach gilt wieder die normale Regel', () => {
  // 1. bis 8. Januar trainiert, abgeschlossen am Samstag, 10. Januar. Geschützt bis Freitag, 23. Januar
  assert.deepEqual(ergebnisse(pause(1, 10), ersterZyklus(), 33), ['geschafft', 'geschafft', 'eingefroren', 'eingefroren', 'gerissen', 'offen']);
  assert.deepEqual(ergebnisse([], ersterZyklus(), 33), ['geschafft', 'geschafft', 'gerissen', 'gerissen', 'gerissen', 'offen']);
});

test('beginnt der neue Zyklus mitten in der Woche, ist diese Woche noch geschützt, die nächste nicht mehr', () => {
  // Mittwoch, 14. Januar: ein einziges Training in dieser Woche, danach nichts mehr
  assert.deepEqual(ergebnisse(pause(1, 10), [...ersterZyklus(), zweiter('e1', 14)], 26), ['geschafft', 'geschafft', 'eingefroren', 'gerissen', 'offen']);
});

test('beginnt der neue Zyklus am Montag, zählt für diese Woche die normale Regel', () => {
  assert.deepEqual(ergebnisse(pause(1, 10), [...ersterZyklus(), zweiter('e1', 12)], 19), ['geschafft', 'geschafft', 'gerissen', 'offen']);
});

// Bild

const OHNE_WOCHEN = { wochen: [], streak: 0 };
const bild = (mehr) => berechneBildstand(programm(mehr), OHNE_WOCHEN);

test('in der Pause bleibt das fertige Bild stehen, das neue beginnt mit der ersten Einheit', () => {
  assert.equal(bild().stufe, 8);
  assert.equal(bild({ zyklen: abschluss(1, 10) }).stufe, 8);
  assert.equal(bild({ zyklen: abschluss(1, 10), trainings: [...ersterZyklus(), zweiter('e1', 15)] }).stufe, 1);
});

test('Zusatz-Einheiten aus dem alten Zyklus stehen nicht im neuen Bild', () => {
  const trainings = [...ersterZyklus(), training('e7/2', 9)];
  assert.equal(bild({ trainings }).zusatz, 1);
  assert.equal(bild({ zyklen: abschluss(1, 10), trainings: [...trainings, zweiter('e1', 15)] }).zusatz, 0);
});

// Erreichte Varianten

function aufstieg(trainingId, alte, neue, datum = '2026-01-03') {
  return { id: `levelup-${trainingId}-${neue.id}`, trainingId, datum, erstellt: '2026-01-03T18:00:00.000Z', uebungId: neue.uebungId, alteVarianteId: alte.id, neueVarianteId: neue.id };
}
const variantenIn = ({ plan }, stelle) => plan[stelle].gruppen[0].uebungen[0].varianteId;
const MIT_5KG = { zyklen: abschluss(1, 10), levelups: [aufstieg('t-e3-3', V.normal, V.kg5)] };

test('der neue Zyklus übernimmt die erreichte Variante in jeder Einheit mit dieser Übung', () => {
  const neu = programm(MIT_5KG);
  assert.deepEqual([0, 2, 4, 6].map((stelle) => variantenIn(neu, stelle)), Array(4).fill(V.kg5.id));
  assert.equal(variantenIn(neu, 1), V.dip.id);
  assert.deepEqual(neu.plan[0].gruppen[0], { dauerSekunden: 450, uebungen: [{ varianteId: V.kg5.id, hinweis: 'im Wechsel' }] });
  assert.equal(neu.plan[0].angepasst, false);
  assert.deepEqual(neu.plan[0].buchGruppen, BUCH[0].gruppen);
});

test('es gilt die zuletzt erreichte Variante', () => {
  const levelups = [aufstieg('t-e5-5', V.kg5, V.kg10, '2026-01-05'), aufstieg('t-e3-3', V.normal, V.kg5)];
  assert.equal(variantenIn(programm({ ...MIT_5KG, levelups }), 0), V.kg10.id);
});

test('ein Level-up im neuen Zyklus ändert dessen Plan nicht, erst den des übernächsten', () => {
  const trainings = [...ersterZyklus(), ...ALLE.map((platz, i) => zweiter(platz, 20 + i))];
  const levelups = [...MIT_5KG.levelups, aufstieg('t-e1-20', V.kg5, V.kg10, '2026-01-20')];
  assert.equal(variantenIn(programm({ ...MIT_5KG, trainings, levelups }), 0), V.kg5.id);
  const dritter = programm({ ...MIT_5KG, zyklen: [...abschluss(1, 10), ...abschluss(2, 30)], trainings, levelups });
  assert.equal(variantenIn(dritter, 0), V.kg10.id);
});

test('ein Level-up aus einer freien Einheit gehört zu dem Zyklus, der gerade lief', () => {
  const frei = (tag) => ({ id: `frei-${tag}`, art: 'frei', datum: alsTag(tag), beginn: `${alsTag(tag)}T09:00:00.000Z` });
  const trainings = [...ersterZyklus(), frei(12), zweiter('e1', 15), frei(16)];
  const mit = (id) => variantenIn(programm({ zyklen: abschluss(1, 10), trainings, levelups: [aufstieg(id, V.normal, V.kg5)] }), 0);
  assert.equal(mit('frei-12'), V.kg5.id);
  assert.equal(mit('frei-16'), V.normal.id);
});

test('wird das Training mit dem Level-up gelöscht, gilt im neuen Zyklus wieder die alte Variante', () => {
  assert.equal(variantenIn(programm({ ...MIT_5KG, levelups: [] }), 0), V.normal.id);
});

test('eigene Änderungen am Plan bleiben im neuen Zyklus und bekommen ebenfalls die erreichte Variante', () => {
  const eigene = [{ dauerSekunden: 600, uebungen: [{ varianteId: V.dip.id }, { varianteId: V.normal.id }] }];
  const [einheit] = programm({ ...MIT_5KG, abweichungen: [{ id: 'abweichung-e1', einheitId: 'e1', gruppen: eigene }] }).plan;
  assert.equal(einheit.angepasst, true);
  assert.deepEqual(einheit.gruppen, [{ dauerSekunden: 600, uebungen: [{ varianteId: V.dip.id }, { varianteId: V.kg5.id }] }]);
});

test('wer im neuen Zyklus bewusst leichter plant, bekommt genau das', () => {
  const [einheit] = programm(MIT_5KG).plan;
  const [[bereich, abweichung]] = planAenderung(einheit, gruppen(V.normal));
  assert.equal(bereich, 'planabweichungen');
  assert.equal(abweichung.zyklus, 2);
  const [danach] = programm({ ...MIT_5KG, abweichungen: [abweichung] }).plan;
  assert.deepEqual(danach.gruppen, gruppen(V.normal));
  // Zurück zur übernommenen Variante heißt: keine eigene Änderung mehr
  assert.deepEqual(planAenderung(danach, einheit.gruppen).map(([, { geloescht }]) => geloescht), [true]);
});
