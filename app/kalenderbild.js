// Jahreskalender als HTML (Auftrag, Anhang 2, S1). Was an einem Tag war, rechnet jahreskalender.js aus.
// Die Felder sind klein. Deshalb zählt ein Tipp auch knapp daneben, und mit „Davor“ und „Danach“ geht es Tag für Tag.
import { nenneTraining } from './bezeichnung.js';
import { bild } from './design.js';
import { alsDatum, sicher } from './format.js';
import { baueJahr, jahreVon } from './jahreskalender.js';
import { SUPERWOCHE } from './wochenanzeige.js';
import { linkzeile, mehrzahl, textzeile } from './statistikteile.js';
import { zeitraumArten } from './zeitraum.js';

const DANEBEN = 26; // So viele Punkte weit darf ein Tipp danebenliegen.

const hatEtwas = ({ trainings, bonus, zeitraum }) => trainings.length + bonus.length > 0 || Boolean(zeitraum);
const lageVon = ({ trainings, bonus, zeitraum }) => (trainings.length > 0 && 'training') || (bonus.length > 0 && 'bonus') || (zeitraum && 'schutz') || 'leer';
const istGold = (tag) => tag.superwoche && tag.trainings.length + tag.bonus.length > 0;

const beschreibeTag = (tag) => [
  tag.trainings.length > 0 && mehrzahl(tag.trainings.length, 'Training', 'Trainings'),
  tag.bonus.length > 0 && mehrzahl(tag.bonus.length, 'Bonusaktivität', 'Bonusaktivitäten'),
  zeitraumArten[tag.zeitraum]?.name,
  istGold(tag) && 'Superwoche',
].filter(Boolean).join(', ');

const zeichneFeld = (tag, gewaehlt) => (hatEtwas(tag)
  ? `<button type="button" class="tag" data-tag="${tag.tag}" data-lage="${lageVon(tag)}" ${istGold(tag) ? 'data-gold' : ''}
      aria-pressed="${tag.tag === gewaehlt}" aria-label="${sicher(`${alsDatum(tag.tag)}: ${beschreibeTag(tag)}`)}"></button>`
  : `<span class="tag" data-lage="leer" ${tag.kuenftig ? 'data-kuenftig' : ''}></span>`);

const zeichneMonat = ({ ab, versatz, tage }, gewaehlt) => `
  <section class="monat">
    <h3>${new Date(`${ab}T12:00:00`).toLocaleDateString('de-DE', { month: 'short' })}</h3>
    <div class="monat-tage" style="--versatz: ${versatz + 1}">${tage.map((tag) => zeichneFeld(tag, gewaehlt)).join('')}</div>
  </section>`;

const LEGENDE = `
  <ul class="legende">
    <li><span class="tag" data-lage="training"></span> Training</li>
    <li><span class="tag" data-lage="bonus"></span> Bonus</li>
    <li><span class="tag" data-lage="schutz"></span> Krankheit, Urlaub, Pause</li>
    <li><span class="tag" data-lage="training" data-gold></span> ${SUPERWOCHE()}</li>
  </ul>`;

