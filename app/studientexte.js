// Sätze zur Studie, die auf mehreren Bildschirmen stehen (Auftrag, Anhang 1, Teile 5 bis 8). Hier wird nur formuliert.
import { alsZeitpunkt } from './format.js';
import { beschreibeZeitraum } from './kalender.js';
import { MINDESTENS } from './messrauschen.js';
import { nenneTermin, nenneTerminImSatz, TERMINARTEN } from './testkatalog.js';

const zahlwort = (zahl, eins, viele) => `${zahl} ${zahl === 1 ? eins : viele}`;

const TEXTE = {
  startphase: ({ nummer, ab }) => {
    if (ab) return `Am besten ab ${alsZeitpunkt(ab)}`;
    return nummer === 1 ? 'Vor deinem ersten Training' : 'Kann jetzt losgehen';
  },
  grosserTest: () => 'Jetzt ist er dran, vor dem nächsten Zyklus',
  nachtest: ({ bis }, heute) => `Freiwillig, bis ${beschreibeZeitraum({ beginn: bis, ende: bis }, heute)}`,
  kurztest: () => `Etwa ${TERMINARTEN.kurztest.dauer}\u00a0Minuten`,
  zwischentest: () => 'Dein Zyklus dauert schon länger als 20 Wochen',
};

// faellig: aus faelliges() in studienplan.js. Antwort: { titel, text, ziel }
export function beschreibeFaelliges(faellig, heute) {
  const { art, nummer, zyklus, von, bis, spaeter } = faellig;
  if (art === 'vorhersage') return { titel: `Vorhersage für Zyklus ${zyklus}`, text: 'Was erwartest du beim nächsten Großen Test?', ziel: `#/vorhersageeintrag/${zyklus}` };
  return {
    titel: `${nenneTermin(art)}${nummer ? `, Termin ${nummer}` : ''}`,
    text: spaeter ? `Am besten vom ${beschreibeZeitraum({ beginn: von, ende: bis }, heute)}` : TEXTE[art](faellig, heute),
    ziel: `#/testvorbereitung/${art}`,
  };
}

// Was der Startbildschirm zeigt, solange die Startphase dran ist. stand: aus ladeStudie(). laufender: laufender Testtermin oder undefined
// Antwort: { titel, zeilen, knopf, ziel } oder undefined
export function beschreibeStartphase({ faellig, startphase, heute }, laufender) {
  if (faellig?.art !== 'startphase') return undefined;
  const { nummer } = faellig;
  const { text, ziel } = beschreibeFaelliges(faellig, heute);
  const angaben = `Termin ${nummer} von ${startphase.von}, etwa ${TERMINARTEN[startphase.naechster.art].dauer}\u00a0Minuten`;
  if (laufender) return { titel: 'Startphase', zeilen: [angaben, `Dein ${nenneTerminImSatz(laufender.art)} läuft`], knopf: 'Weiter testen', ziel: '#/testlauf' };
  return { titel: 'Startphase', zeilen: [angaben, text], knopf: nummer === 1 ? 'Startphase beginnen' : `Termin ${nummer} vorbereiten`, ziel };
}

// beurteilung: aus beurteile() in kernwerte.js, ohne Werte undefined
export function beschreibeKernwertlage(beurteilung) {
  if (!beurteilung) return 'Noch kein Wert';
  const { aussage, startwerte, punkte, stufe } = beurteilung;
  if (aussage) return aussage;
  if (startwerte >= MINDESTENS) return 'Dein Startwert steht';
  const imAufbau = startwerte > 0 || stufe > 1 || punkte.some(({ nummer }) => nummer);
  return imAufbau ? `Noch ${zahlwort(MINDESTENS - startwerte, 'Termin', 'Termine')} bis zum Startwert` : 'Ohne Startphase gibt es keinen Startwert';
}

export function beschreibeStarttermin(nummer) {
  if (nummer === 1) return 'Dieser erste Termin ist Übung. Seine Werte bleiben sichtbar, zählen aber nicht für deinen Startwert.';
  if (nummer === 6) return 'Dieser Termin ist ein voller Großer Test. So haben auch die übrigen Tests einen ersten Wert.';
  return 'Dieser Termin zählt für deinen Startwert.';
}
