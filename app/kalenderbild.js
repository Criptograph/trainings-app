// Jahreskalender als HTML (Auftrag, Anhang 2, S1). Was an einem Tag war, rechnet jahreskalender.js aus.
// Die Felder sind klein. Deshalb zählt ein Tipp auch knapp daneben, und mit „Davor“ und „Danach“ geht es Tag für Tag.
// Er ist die erste der Jahresansichten, siehe jahresansicht.js.
import { alsDatum, sicher } from './format.js';
import { mehrzahl } from './statistikteile.js';
import { istGold, zeichneTagesliste } from './tagesliste.js';
import { SUPERWOCHE } from './wochenanzeige.js';
import { zeitraumArten } from './zeitraum.js';

const DANEBEN = 26; // So viele Punkte weit darf ein Tipp danebenliegen.

const hatEtwas = ({ trainings, bonus, zeitraum }) => trainings.length + bonus.length > 0 || Boolean(zeitraum);
const lageVon = ({ trainings, bonus, zeitraum }) => (trainings.length > 0 && 'training') || (bonus.length > 0 && 'bonus') || (zeitraum && 'schutz') || 'leer';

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

// monate: siehe baueJahr(). gewaehlt: Tag wie „2026-12-28“ oder undefined
export const zeichneKalender = (monate, gewaehlt) => `
  <div class="jahr">${monate.map((monat) => zeichneMonat(monat, gewaehlt)).join('')}</div>
  ${LEGENDE}`;

export const belegteTage = (monate) => monate.flatMap(({ tage }) => tage).filter(hatEtwas);

// Was unter dem Kalender steht. stand: Ergebnis von ladeWochen(). plan: Einheiten für die Namen
export function zeichneKalendertag(belegte, gewaehlt, stand, plan) {
  const stelle = belegte.findIndex(({ tag }) => tag === gewaehlt);
  if (stelle === -1) return `<p class="leise">${belegte.length === 0 ? 'In diesem Jahr ist noch nichts eingetragen.' : 'Tippe auf einen farbigen Tag, dann siehst du, was da war.'}</p>`;
  return `
    ${zeichneTagesliste(belegte[stelle], stand, plan)}
    <div class="knopf-paar">
      <button class="knopf knopf-ruhig" type="button" data-schritt="-1" ${stelle === 0 ? 'disabled' : ''}>Davor</button>
      <button class="knopf knopf-ruhig" type="button" data-schritt="1" ${stelle === belegte.length - 1 ? 'disabled' : ''}>Danach</button>
    </div>`;
}

// Antwort: der angetippte Tag oder der nächste belegte, wenn der Finger knapp danebenliegt
export function findeKalendertag(ort, { target, clientX, clientY }) {
  const getroffen = target.closest('.tag[data-tag]');
  if (getroffen) return getroffen.dataset.tag;
  const felder = [...ort.querySelectorAll('.jahr .tag[data-tag]')].map((feld) => {
    const { left, top, width, height } = feld.getBoundingClientRect();
    return { feld, abstand: Math.hypot(left + width / 2 - clientX, top + height / 2 - clientY) };
  });
  return felder.filter(({ abstand }) => abstand <= DANEBEN).sort((a, b) => a.abstand - b.abstand)[0]?.feld.dataset.tag;
}

export const markiereKalendertag = (ort, tag) =>
  ort.querySelectorAll('.tag[data-tag]').forEach((feld) => feld.setAttribute('aria-pressed', String(feld.dataset.tag === tag)));
