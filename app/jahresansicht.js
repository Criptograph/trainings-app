// Das Jahr auf der Seite „Statistik“ (Konzept, Kapitel 7.3): zuerst der Jahreskalender, dahinter vier Bilder zum Durchwischen.
// Gerechnet wird in jahreskalender.js und jahr.js, gezeichnet in kalenderbild.js und jahresbild.js.
import { bild } from './design.js';
import { alsMonat } from './format.js';
import { baueJahresbild, hatRueckblick } from './jahr.js';
import { JAHRESBILDER } from './jahresbild.js';
import { jahreVon } from './jahreskalender.js';
import { beschreibeWoche } from './kalender.js';
import { belegteTage, findeKalendertag, markiereKalendertag, zeichneKalender, zeichneKalendertag } from './kalenderbild.js';
import { alsStunden } from './monatsansicht.js';
import { belebeSeiten, zeichneSeiten } from './seiten.js';
import { linkzeile, mehrzahl } from './statistikteile.js';

const KALENDER = { id: 'kalender', name: 'Jahreskalender' };
const IM_SVG = 362; // So breit sind die Bilder in jahresbild.js.

const hinweis = (text) => `<p class="leise">${text}</p>`;

function zeichneMonat({ monat, trainings, minuten }) {
  const text = trainings === 0 ? 'Kein Training' : `${mehrzahl(trainings, 'Training', 'Trainings')}, ${alsStunden(minuten)}`;
  return `<ul class="ergebnisse">${linkzeile(`#/verlauf/${monat}`, alsMonat(`${monat}-01`), text, 'Ansehen')}</ul>`;
}

function zeichneWoche({ montag, trainings, superwoche, geschuetzt, kuenftig }, heute) {
  const text = kuenftig ? 'Diese Woche liegt noch vor dir.'
    : [trainings === 0 ? 'Kein Training' : mehrzahl(trainings, 'Training', 'Trainings'), superwoche && 'Superwoche', geschuetzt && 'Streak geschützt'].filter(Boolean).join(', ');
  return `<h3 class="unterteilung">${beschreibeWoche(montag, heute)}</h3><p>${text}</p>`;
}

// Was unter den Punkten steht. wahl: Stelle im Bild oder undefined
function zeichneAuswahl(id, jahr, wahl, heute) {
  if (id === 'rueckblick') {
    return jahr.trainings === 0 ? '' : `${hinweis('Tippe rechts für weiter und links für zurück.')}
      <ul class="ergebnisse">${linkzeile(`#/rueckblick/${jahr.jahr}`, `Alle Zahlen zu ${jahr.jahr}`, 'Auch im Vergleich zum Jahr davor', 'Ansehen')}</ul>`;
  }
  if (id === 'bogen') return wahl === undefined ? hinweis('Jeder Strich ist eine Woche. Je länger, desto mehr Trainings.') : zeichneWoche(jahr.wochen[wahl], heute);
  return wahl === undefined ? hinweis('Tippe auf einen Monat.') : zeichneMonat(jahr.monate[wahl]);
}

