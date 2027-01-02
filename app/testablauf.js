// Der geführte Ablauf eines Testtermins (Auftrag, Schritt A3). Hier wird nur gerechnet, nichts gespeichert.
//
// Ein laufender Termin:
// - stationen: siehe planeStationen() in testplanung.js. station: Stelle der aktuellen, am Ende eine mehr
// - timer: { start, angehalten } wie in timer.js, nur mit eigenem Vorlauf je Test
// - felder: { [schluessel]: { text, vorzeichen, grund } } für alles, was in Felder eingetragen wird
// - versuche: Messungen mit Stoppuhr oder Metronom: { station, seite, nummer, wert, grund } oder { station, seite, nummer, ausgelassen }
// Ein Versuch mit Grund ist ungültig. Er bleibt stehen, und es kommt ein weiterer Platz dazu, außer bei Schmerz.
import { zeitzoneVon } from './angaben.js';
import { alsTag } from './format.js';
import { liesZahl, pruefeZahl } from './messwerte.js';
import { SCHMERZ, SEITEN, stationVon, TESTS } from './testkatalog.js';

export function neuerTermin({ id = crypto.randomUUID(), art, rolle, stationen, protokollversion, angaben, jetzt }) {
  return {
    id, art, rolle, datum: alsTag(jetzt), beginn: jetzt, zeitzone: zeitzoneVon(jetzt), protokollversion, angaben,
    stationen, station: 0, felder: {}, versuche: [],
  };
}

export const aktuelleStation = ({ stationen, station }) => stationen[station];
const angabenZu = (termin) => stationVon(aktuelleStation(termin).name);

// Versuche mit Stoppuhr oder Metronom an der aktuellen Station, auch ausgelassene
export const versucheDer = ({ versuche, station }) => versuche.filter((versuch) => versuch.station === station);

// Womit gemessen wird: Einheit und erlaubte Zahlen. Beim Puls hängt beides von der Messart ab.
const PULS = {
  gezaehlt: { einheit: 'schlaegeIn15s', grenzen: { von: 5, bis: 60, einheit: ' Schläge in 15 Sekunden' } },
  geraet: { einheit: 'schlaegeProMinute', grenzen: { von: 30, bis: 240, einheit: ' Schläge pro Minute' } },
};
export function massVon(name, messart) {
  const { art, einheit, grenzen, hoechstens } = TESTS[name];
  if (art === 'stufentest') return PULS[messart === 'gezaehlt' ? 'gezaehlt' : 'geraet'];
  const zeichen = { cm: ' cm', sekunden: ' Sekunden' }[einheit] ?? '';
  return { einheit, grenzen: { ...grenzen, bis: hoechstens ?? grenzen.bis, einheit: zeichen } };
}

// wert: siehe liesZahl(). Antwort: was nicht stimmt, sonst leer
export function pruefeWert(name, messart, wert) {
  const { einheit, grenzen } = massVon(name, messart);
  const fehler = pruefeZahl(wert, grenzen);
  if (fehler) return fehler;
  return einheit !== 'cm' && wert !== null && !Number.isInteger(wert) ? 'Trage eine ganze Zahl ein.' : '';
}

// Wo steht der Nutzer gerade?
// 'bereit': Anleitung und Start. 'laeuft': Uhr oder Metronom. 'eingabe': gestoppt, die Zahl fehlt noch. 'felder': Zahlen eintragen
// 'fertig': An dieser Station ist alles gemessen. 'abschluss': Alle Stationen sind durch.
export function lageVon(termin) {
  const { timer, station, stationen } = termin;
  if (station >= stationen.length) return 'abschluss';
  if (timer) return timer.angehalten === undefined ? 'laeuft' : 'eingabe';
  const { art } = angabenZu(termin);
  if (art === 'messen') return 'felder';
  if (art === 'zeit') return 'bereit';
  if (art === 'stufentest') return zellenDer(termin).some(({ text }) => text.trim()) ? 'fertig' : 'bereit';
  return naechsterPlatz(termin) ? 'bereit' : 'fertig';
}

// Felder

const feldVon = (termin, schluessel) => ({ text: '', ...termin.felder[schluessel] });

