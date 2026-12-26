// Einziger Zugang des Funktionsteils zum Design.
// Gefragt wird nur nach Rollen. Was dem gewählten Design fehlt, liefert das Standard-Design.
import { designs, standard } from '../designs/index.js';

let aktiv = standard;

export function waehleDesign(id) {
  aktiv = designs.find((design) => design.id === id) ?? standard;
  document.documentElement.dataset.design = aktiv.id;

  // Die Stile des Standard-Designs bleiben immer geladen, sie stehen in index.html.
  document.querySelectorAll('link[data-design-stil]').forEach((link) => link.remove());
  if (aktiv !== standard) {
    for (const pfad of aktiv.stile ?? []) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `designs/${pfad}`;
      link.dataset.designStil = '';
      document.head.append(link);
    }
  }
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
