// Prüft die Datenpflege (Auftrag, Anhang 2, S54).
import test from 'node:test';
import assert from 'node:assert/strict';
import { datenpflege, hatAlleZahlen } from '../../app/datenpflege.js';

const satz = (nummer, mehr = {}) => ({ gruppe: 0, stelle: 0, nummer, wiederholungen: 8, ...mehr });
const training = (methode, gruppe, saetze, mehr = {}) => ({ methode, tatsaechlich: [{ uebungen: [{ varianteId: 'a' }], ...gruppe }], saetze, ...mehr });
const intervall = (saetze, mehr, trainiertSekunden = 540) => training('intervallsatz', { dauerSekunden: 540, trainiertSekunden }, saetze, mehr);

test('Sätze und Runden brauchen auf jedem Platz eine Zahl, auch eine Null zählt', () => {
  assert.equal(hatAlleZahlen(intervall([satz(1), satz(2), satz(3, { wiederholungen: 0 })])), true);
  assert.equal(hatAlleZahlen(intervall([satz(1), satz(3)])), false);
  assert.equal(hatAlleZahlen(intervall([satz(1), satz(2)], {}, 400)), true); // vorzeitig beendet: nur zwei volle Sätze
  assert.equal(hatAlleZahlen(intervall([satz(1, { wiederholungen: undefined, sekunden: 30 }), satz(2), satz(3)])), true);
});

test('Stufen und Zirkelrunden brauchen mindestens eine Zahl, jede Übung im Paar ihre eigene', () => {
  assert.equal(hatAlleZahlen(training('stufenintervall', { dauerSekunden: 450, trainiertSekunden: 450 }, [satz(1)])), true);
  assert.equal(hatAlleZahlen(training('zirkel', { dauerSekunden: 1200, trainiertSekunden: 1200 }, [])), false);
  const paar = { dauerSekunden: 480, trainiertSekunden: 480, uebungen: [{ varianteId: 'a' }, { varianteId: 'b' }] };
  assert.equal(hatAlleZahlen(training('supersatz', paar, [satz(1), satz(2)])), false);
  assert.equal(hatAlleZahlen(training('supersatz', paar, [satz(1), satz(2), satz(1, { stelle: 1 }), satz(2, { stelle: 1 })])), true);
});

test('ausgelassene Übungen brauchen keine', () => {
  assert.equal(hatAlleZahlen(intervall([], {}, undefined)), false);
  assert.equal(hatAlleZahlen({ methode: 'intervallsatz', tatsaechlich: [{ ausgelassen: true, uebungen: [{ varianteId: 'a' }] }], saetze: [] }), true);
});

test('Anteil der live eingetragenen Trainings mit Energie, Anstrengung und allen Zahlen, ab 10', () => {
  const voll = [satz(1), satz(2), satz(3)];
  const live = [...Array.from({ length: 7 }, () => intervall(voll, { energieVorher: 3, anstrengung: 0 })),
    intervall(voll, { energieVorher: 3 }), intervall(voll, { anstrengung: 5 }), intervall([satz(1)], { energieVorher: 3, anstrengung: 5 })];
  const stand = datenpflege([...live, intervall([], { nachgetragen: true })]);
  assert.deepEqual(stand, { zahl: 10, fehlen: 0, alles: 0.7, energie: 0.9, anstrengung: 0.9, zahlen: 0.9 });
  assert.equal(datenpflege(live.slice(0, 4)).fehlen, 6);
});
