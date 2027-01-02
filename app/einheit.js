// Eine Einheit vor dem Training ändern (Konzept, Kapitel 3.3 und 9.3).
//
// Eine Einheit besteht aus Gruppen. Jede Gruppe hat einen Timer:
// eine Übung, beim Supersatz ein Übungspaar, beim Zirkel alle Übungen zusammen.
// Alle Funktionen geben neue Gruppen zurück. Der Buchplan bleibt dadurch unverändert.
import { bausteineVon } from './bausteine.js';
import { alsUhr } from './format.js';
import { methoden, ueblicheDauer } from './methoden.js';
import { BEREICHE, variantenName } from './uebungen.js';

const HOECHSTDAUER = 3600;
const WIEDERHOLUNGEN_IM_ZIRKEL = 10; // Startwert für neue Übungen, der Nutzer passt ihn an

const kopie = (gruppen) => structuredClone(gruppen);

export function tauscheUebung(gruppen, gruppe, stelle, varianteId) {
  const neu = kopie(gruppen);
  const { wiederholungen } = neu[gruppe].uebungen[stelle];
  neu[gruppe].uebungen[stelle] = wiederholungen ? { varianteId, wiederholungen } : { varianteId };
  return neu;
}

// Dieselbe Übung mit anderen Bausteinen. Der Hinweis („im Wechsel“) gilt weiter, der Buchtext nicht.
export function aendereVariante(gruppen, gruppe, stelle, varianteId) {
  const neu = kopie(gruppen);
  const { buchtext, ...uebung } = neu[gruppe].uebungen[stelle];
  neu[gruppe].uebungen[stelle] = { ...uebung, varianteId };
  return neu;
}

export function entferneUebung(gruppen, gruppe, stelle) {
  const neu = kopie(gruppen);
  neu[gruppe].uebungen.splice(stelle, 1);
  return neu.filter(({ uebungen }) => uebungen.length > 0);
}

// Setzt eine zweite Übung in ein Übungspaar. Mit einer Dauer wird aus einem Stufenintervall ein Nachbrenner.
export function ergaenzeUebung(gruppen, gruppe, varianteId, dauerSekunden = gruppen[gruppe].dauerSekunden) {
  const neu = kopie(gruppen);
  neu[gruppe].uebungen.push({ varianteId });
  neu[gruppe].dauerSekunden = dauerSekunden;
  return neu;
}

// Nimmt eine der beiden Übungen heraus. Danach gilt wieder die übliche Dauer. kurz: true im Kurztraining
export function entferneNachbrenner(gruppen, gruppe, stelle, kurz) {
  const neu = entferneUebung(gruppen, gruppe, stelle);
  neu[gruppe].dauerSekunden = ueblicheDauer('stufenintervall', kurz);
  return neu;
}

// Wer den Nachbrenner spontan einbaut, hat schon einen Teil der Zeit hinter sich.
export function naechsteNachbrennerDauer(vorschlag, vergangeneSekunden) {
  const { takt } = methoden.stufenintervall;
  return Math.max(vorschlag, (Math.floor(vergangeneSekunden / takt) + 1) * takt);
}

export function fuegeGruppeHinzu(gruppen, methode, varianteId, kurz) {
  const neu = kopie(gruppen);
  const dauerSekunden = ueblicheDauer(methode, kurz);
  if (methode !== 'zirkel') return [...neu, { dauerSekunden, uebungen: [{ varianteId }] }];

  if (neu.length === 0) neu.push({ dauerSekunden, uebungen: [] });
  neu[0].uebungen.push({ varianteId, wiederholungen: WIEDERHOLUNGEN_IM_ZIRKEL });
  return neu;
}

export function verschiebeEintrag(liste, von, nach) {
  const neu = liste.toSpliced(von, 1);
  return neu.toSpliced(nach, 0, liste[von]);
}

export const verschiebeGruppe = (gruppen, von, nach) => verschiebeEintrag(kopie(gruppen), von, nach);

// Im Zirkel gibt es nur eine Gruppe. Dort wandert die Übung innerhalb der Runde.
export function verschiebeUebung(gruppen, gruppe, von, nach) {
  const neu = kopie(gruppen);
  neu[gruppe].uebungen = verschiebeEintrag(neu[gruppe].uebungen, von, nach);
  return neu;
}

// richtung: 1 für länger, -1 für kürzer
export function verstelleDauer(dauerSekunden, methode, richtung, mindestens = methoden[methode].takt) {
  return Math.min(HOECHSTDAUER, Math.max(mindestens, dauerSekunden + richtung * methoden[methode].takt));
}

export function aendereDauer(gruppen, gruppe, methode, richtung) {
  const neu = kopie(gruppen);
  neu[gruppe].dauerSekunden = verstelleDauer(neu[gruppe].dauerSekunden, methode, richtung);
  return neu;
}

// Im Zirkel steht die Menge je Runde immer in wiederholungen, bei Halteübungen sind es Sekunden.
// schritt: um so viel ändert ein Tipp die Zahl
export function aendereWiederholungen(gruppen, gruppe, stelle, richtung, schritt = 1) {
  const neu = kopie(gruppen);
  const uebung = neu[gruppe].uebungen[stelle];
  uebung.wiederholungen = Math.max(schritt, uebung.wiederholungen + richtung * schritt);
  return neu;
}

