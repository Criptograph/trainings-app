// Prüft den Fortschritt im Programm, das Blockende und den persönlichen Plan (Konzept, Kapitel 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { berechneFortschritt, neuerZusatz, persoenlicherPlan, planAenderung, schluesselVon } from '../../app/fortschritt.js';

// Zwei Blöcke mit je zwei Planwochen zu zwei Einheiten: e1 bis e4 und e5 bis e8
const gruppen = (varianteId) => [{ dauerSekunden: 450, uebungen: [{ varianteId }] }];
const BUCH = Array.from({ length: 8 }, (_, i) => ({
  id: `e${i + 1}`, nummer: i + 1, block: i < 4 ? 1 : 2, blockName: i < 4 ? 'Ausdauer' : 'Kraft',
  planwoche: Math.floor(i / 2) + 1, tag: (i % 2) + 1, methode: 'stufenintervall', gruppen: gruppen(`v${i + 1}`),
}));

let zaehler = 0;
const training = (einheitId, mehr) => {
  zaehler += 1;
  return { id: `t${zaehler}`, art: 'programm', einheitId, beginn: new Date(Date.UTC(2026, 11, 1) + zaehler * 3600000).toISOString(), ...mehr };
};
const machte = (...einheiten) => einheiten.map((id) => training(...id.split('/').slice(0, 1), id.includes('/') ? { runde: Number(id.split('/')[1]) } : {}));
const block = (nummer, mehr) => ({ id: `zyklus-1-block-${nummer}`, block: nummer, ...mehr });
const stand = (trainings, entscheidungen = []) => berechneFortschritt(persoenlicherPlan(BUCH, []), entscheidungen, trainings);
const schluessel = (plaetze) => plaetze.map((platz) => platz.schluessel);

// Nächste Einheit

test('ohne Training beginnt das Programm bei der ersten Einheit, auch wenn der Plan ungeordnet gespeichert ist', () => {
  const plan = persoenlicherPlan(BUCH.toReversed(), []);
  const { lage, naechster } = berechneFortschritt(plan, [], []);
  assert.equal(lage, 'laeuft');
  assert.equal(naechster.einheit.id, 'e1');
});

test('ohne Plan gibt es keine nächste Einheit', () => {
  const { lage, naechster } = berechneFortschritt([], [], []);
  assert.equal(lage, 'ohne-plan');
  assert.equal(naechster, undefined);
});

test('jede erledigte Einheit rückt das Programm um eine Einheit vor', () => {
  assert.equal(stand(machte('e1')).naechster.einheit.id, 'e2');
  assert.equal(stand(machte('e1', 'e2')).naechster.einheit.id, 'e3');
});

test('ein Training aus Schritt 5 zählt, obwohl ihm die neuen Angaben fehlen', () => {
  const altes = { id: 'alt', art: 'programm', einheitId: 'e1', methode: 'stufenintervall', beginn: '2026-12-27T18:00:00.000Z' };
  const { naechster, bloecke } = stand([altes]);
  assert.equal(naechster.einheit.id, 'e2');
  assert.equal(bloecke[0].plaetze[0].training.id, 'alt');
});

test('mehrere Trainings derselben Einheit zählen im Programm einmal, das früheste erledigt sie', () => {
  const [erstes, zweites] = machte('e1', 'e1');
  const { naechster, wiederholungen, bloecke } = stand([zweites, erstes]);
  assert.equal(naechster.einheit.id, 'e2');
  assert.equal(bloecke[0].plaetze[0].training.id, erstes.id);
  assert.deepEqual([...wiederholungen], [zweites.id]);
});

test('wer eine andere Einheit vorzieht, bekommt danach die ausgelassene vorgeschlagen', () => {
  const nachDrei = stand(machte('e3'));
  assert.equal(nachDrei.naechster.einheit.id, 'e1');
  assert.deepEqual(schluessel(nachDrei.aktuell.offen), ['e1', 'e2', 'e4']);
});

