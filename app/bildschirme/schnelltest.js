// Zeigt den Timer jeder Methode mit verkürzten Zeiten.
import { bild } from '../design.js';
import { alsUhr, sicher } from '../format.js';
import { laufendesTraining, starteTraining } from '../laufend.js';
import { methoden } from '../methoden.js';
import { alle } from '../speicher.js';
import { zeitplan } from '../timer.js';
import { neuesTraining } from '../training.js';
import { waehleImportDatei } from '../uebertragung.js';

// So viel Mal kürzer. Die Runden beim Hochintensitätssatz brauchen Zeit für die Töne.
const TEILER = { stufenintervall: 15, intervallsatz: 15, supersatz: 15, hochintensitaet: 5, zirkel: 40 };
const UEBUNGEN = 2; // genug, um auch den Wechsel zur nächsten Übung zu sehen

const beschreibe = (methode, teiler) => {
  const { dauer, takte, abschnitte } = zeitplan(methode, methoden[methode].dauer, teiler);
  const [erster, zweiter] = abschnitte;
  const takt = erster?.art
    ? `${abschnitte.length / 2} Runden mit ${erster.ende} s Training und ${zweiter.ende - zweiter.beginn} s Pause. Takt-Ton bei jedem Wechsel, End-Ton bei ${alsUhr(dauer)}.`
    : takte.length > 0
      ? `Takt-Ton bei ${takte.map(alsUhr).join(' und ')}, End-Ton bei ${alsUhr(dauer)}.`
      : `Nur End-Ton bei ${alsUhr(dauer)}.`;
  return `${alsUhr(dauer)} statt ${alsUhr(methoden[methode].dauer)}. ${takt}`;
};

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/einstellungen" aria-label="Zurück zu den Einstellungen">${bild('symbolZurueck')}</a>
      <h1>Timer-Schnelltest</h1>
    </header>
    <div id="schnelltest"></div>`;
  const bereich = ort.querySelector('#schnelltest');

  zeigeTests(bereich).catch((fehler) => {
    bereich.textContent = `Der Schnelltest lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
}

async function zeigeTests(bereich) {
  const [laufendes, plan] = await Promise.all([laufendesTraining(), alle('buchplan')]);
  if (laufendes) {
    bereich.innerHTML = `
      <p>Gerade läuft ein Training. Beende es zuerst, dann kannst du den Timer testen.</p>
      <a class="knopf" href="#/training">Zum Training</a>`;
    return;
  }
  if (plan.length === 0) {
    bereich.innerHTML = `
      <p>Für den Schnelltest braucht die App deinen Plan. Importiere die Plan-Datei oder einen Export von deinem anderen Gerät.</p>
      <button class="knopf" type="button">Importieren</button>`;
    bereich.querySelector('button').addEventListener('click', waehleImportDatei);
    return;
  }

  plan.sort((a, b) => a.nummer - b.nummer);
  bereich.innerHTML = `
    <p>Hier läuft der echte Timer mit verkürzten Zeiten. Nichts davon zählt als Training.</p>
    ${Object.entries(TEILER).map(([methode, teiler]) => `
      <section class="test">
        <h2>${sicher(methoden[methode].name)}</h2>
        <p>${beschreibe(methode, teiler)}</p>
        <button class="knopf" type="button" data-methode="${methode}">Testen</button>
      </section>`).join('')}`;
  bereich.addEventListener('click', ({ target }) => {
    const { methode } = target.closest('[data-methode]')?.dataset ?? {};
    const einheit = methode && plan.find((eine) => eine.methode === methode);
    if (!einheit) return;
    starteTraining(neuesTraining(einheit, einheit.gruppen.slice(0, UEBUNGEN), { jetzt: Date.now(), teiler: TEILER[methode] }));
  });
}
