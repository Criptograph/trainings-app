// Eine Einheit vor dem Training, alles änderbar (Konzept, Kapitel 9.3).
// Adresse: „#/vorschau/einheit-03“ für eine Einheit aus dem Programm, „#/vorschau/frei“ und „#/vorschau/kurz“ für eigene.
import { ladeLevelups } from '../archiv.js';
import { schliesseAuswahl } from '../auswahl.js';
import { ARTEN } from '../bezeichnung.js';
import { baueBefinden } from '../befinden.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { baueEditor } from '../editor.js';
import { schliesseEintragMeldung } from '../eintraege.js';
import { gesamtDauer, weichtAb } from '../einheit.js';
import { entwuerfe } from '../entwurf.js';
import { alsMinuten, alsTag, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie, laufendesTraining, starteTraining } from '../laufend.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { tageskennung } from '../messwerte.js';
import { ladeProgramm } from '../programm.js';
import { alle, speichereZusammen } from '../speicher.js';
import { neuesTraining } from '../training.js';

export function zeige(ort, schluessel) {
  const eigene = Object.hasOwn(ARTEN, schluessel);
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="${eigene ? '#/anderes' : '#/start'}" aria-label="Zurück">${bild('symbolZurueck')}</a>
      <h1>Vorschau</h1>
    </header>
    <div id="vorschau"></div>`;
  const bereich = ort.querySelector('#vorschau');
  let verlassen = false;

  baueAuf(bereich, schluessel, eigene, () => verlassen).catch((fehler) => {
    bereich.textContent = `Die Einheit lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  return () => {
    verlassen = true;
    schliesseAuswahl();
    schliesseDialog();
    schliesseMeldung('vorschau');
    schliesseEintragMeldung();
  };
}

const merke = (schluessel, entwurf) => entwuerfe.merke(schluessel, entwurf).catch((fehler) => zeigeMeldung({
  id: 'vorschau', text: `Die Änderung konnte nicht gespeichert werden (${fehler?.name}).`,
}));

const LOS = (gruppen) =>
  `<div class="los-leiste"><button class="knopf" type="button" data-aktion="los" ${gruppen.length === 0 ? 'disabled' : ''}>Los</button></div>`;

async function baueAuf(bereich, schluessel, eigene, istVerlassen) {
  const [laufendes, programm, katalog, historie, levelups, tageswerte] = await Promise.all([
    laufendesTraining(), ladeProgramm(), ladeKatalog(), ladeHistorie(), ladeLevelups(), alle('tageswerte'),
  ]);
  const heute = alsTag(Date.now());
  const befinden = baueBefinden({ historie, heute, tageswert: tageswerte.find(({ id }) => id === tageskennung('tageswerte', heute)) });
  const daten = { katalog, historie, levelups, befinden };
  const offene = programm.aktuell?.offen ?? [];
  const platz = schluessel ? offene.find((einer) => einer.schluessel === schluessel) : programm.naechster;
  const entwurf = await entwuerfe.lies(eigene ? schluessel : platz?.schluessel);
  if (istVerlassen()) return;
  if (laufendes) location.replace('#/training');
  else if (programm.lage === 'ohne-plan' || (!eigene && !platz)) location.replace('#/start');
  else if (eigene) baueEigene(bereich, schluessel, entwurf, daten);
  else baueProgrammeinheit(bereich, platz, entwurf, daten);
}

// Der Schlaf gehört zum Tag und wird für sich gespeichert. Das Training beginnt auch, wenn das nicht klappt.
function beginneTraining(einheit, gruppen, befinden) {
  starteTraining(neuesTraining(einheit, gruppen, { jetzt: Date.now(), angaben: befinden.angaben() }));
  const aenderung = befinden.schlafAenderung();
  if (aenderung.length === 0) return;
  speichereZusammen(aenderung).catch((fehler) => zeigeMeldung({
    id: 'schlaf', text: `Deine Schlafdauer konnte nicht gespeichert werden (${fehler?.name}). Du kannst sie unter „Körper und Messwerte“ nachtragen.`,
  }));
}

// Die Knöpfe der Fragen, so wie der Editor sie aufruft
const fragenVon = ({ aktionen }) => Object.fromEntries(Object.entries(aktionen).map(([name, aktion]) => [name, (_, knopf) => aktion(knopf)]));

