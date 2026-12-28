// Bonusarten und ihr Tageslimit (Konzept, Kapitel 6.4). Hier wird nur gerechnet, nichts gespeichert.
//
// Die Voreinstellungen stehen nur hier. In den Speicher kommt eine Art erst, wenn der Nutzer sie ändert, löscht oder anlegt.
// Weil die Kennungen fest sind, taucht nach einem Import vom anderen Gerät keine Art doppelt auf.
export const VOREINGESTELLT = [
  { id: 'bonusart-eisbaden', name: 'Eisbaden', tageslimit: 1 },
  { id: 'bonusart-yoga', name: 'Yoga', tageslimit: 1 },
  { id: 'bonusart-schritte', name: '20.000 Schritte', tageslimit: 1 },
  { id: 'bonusart-joggen', name: 'Joggen', tageslimit: 1 },
  { id: 'bonusart-schwimmen', name: 'Schwimmen (Sport)', tageslimit: 2 },
];

const vereinfache = (name) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('de');
const heissenGleich = (a, b) => vereinfache(a) === vereinfache(b);

// gespeicherte: Bereich „bonusarten“ samt gelöschten Einträgen. Antwort: Map von der Kennung zur Art, Voreinstellungen zuerst
const alleArten = (gespeicherte) => new Map([...VOREINGESTELLT, ...gespeicherte].map((art) => [art.id, art]));

// aktive: was zur Auswahl steht. nameVon: Name einer Art, auch wenn sie gelöscht ist
export function stelleArtenZusammen(gespeicherte) {
  const arten = alleArten(gespeicherte);
  const feste = VOREINGESTELLT.map(({ id }) => arten.get(id));
  const eigene = [...arten.values()].slice(feste.length).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return {
    aktive: [...feste, ...eigene].filter(({ geloescht }) => !geloescht),
    nameVon: (id) => arten.get(id)?.name ?? 'Bonusaktivität',
  };
}

export const neuerBonus = ({ id, tageslimit }, datum) => ({ artId: id, datum, tageslimit });

// Antwort: was am Namen nicht stimmt, sonst leer. id: die Art, die gerade geändert wird
export function pruefeName(name, aktive, id) {
  if (!name.trim()) return 'Gib der Bonusaktivität einen Namen.';
  const doppelt = aktive.some((art) => art.id !== id && heissenGleich(art.name, name));
  return doppelt ? `„${name.trim()}“ gibt es schon.` : '';
}

// Dieselbe Art bekommt auf jedem Gerät dieselbe Kennung. Ist die schon anders vergeben, muss es eine zufällige sein.
function neueKennung(name, arten) {
  const id = `bonusart-eigene-${vereinfache(name).replaceAll(' ', '-')}`;
  return arten.has(id) ? `bonusart-eigene-${crypto.randomUUID()}` : id;
}

// Legt eine Art an (ohne id) oder ändert sie. Antwort: was zu speichern ist, [[bereich, eintrag], …]
// Ein neues Tageslimit gilt ab heute. Frühere Einträge behalten ihres, sonst würden alte Superwochen kommen und gehen.
export function aendereArt({ id, name, tageslimit }, gespeicherte, bonus, heute) {
  const arten = alleArten(gespeicherte);
  const geloeschte = [...arten.values()].find((art) => art.geloescht && heissenGleich(art.name, name));
  const kennung = id ?? geloeschte?.id ?? neueKennung(name, arten);
  const heutige = bonus.filter((eintrag) =>
    eintrag.artId === kennung && eintrag.datum >= heute && eintrag.tageslimit !== tageslimit);
  return [
    ['bonusarten', { id: kennung, name: name.trim(), tageslimit }],
    ...heutige.map((eintrag) => ['bonusaktivitaeten', { ...eintrag, tageslimit }]),
  ];
}

// Die Einträge dieser Art bleiben und zählen weiter.
export const entferneArt = ({ id, name, tageslimit }) => [['bonusarten', { id, name, tageslimit, geloescht: true }]];