test('freie Einheiten und Kurztrainings bringen das Programm nicht voran', () => {
  const { naechster, wiederholungen } = stand([training(undefined, { art: 'frei' }), training(undefined, { art: 'kurz' })]);
  assert.equal(naechster.einheit.id, 'e1');
  assert.equal(wiederholungen.size, 0);
});

test('wird ein Training gelöscht oder umgebucht, ist seine Einheit wieder offen', () => {
  const [eins, zwei] = machte('e1', 'e2');
  assert.equal(stand([zwei]).naechster.einheit.id, 'e1');
  assert.equal(stand([{ ...eins, einheitId: 'e3' }, zwei]).naechster.einheit.id, 'e1');
});

// Blockende

const ganzerBlock = () => machte('e1', 'e2', 'e3', 'e4');

test('sind alle Einheiten eines Blocks erledigt, fragt die App am Blockende', () => {
  const { lage, aktuell, naechster, folgender } = stand(ganzerBlock());
  assert.equal(lage, 'blockende');
  assert.equal(aktuell.nummer, 1);
  assert.equal(folgender.nummer, 2);
  assert.equal(naechster, undefined);
});

test('nach „Weiter“ beginnt der nächste Block', () => {
  const { lage, naechster } = stand(ganzerBlock(), [block(1, { abgeschlossen: true })]);
  assert.equal(lage, 'laeuft');
  assert.equal(naechster.einheit.id, 'e5');
});

test('ein Block lässt sich früher abschließen, offene Einheiten halten nicht auf', () => {
  const { naechster, bloecke } = stand(machte('e1'), [block(1, { abgeschlossen: true })]);
  assert.equal(naechster.einheit.id, 'e5');
  assert.equal(bloecke[0].offen.length, 3);
});

test('nach der letzten Einheit des letzten Blocks ist das Programm geschafft', () => {
  const alle = [...ganzerBlock(), ...machte('e5', 'e6', 'e7', 'e8')];
  assert.equal(stand(alle, [block(1, { abgeschlossen: true })]).lage, 'geschafft');
});

test('auch ein früher abgeschlossener letzter Block beendet das Programm', () => {
  const zu = [block(1, { abgeschlossen: true }), block(2, { abgeschlossen: true })];
  const { lage, aktuell } = stand(ganzerBlock(), zu);
  assert.equal(lage, 'geschafft');
  assert.equal(aktuell, undefined);
});

test('gezählt werden die erledigten Einheiten des Programms, ohne Zusatz-Einheiten und Wiederholungen', () => {
  const { erledigt, gesamt } = stand([...ganzerBlock(), ...machte('e1', 'e3/2')], [block(1, { zusatz: 2 })]);
  assert.deepEqual([erledigt, gesamt], [4, 8]);
});

// Verlängern

test('eine Verlängerung um eine Planwoche wiederholt die letzte Planwoche des Blocks', () => {
  const { lage, naechster, aktuell } = stand(ganzerBlock(), [block(1, { zusatz: 2 })]);
  assert.equal(lage, 'laeuft');
  assert.deepEqual(schluessel(aktuell.plaetze), ['e1', 'e2', 'e3', 'e4', 'e3/2', 'e4/2']);
  assert.equal(naechster.schluessel, 'e3/2');
  assert.equal(naechster.runde, 2);
});

test('mehr Zusatz-Einheiten als eine Planwoche beginnen wieder vorne in dieser Woche', () => {
  const { aktuell } = stand([], [block(1, { zusatz: 5 })]);
  assert.deepEqual(schluessel(aktuell.plaetze.slice(4)), ['e3/2', 'e4/2', 'e3/3', 'e4/3', 'e3/4']);
});

test('ein früheres doppeltes Training erledigt keine Zusatz-Einheit', () => {
  assert.equal(stand([...ganzerBlock(), ...machte('e3')], [block(1, { zusatz: 2 })]).naechster.schluessel, 'e3/2');
});

