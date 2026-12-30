// Alle Vorhersagen mit Ergebnis und Trefferquote (Auftrag, Anhang 1, Teil 8, und S41).
// Nach dem Sichern steht jede Vorhersage fest. Der Nutzer kann nur noch etwas dazuschreiben.
import { teileInBereiche } from '../bereiche.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { schliesseEintragMeldung, versuche as versucheSpeichern } from '../eintraege.js';
import { alsKurzdatum, alsTag, sicher } from '../format.js';
import { schliesseMeldung } from '../meldung.js';
import { frageMesswert } from '../messwertfragen.js';
import { speichere } from '../speicher.js';
import { ladeStudie } from '../studiendaten.js';
import { ersterTrainingstag } from '../studienplan.js';
import { KERNWERTE, TESTS } from '../testkatalog.js';
import { laufenderTermin } from '../testlaufend.js';
import { beschreibeKurz } from '../testwertung.js';
import { beschreibeVorhersage, mitNachtrag, trefferquote, werteAus } from '../vorhersage.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/studie" aria-label="Zurück zur Studie">${bild('symbolZurueck')}</a>
      <h1>Vorhersagen</h1>
    </header>
    <div id="vorhersagen"></div>`;
  const bereich = ort.querySelector('#vorhersagen');
  let stand;

  const lade = async () => {
    const [laufender, geladen] = await Promise.all([laufenderTermin(), ladeStudie()]);
    if (!bereich.isConnected) return;
    if (laufender) {
      location.replace('#/studie'); // Während eines Tests soll keine Erwartung ablenken.
      return;
    }
    stand = geladen;
    bereich.innerHTML = zeichne(stand);
    teileInBereiche(bereich);
  };
  const zeichneNeu = () => lade().catch((fehler) => {
    bereich.textContent = `Deine Vorhersagen lassen sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  bereich.addEventListener('click', async ({ target }) => {
    const id = target.closest('[data-aktion="nachtrag"]')?.dataset.id;
    const eintrag = id && stand.vorhersagen.find((einer) => einer.id === id);
    if (!eintrag) return;
    const antwort = await frageMesswert({
      ueberschrift: `${TESTS[eintrag.kernwert].name}: Nachtrag`, hinweise: ['Die Vorhersage selbst bleibt, wie sie ist.'],
      felder: [{ art: 'notiz', name: 'text', titel: 'Was möchtest du dazuschreiben?' }], pruefe: ({ text }) => (text ? '' : 'Schreib etwas dazu oder brich ab.'),
    });
    if (antwort && await versucheSpeichern(() => speichere('vorhersagen', mitNachtrag(eintrag, antwort.text, Date.now())))) zeichneNeu();
  });
  zeichneNeu();
  return () => {
    schliesseDialog();
    schliesseEintragMeldung();
    schliesseMeldung('vorhersage');
  };
}

function zeichneQuote(ausgewertete) {
  const { treffer, von, fehlen, prozent } = trefferquote(ausgewertete);
  if (prozent === undefined) {
    return `<p class="leer">Noch ${fehlen} ausgewertete ${fehlen === 1 ? 'Vorhersage' : 'Vorhersagen'} bis zu deiner Trefferquote.</p>`;
  }
  return `<p><strong>${treffer} von ${von} getroffen, das sind ${prozent}\u00a0%.</strong><br><span class="leise">Du legst jede Spanne so an, dass sie zu 80\u00a0% stimmt. Liegst du auf Dauer darüber, darfst du enger schätzen, darunter weiter.</span></p>`;
}

const beschreibeErgebnis = ({ kernwert, ergebnis, wert, ohneVergleich }) => {
  if (ergebnis) return `<strong>${ergebnis === 'getroffen' ? 'Getroffen' : 'Daneben'}</strong>: ${sicher(beschreibeKurz(kernwert, wert))}`;
  return ohneVergleich ? 'Im Großen Test nicht vergleichbar gemessen' : 'Wartet auf den Großen Test nach diesem Zyklus';
};

const zeichneEine = (vorhersage) => {
  const { id, kernwert, begruendung, nachtraege = [] } = vorhersage;
  return `
    <li><button type="button" data-aktion="nachtrag" data-id="${sicher(id)}">
      <span class="karte-uebungen"><span>${sicher(TESTS[kernwert].name)}: ${sicher(beschreibeVorhersage(vorhersage))}</span>
        <small>${beschreibeErgebnis(vorhersage)}</small>
        ${begruendung ? `<small class="leise">${sicher(begruendung)}</small>` : ''}
        ${nachtraege.map(({ zeit, text }) => `<small class="leise">Nachtrag, ${alsKurzdatum(alsTag(zeit))}: ${sicher(text)}</small>`).join('')}</span>
      <span class="karte-dauer"><small>Ergänzen</small></span>
    </button></li>`;
};

function zeichneZyklus(nummer, seine) {
  const [{ gesichert }] = seine;
  const geordnet = seine.toSorted((a, b) => KERNWERTE.indexOf(a.kernwert) - KERNWERTE.indexOf(b.kernwert));
  return `
    <h2 class="abschnitt">Zyklus ${nummer}</h2>
    <p class="leise">Gesichert am ${alsKurzdatum(alsTag(gesichert), 'long')}${seine.some(({ verspaetet }) => verspaetet) ? '. Der Zyklus lief da schon, deshalb zählen diese nicht in der Trefferquote' : ''}.</p>
    <ul class="ergebnisse">${geordnet.map(zeichneEine).join('')}</ul>`;
}

function zeichneOffene({ programm, vorhersagen }) {
  const { zyklus, zyklen, lage } = programm;
  if (['ohne-plan', 'geschafft'].includes(lage) || vorhersagen.some((vorhersage) => vorhersage.zyklus === zyklus)) return '';
  return `
    <section class="einheit">
      <h3>Zyklus ${zyklus}</h3>
      <p>${ersterTrainingstag(zyklen.at(-1)) ? 'Der Zyklus läuft schon. Du kannst noch eine Vorhersage schreiben, sie zählt aber nicht in der Trefferquote.'
        : 'Schreib vor der ersten Einheit auf, was du beim Großen Test nach diesem Zyklus erwartest.'}</p>
      <a class="knopf" href="#/vorhersageeintrag/${zyklus}">Vorhersage schreiben</a>
    </section>`;
}

function zeichne(stand) {
  const ausgewertete = werteAus(stand.vorhersagen, stand);
  const nachZyklus = [...Map.groupBy(ausgewertete, ({ zyklus }) => zyklus)].sort(([a], [b]) => b - a);
  return `
    <p>Du schätzt vor jedem Zyklus, wo du am Ende stehst. So merkst du, wie gut du dich kennst.</p>
    ${zeichneOffene(stand)}
    <h2 class="abschnitt">Trefferquote</h2>
    ${zeichneQuote(ausgewertete)}
    ${nachZyklus.map(([nummer, seine]) => zeichneZyklus(nummer, seine)).join('')}`;
}
