// Statistik über lange Zeit (Auftrag, Anhang 2, S45 bis S53, dazu die Wege zu den Rückblicken).
// Gerechnet wird in langzeit.js, bei jedem Öffnen frisch aus den Rohdaten.
import { zeichneBalken, zeichneBalkengruppen } from '../balkenbild.js';
import { teileInBereiche } from '../bereiche.js';
import { alsDatum, sicher } from '../format.js';
import { beschreibeZeitraum } from '../kalender.js';
import { ladeKatalog } from '../katalog.js';
import { baueKurve } from '../kurvenbild.js';
import { blockprofil, bonusJeJahr, comebacks, meilensteine, superwochenJeJahr, tempovergleich, zyklenvergleich } from '../langzeit.js';
import { ladeHistorie } from '../laufend.js';
import { beiNeuemTag } from '../neuertag.js';
import { ladeProgramm } from '../programm.js';
import { zeichneAuswahl } from '../skala.js';
import { gesamtZahlen } from '../statistik.js';
import {
  abschnitt, alsTabelle, alsWerte, angabe, ENTDECKUNG, linkzeile, mehrzahl, noch, prozent, textzeile, zeichneKopf, zeichneListe, zeichneVergleich,
} from '../statistikteile.js';
import { formenVon, nachBonus } from '../tagesformstatistik.js';
import { zirkelanteil } from '../trainingsstatistik.js';
import { ladeWochen } from '../wochen.js';
import { SUPERWOCHE } from '../wochenanzeige.js';
import { zeitraumArten } from '../zeitraum.js';
import { letzterMonat, RUECKBLICK_AB } from '../zeitrueckblick.js';

const NEUESTE = 3; // So viele Pausen stehen gleich da, der Rest ist zugeklappt.
const ZYKLEN_ALS_BALKEN = 4; // Nach Jahren wäre die Liste sonst sehr lang. Alle Zyklen stehen in der Tabelle.
const BONUS_AB = 5;
const LAUT_PLAN = '<p class="leise">Im Zirkel zählen die Zahlen laut Plan.</p>';

const zahl = (wert) => wert.toLocaleString('de-DE');
const eineStelle = (wert) => (Math.round(wert * 10) / 10).toLocaleString('de-DE');

export function zeige(ort) {
  ort.innerHTML = `${zeichneKopf('Langzeit')}<div id="langzeit"></div>`;
  const bereich = ort.querySelector('#langzeit');
  let abbauen = [];
  let groesse = 'treue';
  let stand;

  const lade = () => Promise.all([ladeWochen(), ladeHistorie(), ladeKatalog(), ladeProgramm()]).then(([wochen, historie, katalog, { zyklen }]) => {
    if (!bereich.isConnected) return;
    abbauen.forEach((baueAb) => baueAb());
    stand = { ...wochen, historie, katalog, zyklen, formen: formenVon(historie, katalog) };
    bereich.innerHTML = zeichne(stand, groesse);
    teileInBereiche(bereich);
    abbauen = zeichneTempokurve(bereich, stand);
  }).catch((fehler) => {
    bereich.textContent = `Die Statistik lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  const raeumeTagAuf = beiNeuemTag(lade);

  bereich.addEventListener('click', ({ target }) => {
    const { name, wert } = target.closest('button')?.dataset ?? {};
    if (name !== 'groesse') return;
    groesse = wert;
    bereich.querySelector('#zyklen').innerHTML = zeichneZyklen(stand, groesse);
    bereich.querySelector(`#groesse-${wert}`).focus({ preventScroll: true });
  });
  return () => {
    raeumeTagAuf();
    abbauen.forEach((baueAb) => baueAb());
  };
}

// S48
function zeichneLebenszeit({ historie, katalog }) {
  const { trainings, wiederholungen, sekunden } = gesamtZahlen(historie, katalog.istEinseitig);
  const imZirkel = zirkelanteil(historie, katalog.istEinseitig);
  const stunden = Math.round(sekunden / 360) / 10;
  const kachel = (name, wert) => `<div><dt>${name}</dt><dd>${zahl(wert)}</dd></div>`;
  return `
    <dl class="kacheln">
      ${kachel(trainings === 1 ? 'Training' : 'Trainings', trainings)}
      ${kachel(wiederholungen === 1 ? 'Wiederholung' : 'Wiederholungen', wiederholungen)}
      ${kachel(stunden === 1 ? 'Stunde Übungszeit' : 'Stunden Übungszeit', stunden)}
    </dl>
    <p class="leise">Dein erstes Training war am ${sicher(alsDatum(historie.at(-1).datum))}.${imZirkel > 0 ? ` Wiederholungen: davon ${zahl(imZirkel)} im Zirkel laut Plan.` : ''}</p>`;
}

