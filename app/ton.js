// Spielt die Töne des gewählten Designs.
import { ton } from './design.js';

const HOECHSTENS_ZU_SPAET_MS = 1000;

let kontext;
let aktuelleArt;

// Muss direkt bei einem Tipp des Nutzers aufgerufen werden, sonst bleibt das iPhone stumm.
// art 'ambient':  mischt sich mit Musik, schweigt aber, wenn das iPhone stummgeschaltet ist.
// art 'playback': ist auch bei stummgeschaltetem iPhone zu hören, kann aber Musik anhalten.
export function schalteTonFrei(art) {
  if (art !== aktuelleArt) {
    kontext?.close();
    kontext = undefined;
    aktuelleArt = art;
  }
  if (navigator.audioSession) navigator.audioSession.type = art;
  kontext ??= new AudioContext();
  weckeTon();
}

// Nach dem Sperren schläft der Ton auf dem iPhone.
export function weckeTon() {
  if (kontext && kontext.state !== 'running') kontext.resume().catch(() => {});
}

// Ein Ton, der erst nach mehr als einer Sekunde möglich wäre, entfällt. Sonst käme er im falschen Moment.
export async function spieleTon(rolle) {
  if (!kontext) return;
  if (kontext.state !== 'running') {
    const gewuenscht = Date.now();
    try {
      await kontext.resume();
    } catch {
      return;
    }
    if (Date.now() - gewuenscht > HOECHSTENS_ZU_SPAET_MS) return;
  }
  planeTon(rolle, kontext.currentTime + 0.05);
}

// Für das Metronom: die Uhr des Tonsystems, undefined vor dem ersten schalteTonFrei()
export const tonkontext = () => kontext;

// Spielt einen Ton zu einer festen Zeit auf der Uhr des Tonsystems.
export function planeTon(rolle, zeit, ausgang = kontext.destination) {
  for (const note of ton(rolle)) {
    const quelle = kontext.createOscillator();
    const lautstaerke = kontext.createGain();
    const beginn = zeit + note.beginn;
    const ende = beginn + note.dauer;

    quelle.type = note.welle;
    quelle.frequency.value = note.hoehe;
    // Weich ein- und ausblenden, damit nichts knackt.
    lautstaerke.gain.setValueAtTime(0, beginn);
    lautstaerke.gain.linearRampToValueAtTime(note.lautstaerke, beginn + 0.01);
    lautstaerke.gain.setValueAtTime(note.lautstaerke, beginn + note.dauer * 0.4);
    lautstaerke.gain.linearRampToValueAtTime(0, ende);

    quelle.connect(lautstaerke).connect(ausgang);
    quelle.start(beginn);
    quelle.stop(ende);
  }
}
