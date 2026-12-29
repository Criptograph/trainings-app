// Prüft Bausteine und die Kennung einer Variante (Konzept, Kapitel 5.1 und 10.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bausteineVon, findeVariante, kennungVon, liesGewicht, neueVariante, nurGewichtAnders, OHNE_BAUSTEINE, pruefeEintrag, vereinheitliche,
  waehlbareWerte, WAHLARTEN,
} from '../../app/bausteine.js';

const LIEGESTUETZ = 'uebung-liegestuetz';
const mit = (bausteine) => ({ ...OHNE_BAUSTEINE, ...bausteine });
const kennung = (bausteine, uebungId = LIEGESTUETZ) => kennungVon(uebungId, mit(bausteine));

// Kennung

test('die Kennung passt zu den Varianten aus der Plan-Datei', () => {
  assert.equal(kennung({}), 'variante-liegestuetz');
  assert.equal(kennung({ winkel: 'Füße erhöht' }), 'variante-liegestuetz--fuesse-erhoeht');
  assert.equal(kennung({ winkel: 'Füße erhöht', haltezeit: '1–3 s' }), 'variante-liegestuetz--fuesse-erhoeht--1-3-s');
  assert.equal(kennung({ winkel: 'Füße am Boden', untergrund: 'Stuhl' }, 'uebung-trizepsdip'), 'variante-trizepsdip--fuesse-am-boden--stuhl');
  assert.equal(kennung({ winkel: 'Beine nach hinten angewinkelt, Fußspitzen auf einem Stuhl' }, 'uebung-trizepsdip'),
    'variante-trizepsdip--beine-nach-hinten-angewinkelt-fussspitzen-auf-einem-stuhl');
});

test('das Gewicht steht hinten in der Kennung, halbe Kilo sind unterscheidbar', () => {
  assert.equal(kennung({ winkel: 'Füße erhöht', gewichtKg: 5 }), 'variante-liegestuetz--fuesse-erhoeht--5-kg');
  const gewichte = [2.5, 25, 5, 2, 1.25, 12.5];
  assert.equal(new Set(gewichte.map((gewichtKg) => kennung({ gewichtKg }))).size, gewichte.length);
});

test('die Reihenfolge, in der die Bausteine gesetzt wurden, ist egal', () => {
  const a = { gewichtKg: 5, winkel: 'Füße erhöht', untergrund: 'Gymnastikball', haltezeit: '1–3 s' };
  const b = Object.fromEntries(Object.entries(a).reverse());
  assert.equal(kennungVon(LIEGESTUETZ, a), kennungVon(LIEGESTUETZ, b));
  assert.equal(kennung({ winkel: 'Füße erhöht, Hände eng' }), kennung({ winkel: 'Hände eng, Füße erhöht' }));
});

test('Schreibweisen, die dasselbe meinen, ergeben dieselbe Kennung', () => {
  for (const winkel of ['füße erhöht', '  Füße   erhöht ', 'Fuesse erhoeht', 'FÜSSE ERHÖHT', 'Füße erhöht'.normalize('NFD'), 'Füße-erhöht.']) {
    assert.equal(kennung({ winkel }), 'variante-liegestuetz--fuesse-erhoeht', winkel);
  }
  for (const haltezeit of ['1-3 s', '1–3s', '1 – 3 s']) assert.equal(kennung({ haltezeit }), kennung({ haltezeit: '1–3 s' }), haltezeit);
});

test('verschiedene Einträge ergeben verschiedene Kennungen, auch in anderer Schrift', () => {
  const eintraege = ['стул', 'мяч', '凳子', '🏀', '🪑', 'Füße hoch', 'Füße tief'];
  assert.equal(new Set(eintraege.map((untergrund) => kennung({ untergrund }))).size, eintraege.length);
});

test('leere Bausteine zählen nicht', () => {
  assert.equal(kennung({ winkel: '', untergrund: undefined, gewichtKg: 0 }), 'variante-liegestuetz');
});

// Varianten finden und anlegen

const BUCH = [
  { id: 'variante-liegestuetz', uebungId: LIEGESTUETZ, ...mit({}) },
  { id: 'variante-liegestuetz--fuesse-erhoeht', uebungId: LIEGESTUETZ, ...mit({ winkel: 'Füße erhöht' }) },
  { id: 'variante-aus-alter-datei', uebungId: LIEGESTUETZ, ...mit({ untergrund: 'Kissen' }) },
  { id: 'variante-trizepsdip--auf-zwei-stuehlen', uebungId: 'uebung-trizepsdip', ...mit({ winkel: 'auf zwei Stühlen' }) },
];

