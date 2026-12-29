// Vorhersagen vor jedem Zyklus (Auftrag, Anhang 1, Teil 8, und S41). Hier wird nur gerechnet.
//
// Gespeichert ist je Zyklus und Kernwert ein Eintrag: { id, zyklus, kernwert, stufe, messart, erwartet, von, bis, begruendung, gesichert, nachtraege }.
// Nach dem Sichern ändert sich daran nichts mehr, nur Nachträge kommen dazu. Getroffen oder daneben entsteht jedes Mal neu.
import { kernreihen } from './kernwerte.js';
import { liesZahl } from './messwerte.js';
import { grosserTestNach } from './studienplan.js';
import { pruefeWert } from './testablauf.js';
import { TESTS } from './testkatalog.js';
import { beschreibeKurz } from './testwertung.js';

const ZAHLEN = ['erwartet', 'von', 'bis'];
const QUOTE_AB = 3;

// texte: { erwartet, von, bis, begruendung }, so wie sie in den Feldern stehen
// Antwort: null, wenn alles leer ist. Sonst die Angaben, mit null für leere und undefined für unlesbare Zahlen
export function liesVorhersage({ begruendung, ...texte }) {
  const angaben = { ...Object.fromEntries(ZAHLEN.map((name) => [name, liesZahl(texte[name])])), begruendung: begruendung.trim() };
  return ZAHLEN.every((name) => angaben[name] === null) && !angaben.begruendung ? null : angaben;
}

function pruefeEine(name, angaben) {
  const zahlen = ZAHLEN.map((feld) => angaben[feld]);
  // Der Puls wird immer je Minute vorhergesagt, auch wenn von Hand gezählt wird.
  const fehler = zahlen.map((wert) => pruefeWert(name, 'uhr', wert)).find(Boolean);
  if (fehler) return fehler;
  if (zahlen.includes(null)) return 'Trag alle drei Zahlen ein oder lass alles leer.';
  const { erwartet, von, bis } = angaben;
  if (von > bis) return 'Die Spanne beginnt mit der kleineren Zahl.';
  return erwartet < von || erwartet > bis ? 'Der erwartete Wert liegt außerhalb deiner Spanne.' : '';
}

// angaben: { Kernwert: Antwort aus liesVorhersage() }. Antwort: was nicht stimmt, sonst leer
export function pruefeVorhersagen(angaben) {
  const ausgefuellte = Object.entries(angaben).filter(([, eine]) => eine);
  if (ausgefuellte.length === 0) return 'Trag mindestens eine Vorhersage ein.';
  return ausgefuellte.map(([name, eine]) => [name, pruefeEine(name, eine)]).filter(([, fehler]) => fehler)
    .map(([name, fehler]) => `${TESTS[name].name}: ${fehler}`)[0] ?? '';
}

// reihen: { Kernwert: seine Reihe aus hauptreihe() }. Daraus kommen Stufe und Messart, denn nur damit lässt sich später vergleichen.
// Die feste Kennung verhindert doppelte Einträge auf zwei Geräten. Antwort: [['vorhersagen', eintrag], …]
export const neueVorhersagen = (zyklus, angaben, reihen, jetzt) => Object.entries(angaben).filter(([, eine]) => eine)
  .map(([kernwert, { begruendung, ...zahlen }]) => {
    const { stufe = 1, messart } = reihen[kernwert] ?? {};
    return ['vorhersagen', {
      id: `vorhersage-${zyklus}-${kernwert}`, zyklus, kernwert, stufe, ...(messart && { messart }), ...zahlen, ...(begruendung && { begruendung }),
      gesichert: new Date(jetzt).toISOString(),
    }];
  });

export const mitNachtrag = (eintrag, text, jetzt) =>
  ({ ...eintrag, nachtraege: [...eintrag.nachtraege ?? [], { zeit: new Date(jetzt).toISOString(), text }] });

// „27, zu 80 % zwischen 25 und 29“
export function beschreibeVorhersage({ kernwert, erwartet, von, bis }) {
  const [mitte, unten, oben] = [erwartet, von, bis].map((wert) => beschreibeKurz(kernwert, wert));
  return `${mitte}, zu 80\u00a0% zwischen ${unten} und ${oben}`;
}

// Antwort: jede Vorhersage, dazu
// verspaetet: Sie entstand erst nach der ersten Einheit des Zyklus.
// ergebnis: 'getroffen' oder 'daneben', und wert vom Großen Test. Beides fehlt, solange es ihn nicht gibt.
// ohneVergleich: Den Großen Test gibt es, aber ohne diesen Kernwert oder mit anderer Stufe oder Messart.
export function werteAus(vorhersagen, { programm, termine, versuche }) {
  return vorhersagen.map((vorhersage) => {
    const { zyklus: nummer, kernwert, stufe, messart, von, bis, gesichert } = vorhersage;
    const zyklus = programm.zyklen.find((einer) => einer.zyklus === nummer);
    const beginne = (zyklus?.bloecke ?? []).flatMap(({ plaetze }) => plaetze).flatMap(({ training }) => (training?.beginn ? [training.beginn] : []));
    const verspaetet = beginne.some((beginn) => beginn < gesichert);
    const termin = grosserTestNach(nummer, programm, termine);
    if (!termin) return { ...vorhersage, verspaetet };
    const punkt = kernreihen(kernwert, termine, versuche).find((reihe) => reihe.stufe === stufe && reihe.messart === messart)
      ?.punkte.find(({ terminId }) => terminId === termin.id);
    if (!punkt) return { ...vorhersage, verspaetet, ohneVergleich: true };
    return { ...vorhersage, verspaetet, wert: punkt.wert, terminId: termin.id, ergebnis: punkt.wert >= von && punkt.wert <= bis ? 'getroffen' : 'daneben' };
  });
}

// Verspätete zählen nicht, denn sie kannten schon einen Teil des Zyklus.
// Antwort: { treffer, von, fehlen, prozent }. prozent gibt es ab drei ausgewerteten Vorhersagen, fehlen zählt bis dahin herunter.
export function trefferquote(ausgewertete) {
  const gezaehlte = ausgewertete.filter(({ ergebnis, verspaetet }) => ergebnis && !verspaetet);
  const treffer = gezaehlte.filter(({ ergebnis }) => ergebnis === 'getroffen').length;
  const von = gezaehlte.length;
  return { treffer, von, fehlen: Math.max(0, QUOTE_AB - von), ...(von >= QUOTE_AB && { prozent: Math.round((treffer / von) * 100) }) };
}
