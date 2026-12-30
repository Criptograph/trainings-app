// Das Programm mit Blöcken, Planwochen und dem Fortschritt darin (Konzept, Kapitel 3 und 9.1).
import { teileInBereiche } from '../bereiche.js';
import { gehWeiter, nimmVerlaengerungZurueck, oeffneWieder, schliesseFrueherAb, verlaengere } from '../blockfragen.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { gesamtDauer } from '../einheit.js';
import { alsDatum, alsMinuten, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { schliesseMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { ladeProgramm } from '../programm.js';
import { waehleImportDatei } from '../uebertragung.js';
import { oeffneZyklusWieder } from '../zyklusfragen.js';

export function zeige(ort) {
  ort.innerHTML = '<header class="kopf"><h1>Plan</h1></header><div id="plan"></div>';
  const bereich = ort.querySelector('#plan');
  let programm;

  const zeichneNeu = async () => {
    const [neues, katalog] = await Promise.all([ladeProgramm(), ladeKatalog()]);
    programm = neues;
    zeichne(bereich, programm, katalog);
  };
  const meldeFehler = (fehler) => {
    bereich.textContent = `Der Plan lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  };

  const aktionen = {
    importieren: waehleImportDatei,
    weiter: (block) => gehWeiter(block),
    verlaengern: (block) => verlaengere(block),
    abschliessen: (block) => schliesseFrueherAb(block, programm.folgender),
    kuerzen: (block) => nimmVerlaengerungZurueck(block),
    oeffnen: (block) => oeffneWieder(block),
    'zyklus-oeffnen': () => oeffneZyklusWieder(programm.zyklus - 1),
  };
  bereich.addEventListener('click', async ({ target }) => {
    const knopf = target.closest('[data-aktion]');
    if (!knopf) return;
    const block = programm.bloecke.find(({ nummer }) => nummer === Number(knopf.dataset.block));
    if (await aktionen[knopf.dataset.aktion](block)) zeichneNeu().catch(meldeFehler);
  });

  zeichneNeu().catch(meldeFehler);
  return () => {
    schliesseDialog();
    schliesseMeldung('block');
  };
}

function zeichnePlatz({ schluessel, einheit, training }, naechster, katalog) {
  const { id, nummer, tag, bereich, methode, gruppen, angepasst } = einheit;
  const punkte = methode === 'zirkel'
    ? (gruppen[0]?.uebungen ?? []).map(katalog.alsHtml)
    : gruppen.map((gruppe) => gruppe.uebungen.map(katalog.alsHtml).join(' <strong>+</strong> '));
  let lage = '';
  if (training) lage = `${bild('symbolHaken')} Erledigt: ${alsDatum(training.datum)}`;
  else if (schluessel === naechster?.schluessel) lage = 'Als Nächstes dran';
  return `
    <section class="einheit">
      <h3>Tag ${sicher(tag)}: ${sicher(bereich)}</h3>
      <p class="leise">Einheit ${sicher(nummer)}, ${methoden[methode].name}, ${alsMinuten(gesamtDauer(gruppen))}${angepasst ? ', von dir geändert' : ''}</p>
      ${lage ? `<p class="einheit-lage">${lage}</p>` : ''}
      <ol>${punkte.map((punkt) => `<li>${punkt}</li>`).join('')}</ol>
      <a class="einheit-aendern" href="#/planeinheit/${sicher(id)}">Einheit ${sicher(nummer)} ändern</a>
    </section>`;
}

const knopf = (aktion, block, name, ruhig = true) =>
  `<button class="knopf ${ruhig ? 'knopf-ruhig' : ''}" type="button" data-aktion="${aktion}" data-block="${sicher(block.nummer)}">${name}</button>`;

// Was der Nutzer mit dem Block tun kann. Geändert wird nur der laufende, wieder öffnen lässt sich nur der letzte davor.
function zeichneBlockKnoepfe(block, { aktuell, folgender, bloecke }) {
  const letzterFertiger = bloecke.findLast(({ abgeschlossen }) => abgeschlossen);
  if (block === letzterFertiger && (!aktuell || block.nummer < aktuell.nummer)) return knopf('oeffnen', block, 'Block wieder öffnen');
  if (block !== aktuell) return '';

  const offenerZusatz = block.offen.some(({ runde }) => runde > 1);
  return `
    ${block.offen.length === 0 && folgender ? knopf('weiter', block, `Weiter mit Block ${sicher(folgender.nummer)}`, false) : ''}
    <div class="knopf-paar">
      ${knopf('verlaengern', block, 'Verlängern')}
      ${block.offen.length > 0 ? knopf('abschliessen', block, 'Früher abschließen') : ''}
    </div>
    ${offenerZusatz ? knopf('kuerzen', block, 'Verlängerung zurücknehmen') : ''}`;
}

function beschreibeBlock({ abgeschlossen, plaetze, offen }, laeuft) {
  const geschafft = `${plaetze.length - offen.length} von ${plaetze.length} Einheiten geschafft`;
  if (abgeschlossen) return offen.length > 0 ? `Früher abgeschlossen, ${geschafft}` : 'Geschafft';
  return laeuft || offen.length < plaetze.length ? geschafft : `${plaetze.length} Einheiten`;
}

function zeichne(bereich, programm, katalog) {
  const { lage, bloecke, aktuell, naechster, erledigt, gesamt, zyklus, zyklen, begonnen } = programm;
  if (lage === 'ohne-plan') {
    bereich.innerHTML = `
      <p>Auf diesem Gerät ist noch kein Plan. Importiere die Plan-Datei oder einen Export von deinem anderen Gerät.</p>
      <button class="knopf" type="button" data-aktion="importieren">Importieren</button>`;
    return;
  }

  // Beim ersten Mal ist nur die Woche mit der nächsten Einheit offen, danach bleibt es, wie der Nutzer es lässt.
  const bekannte = [...bereich.querySelectorAll('.woche')];
  const offene = new Set(bekannte.filter(({ open }) => open).map(({ id }) => id));
  const bekannteIds = new Set(bekannte.map(({ id }) => id));
  const woche = (id, name, plaetze) => {
    const offen = bekannteIds.has(id) ? offene.has(id) : plaetze.includes(naechster);
    const fertige = plaetze.filter(({ training }) => training).length;
    return `
      <details class="woche" id="${id}" ${offen ? 'open' : ''}>
        <summary>${name} <span class="leise">${fertige} / ${plaetze.length}</span></summary>
        ${plaetze.map((platz) => zeichnePlatz(platz, naechster, katalog)).join('')}
      </details>`;
  };

  // Erst wenn im neuen Zyklus trainiert wurde, steht der alte endgültig fest.
  const pause = begonnen ? '' : `
    <p>Zyklus ${zyklus - 1} ist seit ${alsDatum(zyklen.at(-2).abschluss.ende)} abgeschlossen. Mit deiner nächsten Programmeinheit beginnt Zyklus ${zyklus}.</p>
    <button class="knopf knopf-ruhig" type="button" data-aktion="zyklus-oeffnen">Zyklus ${zyklus - 1} wieder öffnen</button>`;
  bereich.innerHTML = `
    ${pause}
    <p><strong>${zyklus > 1 ? `Zyklus ${zyklus}: ` : ''}${erledigt} von ${gesamt} Einheiten geschafft.</strong><br>Tippe auf eine Planwoche, um sie zu öffnen.</p>
    ${bloecke.map((block) => {
      const wochen = Map.groupBy(block.plaetze.filter(({ runde }) => runde === 1), ({ einheit }) => einheit.planwoche);
      const zusatz = block.plaetze.filter(({ runde }) => runde > 1);
      return `
        <h2 class="block">Block ${sicher(block.nummer)}: ${sicher(block.name)}</h2>
        <p class="block-lage leise">${beschreibeBlock(block, block === aktuell)}</p>
        ${zeichneBlockKnoepfe(block, programm)}
        ${[...wochen].map(([nummer, plaetze]) => woche(`woche-${nummer}`, `Planwoche ${sicher(nummer)}`, plaetze)).join('')}
        ${zusatz.length > 0 ? woche(`zusatz-${block.nummer}`, 'Verlängerung', zusatz) : ''}`;
    }).join('')}`;
  teileInBereiche(bereich);
}
