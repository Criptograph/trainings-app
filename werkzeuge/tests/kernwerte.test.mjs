// Prüft die Kernwerte: Linien, Startwert, Band und was die App dazu sagt (Auftrag, Anhang 1, Teile 1, 6 und 7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { beurteile, hauptreihe, istMehrAlsSchwanken, kernreihen, pulserholung, seitenhinweis, unterschiedDerSeiten } from '../../app/kernwerte.js';

const TAG = 24 * 60 * 60 * 1000;
const zeit = (tag) => new Date(Date.UTC(2027, 0, 4, 9) + tag * TAG).toISOString();
const EINHEIT = {
  liegestuetze: ['wiederholungen', 'wiederholungen'], stufentest: ['pulsNach60', 'schlaegeProMinute'], seitstuetz: ['haltezeit', 'sekunden'], knieZurWand: ['abstand', 'cm'],
};
// plan: [[tag, art, rolle, wert oder { links, rechts }, mehr], …]
function studie(name, plan) {
  const [messgroesse, einheit] = EINHEIT[name];
  const termine = plan.map(([tag, art, rolle, , mehr], stelle) =>
    ({ id: `t${stelle}`, art, rolle, beginn: zeit(tag), datum: zeit(tag).slice(0, 10), protokollversion: 1, ...mehr?.termin }));
  const versuche = plan.flatMap(([, , , wert, mehr], stelle) => Object.entries(typeof wert === 'object' ? wert : { ohne: wert }).map(([seite, einer]) => ({
    terminId: `t${stelle}`, test: name, stufe: 1, nummer: 1, messgroesse, einheit, wert: einer, gueltig: true,
    ...(seite !== 'ohne' && { seite }), ...(name === 'stufentest' && { messart: 'uhr' }), ...mehr?.versuch,
  })));
  return { termine, versuche };
}
const START = (...werte) => werte.map((wert, stelle) => [stelle * 3, 'startphase', stelle === 0 ? 'uebung' : 'start', wert]);
const reiheVon = (name, plan) => {
  const { termine, versuche } = studie(name, plan);
  return hauptreihe(kernreihen(name, termine, versuche));
};
const urteil = (name, plan) => beurteile(reiheVon(name, plan));
const LIEGESTUETZE = START(18, 22, 24, 23, 21, 23);
const spaeter = (...werte) => werte.map((wert, stelle) => [100 + stelle * 5, stelle % 2 ? 'nachtest' : 'grosserTest', 'regulaer', wert]);

test('Startmittel und Band kommen aus den Terminen 2 bis 6, der erste steht nur da', () => {
  const { startmittel, besserAb, startwerte, punkte, grob } = urteil('liegestuetze', LIEGESTUETZE);
  assert.equal(Math.round(startmittel * 10) / 10, 22.6);
  assert.deepEqual([besserAb, startwerte, grob], [27, 5, false]);
  assert.deepEqual(punkte.map(({ wert }) => wert), [18, 22, 24, 23, 21, 23]);
  assert.deepEqual(punkte.map(({ gewertet }) => gewertet), [false, true, true, true, true, true]);
});

test('was die App sagt: im Bereich, einmal darüber, zweimal darüber', () => {
  const text = (...werte) => urteil('liegestuetze', [...LIEGESTUETZE, ...spaeter(...werte)]).aussage;
  assert.equal(text(), undefined);
  assert.equal(text(25), 'Im üblichen Bereich.');
  assert.equal(text(26), 'Im üblichen Bereich.');
  assert.equal(text(27), 'Einmal über der Schwelle. Der nächste Test zeigt, ob es bleibt.');
  assert.equal(text(27, 28), 'Echter Fortschritt: 28 statt 22,6.');
  assert.equal(text(27, 24), 'Im üblichen Bereich.');
  assert.equal(text(27, 24, 27), 'Einmal über der Schwelle. Der nächste Test zeigt, ob es bleibt.', 'nur nacheinander zählt');
});

test('was die App sagt: einmal und zweimal darunter', () => {
  const text = (...werte) => urteil('liegestuetze', [...LIEGESTUETZE, ...spaeter(...werte)]).aussage;
  assert.equal(text(19), 'Im üblichen Bereich schwankt das. Der nächste Test zeigt mehr.');
  assert.equal(text(19, 18), 'Zweimal unter deinem Startbereich. Schau auf Schlaf, Pausen und Belastung.');
  const getrennt = urteil('liegestuetze', [...LIEGESTUETZE, [100, 'grosserTest', 'regulaer', 18], [200, 'grosserTest', 'regulaer', 27]]);
  assert.equal(getrennt.aussage, 'Einmal über der Schwelle. Der nächste Test zeigt, ob es bleibt.');
});

test('beim Stufentest drehen sich die Texte', () => {
  const start = START(130, 104, 106, 105, 103, 107);
  const text = (...werte) => urteil('stufentest', [...start, ...spaeter(...werte)]).aussage;
  assert.equal(text(90), 'Einmal unter der Schwelle. Der nächste Test zeigt, ob es bleibt.');
  assert.equal(text(90, 91), 'Echter Fortschritt: 91 statt 105.');
  assert.equal(text(125), 'Im üblichen Bereich schwankt das. Der nächste Test zeigt mehr.');
  assert.equal(text(125, 126), 'Zweimal über deinem Startbereich. Schau auf Schlaf, Pausen und Belastung.');
});

