// Alle Übungen und Varianten, einmal geladen, zum Nachschlagen und Anzeigen.
import { sicher } from './format.js';
import { HALTE_SCHRITT } from './zahlen.js';
import { alle, alleAuchGeloeschte } from './speicher.js';
import { beschreibeBausteine, nenneAngebot, nenneBausteine, variantenName } from './uebungen.js';

const nachId = (eintraege) => new Map(eintraege.map((eintrag) => [eintrag.id, eintrag]));

export async function ladeKatalog() {
  // Gelöschte eigene Übungen fehlen in der Auswahl, behalten in alten Trainings aber ihren Namen.
  const [alleUebungen, varianten] = await Promise.all([alleAuchGeloeschte('uebungen'), alle('varianten')]);
  const uebungen = alleUebungen.filter(({ geloescht }) => !geloescht);
  const uebungNachId = nachId(alleUebungen);
  const varianteNachId = nachId(varianten);
  const varianteVon = (varianteId) => varianteNachId.get(varianteId);
  const uebungVon = (varianteId) => uebungNachId.get(varianteVon(varianteId)?.uebungId);

  // benenne: Funktion aus uebungen.js, die Übung und Bausteine zu einem Text macht
  const alsText = (benenne, unbekannt = '') => (varianteId) => {
    const uebung = uebungVon(varianteId);
    return uebung ? benenne(uebung, varianteVon(varianteId)) : unbekannt;
  };
  const nameVon = alsText(variantenName, 'Unbekannte Übung');
  const istHalteuebung = (varianteId) => uebungVon(varianteId)?.zaehlart === 'sekunden';
  // „10 ×“ oder bei Halteübungen „30 s“
  const nenneMenge = (varianteId, zahl) => (istHalteuebung(varianteId) ? `${zahl}\u00a0s` : `${zahl} ×`);

  return {
    uebungen,
    alleUebungen,
    varianten,
    varianteVon,
    uebungVon,
    nameVon,
    nenneBausteine: alsText(nenneBausteine),
    beschreibeBausteine: alsText(beschreibeBausteine),
    nenneAngebot: alsText(nenneAngebot),
    // Merkt sich, was gerade neu gespeichert wurde. So kennt es auch der Bildschirm, der schon offen ist.
    nimmAuf(uebung, variante) {
      if (uebung && !uebungen.some(({ id }) => id === uebung.id)) {
        uebungen.push(uebung);
        alleUebungen.push(uebung);
        uebungNachId.set(uebung.id, uebung);
      }
      if (!varianteNachId.has(variante.id)) {
        varianten.push(variante);
        varianteNachId.set(variante.id, variante);
      }
    },
    bereichVon: (varianteId) => uebungVon(varianteId)?.bereich,
    // „Drücken/Ziehen“ wird zu ['Drücken', 'Ziehen'], „Gemischt“ zu []
    bereicheAus: (text) => text.split('/').filter((name) => uebungen.some(({ bereich }) => bereich === name)),
    istEinseitig: (varianteId) => Boolean(uebungVon(varianteId)?.einseitig),
    istHalteuebung,
    nenneMenge,
    schrittVon: (varianteId) => (istHalteuebung(varianteId) ? HALTE_SCHRITT : 1),
    // Wovon abhängt, was die App bei dieser Übung einträgt und fragt
    artenVon: (varianteId) => {
      const { einseitig, reserve } = uebungVon(varianteId) ?? {};
      return { einseitig: Boolean(einseitig), halteuebung: istHalteuebung(varianteId), reserve: Boolean(reserve) };
    },
    // Übung einer Einheit als HTML, mit Zahl (Zirkel) und Hinweis
    alsHtml: ({ varianteId, wiederholungen, hinweis }) => [
      wiederholungen && sicher(nenneMenge(varianteId, wiederholungen)),
      sicher(nameVon(varianteId)),
      hinweis && `<span class="leise">(${sicher(hinweis)})</span>`,
    ].filter(Boolean).join(' '),
  };
}