test('eine vorhandene Variante wird gefunden, auch anders geschrieben', () => {
  assert.equal(findeVariante(BUCH, LIEGESTUETZ, mit({ winkel: 'füße  erhöht' })).id, 'variante-liegestuetz--fuesse-erhoeht');
  assert.equal(findeVariante(BUCH, LIEGESTUETZ, mit({ gewichtKg: 5 })), undefined);
  assert.equal(findeVariante(BUCH, 'uebung-trizepsdip', mit({ winkel: 'Füße erhöht' })), undefined);
});

test('eine vorhandene Variante behält ihre Kennung, auch wenn die App sie heute anders bilden würde', () => {
  assert.equal(findeVariante(BUCH, LIEGESTUETZ, mit({ untergrund: 'Kissen' })).id, 'variante-aus-alter-datei');
});

test('eine neue Variante ist als eigene erkennbar und hat alle Bausteine', () => {
  assert.deepEqual(neueVariante(LIEGESTUETZ, { winkel: 'Füße erhöht', gewichtKg: 5 }), {
    id: 'variante-liegestuetz--fuesse-erhoeht--5-kg', uebungId: LIEGESTUETZ, eigen: true,
    gewichtKg: 5, winkel: 'Füße erhöht', griffe: null, untergrund: null, haltezeit: null,
  });
});

test('Bausteine einer Variante enthalten nichts anderes', () => {
  assert.deepEqual(bausteineVon({ ...BUCH[1], erstellt: 'x' }), mit({ winkel: 'Füße erhöht' }));
});

// Eingaben lesen

test('das Gewicht darf mit Komma, Punkt oder „kg“ eingetragen werden', () => {
  assert.equal(liesGewicht('2,5'), 2.5);
  assert.equal(liesGewicht(' 2.5 kg '), 2.5);
  assert.equal(liesGewicht('10'), 10);
  assert.equal(liesGewicht('1,254'), 1.25);
});

test('kein Gewicht heißt ohne Zusatzgewicht', () => {
  for (const text of ['', '  ', '0', '0,0']) assert.equal(liesGewicht(text), null, `„${text}“`);
});

test('unsinnige Gewichte werden nicht angenommen', () => {
  for (const text of ['abc', '-5', '5-10', '1000', '1,2,3', 'NaN']) assert.equal(liesGewicht(text), undefined, text);
});

test('ein eigener Eintrag braucht mindestens einen Buchstaben oder eine Zahl', () => {
  assert.equal(pruefeEintrag('Bank'), '');
  assert.equal(pruefeEintrag('45°'), '');
  assert.equal(pruefeEintrag('стул'), '');
  assert.notEqual(pruefeEintrag('  '), '');
  assert.notEqual(pruefeEintrag('--'), '');
});

test('ein eigener Eintrag übernimmt die Schreibweise, die es schon gibt', () => {
  assert.equal(vereinheitliche('winkel', 'füße erhöht', ['Füße erhöht', 'Hände erhöht']), 'Füße erhöht');
  assert.equal(vereinheitliche('winkel', '  Arme   weit ', ['Füße erhöht']), 'Arme weit');
});

test('eine Haltezeit bekommt ihre Einheit und einen richtigen Strich', () => {
  assert.equal(vereinheitliche('haltezeit', '3', []), '3 s');
  assert.equal(vereinheitliche('haltezeit', '2-4', []), '2–4 s');
  assert.equal(vereinheitliche('haltezeit', '2 - 4 Sekunden', []), '2–4 s');
  assert.equal(vereinheitliche('haltezeit', '1-3s', ['1–3 s']), '1–3 s');
  assert.equal(vereinheitliche('haltezeit', '3 s oben', []), '3 s oben');
});

// Auswahl

test('zur Wahl stehen die Beispiele aus dem Konzept und was das Buch bei dieser Übung kennt', () => {
  assert.deepEqual(waehlbareWerte('winkel', { varianten: BUCH, uebungId: LIEGESTUETZ, benutzte: new Set() }), ['Füße erhöht', 'Hände erhöht']);
  assert.deepEqual(waehlbareWerte('winkel', { varianten: BUCH, uebungId: 'uebung-trizepsdip', benutzte: new Set() }),
    ['Füße erhöht', 'Hände erhöht', 'auf zwei Stühlen']);
  assert.deepEqual(waehlbareWerte('untergrund', { varianten: BUCH, uebungId: LIEGESTUETZ, benutzte: new Set() }), ['Stuhl', 'Gymnastikball', 'Kissen']);
  assert.deepEqual(waehlbareWerte('haltezeit', { varianten: [], uebungId: LIEGESTUETZ, benutzte: new Set() }), ['1–3 s', '4–6 s']);
});

