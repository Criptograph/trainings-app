// Wann das Feuerwerk kommt und was dabei steht (Konzept, Kapitel 9.5). Gezeigt wird es in blockfeier.js.
import { mitZyklus } from './bezeichnung.js';

// programm: siehe berechneProgramm(). gezeigt: Blöcke, für die es schon zu sehen war, zum Beispiel ['1-1', '1-2']
// Antwort: { kennung, farbe, titel, name, zahl, weiter, aktuell } oder undefined, wenn nichts zu feiern ist
export function findeBlockfeier({ lage, zyklus, bloecke, aktuell, folgender, erledigt, gesamt }, gezeigt = []) {
  if (lage !== 'blockende' && lage !== 'geschafft') return undefined;
  const block = lage === 'blockende' ? aktuell : bloecke.at(-1);
  const kennung = `${zyklus}-${block.nummer}`;
  if (block.offen.length > 0 || gezeigt.includes(kennung)) return undefined;
  const letzter = lage === 'geschafft';
  const [fertig, alles] = letzter ? [erledigt, gesamt] : [block.plaetze.length, block.plaetze.length];
  return {
    kennung, aktuell,
    farbe: letzter ? 4 : Math.min(3, block.nummer),
    titel: `Block ${block.nummer} geschafft`,
    name: letzter ? 'Das ganze Programm' : block.name,
    zahl: mitZyklus(`${fertig} von ${alles} Einheiten`, zyklus),
    weiter: letzter ? 'Abschlusstest eintragen' : `Weiter mit Block ${folgender.nummer}`,
  };
}
