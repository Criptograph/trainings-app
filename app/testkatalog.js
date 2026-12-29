// Alle Tests der Studie und die Termine, an denen sie vorkommen (Auftrag, Schritt A3). Hier stehen nur Angaben, gerechnet wird
// in testablauf.js, testplanung.js und testwertung.js.
//
// Wer hier eine Ausführung ändert, ändert den Test. Alte und neue Werte sind dann nicht mehr vergleichbar.

export const SEITEN = ['links', 'rechts'];

const EIN_VERSUCH = { versuche: 1 };
const REPS = { einheit: 'wiederholungen', messgroessen: ['wiederholungen'], grenzen: { von: 0, bis: 300 } };
const HALTEN = { art: 'halten', einheit: 'sekunden', messgroessen: ['haltezeit'], grenzen: { von: 0, bis: 1800 } };
const LAENGE = { art: 'messen', einheit: 'cm' };
const RUCKSACK = { name: 'mit 10 kg', hinweis: 'Pack 10 kg in einen Rucksack, der dicht am Körper sitzt. Nimm immer dasselbe Gewicht.' };

// art: 'messen' (Zahlen in Felder eintragen), 'takt' (mit Metronom, dann die Zahl), 'halten' (Stoppuhr), 'stufentest'
// anleitung: ein Schritt je Zeile. ende: wann der Test vorbei ist
// versuche: so viele gültige, bei Seiten je Seite. proben: vorher, sie werden nicht eingetragen
// seite: was „links“ und „rechts“ heißt. wechsel: Die Seiten wechseln sich nach jedem Versuch ab, sonst kommt erst die eine, dann die andere.
// wertung: 'bester' oder 'mittel' bei mehreren Versuchen. mitMittel: Das Mittel steht zusätzlich da.
// vorlauf: Sekunden bis zum Start. hoechstens: Obergrenze in Sekunden
// anstrengend: Davor gehören 2 bis 3 Minuten Pause. seitenpause: Sekunden zwischen links und rechts
// vorzeichen: Namen für unter und über null, weil der Zahlentastatur des iPhones das Minus fehlt
// kernwert: Er trägt die Studie. wenigerIstBesser: Ein kleinerer Wert ist ein Fortschritt
// aufbau: Felder aus testaufbau.js, von denen das Ergebnis abhängt
// gruende: eigene Gründe, warum ein Versuch nicht zählt. zuLeichtAb und schwerer: ab wann die App welche nächste Stufe vorschlägt
export const TESTS = {
  stufentest: {
    name: 'Stufentest', art: 'stufentest', ...EIN_VERSUCH, kernwert: true, wenigerIstBesser: true, messgroessen: ['pulsSofort', 'pulsNach60'],
    takt: { bpm: 96, worte: ['rauf', 'rauf', 'runter', 'runter'], dauer: 180 }, dauer: 180, vorlauf: 10,
    aufbau: ['teststufeCm', 'schuhe', 'untergrund'],
    anleitung: [
      'Stell dich vor deine Teststufe, einen Stuhl direkt daneben.',
      'Steig 3 Minuten im Takt: rauf, rauf, runter, runter. Oben stehst du mit beiden Füßen und gestreckten Knien.',
      'Danach setzt du dich sofort hin und bleibst ruhig sitzen. Dein Puls wird direkt danach und nach 60 Sekunden gemessen.',
    ],
    ende: 'Nach 3 Minuten. Hör sofort auf bei Brustschmerz, Schwindel, Ohnmachtsgefühl oder ungewöhnlicher Atemnot.',
  },
  knieZurWand: {
    name: 'Knie zur Wand', ...LAENGE, versuche: 3, proben: 1, wechsel: true, seiten: true, seite: 'das vordere Bein', kernwert: true,
    messgroessen: ['abstand'], grenzen: { von: 0, bis: 30 }, wertung: 'mittel',
    anleitung: [
      'Barfuß. Leg das Maßband im rechten Winkel zur Wand auf den Boden.',
      'Setz den Fuß auf das Maßband und schieb das Knie gerade nach vorn an die Wand. Die Ferse bleibt am Boden.',
      'Rück so weit zurück, dass das Knie die Wand gerade noch berührt.',
      'Lies den Abstand von der großen Zehe zur Wand ab, auf eine Stelle nach dem Komma.',
    ],
    ende: 'Sobald die Ferse abhebt, war es zu weit.',
  },
  einbeinstand: {
    name: 'Einbeinstand', ...HALTEN, versuche: 2, wechsel: true, seiten: true, seite: 'das Bein, auf dem du stehst',
    vorlauf: 5, hoechstens: 45, wertung: 'bester', mitMittel: true, aufbau: ['untergrund'],
    anleitung: [
      'Barfuß in einer freien Ecke, die Wand in Griffweite, weit weg von Kanten und Stufen.',
      'Kreuz die Arme vor der Brust, heb einen Fuß und schließ die Augen, wenn die Zeit losläuft.',
    ],
    ende: 'Wenn sich die Arme lösen, der Fuß auftippt oder die Augen aufgehen, spätestens nach 45 Sekunden.',
  },
  sprung: {
    name: 'Standweitsprung', ...LAENGE, versuche: 3, proben: 2, messgroessen: ['weite'], grenzen: { von: 20, bis: 400 }, wertung: 'bester',
    aufbau: ['schuhe', 'untergrund'], gruende: ['Bei der Landung nachgesetzt'],
    anleitung: [
      'Dieselben Schuhe wie immer, rutschfeste Fläche. Stell dich mit beiden Fußspitzen an die Linie.',
      'Hol mit den Armen Schwung, spring mit beiden Beinen ab, lande auf beiden Füßen und bleib stehen.',
      'Miss von der Linie bis zur hinteren Ferse.',
    ],
    ende: 'Wer nach der Landung nachsetzt, hat einen ungültigen Versuch.',
  },
  klimmzuege: {
    name: 'Klimmzüge', art: 'messen', ...REPS, ...EIN_VERSUCH, kernwert: true, anstrengend: true, zuLeichtAb: 41, schwerer: RUCKSACK,
    aufbau: ['stangenhoeheCm', 'griffbreiteCm'],
    anleitung: [
      'Prüf zuerst, ob die Stange fest sitzt.',
      'Obergriff. Jede Wiederholung beginnt mit gestreckten Armen und endet mit dem Kinn über der Stange, ohne Schwung.',
      'Zähl nur saubere Wiederholungen. Stell am Ende die Füße auf den Boden, statt abzuspringen.',
    ],
    ende: 'Wenn das Kinn nicht mehr über die Stange kommt.',
  },
  schuerzengriff: {
    name: 'Schürzengriff', ...LAENGE, versuche: 2, wechsel: true, seiten: true, seite: 'die obere Hand',
    messgroessen: ['abstand'], grenzen: { von: 0, bis: 60 }, wertung: 'bester', vorzeichen: { minus: 'Lücke', plus: 'Überlappung' },
    anleitung: [
      'Eine Hand geht über die Schulter nach unten, die andere von unten am Rücken nach oben.',
      'Film dich von hinten. Halt ruhig, ohne an den Fingern zu ziehen.',
      'Miss zwischen den Spitzen der beiden Mittelfinger. Berühren sie sich nicht, ist es eine Lücke.',
    ],
    ende: 'Bei Schmerz sofort aufhören.',
  },
  liegestuetze: {
    name: 'Liegestütze', art: 'takt', ...REPS, ...EIN_VERSUCH, kernwert: true, anstrengend: true, vorlauf: 10,
    takt: { bpm: 60, worte: ['runter', 'rauf'] }, aufbau: ['griffe', 'griffhoeheCm', 'tiefenmarkeCm', 'untergrund'],
    zuLeichtAb: 41, schwerer: { name: 'Füße erhöht', hinweis: 'Stell die Füße auf deine Fußauflage. Griffe und Tiefenmarke bleiben, wie sie sind.' },
    anleitung: [
      'Auf hohen Griffen, schulterbreit. Leg deine Tiefenmarke unter die Brust.',
      'Halt den Takt: ein Schlag runter, bis die Brust die Marke berührt, ein Schlag rauf, bis die Arme gestreckt sind.',
      'Zähl nur saubere Wiederholungen.',
    ],
    ende: 'Beim zweiten Fehler nacheinander: Marke nicht berührt, Arme nicht gestreckt, Hüfte hängt durch oder Takt verloren.',
  },
  sitAndReach: {
    name: 'Sit-and-Reach', ...LAENGE, versuche: 3, seiten: true, seite: 'das gestreckte Bein',
    messgroessen: ['reichweite'], grenzen: { von: 0, bis: 60 }, wertung: 'bester', vorzeichen: { minus: 'vor der Fußsohle', plus: 'darüber hinaus' },
    anleitung: [
      'Setz dich hin, ein Bein gestreckt, den Fuß flach an einer festen Kante. Das andere Bein ist angewinkelt.',
      'Schieb beide Hände langsam nach vorn und halt 2 Sekunden.',
      'Miss, wie weit die Fingerspitzen über die Fußsohle hinauskommen.',
    ],
    ende: 'Bei ziehendem Schmerz.',
  },
  seitstuetz: {
    name: 'Seitstütz', ...HALTEN, ...EIN_VERSUCH, seiten: true, seite: 'der Arm, auf den du dich stützt', kernwert: true, anstrengend: true,
    seitenpause: 120, vorlauf: 10, aufbau: ['untergrund'],
    zuLeichtAb: 180, schwerer: { name: 'oberes Bein angehoben', hinweis: 'Heb das obere Bein etwa hüftbreit an und halt es oben.' },
    anleitung: [
      'Auf dem Unterarm, der Ellbogen unter der Schulter, die Füße übereinander.',
      'Heb die Hüfte, bis Kopf, Hüfte und Füße eine Linie bilden. Atme ruhig weiter.',
    ],
    ende: 'Wenn die Hüfte zum zweiten Mal absinkt.',
  },
  bruecke: {
    name: 'Einbeinige Brücke', ...HALTEN, ...EIN_VERSUCH, seiten: true, seite: 'das Bein, dessen Fuß am Boden steht', kernwert: true, anstrengend: true,
    seitenpause: 60, vorlauf: 10, aufbau: ['untergrund'],
    zuLeichtAb: 180, schwerer: { name: 'mit 10 kg', hinweis: 'Leg 10 kg auf das Becken und halt sie mit beiden Händen fest. Nimm immer dasselbe Gewicht.' },
    anleitung: [
      'Leg dich auf den Rücken, das Knie etwa im rechten Winkel. Markier dir, wo der Fuß steht.',
      'Streck das andere Bein und leg die Arme auf die Brust.',
      'Heb das Becken, bis Schulter, Hüfte und Knie eine Linie bilden. Atme ruhig weiter.',
    ],
    ende: 'Wenn das Becken zum zweiten Mal absinkt.',
  },
  wadenheben: {
    name: 'Wadenheben', art: 'takt', ...REPS, ...EIN_VERSUCH, seiten: true, seite: 'das Bein, das arbeitet', vorlauf: 5,
    takt: { bpm: 60, worte: ['rauf', 'runter'] }, aufbau: ['schuhe'], zuLeichtAb: 41, schwerer: RUCKSACK,
    anleitung: [
      'Stell dich mit einem Vorfuß auf eine Stufenkante. Ein Finger an der Wand hält das Gleichgewicht.',
      'Halt den Takt: ein Schlag rauf, so hoch es geht, ein Schlag runter. Das Knie bleibt gestreckt.',
      'Zähl nur saubere Wiederholungen.',
    ],
    ende: 'Beim zweiten Fehler: nicht mehr ganz hoch, Knie gebeugt oder Takt verloren.',
  },
  hang: {
    name: 'Hang', ...HALTEN, ...EIN_VERSUCH, vorlauf: 5, aufbau: ['stangenhoeheCm', 'griffbreiteCm'], zuLeichtAb: 180, schwerer: RUCKSACK,
    anleitung: ['Prüf zuerst, ob die Stange fest sitzt.', 'Obergriff, schulterbreit, die Arme gestreckt. Häng ruhig und atme weiter.'],
    ende: 'Wenn du loslässt. Stell die Füße auf den Boden, statt abzuspringen.',
  },
  brustheben: {
    name: 'Brustheben', ...HALTEN, ...EIN_VERSUCH, vorlauf: 10, hoechstens: 300, aufbau: ['brusthoeheCm', 'untergrund'],
    zuLeichtAb: 240, schwerer: { name: 'Hände an den Schläfen', hinweis: 'Leg die Fingerspitzen an die Schläfen, die Ellbogen zeigen zur Seite.' },
    anleitung: [
      'Leg dich auf den Bauch, ein flaches Kissen unter der Hüfte, die Arme am Körper.',
      'Heb die Brust bis zu deiner festen Höhe und halt sie dort. Atme ruhig weiter.',
    ],
    ende: 'Wenn die Brust den Boden berührt, spätestens nach 5 Minuten.',
  },
  stepdown: {
    name: 'Step-down', art: 'takt', ...REPS, ...EIN_VERSUCH, seiten: true, seite: 'das Bein, auf dem du stehst', vorlauf: 5,
    takt: { bpm: 60, worte: ['runter', 'runter', 'rauf'] }, aufbau: ['stepdownCm', 'schuhe'], zuLeichtAb: 41, schwerer: RUCKSACK,
    anleitung: [
      'Stell dich mit einem Bein auf die Kante deiner Step-down-Stufe, das andere hängt frei daneben.',
      'Halt den Takt: zwei Schläge runter, bis die Ferse des freien Beins den Boden antippt, ein Schlag rauf.',
      'Zähl nur saubere Wiederholungen.',
    ],
    ende: 'Wenn das Knie nach innen kippt oder du das Gleichgewicht verlierst.',
  },
  yBalance: {
    name: 'Y-Balance', ...LAENGE, versuche: 3, proben: 4, seiten: true, seite: 'das Bein, auf dem du stehst',
    messgroessen: ['vorne', 'hintenInnen', 'hintenAussen'], grenzen: { von: 10, bis: 200 }, wertung: 'bester', anteilDerBeinlaenge: true, aufbau: ['untergrund'],
    anleitung: [
      'Kleb drei Streifen auf den Boden: einen nach vorn, zwei nach hinten, je 135 Grad zum vorderen.',
      'Stell dich mit einem Bein in die Mitte und tipp mit dem anderen Fuß so weit wie möglich auf den Streifen.',
      'Miss von der Mitte bis zum Tipppunkt. „Hinten außen“ ist der Streifen, für den du das freie Bein hinter dem Standbein kreuzt.',
    ],
    ende: 'Ungültig ist ein Versuch, wenn du Gewicht auf den Tippfuß legst oder die Ferse des Standbeins abhebt.',
  },
};