// S44
const zeichneRueckblicke = ({ historie, heute }) => (historie.length < RUECKBLICK_AB
  ? noch(RUECKBLICK_AB - historie.length, 'Training', 'Trainings', 'bis zu deinem ersten Rückblick')
  : `<ul class="ergebnisse">
      ${linkzeile(`#/rueckblick/${letzterMonat(historie, heute)}`, 'Monatsrückblick', 'Durch alle Monate blättern', 'Ansehen')}
      ${linkzeile(`#/rueckblick/${heute.slice(0, 4)}`, 'Jahresrückblick', 'Durch alle Jahre blättern', 'Ansehen')}
    </ul>`);

// S45
function zeichneTempo({ historie, heute }) {
  const { kurz, lang, fehlen } = tempovergleich(historie, heute);
  if (fehlen > 0) return noch(fehlen, 'Tag', 'Tage', 'bis zum ersten halben Jahr');
  const nenne = ({ jeWoche }) => `${eineStelle(jeWoche)} je\u00a0Woche`;
  return `<dl class="lage">${angabe('Letzte 90 Tage', nenne(kurz))}${angabe(lang.tage < 365 ? 'Seit deinem ersten Training' : 'Letzte 365 Tage', nenne(lang))}</dl>`;
}

// S46
const GROESSEN = {
  treue: { name: 'Plantreue', text: prozent },
  wiederholungen: { name: 'Gesamtzahl', text: zahl },
  sekunden: { name: 'Minuten', text: (sekunden) => zahl(Math.round(sekunden / 60)) },
};
const nochZyklen = (fehlen) => `<p class="leer">${fehlen === 1 ? 'Ab deinem nächsten Zyklus' : 'Ab deinem zweiten Zyklus'} steht hier der Vergleich.</p>`;
function zeichneZyklen({ zyklen, historie, katalog }, groesse) {
  const { fehlen, bloecke } = zyklenvergleich(zyklen, historie, katalog.istEinseitig);
  if (fehlen > 0) return nochZyklen(fehlen);
  const { name, text } = GROESSEN[groesse];
  const nummern = [...new Set(bloecke.flatMap((block) => block.zyklen.map(({ zyklus }) => zyklus)))].sort((a, b) => a - b);
  const gezeigte = nummern.slice(-ZYKLEN_ALS_BALKEN);
  const imBild = bloecke.map((block) => ({ ...block, zyklen: block.zyklen.filter(({ zyklus }) => gezeigte.includes(zyklus)) })).filter((block) => block.zyklen.length > 0);
  const unfertig = imBild.some((block) => block.zyklen.some(({ einheiten, geplant }) => einheiten < geplant));
  const zelle = (block, nummer) => { const einer = block.zyklen.find(({ zyklus }) => zyklus === nummer); return einer ? text(einer[groesse]) : '–'; };
  return `
    ${zeichneAuswahl({ name: 'groesse', frage: 'Je Block', optionen: Object.entries(GROESSEN).map(([wert, eine]) => [wert, eine.name]), gewaehlt: groesse })}
    ${zeichneBalkengruppen(imBild.map((block) => ({
      name: `Block ${block.nummer}`,
      balken: block.zyklen.map((einer) => ({
        name: `Zyklus ${einer.zyklus}${einer.einheiten < einer.geplant ? ` (${einer.einheiten} von ${einer.geplant})` : ''}`, wert: einer[groesse], text: text(einer[groesse]),
      })),
    })))}
    <p class="leise">${name === 'Plantreue' ? 'So viele der geplanten Übungen hast du im Mittel gemacht.' : 'Gezählt sind die Einheiten aus dem Plan, ohne freie Einheiten und Kurztrainings.'}${
      groesse === 'wiederholungen' ? ' Im Zirkel zählen die Zahlen laut Plan.' : ''}${unfertig ? ' In Klammern steht, wie viele Einheiten des Blocks schon dabei sind.' : ''}${
      nummern.length > gezeigte.length ? ` Hier siehst du die letzten ${ZYKLEN_ALS_BALKEN} Zyklen, in der Tabelle alle.` : ''}</p>
    ${alsTabelle(['Zyklus', ...bloecke.map(({ nummer }) => `Block ${nummer}`)], nummern.map((nummer) => [String(nummer), ...bloecke.map((block) => zelle(block, nummer))]))}`;
}

// S47
function zeichneBlockprofil({ zyklen, historie, katalog }) {
  const { fehlen, bloecke } = blockprofil(zyklen, historie, katalog.istEinseitig);
  if (fehlen > 0) return nochZyklen(fehlen);
  const mitHalten = bloecke.filter(({ halten }) => halten !== undefined);
  return `
    <h3 class="unterteilung">Wiederholungen je Training</h3>
    ${zeichneBalken(bloecke.map(({ nummer, trainings, wiederholungen }) => ({ name: `Block ${nummer}`, wert: wiederholungen, text: `${zahl(Math.round(wiederholungen))} · ${trainings}×` })))}
    ${mitHalten.length === 0 ? '' : `
      <h3 class="unterteilung">Halten über drei Sätze</h3>
      ${zeichneBalken(mitHalten.map(({ nummer, halten, reihen }) => ({ name: `Block ${nummer}`, wert: halten, text: `${prozent(halten)} · ${reihen}×` })))}
      <p class="leise">So viel vom ersten Satz schaffst du im dritten noch. Nur Intervallsätze.</p>`}
    <p class="leise">Über alle Zyklen zusammen. Im Zirkel zählen die Zahlen laut Plan.</p>${ENTDECKUNG}`;
}

// S49
function zeichneMeilensteine({ historie, katalog }) {
  const { fehlen } = meilensteine(historie, katalog.istEinseitig);
  return fehlen > 0 ? noch(fehlen, 'Wiederholung', 'Wiederholungen', 'bis zur Kurve')
    : `<div data-kurve="meilensteine"></div><p class="leise">Jeder Punkt ist ein volles Tausend. Die Kurve zeigt, wie viele Wochen du dafür gebraucht hast.</p>${LAUT_PLAN}${ENTDECKUNG}`;
}
function zeichneTempokurve(bereich, { historie, katalog }) {
  const ort = bereich.querySelector('[data-kurve="meilensteine"]');
  if (!ort) return [];
  return [baueKurve(ort, {
    name: 'Wochen je 1.000', ueberschrift: false, werte: alsWerte(meilensteine(historie, katalog.istEinseitig).punkte),
    beschreibe: (wert) => `${eineStelle(wert)} ${Math.round(wert * 10) === 10 ? 'Woche' : 'Wochen'}`,
  })];
}

// S50
function zeichneComebacks({ historie, zeitraeume, formen, heute }) {
  const pausen = comebacks(historie, zeitraeume, formen);
  if (pausen.length === 0) return '<p class="leer">Nach einer Krankheit, einem Urlaub oder 10 Tagen ohne Training steht hier, wie schnell du wieder bei deinem Üblichen warst.</p>';
  return `
    ${zeichneListe(pausen, NEUESTE, ({ arten, beginn, ende, einheiten, fertig }) => textzeile(
      arten.length > 0 ? arten.map((art) => zeitraumArten[art].name).join(' und ') : 'Pause',
      [beschreibeZeitraum({ beginn, ende }, heute), fertig ? 'bis zu deinem Üblichen' : 'seitdem, noch auf dem Weg'], mehrzahl(einheiten, 'Einheit', 'Einheiten')))}
    <p class="leise">Gezählt wird, bis deine Tagesform wieder mindestens bei deinem Üblichen lag.</p>`;
}

// S51
function zeichneSuperwochen({ wochen }) {
  const jahre = superwochenJeJahr(wochen);
  if (jahre.length === 0) return `<p class="leer">Noch 1 ${SUPERWOCHE()}, dann steht sie hier.</p>`;
  return `<ul class="ergebnisse">${jahre.map(({ jahr, zahl: wie }) => `
    <li><div class="zeile"><span class="karte-uebungen"><span>${jahr}</span></span><span class="karte-dauer">${zahl(wie)} ${SUPERWOCHE(wie)}</span></div></li>`).join('')}</ul>`;
}

// S52
const zeichneBonusmix = ({ bonus, arten }) => (bonus.length < BONUS_AB
  ? noch(BONUS_AB - bonus.length, 'Bonusaktivität', 'Bonusaktivitäten', 'bis zu deinem Bonus-Mix')
  : zeichneBalkengruppen(bonusJeJahr(bonus, arten).map(({ jahr, arten: seine }) =>
    ({ name: String(jahr), balken: seine.map(({ name, zahl: wie }) => ({ name, wert: wie, text: `${zahl(wie)}×` })) }))) + ENTDECKUNG);

function zeichne(stand, groesse) {
  const { historie, formen, bonus } = stand;
  const bonusmix = abschnitt('Bonus-Mix', zeichneBonusmix(stand));
  if (historie.length === 0) return `<p class="leer">Noch 1 Training, dann beginnt hier deine Zählung.</p>${bonusmix}`;
  return [
    zeichneLebenszeit(stand),
    abschnitt('Rückblicke', zeichneRueckblicke(stand)),
    abschnitt('Trainings je Woche', zeichneTempo(stand)),
    abschnitt('Wochen je 1.000 Wiederholungen', zeichneMeilensteine(stand)),
    abschnitt('Nach einer Pause', zeichneComebacks(stand)),
    abschnitt('Zyklen im Vergleich', `<div id="zyklen">${zeichneZyklen(stand, groesse)}</div>`),
    abschnitt('Deine Blöcke', zeichneBlockprofil(stand)),
    abschnitt('Superwochen im Jahr', zeichneSuperwochen(stand)),
    bonusmix,
    abschnitt('Bonus und das Training danach', zeichneVergleich(nachBonus(formen, bonus), 'mit Tagesform')),
  ].join('');
}
