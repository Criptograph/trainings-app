// Lädt und speichert alles rund um die Fun Facts. Gerechnet wird in funfacts.js und fundauswahl.js.
//
// Bereich „funde“, nur Kennungen, keine Zahlen:
// { id: 'gezeigt-<Training>', trainingId, fund: 'F9-5' }: Dieser Fun Fact kam nach diesem Training als Karte.
// { id: 'ausgeblendet-F9', fakt: 'F9', ausgeblendet: true }: Er soll nicht mehr als Karte kommen.
// Einstellung „offenerFund“, nur auf diesem Gerät: { trainingId, fund, tag }, die Karte, die noch auf dem Startbildschirm steht
import { alsTag } from './format.js';
import { brauchtRuecksicht, waehleFund } from './fundauswahl.js';
import { berechneFunde } from './funfacts.js';
import { ladeKatalog } from './katalog.js';
import { ladeHistorie } from './laufend.js';
import { alle, liesEinstellung, loesche, setzeEinstellung, speichereZusammen } from './speicher.js';

const OFFEN = 'offenerFund';
const ausgeblendetId = (fakt) => `ausgeblendet-${fakt}`;

// Antwort: { treffer, gesamt, historie, katalog, gewichte, ausgeblendete }
export async function ladeFunde() {
  const [historie, katalog, gewichte, [ich], hubmessungen, funde] = await Promise.all([
    ladeHistorie(), ladeKatalog(), alle('koerpergewicht'), alle('stammdaten'), alle('hubmessungen'), alle('funde'),
  ]);
  return {
    ...berechneFunde({ historie, katalog, gewichte, ich, hubmessungen }), historie, katalog, gewichte, funde,
    ausgeblendete: new Set(funde.filter(({ ausgeblendet }) => ausgeblendet).map(({ fakt }) => fakt)),
  };
}

// Sucht nach dem Speichern höchstens einen Fun Fact aus und legt ihn für den Startbildschirm bereit.
export async function bereiteFundVor(trainingId) {
  const [{ treffer, historie, funde, ausgeblendete }, zeitraeume] = await Promise.all([ladeFunde(), alle('zeitraeume')]);
  const training = historie.find(({ id }) => id === trainingId);
  if (!training) return;
  const tagVon = new Map(historie.map(({ id, datum }) => [id, datum]));
  const gezeigte = funde.filter(({ fund }) => fund).map((eintrag) => ({ fund: eintrag.fund, datum: tagVon.get(eintrag.trainingId) ?? alsTag(eintrag.erstellt) }));
  const { datum } = training;
  const fund = waehleFund(treffer.filter((einer) => einer.trainingId === trainingId),
    { gezeigte, ausgeblendete, ruecksicht: brauchtRuecksicht(training, historie, zeitraeume), datum })?.fund;
  if (!fund) {
    await schliesseFund();
    return;
  }
  await speichereZusammen([['funde', { id: `gezeigt-${trainingId}`, trainingId, fund }]], { [OFFEN]: { trainingId, fund, tag: alsTag(Date.now()) } });
}

// Der Fun Fact für den Startbildschirm oder undefined. Am nächsten Tag ist die Karte von selbst weg.
export async function offenerFund() {
  const offen = await liesEinstellung(OFFEN);
  if (offen?.tag !== alsTag(Date.now())) return undefined;
  const { treffer } = await ladeFunde();
  return treffer.find(({ trainingId, fund }) => trainingId === offen.trainingId && fund === offen.fund);
}

export const schliesseFund = () => setzeEinstellung(OFFEN, undefined);

export async function blendeAus(fakt) {
  await speichereZusammen([['funde', { id: ausgeblendetId(fakt), fakt, ausgeblendet: true }]], { [OFFEN]: undefined });
}
export const blendeEin = (fakt) => loesche('funde', ausgeblendetId(fakt));
