// „Dein Monat“ auf der Seite „Verlauf“ (Konzept, Kapitel 9.1): sechs Bilder zum Durchwischen, ein Tipp auf einen Tag zeigt, was da war.
// Gerechnet wird in monat.js, gezeichnet in monatsbild.js.
import { trainierteSekunden } from './auswertung.js';
import { bild } from './design.js';
import { alsDatum, alsMonat, alsUhr, sicher } from './format.js';
import { methoden } from './methoden.js';
import { baueMonat, monateVon } from './monat.js';
import { MONATSBILDER } from './monatsbild.js';
import { belebeSeiten, zeichneSeiten } from './seiten.js';
import { setzeEinstellung } from './speicher.js';
import { mehrzahl } from './statistikteile.js';
import { zeichneTagesliste } from './tagesliste.js';
import { zeitraumArten } from './zeitraum.js';

export const ZULETZT = 'monatsansicht'; // Einstellung dieses Geräts: die zuletzt gezeigte Ansicht
const DANEBEN = 36; // So viele Punkte weit darf ein Tipp danebenliegen.

export const alsStunden = (minuten) => (minuten < 60 ? mehrzahl(minuten, 'Minute', 'Minuten')
  : `${(minuten / 60).toLocaleString('de-DE', { maximumFractionDigits: 1 })} ${minuten === 60 ? 'Stunde' : 'Stunden'}`);

// „14 Trainings, 8,5 Stunden“ und darunter „3× Bonus, 4 Tage Krankheit“
function zeichneSumme({ trainings, minuten, bonus, schutz }) {
  const dazu = [
    bonus > 0 && `${bonus}× Bonus`,
    ...Object.entries(schutz).map(([art, tage]) => `${mehrzahl(tage, 'Tag', 'Tage')} ${zeitraumArten[art].name}`),
  ].filter(Boolean).join(', ');
  return `
    <p><strong>${mehrzahl(trainings, 'Training', 'Trainings')}</strong>${minuten > 0 ? `, ${alsStunden(minuten)}` : ''}${dazu ? `<br>${dazu}` : ''}</p>
    <p class="leise">Tippe auf einen Tag, dann siehst du, was da war.</p>`;
}

const beschreibeTraining = ({ methode, tatsaechlich }) => `${methoden[methode].name}, ${alsUhr(trainierteSekunden(tatsaechlich))}`;

function zeichneTag(tag, stand, plan) {
  if (tag.art !== 'leer') return zeichneTagesliste(tag, stand, plan, beschreibeTraining);
  return `<h3 class="unterteilung">${sicher(alsDatum(tag.tag))}</h3><p class="leise">${tag.kuenftig ? 'Dieser Tag liegt noch vor dir.' : 'Kein Training.'}</p>`;
}

// ort: leeres Element. stand: Ergebnis von ladeWochen(). plan: Einheiten für die Namen
// gemerkt: { monat, tag, ansicht }, bleibt beim Neuzeichnen erhalten
export function baueMonatsansicht(ort, stand, plan, gemerkt) {
  const monate = monateVon(stand);
  if (!monate.includes(gemerkt.monat)) Object.assign(gemerkt, { monat: monate[0], tag: undefined });
  gemerkt.ansicht ??= MONATSBILDER[0].id;
  const bilder = {}; // je Ansicht, was zeichne() zurückgegeben hat
  const gezeichnet = {}; // je Ansicht, für welchen Monat und Tag
  let monat;

  ort.innerHTML = `
    <div class="jahr-kopf">
      <button class="kopf-knopf" type="button" data-monat="-1" aria-label="Einen Monat zurück">${bild('symbolZurueck')}</button>
      <h2 aria-live="polite"></h2>
      <button class="kopf-knopf" type="button" data-monat="1" aria-label="Einen Monat weiter">${bild('symbolZurueck')}</button>
    </div>
    ${zeichneSeiten(MONATSBILDER)}
    <div class="tag-inhalt" aria-live="polite"></div>`;
  const seiten = belebeSeiten(ort, {
    gewaehlt: gemerkt.ansicht,
    beiWechsel(id) {
      gemerkt.ansicht = id;
      setzeEinstellung(ZULETZT, id).catch(() => undefined); // Dann beginnt es beim nächsten Mal wieder mit dem Bogen.
      zeichneBild(id, true);
    },
  });

  // neu: Die Teile erscheinen nacheinander.
  function zeichneBild(id, neu) {
    const seite = seiten.seite(id);
    const fassung = `${gemerkt.monat} ${gemerkt.tag}`;
    seite.classList.toggle('neu', neu);
    if (gezeichnet[id] === fassung && !neu) return;
    gezeichnet[id] = fassung;
    bilder[id] = MONATSBILDER.find((ansicht) => ansicht.id === id).zeichne(monat, gemerkt.tag);
    seite.innerHTML = bilder[id].svg;
  }

  function zeichneUnten() {
    const tag = monat.tage.find((einer) => einer.tag === gemerkt.tag);
    ort.querySelector('.tag-inhalt').innerHTML = tag ? zeichneTag(tag, stand, plan) : zeichneSumme(monat);
  }

  // Die sichtbare Ansicht kommt sofort, die anderen danach. So wischt man nie auf eine leere Seite.
  function zeichne(neu) {
    zeichneBild(gemerkt.ansicht, neu);
    zeichneUnten();
    setTimeout(() => MONATSBILDER.forEach(({ id }) => id !== gemerkt.ansicht && zeichneBild(id, false)));
  }

  function zeichneMonat(neu) {
    monat = baueMonat(stand, gemerkt.monat);
    const stelle = monate.indexOf(gemerkt.monat);
    ort.querySelector('h2').textContent = alsMonat(`${gemerkt.monat}-01`);
    ort.querySelector('[data-monat="-1"]').disabled = stelle === monate.length - 1;
    ort.querySelector('[data-monat="1"]').disabled = stelle === 0;
    zeichne(neu);
  }

  // Der Tag, der dem Finger am nächsten liegt
  function findeTag({ clientX, clientY }) {
    const svg = seiten.seite(gemerkt.ansicht).firstElementChild;
    const { left, top, width } = svg.getBoundingClientRect();
    const jePunkt = svg.viewBox.baseVal.width / width;
    const [x, y] = [(clientX - left) * jePunkt, (clientY - top) * jePunkt];
    const { orte, nurSeitlich } = bilder[gemerkt.ansicht];
    const [naechster] = orte.map((platz) => ({ ...platz, abstand: nurSeitlich ? Math.abs(platz.x - x) : Math.hypot(platz.x - x, platz.y - y) }))
      .sort((a, b) => a.abstand - b.abstand);
    return naechster?.abstand <= DANEBEN ? naechster.tag : undefined;
  }

  ort.addEventListener('click', (ereignis) => {
    const richtung = Number(ereignis.target.closest('[data-monat]')?.dataset.monat ?? 0);
    if (richtung) {
      Object.assign(gemerkt, { monat: monate[monate.indexOf(gemerkt.monat) - richtung], tag: undefined });
      zeichneMonat(true);
    } else if (ereignis.target.closest('.seite')) {
      const tag = findeTag(ereignis);
      gemerkt.tag = tag === gemerkt.tag ? undefined : tag;
      zeichne(false);
    }
  });
  zeichneMonat(true);
}
