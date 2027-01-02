// Prüft, was für jedes Design gilt (Konzept, Kapitel 8). Neue Designs aus designs/index.js sind automatisch dabei.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { designs, standard } from '../../designs/index.js';
import { stileFuer } from '../../app/design.js';

const ORDNER = new URL('../../', import.meta.url);
const lies = (pfad) => readFileSync(new URL(pfad, ORDNER), 'utf8');
const stileVon = (design) => (design.stile ?? []).map((pfad) => lies(`designs/${pfad}`)).join('\n');

const farbenAus = (css) => Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(([, rolle, wert]) => [rolle, wert.toUpperCase()]));
// Rollen, die auf eine andere Rolle zeigen: --kurve: var(--akzent)
const verweiseAus = (css) => [...css.matchAll(/--([\w-]+):\s*var\(--([\w-]+)\)/g)].map(([, rolle, ziel]) => [rolle, ziel]);
const farbenVon = (design) => ({ ...farbenAus(stileVon(standard)), ...farbenAus(stileVon(design)) });
const farbeFuer = (design, rolle) => {
  const ziel = Object.fromEntries([...verweiseAus(stileVon(standard)), ...verweiseAus(stileVon(design))])[rolle];
  return farbenVon(design)[rolle] ?? farbenVon(design)[ziel];
};

