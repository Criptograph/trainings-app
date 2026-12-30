// Bonus, Krankheit, Urlaub, Körpergewicht und eigene Übungen eintragen, ändern und löschen, auf allen Bildschirmen gleich
// (Konzept, Kapitel 6.4 bis 6.6 und 7.3).
//
// stand: Ergebnis von ladeWochen(). danach(): zeichnet den Bildschirm neu, auch nach „Rückgängig“.
// Der Bildschirm schließt die Meldung beim Verlassen mit schliesseEintragMeldung().
import { aendereArt, entferneArt, neuerBonus, pruefeName } from './bonus.js';
import { frageBonus, frageBonusart, frageEigeneUebung, frageGewicht, frageZeitraum } from './eintragsfragen.js';
import { alsDatum } from './format.js';
import { bereiteEreignisVor } from './funddaten.js';
import { beschreibeZeitraum } from './kalender.js';
import { beschreibeGewicht, gewichtsAenderung, pruefeGewicht } from './koerpergewicht.js';
import { schliesseMeldung, zeigeMeldung } from './meldung.js';
import { loesche, speichere, speichereZusammen } from './speicher.js';
import { ueberTageslimit } from './streak.js';
import { aendereUebung, entferneUebungsart, pruefeUebungsname } from './uebungen.js';
import { wocheMit } from './wochen.js';
import { pruefeTag, pruefeZeitraum, vorschlagFuerEnde, zeitraumArten } from './zeitraum.js';

const MELDUNG = 'eintrag';
export const schliesseEintragMeldung = () => schliesseMeldung(MELDUNG);

const melde = (text, mehr) => zeigeMeldung({ id: MELDUNG, text, ...mehr });

// Antwort: was die Aktion liefert, oder undefined nach einem Fehler
export async function versuche(aktion) {
  try {
    return await aktion() ?? true;
  } catch (fehler) {
    melde(`Das konnte nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.`);
    return undefined;
  }
}

export const mitRueckgaengig = (text, zurueck, danach) => melde(text, {
  knopf: 'Rückgängig',
  ruhig: true,
  aktion: async () => {
    if (!await versuche(zurueck)) return;
    schliesseEintragMeldung();
    danach();
  },
});

export async function entferne(bereich, eintrag, text, danach) {
  if (!await versuche(() => loesche(bereich, eintrag.id))) return;
  danach();
  mitRueckgaengig(text, () => speichere(bereich, eintrag), danach);
}

// Bonusaktivitäten

export async function trageBonusEin(art, datum, stand, danach) {
  const eintrag = await versuche(() => speichere('bonusaktivitaeten', neuerBonus(art, datum)));
  if (!eintrag) return;
  danach();
  if (datum === stand.heute) bereiteEreignisVor(eintrag.id);

  const zuViel = ueberTageslimit([...stand.bonus, eintrag]).has(eintrag.id);
  const wirdGolden = wocheMit(stand, datum, { bonus: [eintrag] })?.superwoche && !wocheMit(stand, datum, {})?.superwoche;
  const wann = datum === stand.heute ? '' : ` für ${alsDatum(datum)}`;
  const folge = zuViel ? ' Das Tageslimit ist erreicht, für die Superwoche zählt es nicht noch einmal.' : '';
  mitRueckgaengig(
    `${art.name}${wann} eingetragen.${wirdGolden ? ' Damit ist es eine Superwoche!' : folge}`,
    () => loesche('bonusaktivitaeten', eintrag.id), danach,
  );
}

export async function aendereBonus(eintrag, { arten, heute }, danach) {
  const name = arten.nameVon(eintrag.artId);
  const { aktive } = arten;
  const auswahl = aktive.some(({ id }) => id === eintrag.artId) ? aktive : [{ id: eintrag.artId, name }, ...aktive];
  const antwort = await frageBonus({ eintrag, arten: auswahl, heute, pruefe: ({ datum }) => pruefeTag(datum, heute) });
  if (antwort === 'loeschen') {
    await entferne('bonusaktivitaeten', eintrag, `${name} gelöscht.`, danach);
  } else if (antwort) {
    // Eine andere Aktivität bringt ihr eigenes Tageslimit mit.
    const neue = antwort.artId !== eintrag.artId && aktive.find(({ id }) => id === antwort.artId);
    if (await versuche(() => speichere('bonusaktivitaeten', { ...eintrag, ...antwort, ...(neue && neuerBonus(neue, antwort.datum)) }))) danach();
  }
}

// Bonusarten

export const legeArtAn = (stand, danach) => aendereBonusart({ name: '', tageslimit: 1 }, stand, danach);

