// Einziger Zugang des Funktionsteils zum Design.
// Gefragt wird nur nach Rollen. Was dem gewählten Design fehlt, liefert das Standard-Design.
import { designs, standard } from '../designs/index.js';

// Die Wahl gilt nur für dieses Gerät. Sie steht nicht in der Datenbank, weil app/designstart.js sie schon vor dem ersten
// Zeichnen braucht. Sonst blitzt beim Öffnen kurz das helle Standard-Design auf.
const MERKER = 'design';

// Automatisch folgt dem Gerät. Darum kümmert sich der Browser selbst: Die dunklen Stile gelten nur bei passender Angabe.
export const helligkeiten = [['automatisch', 'Automatisch'], ['hell', 'Hell'], ['dunkel', 'Dunkel']];
const GERAET_DUNKEL = '(prefers-color-scheme: dark)';

let aktiv = standard;
let helligkeit = 'automatisch';

export const alleDesigns = () => designs.map(({ id, name }) => ({ id, name, aktiv: id === aktiv.id }));

// immer: 'hell' oder 'dunkel', wenn das gewählte Design nur eine Fassung hat, sonst undefined
export const helligkeitsStand = () => ({ gewaehlt: helligkeit, name: aktiv.name, immer: aktiv.immer });

export function gemerkteWahl() {
  try {
    return JSON.parse(localStorage.getItem(MERKER)) ?? {};
  } catch {
    return {};
  }
}

// Welche Stile zu laden sind und wann sie gelten. Die hellen Stile des Standard-Designs stehen schon in index.html.
export function stileFuer(design, wahl) {
  const dunkle = wahl === 'hell' ? [] : design.dunkel ?? [];
  return [
    ...(design === standard ? [] : design.stile).map((pfad) => ({ pfad, medium: 'all' })),
    ...dunkle.map((pfad) => ({ pfad, medium: wahl === 'dunkel' ? 'all' : GERAET_DUNKEL })),
  ];
}

// Die Stile des Standard-Designs bleiben immer geladen, sie stehen in index.html.
// Alte Stile verschwinden erst, wenn die neuen da sind.
async function ladeStile(stile) {
  const kennung = ({ pfad, medium }) => `designs/${pfad} ${medium}`;
  const alte = [...document.querySelectorAll('link[data-design-stil]')];
  if (alte.map((link) => `${link.getAttribute('href')} ${link.media}`).join() === stile.map(kennung).join()) return;
  await Promise.all(stile.map(({ pfad, medium }) => new Promise((fertig) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `designs/${pfad}`;
    link.media = medium;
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

// Wechselt das Gerät zwischen hell und dunkel, tauscht der Browser die Farben. Nur die Leiste muss nachziehen.
globalThis.matchMedia?.(GERAET_DUNKEL).addEventListener('change', faerbeLeiste);

// Ändert nur das Aussehen. Daten, Timer und Eingaben bleiben unberührt. Ohne neue Helligkeit bleibt die bisherige.
export async function waehleDesign(id, neueHelligkeit = helligkeit) {
  aktiv = designs.find((design) => design.id === id) ?? standard;
  helligkeit = helligkeiten.some(([wert]) => wert === neueHelligkeit) ? neueHelligkeit : 'automatisch';
  const stile = stileFuer(aktiv, helligkeit);
  try {
    localStorage.setItem(MERKER, JSON.stringify({ id: aktiv.id, helligkeit, stile }));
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
