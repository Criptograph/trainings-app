// Feuerwerk, sobald alle Einheiten eines Blocks erledigt sind (Konzept, Kapitel 9.5), je Block und Zyklus einmal.
// Es liegt über dem Startbildschirm und fragt gleich „Weiter oder verlängern?“. Wer später entscheidet, findet die Frage dort wieder.
import { gehWeiter, verlaengere } from './blockfragen.js';
import { bild } from './design.js';
import { frage } from './dialoge.js';
import { findeBlockfeier } from './feierregel.js';
import { sicher } from './format.js';
import { laufendesTraining } from './laufend.js';
import { ladeProgramm } from './programm.js';
import { alle, liesEinstellung, setzeEinstellung } from './speicher.js';

const GEZEIGT = 'feuerwerk'; // Einstellung dieses Geräts: für welche Blöcke es schon zu sehen war, zum Beispiel ['1-1', '1-2']
const SPAETESTENS_MS = 12000; // Dann stehen die Knöpfe auch da, wenn das Design kein Ende meldet.

const zeichne = ({ farbe, titel, name, zahl, weiter, aktuell }, mitWeiter) => `
  <div class="feuer" aria-hidden="true">${bild('feuerwerk', { block: farbe })}</div>
  <div class="feuer-text">
    <h2 id="frage-titel" tabindex="-1" autofocus>${sicher(titel)}</h2>
    <p>${sicher(name)}</p>
    <p class="leise">${sicher(zahl)}</p>
  </div>
  <div class="feuer-knoepfe">
    <p>${farbe === 4 ? 'Wie geht es weiter?' : 'Weiter oder verlängern?'}</p>
    ${mitWeiter ? `<button class="knopf" type="button" data-antwort="weiter">${sicher(weiter)}</button>` : ''}
    ${aktuell ? `<button class="knopf knopf-ruhig" type="button" data-antwort="verlaengern">Block ${sicher(aktuell.nummer)} verlängern</button>` : ''}
    <button class="feuer-spaeter" type="button" data-antwort="">${mitWeiter ? 'Später entscheiden' : 'Weiter'}</button>
  </div>`;

// Die Knöpfe kommen, wenn das Feuerwerk vorbei ist. Ein Tipp überspringt es.
function richteEin(dialog) {
  dialog.classList.add('feuerwerk');
  const feuer = dialog.querySelector('.feuer').firstElementChild;
  const zeigeKnoepfe = () => dialog.classList.add('fertig');
  dialog.addEventListener('feuerwerk-fertig', zeigeKnoepfe);
  dialog.addEventListener('click', () => {
    if (dialog.classList.contains('fertig')) return;
    feuer?.ueberspringe?.();
    zeigeKnoepfe();
  });
  if (feuer) setTimeout(zeigeKnoepfe, SPAETESTENS_MS);
  else zeigeKnoepfe();
}

// Zeigt das Feuerwerk, wenn es dran ist, und setzt die Antwort um. Fertig ist es, wenn der Startbildschirm an der Reihe ist.
export async function feiereBlock() {
  if (await laufendesTraining()) return;
  const [programm, gezeigt = [], tests] = await Promise.all([ladeProgramm(), liesEinstellung(GEZEIGT), alle('tests')]);
  const feier = findeBlockfeier(programm, gezeigt);
  if (!feier) return;
  await setzeEinstellung(GEZEIGT, [...gezeigt, feier.kennung]);

  const naechsterZyklus = programm.zyklus + 1;
  const testFehlt = feier.farbe === 4 && !tests.some(({ vorZyklus }) => vorZyklus === naechsterZyklus);
  const antwort = await frage(zeichne(feier, feier.farbe < 4 || testFehlt), richteEin);
  if (antwort === 'verlaengern') await verlaengere(feier.aktuell);
  else if (antwort === 'weiter' && testFehlt) location.hash = `#/testeintrag/${naechsterZyklus}`;
  else if (antwort === 'weiter') await gehWeiter(feier.aktuell);
}
