// Lädt und speichert alles rund um die Fun Facts. Gerechnet wird in funfacts.js und fundauswahl.js.
//
// Bereich „funde“, nur Kennungen, keine Zahlen:
// { id: 'gezeigt-<anker>', trainingId oder anker, fund: 'F9-5' }: Dieser Fun Fact kam als Karte, nach einem Training oder
//   nach einem anderen Ereignis (Bonusaktivität, Testtermin, Zyklusende, Jahreswechsel).
// { id: 'ausgeblendet-F9', fakt: 'F9', ausgeblendet: true }: Er soll nicht mehr als Karte kommen.
// Einstellung „offenerFund“, nur auf diesem Gerät: { anker, fund, tag }, die Karte, die noch auf dem Startbildschirm steht
import { text } from './design.js';
import { alsTag } from './format.js';
import { brauchtRuecksicht, istWetterfund, waehleFund } from './fundauswahl.js';
import { berechneFunde } from './funfacts.js';
import { jahresanker, jahrFuerRueckblick, letzterTagIn } from './fundzeit.js';
import { ladeKatalog } from './katalog.js';
import { ladeHistorie } from './laufend.js';
import { alle, alleAuchGeloeschte, liesEinstellung, loesche, setzeEinstellung, speichereZusammen } from './speicher.js';
import { SCHMERZ } from './testkatalog.js';
import { WETTER_GEAENDERT } from './wetterabruf.js';

export const FUND_GEAENDERT = 'fund-geaendert';

const OFFEN = 'offenerFund';
const ausgeblendetId = (fakt) => `ausgeblendet-${fakt}`;
const gezeigtId = (anker) => `gezeigt-${anker}`;
const heute = () => alsTag(Date.now());

const EINTRAEGE = {
  gewichte: 'koerpergewicht', hubmessungen: 'hubmessungen', bonus: 'bonusaktivitaeten', zeitraeume: 'zeitraeume', levelups: 'levelups',
  zyklen: 'zyklen', termine: 'testtermine', versuche: 'testversuche', wetter: 'wetter', funde: 'funde',
};

// Antwort: { treffer, gesamt, historie, katalog, ausgeblendete } und die Einträge aus dem Speicher
export async function ladeFunde() {
  const [historie, katalog, gespeicherteArten, [ich], ...listen] = await Promise.all([
    ladeHistorie(), ladeKatalog(), alleAuchGeloeschte('bonusarten'), alle('stammdaten'), ...Object.values(EINTRAEGE).map(alle),
  ]);
  const stand = {
    historie, katalog, gespeicherteArten, ich, ...Object.fromEntries(Object.keys(EINTRAEGE).map((name, stelle) => [name, listen[stelle]])),
    texte: { bildWaechst: text('bildWaechst'), winterlast: text('winterlast') }, heute: heute(),
  };
  return {
    ...stand, ...berechneFunde(stand),
    ausgeblendete: new Set(stand.funde.filter(({ ausgeblendet }) => ausgeblendet).map(({ fakt }) => fakt)),
  };
}

// Was schon als Karte kam: [{ fund, datum }]. Eine zurückgenommene Bonusaktivität zählt nicht, ihr Fun Fact darf wiederkommen.
function gezeigteAus({ funde, historie, bonus, termine }) {
  const tagVon = new Map([...historie, ...bonus, ...termine].map(({ id, datum }) => [id, datum]));
  return funde.filter(({ fund, anker }) => fund && (!anker || tagVon.has(anker) || /^(zyklus|jahr)-/.test(anker)))
    .map(({ fund, trainingId, anker, erstellt }) => ({ fund, datum: tagVon.get(trainingId ?? anker) ?? alsTag(erstellt) }));
}

// Zwei Ereignisse kurz nacheinander warten aufeinander. Sonst könnte es für eines zwei Karten geben.
let warteschlange = Promise.resolve();
function derReiheNach(aktion) {
  const ergebnis = warteschlange.then(aktion);
  warteschlange = ergebnis.catch(() => {});
  return ergebnis;
}