test('mit anderem Testaufbau heißt es nie „echter Fortschritt“', () => {
  const { termine, versuche } = studie('liegestuetze', [...LIEGESTUETZE, ...spaeter(30, 31)]);
  termine.slice(-2).forEach((termin) => { termin.protokollversion = 2; });
  const aufbauten = [{ version: 1, griffhoeheCm: 12, stangenhoeheCm: 210 }, { version: 2, griffhoeheCm: 4, stangenhoeheCm: 210 }];
  const reihe = hauptreihe(kernreihen('liegestuetze', termine, versuche));
  const { aussage, andererAufbau } = beurteile(reihe, aufbauten);
  assert.equal(andererAufbau, true);
  assert.equal(aussage, 'Zweimal über der Schwelle: 31 statt 22,6. Dein Testaufbau ist aber anders als in der Startphase, der Unterschied kann auch daran liegen.');
  assert.equal(beurteile(reihe, [aufbauten[0], { ...aufbauten[0], version: 2, stangenhoeheCm: 200 }]).andererAufbau, false, 'Die Stange spielt für Liegestütze keine Rolle.');
});

test('mit zwei Seiten zählt die schwächere, beide bleiben sichtbar', () => {
  const { punkte } = reiheVon('seitstuetz', [[0, 'grosserTest', 'regulaer', { links: 60, rechts: 52 }]]);
  assert.deepEqual([punkte[0].wert, punkte[0].seiten], [52, { links: 60, rechts: 52 }]);
});

test('fehlt eine Seite, gibt es keinen Kernwert', () => {
  assert.equal(reiheVon('seitstuetz', [[0, 'grosserTest', 'regulaer', { links: 60 }]]), undefined);
});

test('nur Startphase, Großer Test und Nachtest liegen in dieser Linie, der Kurztest hat eine eigene', () => {
  const { termine, versuche } = studie('liegestuetze', [...LIEGESTUETZE, [50, 'kurztest', 'regulaer', 30]]);
  assert.equal(hauptreihe(kernreihen('liegestuetze', termine, versuche)).punkte.length, 6);
  assert.deepEqual(kernreihen('liegestuetze', termine, versuche, 'kurztest').map(({ punkte }) => punkte.map(({ wert }) => wert)), [[30]]);
});

test('Stufen und Messarten kommen nie in dieselbe Linie', () => {
  const { termine, versuche } = studie('stufentest', [...START(110, 104, 105, 103), [90, 'grosserTest', 'regulaer', 100, { versuch: { messart: 'gurt' } }]]);
  const reihen = kernreihen('stufentest', termine, versuche);
  assert.deepEqual(reihen.map(({ messart, punkte }) => [messart, punkte.length]), [['uhr', 4], ['gurt', 1]]);
  assert.equal(hauptreihe(reihen).messart, 'gurt', 'die zuletzt benutzte');
  assert.equal(beurteile(hauptreihe(reihen)).startmittel, undefined);
});

test('ungültige Versuche und abgebrochene Starttermine zählen nicht mit', () => {
  const plan = START(18, 22, 24, 23);
  plan[2][4] = { termin: { abgebrochen: true } };
  plan[3][4] = { versuch: { gueltig: false } };
  const { startwerte, punkte } = urteil('liegestuetze', plan);
  assert.equal(startwerte, 1);
  assert.ok(punkte.every(({ lage }) => lage === undefined), 'Auch der abgebrochene bekommt kein Urteil.');
  assert.deepEqual(punkte.map(({ wert }) => wert), [18, 22, 24]);
});

test('bei drei gewerteten Terminen ist die Schwelle noch grob, bei weniger vorläufig', () => {
  assert.equal(urteil('liegestuetze', START(18, 22, 24, 23)).grob, true);
  const zwei = urteil('liegestuetze', START(18, 22, 24));
  assert.deepEqual([zwei.eigene, zwei.besserAb], [false, 28]);
});

test('Großer Test und Nachtest nach 2 bis 7 Tagen verfeinern das Rauschen', () => {
  const s = (...mehr) => urteil('liegestuetze', [...LIEGESTUETZE, ...mehr]).s;
  const ohne = s();
  assert.ok(Math.abs(s([100, 'grosserTest', 'regulaer', 26], [104, 'nachtest', 'regulaer', 24]) - 1.2) < 1e-9);
  assert.equal(s([100, 'grosserTest', 'regulaer', 26], [120, 'nachtest', 'regulaer', 24]), ohne);
  assert.equal(s([100, 'grosserTest', 'regulaer', 26], [104, 'grosserTest', 'regulaer', 24]), ohne);
});

