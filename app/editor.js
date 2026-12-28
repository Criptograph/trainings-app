// Übungen einer Einheit als Karten: tauschen, hinzufügen, entfernen, verschieben, Dauer ändern (Konzept, Kapitel 3.3).
// Die Vorschau und der persönliche Plan benutzen denselben Baustein.
import { istNachbrenner, letzteNachbrennerDauer, letzteReihe, zaehltDoppelt } from './auswertung.js';
import { waehleUebung } from './auswahl.js';
import {
  aendereDauer, aendereWiederholungen, beschreibeUmfang, entferneNachbrenner, entferneUebung, ergaenzeUebung,
  fuegeGruppeHinzu, ordneAuswahl, tauscheUebung, verschiebeEintrag, verschiebeGruppe, verschiebeUebung,
} from './einheit.js';
import { alsUhr, sicher } from './format.js';
import { regler } from './regler.js';
import { macheVerschiebbar } from './verschieben.js';
import { beschreibeReihe } from './zahlen.js';

// ort: leeres Element nur für den Editor
// bereiche: Übungsbereiche, die in der Auswahl vorne stehen
// kurz: true im Kurztraining, dort sind neue Übungen kürzer
// zeichneKopf, zeichneFuss: Funktionen, die zu den Gruppen das HTML darüber und darunter liefern
// beiAenderung(gruppen): nach jeder Änderung
// aktionen: weitere Knöpfe aus Kopf und Fuß, jede Funktion bekommt die Gruppen
// Antwort: { uebernimm }, damit der Bildschirm die Gruppen auch von außen setzen kann
export function baueEditor(ort, {
  methode, bereiche, kurz, gruppen: anfang, katalog, historie, zeichneKopf, zeichneFuss, beiAenderung, aktionen: weitere,
}) {
  let gruppen = anfang;
  let offeneGruppe;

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
    const verschiebbar = methode === 'zirkel' ? gruppen[0]?.uebungen.length > 1 : gruppen.length > 1;
    ort.innerHTML = `
      ${zeichneKopf(gruppen)}
      ${gruppen.length === 0 ? '<p>Hier ist noch keine Übung. Füge mindestens eine hinzu.</p>' : gruppen.map(karte).join('')}
      ${verschiebbar ? `<p class="leise">Zum Verschieben ${methode === 'supersatz' ? 'ein Übungspaar' : 'eine Übung'} gedrückt halten und ziehen.</p>` : ''}
      <button class="knopf knopf-ruhig" type="button" data-aktion="hinzufuegen">
        ${methode === 'supersatz' ? 'Übungspaar hinzufügen' : 'Übung hinzufügen'}
      </button>
      ${zeichneFuss(gruppen)}`;
  }

  // Zeichnet neu und behält dabei die Bedienung per Tastatur bei.
  function uebernimm(neu, knopf) {
    gruppen = neu;
    zeichne();
    if (knopf) {
      const { aktion, stelle, richtung } = knopf.dataset;
      const auswahl = [`[data-aktion="${aktion}"]`, stelle && `[data-stelle="${stelle}"]`, richtung && `[data-richtung="${richtung}"]`]
        .filter(Boolean).join('');
      ort.querySelector(`[data-gruppe="${offeneGruppe}"] ${auswahl}`)?.focus({ preventScroll: true });
    }
    beiAenderung(gruppen);
  }

  const frageUebung = (titel, zuerst, aktuell) =>
    waehleUebung({ titel, aktuell, bereiche: ordneAuswahl(katalog.uebungen, katalog.varianten, zuerst.filter(Boolean)) });

  const aktionen = {
    dauer: (gruppe, stelle, richtung, knopf) => uebernimm(aendereDauer(gruppen, gruppe, methode, richtung), knopf),
    wiederholungen: (gruppe, stelle, richtung, knopf) => uebernimm(aendereWiederholungen(gruppen, gruppe, stelle, richtung), knopf),
    entfernen: (gruppe, stelle) => {
      const neu = istNachbrenner(methode, gruppen[gruppe])
        ? entferneNachbrenner(gruppen, gruppe, stelle, kurz)
        : entferneUebung(gruppen, gruppe, stelle);
      if (neu.length < gruppen.length) offeneGruppe = undefined;
      uebernimm(neu);
    },
    tauschen: async (gruppe, stelle) => {
      const { varianteId: aktuell } = gruppen[gruppe].uebungen[stelle];
      const neue = await frageUebung('Übung tauschen', [katalog.bereichVon(aktuell)], aktuell);
      if (neue && neue !== aktuell) uebernimm(tauscheUebung(gruppen, gruppe, stelle, neue));
    },
    ergaenzen: async (gruppe) => {
      const neue = await frageUebung('Zweite Übung wählen', bereiche);
      if (neue) uebernimm(ergaenzeUebung(gruppen, gruppe, neue));
    },
    nachbrenner: async (gruppe) => {
      const neue = await frageUebung('Zweite Übung wählen', [katalog.bereichVon(gruppen[gruppe].uebungen[0].varianteId)]);
      if (neue) uebernimm(ergaenzeUebung(gruppen, gruppe, neue, letzteNachbrennerDauer(historie)));
    },
    hinzufuegen: async () => {
      const neue = await frageUebung(methode === 'supersatz' ? 'Erste Übung wählen' : 'Übung hinzufügen', bereiche);
      if (!neue) return;
      const neu = fuegeGruppeHinzu(gruppen, methode, neue, kurz);
      const zweite = methode === 'supersatz' ? await frageUebung('Zweite Übung wählen', bereiche) : undefined;
      uebernimm(zweite ? ergaenzeUebung(neu, neu.length - 1, zweite) : neu);
    },
  };

  ort.addEventListener('click', ({ target }) => {
    const knopf = target.closest('[data-aktion]');
    if (!knopf) return;
    const { aktion, stelle, richtung } = knopf.dataset;
    if (weitere[aktion]) {
      weitere[aktion](gruppen);
      return;
    }
    const gruppe = knopf.closest('[data-gruppe]')?.dataset.gruppe;
    aktionen[aktion](Number(gruppe), Number(stelle), Number(richtung), knopf);
  });

  macheVerschiebbar(ort, {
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
  ort.addEventListener('toggle', ({ target }) => {
    const gruppe = Number(target.dataset.gruppe);
    if (target.open) {
      offeneGruppe = gruppe;
      ort.querySelectorAll('details[open]').forEach((andere) => { if (andere !== target) andere.open = false; });
    } else if (offeneGruppe === gruppe) {
      offeneGruppe = undefined;
    }
  }, true);

  zeichne();
  return {
    uebernimm: (neu) => {
      offeneGruppe = undefined;
      uebernimm(neu);
    },
  };
}
