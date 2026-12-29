// Wann welcher Test dran ist (Auftrag, Anhang 1, Teile 1, 5 und 8). Hier wird nur gerechnet.
// Die App schlägt vor und erzwingt nichts.
//
// programm: aus ladeProgramm(). termine: alle Testtermine
import { montagVon, tageZwischen, verschiebeTag } from './kalender.js';
import { letzterPausentag } from './streak.js';
import { alsTag } from './format.js';
import { fruehesterBeginn, kurztestLage } from './testplanung.js';

const LEICHTE_TAGE = { von: 4, bis: 7 }; // zwischen Abschlusstest und Großem Test
const NACHTEST = { von: 2, bis: 7 };
const LANGER_ZYKLUS = 20 * 7;

const fertige = (termine, art) => termine.filter((termin) => termin.art === art && !termin.abgebrochen && termin.rolle !== 'start')
  .sort((a, b) => (a.beginn < b.beginn ? -1 : 1));

const tageMitTraining = ({ bloecke }) => bloecke.flatMap(({ plaetze }) => plaetze).flatMap(({ training }) => (training ? [training.datum] : [])).sort();
export const ersterTrainingstag = (zyklus) => tageMitTraining(zyklus)[0];

// Der Große Test nach einem Zyklus liegt zwischen dessen Abschluss und der ersten Einheit des nächsten.
export function grosserTestNach(nummer, { zyklen }, termine) {
  const ende = zyklen.find(({ zyklus }) => zyklus === nummer)?.abschluss?.ende;
  const naechster = zyklen.find(({ zyklus }) => zyklus === nummer + 1);
  const grenze = naechster && ersterTrainingstag(naechster);
  return ende && fertige(termine, 'grosserTest').find(({ datum }) => datum >= ende && (!grenze || datum <= grenze));
}

// Ablauf in der Pause zwischen zwei Zyklen: { grosserTest: { von, bis, termin }, nachtest: { von, bis, termin } }
// nachtest fehlt, solange es keinen Großen Test gibt. Außerhalb der Pause undefined
export function zyklusende({ programm, termine }) {
  if (programm.begonnen) return undefined;
  const { zyklus: nummer, abschluss: { ende } } = programm.zyklen.at(-2);
  const grosser = grosserTestNach(nummer, programm, termine);
  const grosserTest = { von: verschiebeTag(ende, LEICHTE_TAGE.von + 1), bis: verschiebeTag(ende, LEICHTE_TAGE.bis + 1), termin: grosser };
  if (!grosser) return { grosserTest };
  // Alles liegt in den geschützten Tagen. Kam der Große Test später, zählt nur noch sein Abstand.
  const spaetestens = verschiebeTag(grosser.datum, NACHTEST.bis);
  const geschuetzt = letzterPausentag(ende);
  const von = verschiebeTag(grosser.datum, NACHTEST.von);
  return {
    grosserTest,
    nachtest: {
      von, bis: geschuetzt >= von && geschuetzt < spaetestens ? geschuetzt : spaetestens,
      termin: fertige(termine, 'nachtest').find(({ datum }) => datum > grosser.datum),
    },
  };
}

// Dauert ein Zyklus länger als 20 Wochen, wäre der nächste Große Test sehr weit weg.
function brauchtZwischentest({ programm, termine, heute }) {
  if (!programm.begonnen || programm.lage === 'geschafft') return false;
  const beginn = ersterTrainingstag(programm.zyklen.at(-1));
  if (!beginn) return false;
  const letzter = ['grosserTest', 'zwischentest'].flatMap((art) => fertige(termine, art)).map(({ datum }) => datum).sort().at(-1);
  return tageZwischen(letzter > beginn ? letzter : beginn, heute) > LANGER_ZYKLUS;
}

function passtNachtest(termine, heute) {
  const grosser = fertige(termine, 'grosserTest').at(-1);
  if (!grosser || fertige(termine, 'nachtest').some(({ datum }) => datum > grosser.datum)) return false;
  const tage = tageZwischen(grosser.datum, heute);
  return tage >= NACHTEST.von && tage <= NACHTEST.bis;
}

// Was auf der Studie-Seite zur Wahl steht. Die Startphase hat dort einen eigenen Platz.
export const angeboteneArten = (lage) => ['kurztest', 'grosserTest', 'nachtest', 'zwischentest', 'zusatztag'].filter((art) => {
  if (art === 'nachtest') return passtNachtest(lage.termine, lage.heute);
  return art !== 'zwischentest' || brauchtZwischentest(lage);
});

// Vom ersten Samstag im Monat bis zum Sonntag der Woche danach
function istKurztestZeit(heute) {
  const erster = `${heute.slice(0, 7)}-01`;
  const samstag = verschiebeTag(montagVon(erster), 5);
  const beginn = samstag < erster ? verschiebeTag(samstag, 7) : samstag;
  return heute >= beginn && heute <= verschiebeTag(beginn, 8);
}

// Was gerade dran ist, für die Karte auf dem Startbildschirm. startphase: aus startphasenlage()
// Antwort: undefined oder { art, … }. art ist 'vorhersage' oder eine Art aus TERMINARTEN, dazu gehört
// startphase: nummer und ab (frühester Zeitpunkt, fehlt bei „ab sofort“)
// grosserTest und nachtest: von, bis und spaeter (true, solange das Zeitfenster noch nicht offen ist)
// vorhersage: zyklus
export function faelliges({ programm, termine, trainings, buchtests, vorhersagen, startphase, jetzt }) {
  const heute = alsTag(jetzt);
  const { zyklus } = programm;
  const ohneVorhersage = !vorhersagen.some((vorhersage) => vorhersage.zyklus === zyklus);
  const vorhersage = ohneVorhersage ? { art: 'vorhersage', zyklus } : undefined;

  if (zyklus === 1 && !ersterTrainingstag(programm.zyklen[0])) {
    if (!startphase.naechster) return vorhersage;
    return { art: 'startphase', nummer: startphase.naechster.nummer, ab: fruehesterBeginn({ trainings, termine, buchtests }, jetzt) };
  }

  const pause = zyklusende({ programm, termine });
  if (pause) {
    const { grosserTest, nachtest } = pause;
    const alsFaellig = (art, { von, bis }) => ({ art, von, bis, spaeter: heute < von });
    if (!grosserTest.termin) return alsFaellig('grosserTest', grosserTest);
    if (!nachtest.termin && heute <= nachtest.bis) return alsFaellig('nachtest', nachtest);
    return vorhersage;
  }

  // Wer die Tests nicht nutzt, soll auch nicht erinnert werden.
  if (termine.length === 0 || programm.lage === 'geschafft') return undefined;
  if (brauchtZwischentest({ programm, termine, heute })) return { art: 'zwischentest' };
  return istKurztestZeit(heute) && kurztestLage(termine, heute).lage === 'offen' ? { art: 'kurztest' } : undefined;
}

