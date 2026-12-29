// Metronom für die Tests (Auftrag, Schritt A3). Die Töne werden im Voraus auf der Uhr des Tonsystems geplant.
// So wackelt der Takt auch dann nicht, wenn das iPhone gerade mit etwas anderem beschäftigt ist.
//
// takt: { bpm, worte, dauer }. worte: eine Wiederholung, je Schlag ein Wort. dauer: Sekunden, danach ist Ruhe (freiwillig)
// Zeiten in Sekunden seit 0:00, beim Einzählen negativ
import { planeTon, tonkontext } from './ton.js';

const VORAUS = 2; // So viele Sekunden sind immer schon geplant.
const NACHSCHUB_MS = 250;
const ABWEICHUNG = 0.08; // Weicht die Uhr des Tonsystems stärker ab, stand sie still, zum Beispiel bei einem Anruf.
const KNAPP = 0.03; // Was so bald fällig ist, lässt sich nicht mehr sauber planen.

const MINDESTENS_VORZAEHLEN = 3;

const abstandVon = ({ bpm }) => 60 / bpm;

// Eingezählt werden ganze Wiederholungen, damit der erste Schlag betont ist.
export const vorzaehlerVon = ({ worte }) => worte.length * Math.ceil(MINDESTENS_VORZAEHLEN / worte.length);

// Alle Schläge ab „von“ bis kurz vor „bis“: [{ zeit, betont }]
export function schlaegeZwischen(takt, von, bis) {
  const abstand = abstandVon(takt);
  const erster = Math.max(-vorzaehlerVon(takt), Math.floor(von / abstand));
  const letzter = Math.ceil(Math.min(bis, takt.dauer ?? Infinity) / abstand);
  return Array.from({ length: Math.max(0, letzter - erster + 1) }, (_, stelle) => erster + stelle)
    .map((nummer) => ({ zeit: (nummer * 60) / takt.bpm, betont: nummer % takt.worte.length === 0 }))
    .filter(({ zeit }) => zeit >= von && zeit < bis && zeit < (takt.dauer ?? Infinity));
}

// Welches Wort ist gerade dran? Antwort: Stelle in worte oder undefined, solange noch nicht eingezählt wird
export function stelleIm(takt, sekunden) {
  const nummer = Math.floor((sekunden * takt.bpm) / 60);
  const { length } = takt.worte;
  return nummer < -vorzaehlerVon(takt) ? undefined : ((nummer % length) + length) % length;
}

// start: Uhrzeit von 0:00 in Millisekunden. Antwort: Funktion, die das Metronom sofort verstummen lässt
export function starteMetronom(takt, start) {
  let kontext;
  let ausgang; // Alles Geplante läuft hierüber. Abgekoppelt ist es sofort still.
  let nullpunkt; // 0:00 auf der Uhr des Tonsystems
  let geplantBis;

  function plane() {
    const jetziger = tonkontext();
    if (jetziger?.state !== 'running') return;
    const soll = jetziger.currentTime - (Date.now() - start) / 1000;
    if (jetziger !== kontext || Math.abs(soll - nullpunkt) > ABWEICHUNG) {
      ausgang?.disconnect();
      kontext = jetziger;
      ausgang = kontext.createGain();
      ausgang.connect(kontext.destination);
      nullpunkt = soll;
      geplantBis = kontext.currentTime - nullpunkt + KNAPP;
    }
    // War die App im Hintergrund, ist ein Teil schon vorbei.
    const jetzt = kontext.currentTime - nullpunkt;
    const bis = jetzt + VORAUS;
    for (const { zeit, betont } of schlaegeZwischen(takt, Math.max(geplantBis, jetzt + KNAPP), bis)) {
      planeTon(betont ? 'schlagBetont' : 'schlag', nullpunkt + zeit, ausgang);
    }
    geplantBis = Math.max(geplantBis, bis);
  }

  plane();
  const nachschub = setInterval(plane, NACHSCHUB_MS);
  return () => {
    clearInterval(nachschub);
    ausgang?.disconnect();
  };
}
