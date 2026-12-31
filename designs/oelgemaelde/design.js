// Das Ölgemälde: Ein einziges Bild wächst vom Lagerfeuer bis zum Gipfel. Der Streak ist das Feuer.
import { bilder } from './bilder.js';
import { texte } from './texte.js';
import { toene } from './toene.js';

export const oelgemaelde = {
  id: 'oelgemaelde',
  name: 'Ölgemälde',
  stile: ['oelgemaelde/farben.css', 'oelgemaelde/bild.css', 'oelgemaelde/flaechen.css', 'oelgemaelde/animationen.css'],
  immer: 'dunkel',
  bilder,
  toene,
  texte,
};
