// Zeigt das wachsende Bild, auf dem Startbildschirm und in der Vorschau. stand: siehe berechneBildstand()
import { bild } from './design.js';

const neueste = new WeakMap();

export async function zeigeHauptbild(feld, stand) {
  const html = bild('hauptbild', stand);
  if (neueste.get(feld) === html) return;
  neueste.set(feld, html);
  feld.setAttribute('aria-label', `Dein Bild: ${stand.stufe} von ${stand.gesamt} Einheiten`);

  // Erst tauschen, wenn alle Bilddateien bereit sind. So flackert beim Durchblättern nichts.
  const neu = document.createElement('div');
  neu.innerHTML = html;
  await Promise.allSettled([...neu.querySelectorAll('img')].map((datei) => datei.decode()));
  if (neueste.get(feld) !== html) return;
  feld.replaceChildren(...neu.childNodes);
  // Bewegungen laufen weiter, statt mit jedem neuen Bild von vorne zu beginnen.
  for (const bewegung of feld.getAnimations({ subtree: true })) bewegung.startTime = 0;
}
