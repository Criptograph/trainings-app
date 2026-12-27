// Die nächste Einheit vor dem Training, alles änderbar (Konzept, Kapitel 9.3).
import { istNachbrenner, letzteNachbrennerDauer, letzteReihe, zaehltDoppelt } from '../auswertung.js';
import { schliesseAuswahl, waehleUebung } from '../auswahl.js';
import { bild } from '../design.js';
import {
  aendereDauer, aendereWiederholungen, beschreibeUmfang, entferneNachbrenner, entferneUebung, ergaenzeUebung,
  fuegeGruppeHinzu, gesamtDauer, naechsteEinheit, ordneAuswahl, tauscheUebung, verschiebeEintrag, verschiebeGruppe,
  verschiebeUebung, weichtAb,
} from '../einheit.js';
import { liesEntwurf, merkeEntwurf } from '../entwurf.js';
import { alsMinuten, alsUhr, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie, laufendesTraining, starteTraining } from '../laufend.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { regler } from '../regler.js';
import { alle } from '../speicher.js';
import { neuesTraining } from '../training.js';
import { macheVerschiebbar } from '../verschieben.js';
import { beschreibeReihe } from '../zahlen.js';

export function zeige(ort) {
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/start" aria-label="Zurück zum Start">${bild('symbolZurueck')}</a>
      <h1>Vorschau</h1>
    </header>
    <div id="vorschau"></div>`;
  const bereich = ort.querySelector('#vorschau');
  let verlassen = false;

  baueAuf(bereich, () => verlassen).catch((fehler) => {
    bereich.textContent = `Die Einheit lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  return () => {
    verlassen = true;
    schliesseAuswahl();
    schliesseMeldung('vorschau');
  };
}

