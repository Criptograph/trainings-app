// Fragen vor und nach dem Training und beim Ändern (Auftrag, Schritt A2). Alles ist freiwillig. Regeln: angaben.js und messwerte.js
import { letztesDraussen, SKALEN } from './angaben.js';
import { beschreibeTageswert, schlafAenderung, verstelleSchlaf } from './messwerte.js';
import { regler } from './regler.js';
import { waehle, zeichneAuswahl, zeichneSkala } from './skala.js';

export const zeichneFrage = (name, angaben = {}) => zeichneSkala({ name, ...SKALEN[name], gewaehlt: angaben[name] });

export const zeichneOrt = ({ draussen } = {}) => zeichneAuswahl({
  name: 'draussen', frage: 'Drinnen oder draußen?', optionen: [['nein', 'Drinnen'], ['ja', 'Draußen']],
  gewaehlt: draussen === undefined ? undefined : draussen ? 'ja' : 'nein',
});

// Antwort: [name, wert] für setzeAngabe(). Ohne wert hat der Nutzer die Angabe zurückgenommen.
export function liesAntwort(knopf) {
  const { name } = knopf.dataset;
  const text = waehle(knopf);
  if (text === undefined) return [name, undefined];
  return [name, name === 'draussen' ? text === 'ja' : Number(text)];
}

export const schmerzKnopf = ({ schmerz } = {}) => (schmerz ? `Schmerz: ${schmerz.stelle}, Stärke ${schmerz.staerke}` : 'Schmerz notieren');

// Die Fragen in der Vorschau. tageswert: was für heute schon eingetragen ist, oder undefined
// Antwort: { zeichne, aktionen, angaben, schlafAenderung }
export function baueBefinden({ historie, tageswert, heute }) {
  const angaben = { draussen: letztesDraussen(historie) };
  let schlaf = tageswert?.schlafStunden;

  const schlafText = () => (schlaf === undefined ? '–' : schlaf.toLocaleString('de-DE'));
  const mehrText = () => [
    angaben.draussen !== undefined && (angaben.draussen ? 'draußen' : 'drinnen'),
    beschreibeTageswert({ schlafStunden: schlaf }),
  ].filter(Boolean).join(', ') || 'Schlaf, drinnen oder draußen';

  function aktualisiere() {
    const mehr = document.getElementById('befinden-mehr');
    mehr.querySelector('summary small').textContent = mehrText();
    mehr.querySelector('output').innerHTML = `${schlafText()}<small>Stunden</small>`;
    mehr.querySelector('[data-aktion="schlafWeg"]').hidden = schlaf === undefined;
  }

  return {
    // Der Editor zeichnet bei jeder Änderung an den Übungen alles neu. Was offen war, bleibt offen.
    zeichne: () => `
      <section class="befinden">
        ${zeichneFrage('energieVorher', angaben)}
        ${zeichneFrage('muskelkaterVorher', angaben)}
        <details class="woche" id="befinden-mehr" ${document.getElementById('befinden-mehr')?.open ? 'open' : ''}>
          <summary>Mehr <small class="leise">${mehrText()}</small></summary>
          <p>Wie lange hast du letzte Nacht geschlafen?</p>
          ${regler('schlaf', 0, schlafText(), 'Stunden', ['Eine halbe Stunde weniger', 'Eine halbe Stunde mehr'])}
          <button class="knopf knopf-ruhig" type="button" data-aktion="schlafWeg" ${schlaf === undefined ? 'hidden' : ''}>Schlaf nicht erfassen</button>
          ${zeichneOrt(angaben)}
        </details>
      </section>`,
    aktionen: {
      skala: (knopf) => {
        const [name, wert] = liesAntwort(knopf);
        angaben[name] = wert;
        aktualisiere();
      },
      schlaf: ({ dataset }) => {
        schlaf = verstelleSchlaf(schlaf, Number(dataset.richtung));
        aktualisiere();
      },
      schlafWeg: () => {
        schlaf = undefined;
        aktualisiere();
      },
    },
    angaben: () => ({ ...angaben }),
    // Der Schlaf gehört zum Tag, nicht zum Training. Antwort: was zu speichern ist, [[bereich, eintrag], …]
    schlafAenderung: () => schlafAenderung(tageswert, heute, schlaf),
  };
}
