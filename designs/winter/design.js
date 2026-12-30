// Design „Winter“: ruhiger Winterabend. Aus dem leeren Tal wird ein beleuchtetes Dorf (Konzept, Kapitel 8.4).
// Symbole und alles andere, was hier fehlt, kommen aus dem Standard-Design.
import { bilder } from './bilder.js';
import { toene } from './toene.js';
import { texte } from './texte.js';

export const winter = {
  id: 'winter',
  name: 'Winter',
  stile: ['winter/farben.css', 'winter/bild.css', 'winter/animationen.css'],
  immer: 'dunkel',
  bilder,
  toene,
  texte,
};