const helligkeit = (farbe) => {
  const [r, g, b] = [1, 3, 5].map((stelle) => parseInt(farbe.slice(stelle, stelle + 2), 16) / 255)
    .map((wert) => (wert <= 0.04045 ? wert / 12.92 : ((wert + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const kontrast = (a, b) => {
  const [hell, dunkel] = [helligkeit(a), helligkeit(b)].sort((x, y) => y - x);
  return (hell + 0.05) / (dunkel + 0.05);
};

// Jedes Design in jeder Fassung: Hat es dunkle Stile, muss auch die dunkle Fassung alle Regeln einhalten.
const fassungen = designs.flatMap((design) => [
  design,
  ...(design.dunkel ? [{ ...design, name: `${design.name} dunkel`, stile: [...design.stile, ...design.dunkel] }] : []),
]);

const LEER = { stufe: 0, gesamt: 44, zusatz: 0, streak: 0, superwochen: 0 };
const bildVon = (design, angaben) => (design.bilder?.hauptbild ?? standard.bilder.hauptbild)({ ...LEER, ...angaben });
const reihe = (bis) => Array.from({ length: bis + 1 }, (_, zahl) => zahl);
const alleVerschieden = (bilder) => assert.equal(new Set(bilder).size, bilder.length);

test('das Standard-Design hat jede Rolle, nach der die App fragt', () => {
  const quellen = readdirSync(new URL('app/', ORDNER), { recursive: true }).filter((name) => name.endsWith('.js')).map((name) => lies(`app/${name}`)).join('\n');
  const gefragt = (art) => [...quellen.matchAll(new RegExp(`\\b${art}\\('(\\w+)'`, 'g'))].map(([, rolle]) => rolle);
  for (const rolle of gefragt('bild')) assert.equal(typeof standard.bilder[rolle], 'function', `Bild „${rolle}“ fehlt`);
  for (const rolle of [...gefragt('ton'), 'takt', 'ende', 'schlag', 'schlagBetont']) assert.ok(Array.isArray(standard.toene[rolle]), `Ton „${rolle}“ fehlt`);
  for (const rolle of gefragt('text')) assert.equal(typeof standard.texte[rolle], 'string', `Text „${rolle}“ fehlt`);
});

test('jedes Design hat eine eigene Kennung und einen eigenen Namen', () => {
  alleVerschieden(designs.map(({ id }) => id));
  alleVerschieden(designs.map(({ name }) => name));
});

test('Winter hat die Farben aus dem Konzept', () => {
  const farben = farbenVon(designs.find(({ id }) => id === 'winter') ?? {});
  const erwartet = {
    hintergrund: '#10243A', flaeche: '#1A3450', text: '#EEF5FB', akzent: '#8FD0F5', 'text-auf-akzent': '#10243A',
    'zeit-um': '#C62828', 'text-auf-zeit-um': '#FFFFFF', superwoche: '#F5C542',
  };
  assert.deepEqual(Object.fromEntries(Object.keys(erwartet).map((rolle) => [rolle, farben[rolle]])), erwartet);
});

for (const design of fassungen) {
  test(`${design.name}: alle Rollen kennt auch das Standard-Design`, () => {
    for (const art of ['bilder', 'toene', 'texte']) {
      for (const rolle of Object.keys(design[art] ?? {})) assert.ok(rolle in standard[art], `${art}: ${rolle}`);
    }
  });

  test(`${design.name}: Text ist überall gut lesbar, mindestens 4,5 : 1`, () => {
    const paare = [
      ...['text', 'text-leise', 'akzent', 'superwoche'].flatMap((rolle) => [[rolle, 'hintergrund'], [rolle, 'flaeche']]),
      ['text-auf-akzent', 'akzent'], ['text-auf-zeit-um', 'zeit-um'], ['text-auf-zeit-um', 'zeit-um-ruhig'],
      ['text-auf-arbeit', 'arbeit'], ['text-auf-licht', 'licht-grund'], ['superwoche-auf-licht', 'licht-grund'],
    ];
    for (const [vorne, hinten] of paare) {
      const wert = kontrast(farbeFuer(design, vorne), farbeFuer(design, hinten));
      assert.ok(wert >= 4.5, `${vorne} auf ${hinten}: ${wert.toFixed(2)}`);
    }
  });

  test(`${design.name}: Kurven heben sich deutlich ab und sind weder rot noch golden`, () => {
    const kurve = farbeFuer(design, 'kurve');
    for (const grund of ['hintergrund', 'flaeche']) assert.ok(kontrast(kurve, farbenVon(design)[grund]) >= 4.5, `Kurve auf ${grund}`);
    for (const rolle of ['zeit-um', 'superwoche']) assert.notEqual(kurve, farbenVon(design)[rolle]);
  });

  test(`${design.name}: Rot und Gold stehen nur in ihren eigenen Rollen`, () => {
    const farben = Object.entries(farbenVon(design));
    for (const rolle of ['zeit-um', 'superwoche']) {
      const wert = farbenVon(design)[rolle];
      // Auf dem dunklen Grund des Rückblicks ist Gold in jedem Design gleich hell, auch im hellen.
      const eigene = (name) => name === rolle || name === `${rolle}-auf-licht`;
      assert.deepEqual(farben.filter(([name, anderer]) => anderer === wert && !eigene(name)), []);
      const ordner = new URL(`designs/${design.id}/`, ORDNER);
      const treffer = readdirSync(ordner).filter((name) => /\.(js|css)$/.test(name))
        .flatMap((name) => readFileSync(new URL(name, ordner), 'utf8').replace(/--superwoche-auf-licht: .*/, '').toUpperCase().split(wert).slice(1));
      assert.ok(treffer.length <= 1, `${wert} steht mehrfach im Design, statt über die Rolle zu kommen`);
    }
  });

  test(`${design.name}: das Bild sieht in jeder Stufe von 0 bis 44 anders aus`, () => {
    alleVerschieden(reihe(44).map((stufe) => bildVon(design, { stufe })));
  });

  test(`${design.name}: Streak, Superwochen und Zusatz-Einheiten sind im Bild zu sehen`, () => {
    alleVerschieden(reihe(26).map((streak) => bildVon(design, { stufe: 8, streak })));
    alleVerschieden(reihe(26).map((superwochen) => bildVon(design, { stufe: 8, streak: 26, superwochen })));
    alleVerschieden(reihe(12).map((zusatz) => bildVon(design, { stufe: 8, zusatz })));
  });

  test(`${design.name}: Gold erscheint im Bild nur mit einer Superwoche`, () => {
    assert.doesNotMatch(bildVon(design, { stufe: 44, streak: 20, zusatz: 12 }), /superwoche/);
    assert.match(bildVon(design, { stufe: 0, streak: 1, superwochen: 1 }), /superwoche/);
  });

  test(`${design.name}: die Level-up-Feier benutzt weder Gold noch Rot`, () => {
    const bild = (design.bilder?.levelUp ?? standard.bilder.levelUp)();
    assert.match(bild, /<svg/);
    assert.doesNotMatch(bild, /superwoche|zeit-um/);
  });

  test(`${design.name}: die Level-up-Feier steht still, wenn Bewegung reduziert ist`, () => {
    for (const pfad of design.stile.filter((name) => name.endsWith('animationen.css'))) {
      const [normal, ...reduziert] = lies(`designs/${pfad}`).split('@media (prefers-reduced-motion: reduce)');
      const bewegte = [...normal.matchAll(/(\.levelup-[\w-]+)[^{}]*\{[^}]*animation/g)].map(([, klasse]) => klasse);
      assert.ok(bewegte.length > 0, pfad);
      for (const klasse of bewegte) assert.ok(reduziert.join('').includes(klasse), `${pfad}: ${klasse}`);
    }
  });

  test(`${design.name}: auch ungewöhnlich große Zahlen ergeben ein gültiges Bild`, () => {
    const bild = bildVon(design, { stufe: 60, gesamt: 60, zusatz: 99, streak: 300, superwochen: 200 });
    assert.doesNotMatch(bild, /NaN|undefined|Infinity/);
    assert.ok(bild.includes('<'));
  });

  test(`${design.name}: jede Datei, die das Design braucht, ist da`, () => {
    for (const pfad of design.stile) {
      assert.ok(existsSync(new URL(`designs/${pfad}`, ORDNER)), pfad);
      for (const [, datei] of lies(`designs/${pfad}`).matchAll(/url\(["']?([^"')]+)/g)) {
        assert.ok(existsSync(new URL(datei, new URL(`designs/${pfad}`, ORDNER))), `${pfad}: ${datei}`);
      }
    }
    for (const stufe of reihe(44)) {
      for (const [, adresse] of bildVon(design, { stufe, streak: 5 }).matchAll(/src="([^"]+)"/g)) {
        assert.ok(adresse.startsWith('file:') && existsSync(new URL(adresse)), adresse);
      }
    }
  });

  test(`${design.name}: nichts kommt von fremden Servern`, () => {
    const ordner = new URL(`designs/${design.id}/`, ORDNER);
    for (const name of readdirSync(ordner, { recursive: true }).filter((datei) => /\.(js|css|svg)$/.test(datei))) {
      const adressen = readFileSync(new URL(name, ordner), 'utf8').match(/(https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"')]*/gi) ?? [];
      assert.deepEqual(adressen.filter((adresse) => adresse !== 'http://www.w3.org/2000/svg'), [], name);
    }
  });

  test(`${design.name}: kein Ton übersteuert`, () => {
    for (const [rolle, noten] of Object.entries({ ...standard.toene, ...design.toene })) {
      for (const { beginn } of noten) {
        const zugleich = noten.filter((note) => note.beginn <= beginn && beginn < note.beginn + note.dauer);
        const summe = zugleich.reduce((bisher, { lautstaerke }) => bisher + lautstaerke, 0);
        assert.ok(summe <= 1, `${rolle}: ${summe}`);
      }
    }
  });

  test(`${design.name}: Takt und Ende klingen deutlich verschieden`, () => {
    const { takt, ende } = { ...standard.toene, ...design.toene };
    const laenge = (noten) => Math.max(...noten.map(({ beginn, dauer }) => beginn + dauer));
    const tiefster = (noten) => Math.min(...noten.map(({ hoehe }) => hoehe));
    assert.ok(laenge(ende) >= 2 * laenge(takt), 'das Ende dauert mindestens doppelt so lang');
    assert.ok(tiefster(ende) <= tiefster(takt) / 2, 'das Ende liegt mindestens eine Oktave tiefer');
  });
}

test('jedes Design hat eine dunkle Fassung oder sagt, dass es immer hell oder dunkel ist', () => {
  for (const { name, dunkel, immer } of designs) assert.notEqual(Boolean(dunkel), ['hell', 'dunkel'].includes(immer), name);
});

test('die dunkle Fassung ist wirklich dunkel und sagt das auch dem Browser', () => {
  for (const design of fassungen.filter(({ dunkel, stile }) => dunkel && stile.includes(dunkel[0]))) {
    const farben = farbenVon(design);
    assert.ok(helligkeit(farben.hintergrund) < 0.05 && helligkeit(farben.flaeche) < 0.05, design.name);
    assert.ok(helligkeit(farben.text) > 0.5, design.name);
    assert.match(design.dunkel.map((pfad) => lies(`designs/${pfad}`)).join(''), /color-scheme: dark/);
  }
});

test('Ohne Licht leuchtet „Zeit um“ in 3 Sekunden genau dreimal rot auf, und die Schrift wechselt immer mit', () => {
  const css = lies('designs/standard/animationen.css');
  assert.match(css, /:root\[data-licht-fehlt\]:has\(\.blinkt-ende\) \{\s*animation: zeit-um 3s [\w-]+;/);
  const bilder = css.match(/@keyframes zeit-um \{([\s\S]*?)\n\}/)[1];
  const [ruhe, rot] = [...bilder.matchAll(/([\d%,\s]+)\{([^}]*)\}/g)].map(([, stellen, regeln]) => ({ stellen: stellen.match(/\d+/g).map(Number), regeln }));
  assert.match(ruhe.regeln, /--grund: var\(--hintergrund\);\s*--schrift-auf-grund: var\(--text\);/);
  assert.match(rot.regeln, /--grund: var\(--zeit-um\);\s*--schrift-auf-grund: var\(--text-auf-zeit-um\);/);
  const folge = [...ruhe.stellen.map((stelle) => [stelle, 'ruhe']), ...rot.stellen.map((stelle) => [stelle, 'rot'])].sort(([a], [b]) => a - b).map(([, art]) => art);
  assert.equal(folge.filter((art, stelle) => art === 'rot' && folge[stelle - 1] === 'ruhe').length, 3);
});

// Schnelleres Blinken kann Anfälle auslösen (Konzept, Kapitel 8.2).
test('das Licht wird höchstens dreimal pro Sekunde hell, und jedes Licht steht still, wenn Bewegung reduziert ist', () => {
  const schlag = Number(lies('designs/standard/zeitlicht.js').match(/const float SCHLAG = ([\d.]+);/)[1]);
  assert.ok(3 / schlag <= 3, `${3 / schlag} Schläge pro Sekunde`); // Der Herzschlag hat zwei, das Echo drei helle Stellen je Schlag.
  assert.match(lies('designs/standard/leuchte.js'), /prefers-reduced-motion: reduce/);
});

test('„Zeit um“ kommt ohne Aufleuchten aus, wenn Bewegung reduziert ist, und kein Design ändert das Zeichen', () => {
  const [, reduziert] = lies('designs/standard/animationen.css').split('@media (prefers-reduced-motion: reduce)');
  assert.match(reduziert, /:root\[data-licht-fehlt\]:has\(\.blinkt-ende\) \{\s*animation: none;/);
  for (const pfad of designs.flatMap(({ stile = [], dunkel = [] }) => [...stile, ...dunkel]).filter((name) => !name.startsWith('standard/animationen'))) {
    assert.doesNotMatch(lies(`designs/${pfad}`), /@keyframes zeit-um|blinkt-ende/, pfad);
  }
});

const probe = { stile: ['probe/farben.css'], dunkel: ['probe/dunkel.css'] };

test('Automatisch lädt die dunklen Stile nur, solange das Gerät dunkel ist', () => {
  assert.deepEqual(stileFuer(probe, 'automatisch'), [
    { pfad: 'probe/farben.css', medium: 'all' }, { pfad: 'probe/dunkel.css', medium: '(prefers-color-scheme: dark)' },
  ]);
});

test('Hell und Dunkel gelten, egal was das Gerät sagt', () => {
  assert.deepEqual(stileFuer(probe, 'hell'), [{ pfad: 'probe/farben.css', medium: 'all' }]);
  assert.deepEqual(stileFuer(probe, 'dunkel'), [{ pfad: 'probe/farben.css', medium: 'all' }, { pfad: 'probe/dunkel.css', medium: 'all' }]);
});

test('die Stile des Standard-Designs stehen schon in index.html, nur die dunklen kommen dazu', () => {
  assert.deepEqual(stileFuer(standard, 'hell'), []);
  assert.deepEqual(stileFuer(standard, 'dunkel').map(({ pfad }) => pfad), standard.dunkel);
});

test('ein Design ohne dunkle Fassung bleibt bei jeder Wahl gleich', () => {
  const winter = designs.find(({ id }) => id === 'winter');
  for (const wahl of ['automatisch', 'hell', 'dunkel']) assert.deepEqual(stileFuer(winter, wahl).map(({ pfad }) => pfad), winter.stile);
});

// app/designstart.js ist kein Modul, deshalb läuft es hier mit nachgebautem Browser.
const starteMit = (gemerkt) => {
  const geschrieben = [];
  vm.runInNewContext(lies('app/designstart.js'), {
    localStorage: { getItem: () => gemerkt }, document: { write: (html) => geschrieben.push(html) }, encodeURI,
  });
  return geschrieben;
};

test('beim Öffnen stehen die gemerkten Stile sofort da', () => {
  const [erster, zweiter] = starteMit(JSON.stringify({ id: 'probe', stile: stileFuer(probe, 'automatisch') }));
  assert.match(erster, /href="designs\/probe\/farben\.css" media="all"/);
  assert.match(zweiter, /href="designs\/probe\/dunkel\.css" media="\(prefers-color-scheme: dark\)"/);
});

test('eine Wahl aus der Zeit vor dem Darkmode und kaputte Angaben stören beim Öffnen nicht', () => {
  assert.match(starteMit('{"id":"winter","stile":["winter/farben.css"]}')[0], /href="designs\/winter\/farben\.css" media="all"/);
  for (const gemerkt of [null, '{', '{}']) assert.deepEqual(starteMit(gemerkt), []);
});

test('lässt sich die Datei mit dem Licht nicht laden, wird „Zeit um“ trotzdem rot', async () => {
  const [document, customElements, warn] = [globalThis.document, globalThis.customElements, console.warn];
  globalThis.document = { documentElement: { dataset: {} } };
  globalThis.customElements = { define() {} };
  console.warn = () => {};
  try {
    standard.bilder.leistenlicht(); // Ein anderes Licht ist dafür nicht nötig.
    await new Promise((weiter) => { setTimeout(weiter, 50); });
    assert.equal(globalThis.document.documentElement.dataset.lichtFehlt, undefined);
    standard.bilder.zeitlicht(); // Ohne HTMLElement scheitert die Datei hier wie ohne Netz.
    await new Promise((weiter) => { setTimeout(weiter, 50); });
    assert.equal(globalThis.document.documentElement.dataset.lichtFehlt, '');
  } finally {
    Object.assign(globalThis, { document, customElements });
    console.warn = warn;
  }
});

test('kein Design legt eine Fläche vor Uhr und Licht, denn beide liegen hinter der Anzeige', () => {
  for (const pfad of designs.flatMap(({ stile = [] }) => stile)) {
    for (const [, auswahl, regeln] of lies(`designs/${pfad}`).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const trifft = auswahl.split(/,(?![^(]*\))/).some((teil) => /(^|\s)\.anzeige(:not\([^)]*\))?$/.test(teil.trim()));
      if (trifft) assert.doesNotMatch(regeln, /background: (?!none|transparent)/, pfad);
    }
  }
});

// Wählt Safari das Feld beim Öffnen selbst aus, geht beim Antippen keine Tastatur mehr auf.
test('kein Eingabefeld wird beim Öffnen von selbst ausgewählt', () => {
  const dateien = readdirSync(new URL('app/', ORDNER), { recursive: true }).filter((name) => name.endsWith('.js'));
  for (const name of dateien) assert.doesNotMatch(lies(`app/${name}`), /<(input|textarea|select)[^>]*\sautofocus/, name);
});
