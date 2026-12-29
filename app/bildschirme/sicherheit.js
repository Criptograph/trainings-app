// Sicherheitsseite (Auftrag, Anhang 1, Teil 4). Sie kommt vor dem allerersten Test und bleibt über „Studie“ nachlesbar.
// Adresse: „#/sicherheit“ oder „#/sicherheit/kurztest“, dann geht es danach zur Vorbereitung dieses Termins.
import { bild } from '../design.js';
import { zeigeMeldung } from '../meldung.js';
import { hatSicherheitGelesen, ladeTermine, merkeSicherheitGelesen } from '../testlaufend.js';

const REGELN = [
  'Nie mit einem Infekt testen.',
  'Bei Haltetests ruhig weiteratmen, nie pressen.',
  'Klimmzugstange vor jedem Test prüfen und mit den Füßen am Boden enden.',
  'Griffe nur auf festen, rutschfreien Boden stellen.',
  'Stufe oder Box muss fest stehen, keine Schaumstoffbox. Platz ringsum frei.',
  'Sprung nur auf rutschfester Fläche. Einbeinstand weit weg von Kanten und Stufen.',
  'Schmerz in Handgelenk, Ellbogen, Schulter, Knie oder Rücken beendet den Test.',
];

export function zeige(ort, art) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/studie" aria-label="Zurück zur Studie">${bild('symbolZurueck')}</a>
      <h1>Sicherheit</h1>
    </header>
    <p>Diese Hinweise ersetzen keine ärztliche Beratung.</p>
    <h2 class="abschnitt">Vor dem ersten Test ärztlich klären</h2>
    <p>Bei bekannter Herz-, Kreislauf-, Stoffwechsel- oder Nierenerkrankung, Bluthochdruck, Brustschmerz, Ohnmacht oder plötzlichem Herztod in der Familie.</p>
    <h2 class="abschnitt">Sofort aufhören und abklären lassen</h2>
    <p>Bei Brustschmerz, Schwindel, Ohnmachtsgefühl oder ungewöhnlicher Atemnot.</p>
    <h2 class="abschnitt">Bei jedem Test</h2>
    <ul class="aenderungen">${REGELN.map((regel) => `<li>${regel}</li>`).join('')}</ul>
    <button class="knopf" type="button" hidden>Gelesen und verstanden</button>`;
  const knopf = ort.querySelector('.knopf');

  ladeTermine().then(({ termine }) => hatSicherheitGelesen(termine)).catch(() => false)
    .then((gelesen) => { knopf.hidden = gelesen && !art; });
  knopf.addEventListener('click', async () => {
    try {
      await merkeSicherheitGelesen();
      location.replace(art ? `#/testvorbereitung/${art}` : '#/studie');
    } catch (fehler) {
      zeigeMeldung({ id: 'testlauf', text: `Das konnte nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.` });
    }
  });
}