// Alle Felder der aktuellen Station, Zeile für Zeile: [{ messgroesse, nummer, zellen: [{ schluessel, seite, text, vorzeichen, grund }] }]
// Bei Tests mit Seiten hat jede Zeile zwei Zellen. Fehlt auf einer Seite der Platz, steht dort undefined.
export function felderDer(termin, station = termin.station) {
  const { name } = termin.stationen[station];
  const { messgroessen, versuche, seiten, art } = TESTS[name];
  const spalten = seiten ? SEITEN : [undefined];
  const bringtWeiteren = ({ grund }) => grund && grund !== SCHMERZ && art !== 'stufentest';
  return messgroessen.flatMap((messgroesse) => {
    const zelleFuer = (seite, nummer) => {
      const schluessel = [station, messgroesse, seite, nummer].filter((teil) => teil !== undefined).join('-');
      return { schluessel, ...(seite && { seite }), ...feldVon(termin, schluessel) };
    };
    // Jeder ungültige Versuch bringt einen weiteren Platz. Den Puls nach dem Stufentest kann man nicht nachholen.
    const plaetze = spalten.map((seite) => {
      const zellen = [];
      for (let gueltige = 0; gueltige < versuche; gueltige += bringtWeiteren(zellen.at(-1)) ? 0 : 1) {
        zellen.push(zelleFuer(seite, zellen.length + 1));
      }
      return zellen;
    });
    return Array.from({ length: Math.max(...plaetze.map(({ length }) => length)) }, (_, stelle) =>
      ({ messgroesse, nummer: stelle + 1, zellen: plaetze.map((zellen) => zellen[stelle]) }));
  });
}

const zellenDer = (termin, station) => felderDer(termin, station).flatMap(({ zellen }) => zellen).filter(Boolean);

// angaben: { text } oder { vorzeichen }
export const setzeFeld = (termin, schluessel, angaben) =>
  ({ ...termin, felder: { ...termin.felder, [schluessel]: { ...termin.felder[schluessel], ...angaben } } });

// Ohne Grund gilt der Versuch wieder.
export const markiere = (termin, schluessel, grund) => setzeFeld(termin, schluessel, { grund });

// Antwort: was an den Feldern der aktuellen Station nicht stimmt, sonst leer
export function pruefeFelder(termin) {
  const { name } = aktuelleStation(termin);
  const { vorzeichen } = TESTS[name];
  for (const { text, vorzeichen: gewaehlt } of zellenDer(termin)) {
    const wert = liesZahl(text);
    const fehler = pruefeWert(name, termin.messart, wert);
    if (fehler) return fehler;
    if (vorzeichen && wert && !gewaehlt) return `Wähle bei jeder Zahl aus: ${vorzeichen.minus} oder ${vorzeichen.plus}.`;
  }
  return '';
}

// Stoppuhr und Metronom

// Hat an dieser Station ein Versuch wehgetan?
export const hatSchmerz = (termin) => [...versucheDer(termin), ...(Object.hasOwn(TESTS, aktuelleStation(termin).name) ? zellenDer(termin) : [])]
  .some(({ grund }) => grund === SCHMERZ);

// Welcher Versuch ist dran? Antwort: { seite, nummer } oder undefined, wenn alle gemacht oder ausgelassen sind
export function naechsterPlatz(termin) {
  const { startseite } = aktuelleStation(termin);
  const { versuche, seiten, wechsel } = angabenZu(termin);
  const bisherige = versucheDer(termin);
  if (hatSchmerz(termin)) return undefined;
  const erledigt = (seite) => bisherige.filter((versuch) => versuch.seite === seite && !versuch.grund).length;
  const offene = (seiten ? [startseite, ...SEITEN.filter((seite) => seite !== startseite)] : [undefined])
    .filter((seite) => erledigt(seite) < versuche);
  if (offene.length === 0) return undefined;
  const seite = wechsel ? offene.reduce((a, b) => (erledigt(b) < erledigt(a) ? b : a)) : offene[0];
  const vergeben = bisherige.filter((versuch) => versuch.seite === seite).map((versuch) => versuch.nummer);
  let nummer = 1;
  while (vergeben.includes(nummer)) nummer += 1;
  return { ...(seite && { seite }), nummer };
}

const ohneTimer = ({ timer: _, ...termin }) => termin;

export const starteMessung = (termin, jetzt) => ({ ...termin, timer: { start: jetzt + (angabenZu(termin).vorlauf ?? 0) * 1000 } });

export const stoppeMessung = (termin, jetzt) =>
  (jetzt < termin.timer.start ? ohneTimer(termin) : { ...termin, timer: { ...termin.timer, angehalten: jetzt } });

export function gemesseneSekunden(termin) {
  const { start, angehalten } = termin.timer;
  return Math.min(Math.floor((angehalten - start) / 1000), angabenZu(termin).hoechstens ?? Infinity);
}

const mitVersuch = (termin, versuch) => ({ ...ohneTimer(termin), versuche: [...termin.versuche, { station: termin.station, ...versuch }] });