function baueProgrammeinheit(bereich, { schluessel, einheit, runde }, entwurf, { katalog, historie, levelups, befinden }) {
  const { methode, planwoche, tag } = einheit;
  const editor = baueEditor(bereich, {
    methode, katalog, historie, levelups,
    bereiche: katalog.bereicheAus(einheit.bereich),
    gruppen: entwurf?.gruppen ?? einheit.gruppen,
    zeichneKopf: (gruppen) => `
      <h2>Block ${sicher(einheit.block)} · ${sicher(einheit.bereich)}</h2>
      <p class="vorschau-angaben">
        ${methoden[methode].name}, ${alsMinuten(gesamtDauer(gruppen))}<br>
        <span class="leise">${runde > 1 ? 'Zusatz-Einheit wie ' : ''}Planwoche ${sicher(planwoche)}, Tag ${sicher(tag)}</span>
      </p>
      ${befinden.zeichne()}`,
    zeichneFuss: (gruppen) => `
      ${weichtAb(einheit.gruppen, gruppen) ? `
        <p>Du hast diese Einheit angepasst. Nach dem Training fragt dich die App, ob das nur heute gilt oder ab jetzt immer.</p>
        <button class="knopf knopf-ruhig" type="button" data-aktion="zuruecksetzen">Zurück zum Plan</button>` : ''}
      ${LOS(gruppen)}`,
    beiAenderung: (gruppen) => merke(schluessel, weichtAb(einheit.gruppen, gruppen) ? { gruppen } : undefined),
    aktionen: {
      ...fragenVon(befinden),
      zuruecksetzen: () => editor.uebernimm(einheit.gruppen),
      los: (gruppen) => beginneTraining({ ...einheit, runde }, gruppen, befinden),
    },
  });
}

// Freie Einheiten und Kurztrainings: zuerst die Methode, dann die Übungen
function baueEigene(bereich, art, entwurf, { katalog, historie, levelups, befinden }) {
  const kurz = art === 'kurz';

  function beginne(neuer) {
    bereich.replaceChildren(document.createElement('div'));
    if (neuer) stelleZusammen(bereich.firstElementChild, neuer);
    else waehleMethode(bereich.firstElementChild);
  }

  function waehleMethode(ort) {
    const letztes = historie.find((training) => training.art === art);
    ort.innerHTML = `
      <h2>${ARTEN[art]}</h2>
      <p>Wie möchtest du trainieren? Die Übungen wählst du danach.</p>
      <ul class="ergebnisse">
        ${letztes ? `<li><button type="button" data-letztes>
          <span class="karte-uebungen"><span>Wie beim letzten Mal</span><small class="leise">${methoden[letztes.methode].name}: ${letztes.plan
            .flatMap(({ uebungen }) => uebungen).map(({ varianteId }) => sicher(katalog.nameVon(varianteId))).join(', ')}</small></span>
        </button></li>` : ''}
        ${Object.entries(methoden).map(([id, { name }]) => `
          <li><button type="button" data-methode="${id}"><span class="karte-uebungen"><span>${name}</span></span></button></li>`).join('')}
      </ul>`;
    ort.addEventListener('click', ({ target }) => {
      const knopf = target.closest('button');
      if (!knopf) return;
      const neuer = 'letztes' in knopf.dataset
        ? { methode: letztes.methode, gruppen: letztes.plan }
        : { methode: knopf.dataset.methode, gruppen: [] };
      merke(art, neuer);
      beginne(neuer);
    });
  }

  function stelleZusammen(ort, { methode, gruppen: anfang }) {
    baueEditor(ort, {
      methode, kurz, katalog, historie, levelups, bereiche: [], gruppen: anfang,
      zeichneKopf: (gruppen) => `
        <h2>${ARTEN[art]}</h2>
        <p class="vorschau-angaben">
          ${methoden[methode].name}, ${alsMinuten(gesamtDauer(gruppen))}<br>
          <span class="leise">${kurz ? 'Gedacht sind etwa 9 Minuten. Zählt im Urlaub als volles Training, im Alltag als Bonus.' : 'Zählt als Training, das Programm bleibt stehen.'}</span>
        </p>
        ${befinden.zeichne()}`,
      zeichneFuss: (gruppen) => `
        <button class="knopf knopf-ruhig" type="button" data-aktion="neu">Andere Methode wählen</button>
        ${LOS(gruppen)}`,
      beiAenderung: (gruppen) => merke(art, { methode, gruppen }),
      aktionen: {
        ...fragenVon(befinden),
        neu: () => {
          merke(art, undefined);
          beginne();
          window.scrollTo(0, 0);
        },
        los: (gruppen) => beginneTraining({ art, methode, gruppen }, gruppen, befinden),
      },
    });
  }

  beginne(entwurf);
}
