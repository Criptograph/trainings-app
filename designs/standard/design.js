// Neutrales Standard-Design. Es ist vollständig und springt ein,
// wenn einem anderen Design ein Bestandteil fehlt.
import { bilder } from './bilder.js';
import { toene } from './toene.js';
import { texte } from './texte.js';

export const standard = {
  id: 'standard',
  name: 'Standard',
  // Farben, Schrift und Animationen. Pfade ab dem Ordner „designs“.
  stile: ['standard/farben.css', 'standard/animationen.css'],
  bilder,
  toene,
  texte,
};