// Sucht für ein Ereignis höchstens einen Fun Fact aus und legt ihn für den Startbildschirm bereit. Antwort: ja oder nein
async function legeBereit(stand, anker, datum, verweis) {
  const testschmerzen = stand.termine.filter(({ id }) => stand.versuche.some(({ terminId, grund }) => terminId === id && grund === SCHMERZ))
    .map((termin) => termin.datum);
  const fund = waehleFund(stand.treffer.filter((einer) => einer.anker === anker), {
    gezeigte: gezeigteAus(stand), ausgeblendete: stand.ausgeblendete, datum,
    ruecksicht: brauchtRuecksicht({ datum }, stand.historie, stand.zeitraeume, testschmerzen),
  })?.fund;
  if (!fund) return false;
  await speichereZusammen([['funde', { id: gezeigtId(anker), ...verweis, fund }]], { [OFFEN]: { anker, fund, tag: heute() } });
  window.dispatchEvent(new Event(FUND_GEAENDERT));
  return true;
}

// Nach dem Speichern eines Trainings. Kommt keiner, verschwindet auch die Karte von davor.
export const bereiteFundVor = (trainingId) => derReiheNach(async () => {
  const stand = await ladeFunde();
  const training = stand.historie.find(({ id }) => id === trainingId);
  if (!training || stand.funde.some(({ id }) => id === gezeigtId(trainingId))) return;
  if (!await legeBereit(stand, trainingId, training.datum, { trainingId })) await schliesseFund();
});

// Der Treffer zur Karte, die heute noch offen ist, oder undefined. Fehlt inzwischen, was ihn ausgelöst hat, ist auch die Karte weg.
async function offenerIn({ treffer }) {
  const offen = await liesEinstellung(OFFEN);
  return offen?.tag === heute() ? treffer.find(({ anker, fund }) => anker === offen.anker && fund === offen.fund) : undefined;
}

// Nach einer Bonusaktivität, einem Testtermin oder dem Ende eines Zyklus. Eine Karte, die noch offen ist, hat Vorrang.
// anker: siehe funfacts.js. Klappt es nicht, ist der Eintrag trotzdem gespeichert, und es kommt nur keine Karte.
export const bereiteEreignisVor = (anker) => derReiheNach(async () => {
  const stand = await ladeFunde();
  if (!await offenerIn(stand)) await legeBereit(stand, anker, heute(), { anker });
}).catch(() => {});

// Das Wetter kommt oft erst nach dem Training an. Hatte das letzte Training von heute noch keine Karte, darf es jetzt eine zum Wetter haben.
const pruefeNachWetter = () => derReiheNach(async () => {
  const [training] = await ladeHistorie();
  if (training?.datum !== heute() || training.nachgetragen) return;
  const stand = await ladeFunde();
  if (stand.funde.some(({ id }) => id === gezeigtId(training.id)) || await offenerIn(stand)) return;
  await legeBereit({ ...stand, treffer: stand.treffer.filter(istWetterfund) }, training.id, training.datum, { trainingId: training.id });
}).catch(() => {});
export const starteFunde = () => window.addEventListener(WETTER_GEAENDERT, pruefeNachWetter);

// Der Jahresrückblick kommt beim ersten Öffnen ab dem 31. Dezember, bis Ende Januar. Er lädt nur, wenn es für das Jahr noch keinen gab.
const bereiteJahrVor = () => derReiheNach(async () => {
  const jahr = jahrFuerRueckblick(heute());
  if (!jahr) return;
  const anker = jahresanker(jahr);
  const [trainings, funde] = await Promise.all([alle('trainings'), alle('funde')]);
  const erledigt = funde.some(({ id }) => id === gezeigtId(anker) || id === ausgeblendetId('F57'));
  if (erledigt || !trainings.some(({ datum }) => datum.startsWith(jahr))) return;
  const stand = await ladeFunde();
  if (!await offenerIn(stand)) await legeBereit(stand, anker, letzterTagIn(jahr), { anker });
});

// Der Fun Fact für den Startbildschirm oder undefined. Am nächsten Tag ist die Karte von selbst weg.
export async function offenerFund() {
  await bereiteJahrVor();
  return (await liesEinstellung(OFFEN))?.tag === heute() ? offenerIn(await ladeFunde()) : undefined;
}

export const schliesseFund = () => setzeEinstellung(OFFEN, undefined);

export async function blendeAus(fakt) {
  await speichereZusammen([['funde', { id: ausgeblendetId(fakt), fakt, ausgeblendet: true }]], { [OFFEN]: undefined });
}
export const blendeEin = (fakt) => loesche('funde', ausgeblendetId(fakt));