// ort: leeres Element. stand: Ergebnis von ladeWochen(). plan: Einheiten für die Namen, siehe nenneTraining()
// gemerkt: { jahr, tag, ansicht, wahl }, bleibt beim Neuzeichnen erhalten. wahl: { [Ansicht]: Stelle }
export function baueJahresansicht(ort, stand, plan, gemerkt) {
  const jahre = jahreVon(stand);
  if (!jahre.includes(gemerkt.jahr)) Object.assign(gemerkt, { jahr: jahre[0], tag: undefined, wahl: {} });
  let jahr;
  let seiten;
  let finde = {}; // je Ansicht, was an einem Ort im Bild liegt

  const kalender = () => seiten.seite(KALENDER.id);
  const belegte = () => belegteTage(jahr.monate);

  function zeichneUnten() {
    ort.querySelector('.tag-inhalt').innerHTML = gemerkt.ansicht === KALENDER.id ? zeichneKalendertag(belegte(), gemerkt.tag, stand, plan)
      : zeichneAuswahl(gemerkt.ansicht, jahr, gemerkt.wahl[gemerkt.ansicht], stand.heute);
  }

  // neu: Die Teile erscheinen nacheinander.
  function zeichneBild(id, neu) {
    const ansicht = JAHRESBILDER.find((eine) => eine.id === id);
    if (!ansicht) return;
    const seite = seiten.seite(id);
    seite.classList.toggle('neu', neu);
    const fertig = ansicht.zeichne(jahr, gemerkt.wahl[id]);
    seite.innerHTML = fertig.html;
    finde[id] = fertig.finde;
  }

  function zeichneJahr() {
    jahr = baueJahresbild(stand, gemerkt.jahr);
    const ansichten = [KALENDER, ...JAHRESBILDER.filter(({ id }) => id !== 'rueckblick' || hatRueckblick(gemerkt.jahr, stand.heute))];
    if (!ansichten.some(({ id }) => id === gemerkt.ansicht)) gemerkt.ansicht = KALENDER.id;
    const pfeil = (anderes) => (jahre.includes(anderes)
      ? `<button class="kopf-knopf" type="button" data-jahr="${anderes}" aria-label="${anderes} zeigen">${bild('symbolZurueck')}</button>`
      : '<span class="kopf-knopf"></span>');
    ort.innerHTML = `
      <div class="jahr-kopf">${pfeil(gemerkt.jahr - 1)}<h2>${gemerkt.jahr}</h2>${pfeil(gemerkt.jahr + 1)}</div>
      ${zeichneSeiten(ansichten)}
      <div class="tag-inhalt" aria-live="polite"></div>`;
    finde = {};
    seiten = belebeSeiten(ort, {
      gewaehlt: gemerkt.ansicht,
      beiWechsel(id) {
        gemerkt.ansicht = id;
        zeichneBild(id, true);
        zeichneUnten();
      },
    });
    kalender().innerHTML = zeichneKalender(jahr.monate, gemerkt.tag);
    zeichneBild(gemerkt.ansicht, true);
    zeichneUnten();
    // Die anderen Ansichten kommen danach. So wischt man nie auf eine leere Seite.
    setTimeout(() => ansichten.forEach(({ id }) => id !== gemerkt.ansicht && zeichneBild(id, false)));
  }

  function waehleTag(tag) {
    gemerkt.tag = tag;
    markiereKalendertag(kalender(), tag);
    zeichneUnten();
  }

  function tippeInsBild({ clientX, clientY }) {
    const { ansicht, wahl } = gemerkt;
    const { left, top, width } = seiten.seite(ansicht).firstElementChild.getBoundingClientRect();
    const jePunkt = IM_SVG / width;
    const stelle = finde[ansicht]((clientX - left) * jePunkt, (clientY - top) * jePunkt);
    wahl[ansicht] = stelle === wahl[ansicht] ? undefined : stelle;
    zeichneBild(ansicht, false);
    zeichneUnten();
  }

  ort.onclick = (ereignis) => {
    const { target } = ereignis;
    const { jahr: anderes, schritt } = target.closest('button')?.dataset ?? {};
    if (anderes) {
      Object.assign(gemerkt, { jahr: Number(anderes), tag: undefined, wahl: {} });
      zeichneJahr();
      ort.querySelector('.jahr-kopf button')?.focus({ preventScroll: true });
    } else if (schritt) {
      const alle = belegte();
      waehleTag(alle[alle.findIndex(({ tag }) => tag === gemerkt.tag) + Number(schritt)].tag);
      (ort.querySelector(`[data-schritt="${schritt}"]:not(:disabled)`) ?? ort.querySelector('[data-schritt]:not(:disabled)'))?.focus({ preventScroll: true });
    } else if (target.closest('.jahr')) {
      const tag = findeKalendertag(kalender(), ereignis);
      if (tag) waehleTag(tag);
    } else if (target.closest('.seite') && gemerkt.ansicht !== KALENDER.id) tippeInsBild(ereignis);
  };
  zeichneJahr();
}
