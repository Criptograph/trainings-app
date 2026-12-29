// Einziger Zugang des Funktionsteils zum Design.
// Gefragt wird nur nach Rollen. Was dem gewählten Design fehlt, liefert das Standard-Design.
import { designs, standard } from '../designs/index.js';

// Die Wahl gilt nur für dieses Gerät. Sie steht nicht in der Datenbank, weil app/designstart.js sie schon vor dem ersten
// Zeichnen braucht. Sonst blitzt beim Öffnen kurz das helle Standard-Design auf.
const MERKER = 'design';

let aktiv = standard;

export const alleDesigns = () => designs.map(({ id, name }) => ({ id, name, aktiv: id === aktiv.id }));

export function gemerktesDesign() {
  try {
    return JSON.parse(localStorage.getItem(MERKER))?.id;
  } catch {
    return undefined;
  }
}

// Die Stile des Standard-Designs bleiben immer geladen, sie stehen in index.html.
// Alte Stile verschwinden erst, wenn die neuen da sind.
async function ladeStile(pfade) {
  const adressen = pfade.map((pfad) => `designs/${pfad}`);
  const alte = [...document.querySelectorAll('link[data-design-stil]')];
  if (alte.map((link) => link.getAttribute('href')).join() === adressen.join()) return;
  await Promise.all(adressen.map((adresse) => new Promise((fertig) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = adresse;
    link.dataset.designStil = '';
    link.onload = fertig;
    link.onerror = fertig;
    document.head.append(link);
  })));
  alte.forEach((link) => link.remove());
}

// Färbt die Leiste mit Uhrzeit und Akku passend zum Hintergrund.
function faerbeLeiste() {
  let angabe = document.querySelector('meta[name="theme-color"]');
  if (!angabe) {
    angabe = document.createElement('meta');
    angabe.name = 'theme-color';
    document.head.append(angabe);
  }
  angabe.content = getComputedStyle(document.documentElement).getPropertyValue('--hintergrund').trim();
}

// Ändert nur das Aussehen. Daten, Timer und Eingaben bleiben unberührt.
export async function waehleDesign(id) {
  aktiv = designs.find((design) => design.id === id) ?? standard;
  const stile = aktiv === standard ? [] : aktiv.stile;
  try {
    localStorage.setItem(MERKER, JSON.stringify({ id: aktiv.id, stile }));
  } catch { /* Dann gilt die Wahl, bis die App geschlossen wird. */ }

  document.documentElement.dataset.design = aktiv.id;
  document.getElementById('kulisse').innerHTML = bild('kulisse');
  await ladeStile(stile);
  faerbeLeiste();
}

export function bild(rolle, angaben) {
  return (aktiv.bilder?.[rolle] ?? standard.bilder[rolle])(angaben);
}

export function ton(rolle) {
  return aktiv.toene?.[rolle] ?? standard.toene[rolle];
}

export function text(rolle) {
  return aktiv.texte?.[rolle] ?? standard.texte[rolle];
}