// stand: Ergebnis von ladeWochen(). plan: Einheiten für die Namen, siehe nenneTraining()
// gemerkt: { jahr, tag }, bleibt beim Neuzeichnen erhalten
export function baueKalender(ort, stand, plan, gemerkt) {
  const jahre = jahreVon(stand);
  let monate;
  const belegte = () => monate.flatMap(({ tage }) => tage).filter(hatEtwas);

  function zeichneTag() {
    const platz = ort.querySelector('.tag-inhalt');
    const alle = belegte();
    const stelle = alle.findIndex(({ tag }) => tag === gemerkt.tag);
    if (stelle === -1) {
      platz.innerHTML = `<p class="leise">${alle.length === 0 ? 'In diesem Jahr ist noch nichts eingetragen.' : 'Tippe auf einen farbigen Tag, dann siehst du, was da war.'}</p>`;
      return;
    }
    const tag = alle[stelle];
    platz.innerHTML = `
      <h3 class="unterteilung">${sicher(alsDatum(tag.tag))} ${istGold(tag) ? SUPERWOCHE() : ''}</h3>
      <ul class="ergebnisse">
        ${tag.trainings.map((training) => linkzeile(`#/bearbeiten/${encodeURIComponent(training.id)}`, nenneTraining(training, plan), '', 'Öffnen')).join('')}
        ${tag.bonus.map(({ artId }) => textzeile(stand.arten.nameVon(artId), 'Bonus')).join('')}
        ${tag.zeitraum ? textzeile(zeitraumArten[tag.zeitraum].name) : ''}
      </ul>
      <div class="knopf-paar">
        <button class="knopf knopf-ruhig" type="button" data-schritt="-1" ${stelle === 0 ? 'disabled' : ''}>Davor</button>
        <button class="knopf knopf-ruhig" type="button" data-schritt="1" ${stelle === alle.length - 1 ? 'disabled' : ''}>Danach</button>
      </div>`;
  }

  function waehle(tag) {
    gemerkt.tag = tag;
    ort.querySelectorAll('.tag[data-tag]').forEach((feld) => feld.setAttribute('aria-pressed', String(feld.dataset.tag === tag)));
    zeichneTag();
  }

  function zeichneJahr() {
    monate = baueJahr(stand, gemerkt.jahr);
    const pfeil = (jahr) => (jahre.includes(jahr)
      ? `<button class="kopf-knopf" type="button" data-jahr="${jahr}" aria-label="${jahr} zeigen">${bild('symbolZurueck')}</button>`
      : '<span class="kopf-knopf"></span>');
    ort.innerHTML = `
      <div class="jahr-kopf">${pfeil(gemerkt.jahr - 1)}<h2>${gemerkt.jahr}</h2>${pfeil(gemerkt.jahr + 1)}</div>
      <div class="jahr">${monate.map((monat) => zeichneMonat(monat, gemerkt.tag)).join('')}</div>
      ${LEGENDE}
      <div class="tag-inhalt" aria-live="polite"></div>`;
    zeichneTag();
  }

  // Der nächste belegte Tag, wenn der Finger knapp danebenliegt
  function findeTag({ target, clientX, clientY }) {
    const getroffen = target.closest('.tag[data-tag]');
    if (getroffen) return getroffen;
    const felder = [...ort.querySelectorAll('.jahr .tag[data-tag]')].map((feld) => {
      const { left, top, width, height } = feld.getBoundingClientRect();
      return { feld, abstand: Math.hypot(left + width / 2 - clientX, top + height / 2 - clientY) };
    });
    return felder.filter(({ abstand }) => abstand <= DANEBEN).sort((a, b) => a.abstand - b.abstand)[0]?.feld;
  }

  ort.addEventListener('click', (ereignis) => {
    const { jahr, schritt } = ereignis.target.closest('button')?.dataset ?? {};
    if (jahr) {
      Object.assign(gemerkt, { jahr: Number(jahr), tag: undefined });
      zeichneJahr();
      ort.querySelector('.jahr-kopf button')?.focus({ preventScroll: true });
    } else if (schritt) {
      const alle = belegte();
      waehle(alle[alle.findIndex(({ tag }) => tag === gemerkt.tag) + Number(schritt)].tag);
      (ort.querySelector(`[data-schritt="${schritt}"]:not(:disabled)`) ?? ort.querySelector('[data-schritt]:not(:disabled)'))?.focus({ preventScroll: true });
    } else if (ereignis.target.closest('.jahr')) {
      const feld = findeTag(ereignis);
      if (feld) waehle(feld.dataset.tag);
    }
  });

  if (!jahre.includes(gemerkt.jahr)) [gemerkt.jahr] = jahre;
  zeichneJahr();
}
