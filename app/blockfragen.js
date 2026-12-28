// Entscheidungen am Blockende, auf dem Startbildschirm und auf der Seite „Plan“ gleich (Konzept, Kapitel 3.2).
import { frageBlockAbschluss, frageVerlaengerung } from './dialoge.js';
import { neuerZusatz } from './fortschritt.js';
import { zeigeMeldung } from './meldung.js';
import { aendereBlock } from './programm.js';

// Antwort: true, wenn sich etwas geändert hat
async function entscheide(nummer, aenderung) {
  try {
    await aendereBlock(nummer, aenderung);
    return true;
  } catch (fehler) {
    zeigeMeldung({ id: 'block', text: `Das konnte nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.` });
    return false;
  }
}

export async function verlaengere(block) {
  const zahl = await frageVerlaengerung({ block: block.nummer, woche: block.wochenlaenge });
  return zahl ? entscheide(block.nummer, { zusatz: neuerZusatz(block, zahl) }) : false;
}

export const nimmVerlaengerungZurueck = (block) => entscheide(block.nummer, { zusatz: 0 });

export const gehWeiter = (block) => entscheide(block.nummer, { abgeschlossen: true });

export async function schliesseFrueherAb(block, folgender) {
  const ja = await frageBlockAbschluss({ block: block.nummer, offen: block.offen.length, folgender: folgender?.nummer });
  return ja ? gehWeiter(block) : false;
}

export const oeffneWieder = (block) => entscheide(block.nummer, { abgeschlossen: false });