test('eine schwerere Stufe bekommt ihren Startwert aus den drei gemeinsamen Terminen', () => {
  const stufe2 = { versuch: { stufe: 2 } };
  const plan = [[100, 'grosserTest', 'ueberlappung', 20, stufe2], [200, 'grosserTest', 'ueberlappung', 22, stufe2], [300, 'grosserTest', 'ueberlappung', 21, stufe2], [400, 'grosserTest', 'regulaer', 21, stufe2]];
  const { startmittel, startwerte, aussage } = urteil('liegestuetze', plan);
  assert.deepEqual([startmittel, startwerte, aussage], [21, 3, 'Im üblichen Bereich.']);
});

test('Termine vor dem letzten Starttermin bekommen kein Urteil', () => {
  const { aussage, punkte } = urteil('liegestuetze', [[-5, 'grosserTest', 'regulaer', 40], ...LIEGESTUETZE]);
  assert.equal(aussage, undefined);
  assert.equal(punkte[0].lage, undefined);
});

test('Unterschied der Seiten: rechts minus links, geteilt durch den größeren Wert', () => {
  assert.equal(unterschiedDerSeiten({ links: 40, rechts: 50 }), 20);
  assert.equal(unterschiedDerSeiten({ links: 50, rechts: 40 }), -20);
  assert.equal(unterschiedDerSeiten({ links: 0, rechts: 0 }), 0);
});

test('ein Hinweis zu den Seiten kommt erst nach drei Terminen mit derselben Seite vorn', () => {
  const start = START(...[60, 60, 61, 60, 59, 60].map((links) => ({ links, rechts: links })));
  const hinweis = (...paare) => seitenhinweis(beurteile(reiheVon('seitstuetz', [...start, ...spaeter(...paare.map(([links, rechts]) => ({ links, rechts })))])));
  assert.equal(hinweis([60, 80], [60, 80]), undefined);
  assert.deepEqual(hinweis([60, 80], [60, 80], [60, 80]), { seite: 'rechts', prozent: 25 });
  assert.deepEqual(hinweis([80, 60], [80, 60], [80, 60]), { seite: 'links', prozent: 25 });
  assert.equal(hinweis([60, 80], [80, 60], [60, 80]), undefined);
  assert.equal(hinweis([60, 80], [60, 80], [60, 69]), undefined, '13 % sind zu wenig.');
});

test('ein Seitenunterschied innerhalb des eigenen Rauschens gibt keinen Hinweis', () => {
  const start = START({ links: 60, rechts: 60 }, { links: 40, rechts: 40 }, { links: 80, rechts: 80 }, { links: 60, rechts: 60 }, { links: 45, rechts: 45 }, { links: 75, rechts: 75 });
  const plan = [...start, ...spaeter(...Array.from({ length: 3 }, () => ({ links: 60, rechts: 80 })))];
  assert.equal(seitenhinweis(beurteile(reiheVon('seitstuetz', plan))), undefined);
});

test('Pulserholung: Puls am Ende minus Puls nach 60 Sekunden, je Messart eine Reihe', () => {
  const { termine } = studie('stufentest', [[0, 'grosserTest', 'regulaer', 1], [30, 'nachtest', 'regulaer', 1], [60, 'grosserTest', 'regulaer', 1]]);
  const puls = (terminId, messgroesse, wert, messart, einheit = 'schlaegeProMinute') =>
    ({ terminId, test: 'stufentest', stufe: 1, nummer: 1, messgroesse, wert, messart, einheit, gueltig: true });
  const versuche = [
    puls('t0', 'pulsSofort', 34, 'gezaehlt', 'schlaegeIn15s'), puls('t0', 'pulsNach60', 26, 'gezaehlt', 'schlaegeIn15s'),
    puls('t1', 'pulsSofort', 140, 'uhr'), puls('t1', 'pulsNach60', 100, 'uhr'),
    puls('t2', 'pulsSofort', 138, 'uhr'),
  ];
  assert.deepEqual(pulserholung(termine, versuche).map(({ messart, punkte }) => [messart, punkte.map(({ wert }) => wert)]), [['gezaehlt', [32]], ['uhr', [40]]]);
});

test('zwei einzelne Tests: erst über der Schwelle ist es mehr als das übliche Schwanken', () => {
  const { termine, versuche } = studie('liegestuetze', LIEGESTUETZE);
  const ergebnis = (wert, mehr) => ({ test: 'liegestuetze', stufe: 1, messgroesse: 'wiederholungen', einheit: 'wiederholungen', wert, ...mehr });
  const mehr = (neu, alt, angaben) => istMehrAlsSchwanken(ergebnis(neu, angaben), ergebnis(alt, angaben), termine, versuche);
  assert.deepEqual([mehr(26, 22), mehr(27, 22), mehr(17, 22)], [false, true, true], 'eigene Schwelle 4,48');
  assert.deepEqual([mehr(28, 22, { stufe: 2 }), mehr(29, 22, { stufe: 2 })], [false, true], 'vorläufige Schwelle 7');
  assert.equal(mehr(40, 10, { test: 'einbeinstand', messgroesse: 'haltezeit', einheit: 'sekunden' }), undefined);
  assert.equal(mehr(140, 90, { test: 'stufentest', messgroesse: 'pulsSofort', einheit: 'schlaegeProMinute' }), undefined, 'nur der Puls nach 60 Sekunden');
});