// Stationen ohne Messung. teile: gleich lange Abschnitte, bei jedem Wechsel kommt der Takt-Ton
export const RUHIGES = {
  aufwaermen: {
    name: 'Aufwärmen', art: 'zeit', dauer: 120,
    teile: ['Auf der Stelle gehen, Knie hoch', 'Arme kreisen, erst vorwärts, dann rückwärts', 'Langsame Kniebeugen', 'Fersen heben und senken'],
    anleitung: ['Immer dieselben zwei Minuten, damit jeder Termin gleich beginnt.'],
  },
  sitzen: {
    name: 'Ruhig sitzen', art: 'zeit', dauer: 300,
    anleitung: ['Setz dich fünf Minuten ruhig hin, damit dein Puls vor dem Stufentest zur Ruhe kommt.', 'Leg dir in der Zeit alles für den Stufentest bereit.'],
  },
};

export const KERNWERTE = Object.keys(TESTS).filter((name) => TESTS[name].kernwert);

// Beim Stufentest zählt der Puls nach der Erholung, sonst gibt es nur eine Messgröße.
export const kernmessgroesse = (name) => TESTS[name].messgroessen.at(-1);

const GROSSE_STATIONEN = [
  'sitzen', 'stufentest', 'knieZurWand', 'einbeinstand', 'sprung', 'klimmzuege', 'schuerzengriff', 'liegestuetze', 'sitAndReach', 'seitstuetz', 'bruecke',
];
const NUR_KERNWERTE = GROSSE_STATIONEN.filter((name) => name === 'sitzen' || KERNWERTE.includes(name));

