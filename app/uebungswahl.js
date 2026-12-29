// Übung wählen, eigene Übung anlegen und Bausteine setzen, auf allen Bildschirmen gleich (Konzept, Kapitel 3.3 und 5.1).
import { NEUE_UEBUNG, waehleBausteine, waehleUebung } from './auswahl.js';
import { bausteineVon, findeVariante, neueVariante, waehlbareWerte, WAHLARTEN } from './bausteine.js';
import { legeUebungAn } from './eintraege.js';
import { ordneAuswahl } from './einheit.js';
import { sicher } from './format.js';
import { zeigeMeldung } from './meldung.js';
import { speichere } from './speicher.js';
import { variantenName } from './uebungen.js';

// Varianten, die in Trainings oder in der offenen Einheit vorkommen
const benutzteVarianten = (historie, gruppen) => new Set(
  [...historie.flatMap(({ plan, tatsaechlich }) => [...plan, ...tatsaechlich]), ...gruppen]
    .flatMap(({ uebungen }) => uebungen.map(({ varianteId }) => varianteId)));

// zuerst: Bereiche, die oben stehen. aktuell: Variante, die gerade eingesetzt ist. gruppen: die offene Einheit
// Antwort: Kennung einer Variante oder undefined
export async function frageUebung({ katalog, historie, gruppen, titel, zuerst, aktuell }) {
  const bereiche = zuerst.filter(Boolean);
  const wahl = await waehleUebung({
    titel, aktuell, bereiche: ordneAuswahl(katalog.uebungen, katalog.varianten, bereiche, benutzteVarianten(historie, gruppen)),
  });
  if (wahl !== NEUE_UEBUNG) return wahl;
  const eintraege = await legeUebungAn(katalog.alleUebungen, bereiche[0]);
  if (!eintraege) return undefined;
  katalog.nimmAuf(...eintraege);
  return eintraege[1].id;
}

// Antwort: Kennung der Variante mit den neuen Bausteinen oder undefined, wenn alles beim Alten bleibt
export async function frageBausteine({ katalog, historie, gruppen, varianteId }) {
  const uebung = katalog.uebungVon(varianteId);
  if (!uebung) return undefined;
  const bausteine = bausteineVon(katalog.varianteVon(varianteId));
  const benutzte = benutzteVarianten(historie, gruppen);
  const werte = Object.fromEntries(Object.keys(WAHLARTEN).map((art) =>
    [art, waehlbareWerte(art, { varianten: katalog.varianten, uebungId: uebung.id, benutzte, aktuell: bausteine[art] })]));

  const neue = await waehleBausteine({ uebung, bausteine, werte });
  if (!neue) return undefined;
  const vorhandene = findeVariante(katalog.varianten, uebung.id, neue);
  if (vorhandene) return vorhandene.id === varianteId ? undefined : vorhandene.id;
  try {
    const gespeicherte = await speichere('varianten', neueVariante(uebung.id, neue));
    katalog.nimmAuf(undefined, gespeicherte);
    return gespeicherte.id;
  } catch (fehler) {
    zeigeMeldung({ id: 'eintrag', text: `Die Bausteine konnten nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.` });
    return undefined;
  }
}

// „Füße erhöht, 5 kg“, ohne Bausteine leer
export const nenneBausteine = (katalog, varianteId) => variantenName({ name: '' }, katalog.varianteVon(varianteId) ?? {});

export const bausteinKnopf = (katalog, varianteId, stelle) => `
  <button class="knopf knopf-ruhig knopf-zweizeilig" type="button" data-aktion="bausteine" data-stelle="${stelle}">
    Bausteine<small>${sicher(nenneBausteine(katalog, varianteId) || 'Gewicht, Winkel, Untergrund, Haltezeit')}</small>
  </button>`;