test('sind auch die Zusatz-Einheiten erledigt, fragt die App wieder', () => {
  const trainings = [...ganzerBlock(), ...machte('e3/2', 'e4/2')];
  assert.equal(stand(trainings, [block(1, { zusatz: 2 })]).lage, 'blockende');
});

test('wird die Verlängerung zurückgenommen, bleiben erledigte Zusatz-Einheiten stehen', () => {
  const { aktuell, lage } = stand([...ganzerBlock(), ...machte('e4/2')], [block(1, { zusatz: 0 })]);
  assert.deepEqual(schluessel(aktuell.plaetze), ['e1', 'e2', 'e3', 'e4', 'e4/2']);
  assert.equal(lage, 'blockende');
});

test('verlängern gibt immer so viele offene Einheiten dazu wie gewählt', () => {
  const zusatzVon = (trainings, zusatz, zahl) => neuerZusatz(stand(trainings, [block(1, { zusatz })]).aktuell, zahl);
  assert.equal(zusatzVon([], 0, 2), 2);
  assert.equal(zusatzVon([], 2, 3), 5);
  // e3/2 ist schon erledigt, die Verlängerung war aber zurückgenommen
  assert.equal(zusatzVon(machte('e3/2'), 0, 2), 3);
});

test('jeder Platz im Programm hat eine eindeutige Kennung', () => {
  assert.equal(schluesselVon({ einheitId: 'e3' }), 'e3');
  assert.equal(schluesselVon({ einheitId: 'e3', runde: 1 }), 'e3');
  assert.equal(schluesselVon({ einheitId: 'e3', runde: 2 }), 'e3/2');
});

test('freie Einheiten und Kurztrainings haben je eine feste Kennung für ihren Entwurf', () => {
  assert.equal(schluesselVon({ art: 'programm', einheitId: 'e3' }), 'e3');
  assert.equal(schluesselVon({ art: 'frei' }), 'frei');
  assert.equal(schluesselVon({ art: 'kurz' }), 'kurz');
});

// Persönlicher Plan

test('der persönliche Plan ändert nur die gemeinte Einheit, der Buchplan bleibt erhalten', () => {
  const vorher = structuredClone(BUCH);
  const plan = persoenlicherPlan(BUCH, [{ id: 'abweichung-e1', einheitId: 'e1', gruppen: gruppen('x') }]);
  assert.deepEqual(plan[0].gruppen, gruppen('x'));
  assert.deepEqual(plan[0].buchGruppen, gruppen('v1'));
  assert.equal(plan[0].angepasst, true);
  assert.deepEqual(plan[2].gruppen, gruppen('v3'));
  assert.equal(plan[2].angepasst, false);
  assert.deepEqual(BUCH, vorher);
});

test('„Ab jetzt immer“ speichert nur die Abweichung für diese Einheit', () => {
  const [einheit] = persoenlicherPlan(BUCH, []);
  assert.deepEqual(planAenderung(einheit, gruppen('x')),
    [['planabweichungen', { id: 'abweichung-e1', einheitId: 'e1', gruppen: gruppen('x') }]]);
});

test('entspricht die Einheit wieder dem Buch, wird die Abweichung als gelöscht markiert', () => {
  const [einheit] = persoenlicherPlan(BUCH, [{ id: 'abweichung-e1', einheitId: 'e1', gruppen: gruppen('x') }]);
  assert.deepEqual(planAenderung(einheit, gruppen('v1')),
    [['planabweichungen', { id: 'abweichung-e1', einheitId: 'e1', gruppen: gruppen('v1'), geloescht: true }]]);
});

test('wer am Buchplan nichts ändert, erzeugt keinen Eintrag', () => {
  const [einheit] = persoenlicherPlan(BUCH, []);
  assert.deepEqual(planAenderung(einheit, gruppen('v1')), []);
});