export const gesamtDauer = (gruppen) =>
  gruppen.reduce((summe, { dauerSekunden }) => summe + dauerSekunden, 0);

export function beschreibeUmfang(methode, dauerSekunden) {
  const { takt, umfang } = methoden[methode];
  if (!umfang) return '';
  const zahl = Math.floor(dauerSekunden / takt);
  return `${zahl} ${umfang[zahl === 1 ? 0 : 1]}`;
}

// Verglichen wird, was trainiert wird, nicht Buchtext und Hinweise.
export function weichtAb(plan, gruppen) {
  const kern = (alle) => JSON.stringify(alle.map(({ dauerSekunden, uebungen }) =>
    [dauerSekunden, uebungen.map(({ varianteId, wiederholungen }) => [varianteId, wiederholungen])]));
  return kern(plan) !== kern(gruppen);
}

// Ginge eine angefangene Einheit verloren, wenn diese neue an ihre Stelle kommt? Beide: { methode, gruppen }
export const gingeVerloren = (angefangene, neue) => Boolean(angefangene?.gruppen.length)
  && (angefangene.methode !== neue.methode || weichtAb(angefangene.gruppen, neue.gruppen));

// Was ist anders als im Plan? Eine Zeile je Unterschied, für die Frage „Nur heute oder ab jetzt immer?“
// nenneMenge: siehe katalog.js
export function beschreibeAbweichung(plan, gruppen, nameVon, nenneMenge = (_, zahl) => `${zahl} ×`) {
  if (!weichtAb(plan, gruppen)) return [];
  const flach = (alle) => alle.flatMap(({ uebungen }) => uebungen);
  const [alt, neu] = [flach(plan), flach(gruppen)];
  // Was in „von“ öfter vorkommt als in „bekannt“
  const zusaetzlich = (von, bekannt) => {
    const rest = bekannt.map(({ varianteId }) => varianteId);
    return von.filter(({ varianteId }) => {
      const stelle = rest.indexOf(varianteId);
      if (stelle !== -1) rest.splice(stelle, 1);
      return stelle === -1;
    });
  };
  const dazu = zusaetzlich(neu, alt);
  const weg = zusaetzlich(alt, neu);
  const zeilen = [
    ...dazu.map(({ varianteId }) => `Neu: ${nameVon(varianteId)}`),
    ...weg.map(({ varianteId }) => `Nicht mehr dabei: ${nameVon(varianteId)}`),
  ];

  gruppen.forEach(({ dauerSekunden, uebungen }, nummer) => {
    const vorher = plan.find((gruppe) => gruppe.uebungen[0].varianteId === uebungen[0].varianteId) ?? plan[nummer];
    if (!vorher || vorher.dauerSekunden === dauerSekunden) return;
    const name = uebungen.length > 2 ? 'Dauer' : uebungen.map(({ varianteId }) => nameVon(varianteId)).join(' + ');
    zeilen.push(`${name}: ${alsUhr(dauerSekunden)} statt ${alsUhr(vorher.dauerSekunden)}`);
  });
  for (const { varianteId, wiederholungen } of neu) {
    const vorher = alt.find((uebung) => uebung.varianteId === varianteId);
    if (vorher && vorher.wiederholungen !== wiederholungen) {
      zeilen.push(`${nameVon(varianteId)}: ${nenneMenge(varianteId, wiederholungen)} statt ${nenneMenge(varianteId, vorher.wiederholungen)}`);
    }
  }

  const gemeinsame = (alle, ohne) => alle.filter((uebung) => !ohne.includes(uebung)).map(({ varianteId }) => varianteId).join();
  if (zeilen.length === 0 || gemeinsame(alt, weg) !== gemeinsame(neu, dazu)) zeilen.push('Andere Reihenfolge');
  return zeilen;
}

// Alle Übungen zur Auswahl, die passenden Bereiche zuerst.
// benutzte: Kennungen der Varianten, die schon vorkommen. Andere eigene Kombinationen würden die Liste nur verlängern.
export function ordneAuswahl(uebungen, varianten, zuerst, benutzte = new Set()) {
  const nachId = new Map(uebungen.map((uebung) => [uebung.id, uebung]));
  const reihenfolge = [...zuerst, ...BEREICHE.filter((bereich) => !zuerst.includes(bereich))];
  const istGrundform = (variante) => Object.values(bausteineVon(variante)).every((wert) => wert === null);
  return reihenfolge.map((bereich) => ({
    bereich,
    eintraege: varianten
      .filter((variante) => nachId.get(variante.uebungId)?.bereich === bereich)
      .filter((variante) => !variante.eigen || benutzte.has(variante.id) || (nachId.get(variante.uebungId).eigen && istGrundform(variante)))
      .map((variante) => ({ varianteId: variante.id, name: variantenName(nachId.get(variante.uebungId), variante) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })),
  }));
}