async function baueAuf(bereich, istVerlassen) {
  const [laufendes, plan, katalog, historie] = await Promise.all([
    laufendesTraining(), alle('buchplan'), ladeKatalog(), ladeHistorie(),
  ]);
  if (laufendes) {
    if (!istVerlassen()) location.replace('#/training');
    return;
  }
  const einheit = naechsteEinheit(plan);
  if (!einheit) {
    if (!istVerlassen()) location.hash = '#/start';
    return;
  }
  const { methode } = einheit;
  let gruppen = await liesEntwurf(einheit) ?? einheit.gruppen;
  let offeneGruppe;
  if (istVerlassen()) return;

  // Zahlen vom letzten Mal (Kapitel 9.3). Im Zirkel gelten die Runden für alle Übungen zusammen.
  const zuletzt = ({ varianteId }, stelle) => {
    const reihe = letzteReihe(historie, { methode, varianteId, stelle }) ?? [];
    const text = beschreibeReihe(methode, reihe, zaehltDoppelt(methode, katalog.istEinseitig(varianteId)));
    return text ? `<small class="leise">Zuletzt ${text}</small>` : '';
  };

  const namen = (uebungen) => uebungen.map((uebung, stelle) =>
    `<span>${katalog.alsHtml(uebung)}${methode === 'zirkel' ? '' : zuletzt(uebung, stelle)}</span>`).join('')
    + (methode === 'zirkel' && uebungen.length > 0 ? zuletzt(uebungen[0], 0) : '');

  const uebungAendern = (uebung, stelle, einzige) => `
    <div class="aendern-uebung">
      ${einzige ? '' : `<p>${katalog.alsHtml(uebung)}</p>`}
      ${methode === 'zirkel' ? regler('wiederholungen', stelle, `${sicher(uebung.wiederholungen)} ×`, 'Wiederholungen', ['Eine Wiederholung weniger', 'Eine Wiederholung mehr']) : ''}
      <div class="knopf-paar">
        <button class="knopf knopf-ruhig" type="button" data-aktion="tauschen" data-stelle="${stelle}">Tauschen</button>
        <button class="knopf knopf-ruhig" type="button" data-aktion="entfernen" data-stelle="${stelle}">Entfernen</button>
      </div>
    </div>`;

  const karte = ({ dauerSekunden, uebungen }, nummer) => `
    <details class="karte" data-gruppe="${nummer}" ${nummer === offeneGruppe ? 'open' : ''}>
      <summary>
        <span class="karte-uebungen">${namen(uebungen)}</span>
        <span class="karte-dauer">${alsUhr(dauerSekunden)}<small class="wenn-zu">Ändern</small><small class="wenn-offen">Fertig</small></span>
      </summary>
      ${uebungen.map((uebung, stelle) => uebungAendern(uebung, stelle, uebungen.length === 1 && methode !== 'zirkel')).join('')}
      ${methode === 'supersatz' && uebungen.length < 2 ? '<button class="knopf knopf-ruhig" type="button" data-aktion="ergaenzen">Zweite Übung hinzufügen</button>' : ''}
      ${methode === 'stufenintervall' && uebungen.length < 2 ? '<button class="knopf knopf-ruhig" type="button" data-aktion="nachbrenner">Nachbrenner einbauen</button>' : ''}
      <p class="leise">${istNachbrenner(methode, { uebungen }) ? 'Nachbrenner, Dauer für beide Übungen' : 'Dauer'}</p>
      ${regler('dauer', 0, alsUhr(dauerSekunden), beschreibeUmfang(methode, dauerSekunden), ['Kürzer', 'Länger'])}
    </details>`;

  function zeichne() {
    const leer = gruppen.length === 0;
    const verschiebbar = methode === 'zirkel' ? gruppen[0]?.uebungen.length > 1 : gruppen.length > 1;
    bereich.innerHTML = `
      <h2>Block ${sicher(einheit.block)} · ${sicher(einheit.bereich)}</h2>
      <p class="vorschau-angaben">
        ${methoden[methode].name}, ${alsMinuten(gesamtDauer(gruppen))}<br>
        <span class="leise">Planwoche ${sicher(einheit.planwoche)}, Tag ${sicher(einheit.tag)}</span>
      </p>
      ${leer ? '<p>Hier ist noch keine Übung. Füge mindestens eine hinzu.</p>' : gruppen.map(karte).join('')}
      ${verschiebbar ? `<p class="leise">Zum Verschieben ${methode === 'supersatz' ? 'ein Übungspaar' : 'eine Übung'} gedrückt halten und ziehen.</p>` : ''}
      <button class="knopf knopf-ruhig" type="button" data-aktion="hinzufuegen">
        ${methode === 'supersatz' ? 'Übungspaar hinzufügen' : 'Übung hinzufügen'}
      </button>
      ${weichtAb(einheit.gruppen, gruppen) ? `
        <p>Du hast diese Einheit angepasst. Der Plan selbst bleibt unverändert.</p>
        <button class="knopf knopf-ruhig" type="button" data-aktion="zuruecksetzen">Zurück zum Plan</button>` : ''}
      <div class="los-leiste"><button class="knopf" type="button" data-aktion="los" ${leer ? 'disabled' : ''}>Los</button></div>`;
  }

  // Zeichnet neu und behält dabei die Bedienung per Tastatur bei.
  function uebernimm(neu, knopf) {
    gruppen = neu;
    zeichne();
    if (knopf) {
      const { aktion, stelle, richtung } = knopf.dataset;
      const auswahl = [`[data-aktion="${aktion}"]`, stelle && `[data-stelle="${stelle}"]`, richtung && `[data-richtung="${richtung}"]`]
        .filter(Boolean).join('');
      bereich.querySelector(`[data-gruppe="${offeneGruppe}"] ${auswahl}`)?.focus({ preventScroll: true });
    }
    merkeEntwurf(einheit, gruppen).catch((fehler) => zeigeMeldung({
      id: 'vorschau', text: `Die Änderung konnte nicht gespeichert werden (${fehler?.name}).`,
    }));
  }

  async function frageUebung(titel, zuerst, aktuell) {
    const varianteId = await waehleUebung({
      titel, aktuell, bereiche: ordneAuswahl(katalog.uebungen, katalog.varianten, zuerst),
    });
    return istVerlassen() ? undefined : varianteId;
  }

  const bereicheDerEinheit = () => {
    const bekannt = new Set(katalog.uebungen.map((uebung) => uebung.bereich));
    return einheit.bereich.split('/').filter((name) => bekannt.has(name));
  };

  const aktionen = {
    dauer: (gruppe, stelle, richtung, knopf) => uebernimm(aendereDauer(gruppen, gruppe, methode, richtung), knopf),
    wiederholungen: (gruppe, stelle, richtung, knopf) => uebernimm(aendereWiederholungen(gruppen, gruppe, stelle, richtung), knopf),
    entfernen: (gruppe, stelle) => {
      const entferne = istNachbrenner(methode, gruppen[gruppe]) ? entferneNachbrenner : entferneUebung;
      const neu = entferne(gruppen, gruppe, stelle);
      if (neu.length < gruppen.length) offeneGruppe = undefined;
      uebernimm(neu);
    },
    tauschen: async (gruppe, stelle) => {
      const { varianteId: aktuell } = gruppen[gruppe].uebungen[stelle];
      const neue = await frageUebung('Übung tauschen', [katalog.bereichVon(aktuell)].filter(Boolean), aktuell);
      if (neue && neue !== aktuell) uebernimm(tauscheUebung(gruppen, gruppe, stelle, neue));
    },
    ergaenzen: async (gruppe) => {
      const neue = await frageUebung('Zweite Übung wählen', bereicheDerEinheit());
      if (neue) uebernimm(ergaenzeUebung(gruppen, gruppe, neue));
    },
    nachbrenner: async (gruppe) => {
      const bereich = katalog.bereichVon(gruppen[gruppe].uebungen[0].varianteId);
      const neue = await frageUebung('Zweite Übung wählen', [bereich].filter(Boolean));
      if (neue) uebernimm(ergaenzeUebung(gruppen, gruppe, neue, letzteNachbrennerDauer(historie)));
    },
    hinzufuegen: async () => {
      const neue = await frageUebung(methode === 'supersatz' ? 'Erste Übung wählen' : 'Übung hinzufügen', bereicheDerEinheit());
      if (!neue) return;
      const neu = fuegeGruppeHinzu(gruppen, methode, neue);
      if (methode === 'supersatz') {
        const zweite = await frageUebung('Zweite Übung wählen', bereicheDerEinheit());
        uebernimm(zweite ? ergaenzeUebung(neu, neu.length - 1, zweite) : neu);
      } else {
        uebernimm(neu);
      }
    },
    zuruecksetzen: () => {
      offeneGruppe = undefined;
      uebernimm(einheit.gruppen);
    },
    los: () => starteTraining(neuesTraining(einheit, gruppen, { jetzt: Date.now() })),
  };

  bereich.addEventListener('click', ({ target }) => {
    const knopf = target.closest('[data-aktion]');
    if (!knopf) return;
    const { aktion, stelle, richtung } = knopf.dataset;
    const gruppe = knopf.closest('[data-gruppe]')?.dataset.gruppe;
    aktionen[aktion](Number(gruppe), Number(stelle), Number(richtung), knopf);
  });

  macheVerschiebbar(bereich, {
    // Im Zirkel wandert die einzelne Übung, sonst die ganze Karte. Angefasst wird immer der Kopf der Karte.
    findeEintrag: (ziel) => {
      const element = methode === 'zirkel'
        ? ziel.closest('.karte-uebungen > span')
        : ziel.closest('summary')?.parentElement;
      return element && { element, eintraege: [...element.parentElement.children].filter((kind) => kind.matches('.karte, span')) };
    },
    beimAblegen: (element, von, nach) => {
      if (methode === 'zirkel') {
        uebernimm(verschiebeUebung(gruppen, Number(element.closest('[data-gruppe]').dataset.gruppe), von, nach));
        return;
      }
      offeneGruppe = verschiebeEintrag([...gruppen.keys()], von, nach).indexOf(offeneGruppe);
      uebernimm(verschiebeGruppe(gruppen, von, nach));
    },
  });

  // Es ist immer höchstens eine Karte offen.
  bereich.addEventListener('toggle', ({ target }) => {
    const gruppe = Number(target.dataset.gruppe);
    if (target.open) {
      offeneGruppe = gruppe;
      bereich.querySelectorAll('details[open]').forEach((andere) => { if (andere !== target) andere.open = false; });
    } else if (offeneGruppe === gruppe) {
      offeneGruppe = undefined;
    }
  }, true);

  zeichne();
}