export async function aendereBonusart(art, { arten, gespeicherteArten, bonus, heute }, danach) {
  const antwort = await frageBonusart({ art, pruefe: ({ name }) => pruefeName(name, arten.aktive, art.id) });
  if (antwort === 'loeschen') {
    if (!await versuche(() => speichereZusammen(entferneArt(art)))) return;
    danach();
    const { id, name, tageslimit } = art;
    mitRueckgaengig(`${name} gelöscht.`, () => speichere('bonusarten', { id, name, tageslimit }), danach);
  } else if (antwort) {
    if (await versuche(() => speichereZusammen(aendereArt({ id: art.id, ...antwort }, gespeicherteArten, bonus, heute)))) danach();
  }
}

// Eigene Übungen. alleUebungen: auch gelöschte und die aus der Plan-Datei

const pruefeUebung = (alleUebungen, id) => ({ name }) =>
  pruefeUebungsname(name, alleUebungen.filter(({ geloescht }) => !geloescht), id);

// Antwort: [Übung, Variante ohne Bausteine], beide gespeichert, oder undefined
export async function legeUebungAn(alleUebungen, bereich) {
  const angaben = await frageEigeneUebung({ uebung: { name: '', bereich, einseitig: false }, pruefe: pruefeUebung(alleUebungen) });
  return angaben && versuche(() => speichereZusammen(aendereUebung(angaben, alleUebungen)));
}

export async function aendereEigeneUebung(uebung, alleUebungen, danach) {
  const antwort = await frageEigeneUebung({ uebung, pruefe: pruefeUebung(alleUebungen, uebung.id) });
  if (antwort === 'loeschen') {
    if (!await versuche(() => speichereZusammen(entferneUebungsart(uebung)))) return;
    danach();
    mitRueckgaengig(`${uebung.name} gelöscht.`, () => speichere('uebungen', uebung), danach);
  } else if (antwort) {
    if (await versuche(() => speichereZusammen(aendereUebung({ id: uebung.id, ...antwort }, alleUebungen)))) danach();
  }
}

// Krankheit und Urlaub

// zeitraum: ein gespeicherter Eintrag oder { art } für einen neuen. vorschlag: Angaben, die im Fenster schon ausgefüllt sind
export async function bearbeiteZeitraum(zeitraum, { zeitraeume, heute }, danach, vorschlag = {}) {
  const { id, art } = zeitraum;
  const { name } = zeitraumArten[art];
  const antwort = await frageZeitraum({
    zeitraum: { beginn: heute, ...zeitraum, ...vorschlag },
    pruefe: (angaben) => pruefeZeitraum({ id, art, ...angaben }, zeitraeume, heute),
  });
  if (antwort === 'loeschen') {
    await entferne('zeitraeume', zeitraum, `${name} gelöscht.`, danach);
  } else if (antwort) {
    const { ende: _, ...uebrige } = zeitraum;
    const neuer = { ...uebrige, beginn: antwort.beginn, ...(antwort.ende && { ende: antwort.ende }) };
    if (!await versuche(() => speichere('zeitraeume', neuer))) return;
    danach();
    melde(`${name} ${beschreibeZeitraum(neuer, heute)} ${id ? 'geändert' : 'eingetragen'}.`);
  }
}

export const meldeGesund = (krankheit, stand, danach) =>
  bearbeiteZeitraum(krankheit, stand, danach, { ende: vorschlagFuerEnde(krankheit, stand.heute) });

// Körpergewicht

// eintrag: ein gespeicherter oder undefined für einen neuen. eintraege: alle gespeicherten
export async function bearbeiteGewicht(eintrag, eintraege, heute, danach) {
  const antwort = await frageGewicht({
    eintrag: eintrag ?? { datum: heute }, heute, pruefe: (angaben) => pruefeGewicht(angaben, heute),
  });
  if (antwort === 'loeschen') {
    await entferne('koerpergewicht', eintrag, `Gewicht vom ${alsDatum(eintrag.datum)} gelöscht.`, danach);
  } else if (antwort) {
    if (!await versuche(() => speichereZusammen(gewichtsAenderung(eintrag, antwort)))) return;
    danach();
    // Für jeden Tag gilt nur ein Gewicht. Stand dort schon eines, lässt es sich zurückholen.
    const ersetztes = eintraege.find(({ id, datum }) => datum === antwort.datum && id !== eintrag?.id);
    if (!ersetztes || ersetztes.kg === antwort.kg) return;
    const bisherige = [ersetztes, eintrag].filter(Boolean).map((einer) => ['koerpergewicht', einer]);
    mitRueckgaengig(`Für diesen Tag standen schon ${beschreibeGewicht(ersetztes.kg)} da. Jetzt sind es ${beschreibeGewicht(antwort.kg)}.`,
      () => speichereZusammen(bisherige), danach);
  }
}