// Nur die sechs Kernwerte, sonst wie der Große Test
const KERNTERMIN = {
  linie: 'gross', dauer: 35, stationen: NUR_KERNWERTE,
  bereit: ['Teststufe und Stuhl', 'Klimmzugstange', 'hohe Griffe und Tiefenmarke', 'Maßband'],
};

// linie: Werte verschiedener Linien werden nie miteinander verglichen. dauer: ungefähr, in Minuten
export const TERMINARTEN = {
  kurztest: {
    name: 'Kurztest', linie: 'kurztest', dauer: 10, stationen: ['aufwaermen', 'wadenheben', 'klimmzuege', 'knieZurWand', 'liegestuetze'],
    wann: 'Einmal im Monat, etwa am ersten Wochenende.',
    bereit: ['Klimmzugstange', 'hohe Griffe und Tiefenmarke', 'Maßband an einer Wand', 'Stufenkante'],
  },
  grosserTest: {
    name: 'Großer Test', linie: 'gross', dauer: 45, stationen: GROSSE_STATIONEN,
    wann: 'In der Pause zwischen zwei Zyklen, 4 bis 7 leichte Tage nach dem Abschlusstest.',
    bereit: ['Teststufe und Stuhl', 'Klimmzugstange', 'hohe Griffe und Tiefenmarke', 'Maßband', 'Klebeband für Linie und Fuß', 'etwas zum Filmen'],
  },
  zusatztag: {
    name: 'Zusatztag', linie: 'zusatztag', dauer: 45, stationen: ['wadenheben', 'hang', 'brustheben', 'stepdown', 'yBalance'],
    wann: 'Freiwillig, höchstens einmal je Zyklus.',
    bereit: ['Stufenkante und Step-down-Stufe', 'Klimmzugstange', 'flaches Kissen', 'Maßband', 'Klebeband für drei Streifen'],
  },
  startphase: {
    ...KERNTERMIN, name: 'Startphase', imSatz: 'Starttermin',
    wann: 'Sechs Termine vor dem ersten Training, etwa zwei je Woche.',
  },
  nachtest: {
    ...KERNTERMIN, name: 'Nachtest',
    wann: 'Freiwillig, 2 bis 7 Tage nach dem Großen Test. Er macht deine Schwellen genauer.',
  },
  zwischentest: {
    ...KERNTERMIN, name: 'Zwischentest',
    wann: 'Dieser Zyklus läuft schon länger als 20 Wochen. Ein Termin zwischendurch hält deine Kurve lückenlos.',
  },
};

