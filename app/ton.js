// Spielt die Töne des gewählten Designs.
import { ton } from './design.js';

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
  if (kontext.state !== 'running') kontext.resume().catch(() => {});
}

export function spieleTon(rolle) {
  if (!kontext) return;
  const jetzt = kontext.currentTime + 0.05;

  for (const note of ton(rolle)) {
    const quelle = kontext.createOscillator();
    const lautstaerke = kontext.createGain();
    const beginn = jetzt + note.beginn;
    const ende = beginn + note.dauer;

    quelle.type = note.welle;
    quelle.frequency.value = note.hoehe;
    // Weich ein- und ausblenden, damit nichts knackt.
    lautstaerke.gain.setValueAtTime(0, beginn);
    lautstaerke.gain.linearRampToValueAtTime(note.lautstaerke, beginn + 0.01);
    lautstaerke.gain.setValueAtTime(note.lautstaerke, beginn + note.dauer * 0.4);
    lautstaerke.gain.linearRampToValueAtTime(0, ende);

    quelle.connect(lautstaerke).connect(kontext.destination);
    quelle.start(beginn);
    quelle.stop(ende);
  }
}