const merkePause = (termin, jetzt) => ({ ...termin, pauseSeit: { zeit: jetzt, station: termin.station } });

export function trageVersuchEin(termin, { wert, grund }, jetzt) {
  const neuer = mitVersuch(termin, { ...naechsterPlatz(termin), wert, ...(grund && { grund }) });
  return angabenZu(termin).anstrengend ? merkePause(neuer, jetzt) : neuer;
}

export const ueberspringe = (termin) => mitVersuch(termin, { ...naechsterPlatz(termin), ausgelassen: true });

// Lässt sich an dieser Station noch etwas nachholen? Nach Schmerz nicht.
export const hatAusgelassen = (termin) => !hatSchmerz(termin) && versucheDer(termin).some(({ ausgelassen }) => ausgelassen);

export const holeNach = (termin) =>
  ({ ...termin, versuche: termin.versuche.filter(({ station, ausgelassen }) => !(ausgelassen && station === termin.station)) });

// stelle: Platz in versucheDer(termin)
export function aendereVersuch(termin, stelle, { wert, grund }) {
  const alter = versucheDer(termin)[stelle];
  const { grund: _, ...bisher } = alter;
  const neuer = { ...bisher, wert, ...(grund && { grund }) };
  return { ...termin, versuche: termin.versuche.map((versuch) => (versuch === alter ? neuer : versuch)) };
}

// Stufentest

export const merkeMessart = (termin, messart) => ({ ...termin, messart });

const HINSETZEN = 5; // So lange dauert es, bis die Finger am Puls liegen.
const ZAEHLEN = 15;
const ERHOLUNG = 60;
const ANKUENDIGUNG = 5;
const ENDE = TESTS.stufentest.dauer;

const PHASEN = [
  { name: 'steigen', bis: ENDE },
  { name: 'hinsetzen', bis: ENDE + HINSETZEN },
  { name: 'zaehlen', bis: ENDE + HINSETZEN + ZAEHLEN, messgroesse: 'pulsSofort' },
  { name: 'warten', bis: ENDE + ERHOLUNG - ANKUENDIGUNG },
  { name: 'gleich', bis: ENDE + ERHOLUNG },
  { name: 'zaehlen', bis: ENDE + ERHOLUNG + ZAEHLEN, messgroesse: 'pulsNach60' },
];

// sekunden seit 0:00. Antwort: { name, rest, messgroesse }, rest in ganzen Sekunden
export function phaseImStufentest(sekunden) {
  if (sekunden < 0) return { name: 'vorlauf', rest: Math.ceil(-sekunden) };
  const phase = PHASEN.find(({ bis }) => sekunden < bis);
  return phase ? { name: phase.name, messgroesse: phase.messgroesse, rest: Math.ceil(phase.bis - sekunden) } : { name: 'fertig', rest: 0 };
}

// Geht es mit „Weiter“ zur nächsten Station? Vorher wäre die Uhr weg und der zweite Puls nicht mehr zu messen.
// sekunden seit 0:00. Wer die zweite Zahl schon eingetragen hat, muss das Ende nicht abwarten.
export const pulsIstDa = (termin, sekunden) => phaseImStufentest(sekunden).name === 'fertig'
  || felderDer(termin).some(({ messgroesse, zellen }) => messgroesse === 'pulsNach60' && zellen[0].text.trim() !== '');

// Zeitpunkte für die Töne. Wer eine Uhr abliest, muss nicht zählen.
export const zeichenImStufentest = (messart) => ({
  dauer: ENDE,
  takte: messart === 'gezaehlt'
    ? [ENDE + HINSETZEN, ENDE + HINSETZEN + ZAEHLEN, ENDE + ERHOLUNG, ENDE + ERHOLUNG + ZAEHLEN] : [ENDE + ERHOLUNG],
});

// Vor den drei Minuten abgebrochen gibt es keinen vergleichbaren Puls. Die Dauer bleibt trotzdem sichtbar.
export function brichMessungAb(termin, jetzt) {
  const sekunden = Math.floor((jetzt - termin.timer.start) / 1000);
  if (sekunden < 0) return ohneTimer(termin);
  return mitVersuch(termin, { nummer: versucheDer(termin).length + 1, wert: sekunden, grund: 'Vor dem Ende abgebrochen', messgroesse: 'dauer', einheit: 'sekunden' });
}

// Von Station zu Station

