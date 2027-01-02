// Eine Einheit im persönlichen Plan ändern (Konzept, Kapitel 3.3 und 9.1). Der Buchplan bleibt als Original erhalten.
// Bis zum Speichern liegt die Änderung als Entwurf auf dem Gerät, auch beim Wechsel zu einem anderen Reiter.
import { schliesseAuswahl } from '../auswahl.js';
import { nenneEinheit } from '../bezeichnung.js';
import { bild } from '../design.js';
import { frageSpeichern, schliesseDialog } from '../dialoge.js';
import { baueEditor } from '../editor.js';
import { schliesseEintragMeldung } from '../eintraege.js';
import { gesamtDauer, weichtAb } from '../einheit.js';
import { planentwuerfe } from '../entwurf.js';
import { alsMinuten, sicher } from '../format.js';
import { planAenderung } from '../fortschritt.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie } from '../laufend.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { methoden } from '../methoden.js';
import { ladeProgramm } from '../programm.js';
import { speichereZusammen } from '../speicher.js';

export function zeige(ort, einheitId) {
  ort.innerHTML = `
    <header class="kopf">
      <button class="kopf-knopf" type="button" id="zurueck" aria-label="Zurück zum Plan">${bild('symbolZurueck')}</button>
      <h1>Plan ändern</h1>
    </header>
    <div id="planeinheit"></div>`;
  const bereich = ort.querySelector('#planeinheit');
  const verlasse = () => { location.hash = '#/plan'; };
  let zurueck = verlasse;
  ort.querySelector('#zurueck').addEventListener('click', () => zurueck());

  Promise.all([ladeProgramm(), ladeKatalog(), ladeHistorie(), planentwuerfe.lies(einheitId)]).then(([{ plan }, katalog, historie, entwurf]) => {
    const einheit = plan.find(({ id }) => id === einheitId);
    if (!bereich.isConnected) return;
    if (einheit) zurueck = baueAuf(bereich, einheit, { katalog, historie, entwurf, verlasse });
    else verlasse();
  }).catch((fehler) => {
    bereich.textContent = `Die Einheit lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  return () => {
    schliesseAuswahl();
    schliesseDialog();
    schliesseMeldung('planeinheit');
    schliesseEintragMeldung();
  };
}

// Antwort: Funktion für den Zurück-Knopf
function baueAuf(bereich, einheit, { katalog, historie, entwurf, verlasse }) {
  const { methode, planwoche, tag, buchGruppen, ausgangsGruppen } = einheit;
  let gruppen = entwurf?.gruppen ?? einheit.gruppen;

  function merke(neue) {
    gruppen = neue;
    planentwuerfe.merke(einheit.id, weichtAb(einheit.gruppen, neue) ? { gruppen: neue } : undefined).catch((fehler) => zeigeMeldung({
      id: 'planeinheit', text: `Deine Änderung konnte nicht gesichert werden (${fehler?.name}). Speichere, bevor du die App schließt.`,
    }));
  }

  async function speichere() {
    try {
      await speichereZusammen(planAenderung(einheit, gruppen), { [planentwuerfe.name]: await planentwuerfe.ohne(einheit.id) });
      verlasse();
    } catch (fehler) {
      zeigeMeldung({ id: 'planeinheit', text: `Der Plan konnte nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.` });
    }
  }

  async function verwirf() {
    try {
      await planentwuerfe.merke(einheit.id, undefined);
      verlasse();
    } catch (fehler) {
      zeigeMeldung({ id: 'planeinheit', text: `Das Verwerfen hat nicht geklappt (${fehler?.name}). Versuche es noch einmal.` });
    }
  }

  const editor = baueEditor(bereich, {
    methode, gruppen, katalog, historie,
    bereiche: katalog.bereicheAus(einheit.bereich),
    zeichneKopf: (neue) => `
      <h2>${sicher(nenneEinheit(einheit))}</h2>
      <p class="vorschau-angaben">
        ${methoden[methode].name}, ${alsMinuten(gesamtDauer(neue))}<br>
        <span class="leise">Planwoche ${sicher(planwoche)}, Tag ${sicher(tag)}. Trainings, die du schon gemacht hast, ändern sich nicht.</span>
      </p>`,
    zeichneFuss: (neue) => `
      ${weichtAb(buchGruppen, neue) ? `
        <p>${weichtAb(ausgangsGruppen, neue) ? 'Diese Einheit ist anders als im Buch.' : 'Hier stehen deine zuletzt erreichten Varianten statt der aus dem Buch.'}</p>
        <button class="knopf knopf-ruhig" type="button" data-aktion="buchplan">Buchplan wiederherstellen</button>` : ''}
      <div class="los-leiste"><button class="knopf" type="button" data-aktion="speichern"
        ${neue.length === 0 || !weichtAb(einheit.gruppen, neue) ? 'disabled' : ''}>Im Plan speichern</button></div>`,
    beiAenderung: merke,
    aktionen: {
      buchplan: () => editor.uebernimm(buchGruppen),
      speichern: speichere,
    },
  });

  return async () => {
    if (!weichtAb(einheit.gruppen, gruppen)) {
      verlasse();
      return;
    }
    const antwort = await frageSpeichern({ moeglich: gruppen.length > 0 });
    if (antwort === 'speichern') speichere();
    if (antwort === 'verwerfen') verwirf();
  };
}