export const nenneTermin = (art) => TERMINARTEN[art]?.name ?? 'Testtermin';

// Nach „dein“: „dein Großer Test“, aber „dein Starttermin“
export const nenneTerminImSatz = (art) => TERMINARTEN[art]?.imSatz ?? nenneTermin(art);

export const stationVon = (name) => TESTS[name] ?? RUHIGES[name];

// Nur die Stationen, an denen etwas gemessen wird
export const testsIn = (art) => TERMINARTEN[art].stationen.filter((name) => Object.hasOwn(TESTS, name));

// Stufe 1 ist der Test, wie er oben steht. „Liegestütze“ oder „Liegestütze, Füße erhöht“
export const nenneTestMitStufe = (name, stufe = 1) => [TESTS[name].name, stufe > 1 && TESTS[name].schwerer.name].filter(Boolean).join(', ');

export const MESSGROESSEN = {
  pulsSofort: 'Puls direkt danach', pulsNach60: 'Puls nach 60 Sekunden',
  vorne: 'nach vorn', hintenInnen: 'nach hinten innen', hintenAussen: 'nach hinten außen',
};

// Verschiedene Messarten kommen nie in dieselbe Linie.
export const MESSARTEN = { gezaehlt: 'Von Hand', uhr: 'Uhr', gurt: 'Brustgurt' };

// Schmerz beendet den Test. Danach bietet die App keinen weiteren Versuch an.
export const SCHMERZ = 'Schmerz';
const ALLGEMEINE_GRUENDE = ['Fehlstart', 'Falsch gezählt oder gemessen', 'Unterbrochen oder abgelenkt', SCHMERZ];
export const gruendeFuer = (name) => [...TESTS[name].gruende ?? [], ...ALLGEMEINE_GRUENDE];
