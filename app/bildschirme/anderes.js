// Ein anderes Training als das vorgeschlagene wählen (Konzept, Kapitel 3.2 und Annahme 6).
import { teileInBereiche } from '../bereiche.js';
import { ARTEN, nenneEinheit } from '../bezeichnung.js';
import { bild } from '../design.js';
import { frageErsetzen, schliesseDialog } from '../dialoge.js';
import { gesamtDauer, gingeVerloren } from '../einheit.js';
import { entwuerfe } from '../entwurf.js';
import { alsMinuten, sicher } from '../format.js';
import { laufendesTraining } from '../laufend.js';
import { methoden } from '../methoden.js';
import { ladeProgramm } from '../programm.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/start" aria-label="Zurück zum Start">${bild('symbolZurueck')}</a>
      <h1>Anderes Training</h1>
    </header>
    <div id="anderes"></div>`;
  const bereich = ort.querySelector('#anderes');

  baueAuf(bereich).catch((fehler) => {
    bereich.textContent = `Die Auswahl lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  return schliesseDialog;
}

const zeile = (name, angaben) =>
  `<span class="karte-uebungen"><span>${sicher(name)}</span><small class="leise">${angaben}</small></span>`;

async function baueAuf(bereich) {
  const [laufendes, { lage, aktuell, naechster }] = await Promise.all([laufendesTraining(), ladeProgramm()]);
  if (laufendes || lage === 'ohne-plan') {
    if (bereich.isConnected) location.replace(laufendes ? '#/training' : '#/start');
    return;
  }

  const umfang = ({ methode, gruppen }) => `${methoden[methode].name}, ${alsMinuten(gesamtDauer(gruppen))}`;
  const offene = aktuell?.offen ?? [];
  const erledigte = (aktuell?.plaetze ?? []).filter(({ training, runde }) => training && runde === 1);
  bereich.innerHTML = `
    ${offene.length > 0 ? `
      <h2>Aus Block ${sicher(aktuell.nummer)}</h2>
      <p>Die Reihenfolge ist frei. Was du auslässt, schlägt die App danach wieder vor.</p>
      <ul class="ergebnisse">${offene.map((platz) => `
        <li><a href="#/vorschau/${sicher(platz.schluessel)}">
          ${zeile(nenneEinheit(platz.einheit, platz.runde), `${umfang(platz.einheit)}${platz === naechster ? '<br>als Nächstes vorgeschlagen' : ''}`)}
        </a></li>`).join('')}</ul>` : ''}

    <h2 class="abschnitt">Außerhalb des Programms</h2>
    <p>Du stellst das Training selbst zusammen. Das Programm bleibt dabei stehen.</p>
    <ul class="ergebnisse">
      <li><a href="#/vorschau/frei">${zeile(ARTEN.frei, 'So lang, wie du willst. Zählt als normales Training.')}</a></li>
      <li><a href="#/vorschau/kurz">${zeile(ARTEN.kurz, 'Etwa 9 Minuten. Zählt im Urlaub als volles Training, im Alltag als Bonus.')}</a></li>
    </ul>

    ${erledigte.length > 0 ? `
      <h2 class="abschnitt">Noch einmal machen</h2>
      <p>Diese Einheiten sind schon erledigt. Noch einmal gemacht, zählen sie als freie Einheit.</p>
      <ul class="ergebnisse">${erledigte.map(({ einheit }, stelle) => `
        <li><button type="button" data-stelle="${stelle}">${zeile(nenneEinheit(einheit), umfang(einheit))}</button></li>`).join('')}</ul>` : ''}`;
  teileInBereiche(bereich);

  bereich.addEventListener('click', async ({ target }) => {
    const stelle = target.closest('[data-stelle]')?.dataset.stelle;
    if (stelle === undefined) return;
    const { methode, gruppen } = erledigte[stelle].einheit;
    const angefangene = await entwuerfe.lies('frei');
    if (gingeVerloren(angefangene, { methode, gruppen }) && !await frageErsetzen(umfang(angefangene))) return;
    await entwuerfe.merke('frei', { methode, gruppen });
    location.hash = '#/vorschau/frei';
  });
}