test('eigene Einträge stehen bei jeder Übung zur Wahl, aber nur, wenn sie benutzt werden', () => {
  const eigene = neueVariante(LIEGESTUETZ, { untergrund: 'Bank' });
  const vertippt = neueVariante(LIEGESTUETZ, { untergrund: 'Bnak' });
  const werte = (benutzte) => waehlbareWerte('untergrund', { varianten: [...BUCH, eigene, vertippt], uebungId: 'uebung-trizepsdip', benutzte });
  assert.deepEqual(werte(new Set([eigene.id])), ['Stuhl', 'Gymnastikball', 'Kissen', 'Bank']);
  assert.deepEqual(werte(new Set()), ['Stuhl', 'Gymnastikball', 'Kissen']);
});

test('ein Winkel aus dem Buch taucht nicht bei anderen Übungen auf, nur weil dort Gewicht dazukam', () => {
  const schwerer = neueVariante('uebung-trizepsdip', { winkel: 'auf zwei Stühlen', gewichtKg: 5 });
  assert.deepEqual(waehlbareWerte('winkel', { varianten: [...BUCH, schwerer], uebungId: LIEGESTUETZ, benutzte: new Set([schwerer.id]) }),
    ['Füße erhöht', 'Hände erhöht']);
});

test('was gerade gesetzt ist, steht immer zur Wahl', () => {
  assert.deepEqual(waehlbareWerte('haltezeit', { varianten: [], uebungId: LIEGESTUETZ, benutzte: new Set(), aktuell: '10 s' }), ['1–3 s', '4–6 s', '10 s']);
});

// Griffe

test('Griffe gehören zur Kennung, hohe und flache sind verschiedene Varianten', () => {
  assert.equal(kennung({ griffe: 'hohe Griffe' }), 'variante-liegestuetz--hohe-griffe');
  assert.equal(kennung({ griffe: 'flache Griffe' }), 'variante-liegestuetz--flache-griffe');
  assert.equal(kennung({ winkel: 'Füße erhöht', griffe: 'hohe Griffe', haltezeit: '1–3 s', gewichtKg: 5 }),
    'variante-liegestuetz--fuesse-erhoeht--hohe-griffe--1-3-s--5-kg');
});

test('Einträge ohne das Feld für Griffe behalten ihre Kennung und werden gefunden', () => {
  const alte = { id: 'variante-liegestuetz--fuesse-erhoeht', uebungId: LIEGESTUETZ, gewichtKg: null, winkel: 'Füße erhöht', untergrund: null, haltezeit: null };
  assert.equal(kennungVon(LIEGESTUETZ, alte), alte.id);
  assert.equal(findeVariante([alte], LIEGESTUETZ, mit({ winkel: 'Füße erhöht', griffe: '' })), alte);
  assert.equal(findeVariante([alte], LIEGESTUETZ, mit({ winkel: 'Füße erhöht', griffe: 'hohe Griffe' })), undefined);
});

test('bei den Griffen stehen genau zwei Arten zur Wahl, bei jeder Übung', () => {
  for (const uebungId of [LIEGESTUETZ, 'uebung-trizepsdip']) {
    assert.deepEqual(waehlbareWerte('griffe', { varianten: BUCH, uebungId, benutzte: new Set() }), ['hohe Griffe', 'flache Griffe']);
  }
  assert.equal(WAHLARTEN.griffe.nurBeispiele, true);
});

test('bei den Griffen steht der Hinweis zur Sicherheit', () => {
  assert.equal(WAHLARTEN.griffe.hinweis, 'Griffe nur auf den festen, rutschfreien Boden stellen, nie auf Stuhl oder Kiste.');
});

// Vergleich

test('andere Griffe sind mehr als ein anderes Gewicht', () => {
  assert.equal(nurGewichtAnders(mit({ griffe: 'hohe Griffe' }), mit({ griffe: 'hohe Griffe', gewichtKg: 5 })), true);
  assert.equal(nurGewichtAnders(mit({ griffe: 'hohe Griffe' }), mit({ griffe: 'flache Griffe', gewichtKg: 5 })), false);
  assert.equal(nurGewichtAnders(mit({}), mit({ griffe: 'hohe Griffe', gewichtKg: 5 })), false);
});

test('erkennt, ob sich nur das Gewicht unterscheidet', () => {
  assert.equal(nurGewichtAnders(mit({}), mit({ gewichtKg: 5 })), true);
  assert.equal(nurGewichtAnders(mit({ winkel: 'Füße erhöht', gewichtKg: 5 }), mit({ winkel: 'füße erhöht', gewichtKg: 7.5 })), true);
  assert.equal(nurGewichtAnders(mit({ winkel: 'Füße erhöht' }), mit({ gewichtKg: 5 })), false);
  assert.equal(nurGewichtAnders(mit({ gewichtKg: 5 }), mit({ gewichtKg: 5 })), false);
});