export function weiter(termin, jetzt) {
  const { anstrengend, art } = angabenZu(termin);
  const warAnstrengend = anstrengend && art === 'messen' && zellenDer(termin).some(({ text }) => text.trim());
  return { ...ohneTimer(warAnstrengend ? merkePause(termin, jetzt) : termin), station: termin.station + 1 };
}

export const zurueck = (termin) => ({ ...ohneTimer(termin), station: Math.max(0, termin.station - 1) });

const PAUSE = { von: 120, bis: 180 };

// Antwort: { sekunden, von, bis } oder undefined, wenn vor diesem Test keine Pause nötig ist
export function pausenlage({ pauseSeit, ...termin }, jetzt) {
  const { anstrengend, seitenpause } = angabenZu(termin);
  if (!anstrengend || !pauseSeit) return undefined;
  const { von, bis } = pauseSeit.station === termin.station && seitenpause ? { von: seitenpause, bis: seitenpause } : PAUSE;
  return { sekunden: Math.max(0, Math.floor((jetzt - pauseSeit.zeit) / 1000)), von, bis };
}

// Eine halbe Messung lässt sich nicht fortsetzen. Sie beginnt nach der Unterbrechung von vorn.
export const unterbrich = (termin) => ({ ...ohneTimer(termin), unterbrochen: true });
export const nimmWiederAuf = ({ unterbrochen: _, ...termin }) => termin;

// Speichern

function wertAus({ text, vorzeichen }) {
  const zahl = liesZahl(text);
  return vorzeichen === 'minus' && zahl ? -zahl : zahl;
}

function versucheAlsEintraege(termin) {
  return termin.stationen.flatMap(({ name, stufe, startseite }, station) => {
    if (!Object.hasOwn(TESTS, name)) return [];
    const { art, messgroessen, hoechstens } = TESTS[name];
    const { einheit } = massVon(name, termin.messart);
    const gemessene = termin.versuche.filter((versuch) => versuch.station === station && !versuch.ausgelassen)
      .map(({ station: _, ...versuch }) => ({ messgroesse: messgroessen[0], einheit, ...versuch }));
    const eingetragene = art !== 'messen' && art !== 'stufentest' ? [] : felderDer(termin, station).flatMap(({ messgroesse, nummer, zellen }) =>
      zellen.filter((zelle) => typeof wertAus(zelle ?? { text: '' }) === 'number')
        .map((zelle) => ({ messgroesse, einheit, seite: zelle.seite, nummer, wert: wertAus(zelle), grund: zelle.grund })));
    return [...gemessene, ...eingetragene].map(({ messgroesse, einheit: mass, seite, nummer, wert, grund }) => ({
      test: name, stufe, ...(seite && { seite, startseite }), nummer, messgroesse, einheit: mass, wert,
      ...(hoechstens !== undefined && wert >= hoechstens && { obergrenze: true }),
      ...(art === 'stufentest' && messgroesse !== 'dauer' && { messart: termin.messart }),
      gueltig: !grund, ...(grund && { grund }),
    }));
  });
}

// Ein gespeicherter Versuch, den der Nutzer nachträglich ändert. Ohne Grund zählt er.
export function geaenderterEintrag({ obergrenze: _, grund: __, ...eintrag }, { wert, grund }) {
  const { hoechstens } = TESTS[eintrag.test];
  return { ...eintrag, wert, ...(hoechstens !== undefined && wert >= hoechstens && { obergrenze: true }), gueltig: !grund, ...(grund && { grund }) };
}

const nurErfasste = (angaben) => Object.fromEntries(Object.entries(angaben).filter(([, wert]) => wert !== undefined && wert !== null));

// Der Termin und alle Versuche, wie sie gespeichert werden: [[bereich, eintrag], …]
// Der Speicher liefert Einträge nach ihrer Kennung sortiert. Mit Nullen davor bleibt das die Reihenfolge des Termins.
export function alsEintraege(termin, { ende, abgebrochen }) {
  const { id, art, rolle, datum, beginn, zeitzone, protokollversion, angaben, notiz } = termin;
  return [
    ['testtermine', {
      id, art, rolle, datum, beginn: new Date(beginn).toISOString(), ende: new Date(ende).toISOString(), zeitzone, protokollversion,
      ...nurErfasste(angaben), ...(notiz?.trim() && { notiz: notiz.trim() }), ...(abgebrochen && { abgebrochen: true }),
    }],
    ...versucheAlsEintraege(termin).map((versuch, stelle) => ['testversuche', { id: `${id}-${String(stelle + 1).padStart(3, '0')}`, terminId: id, ...versuch }]),
  ];
}

export const hatWerte = (termin) => versucheAlsEintraege(termin).length > 0;
