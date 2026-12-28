// Das iPhone hält die App oft tagelang im Speicher. Ist bei der Rückkehr ein anderer Tag, stimmen „heute“ und „diese Woche“
// nicht mehr. Dann wird zeichneNeu() gerufen. Antwort: Funktion zum Aufräumen
import { alsTag } from './format.js';

export function beiNeuemTag(zeichneNeu) {
  let tag = alsTag(Date.now());
  const pruefe = () => {
    const heute = alsTag(Date.now());
    if (document.visibilityState !== 'visible' || heute === tag) return;
    tag = heute;
    zeichneNeu();
  };
  document.addEventListener('visibilitychange', pruefe);
  return () => document.removeEventListener('visibilitychange', pruefe);
}
