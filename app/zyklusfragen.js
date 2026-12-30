// Einen Zyklus abschließen und wieder öffnen, auf dem Startbildschirm und auf der Seite „Plan“ (Konzept, Kapitel 3.4).
import { frageZyklusAbschluss } from './eintragsfragen.js';
import { alsTag } from './format.js';
import { bereiteEreignisVor } from './funddaten.js';
import { zeigeMeldung } from './meldung.js';
import { nimmAbschlussZurueck, speichereAbschluss } from './programm.js';
import { letzterTrainingstag, pruefeAbschluss, zyklusanker } from './zyklus.js';

// Antwort: true, wenn sich etwas geändert hat
async function versuche(aktion) {
  try {
    await aktion();
    return true;
  } catch (fehler) {
    zeigeMeldung({ id: 'block', text: `Das konnte nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.` });
    return false;
  }
}

// zyklus: siehe berechneProgramm() in zyklus.js. test: der Abschlusstest, falls es ihn schon gibt
export async function schliesseZyklusAb(zyklus, test) {
  const heute = alsTag(Date.now());
  const datum = test ? [test.datum, letzterTrainingstag(zyklus) ?? ''].sort().at(-1) : heute;
  const antwort = await frageZyklusAbschluss({
    nummer: zyklus.zyklus, datum, heute, pruefe: (angaben) => pruefeAbschluss(angaben.datum, zyklus, heute),
  });
  const gespeichert = Boolean(antwort) && await versuche(() => speichereAbschluss(zyklus.zyklus, antwort.datum));
  if (gespeichert) bereiteEreignisVor(zyklusanker(zyklus.zyklus));
  return gespeichert;
}

export const oeffneZyklusWieder = (nummer) => versuche(() => nimmAbschlussZurueck(nummer));
