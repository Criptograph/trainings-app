// Startpunkt der App.
import { gemerktesDesign, waehleDesign } from './design.js';
import { laufendesTraining } from './laufend.js';
import { starteNavigation } from './navigation.js';
import { starteOffline } from './offline.js';
import { starteUebertragung } from './uebertragung.js';

waehleDesign(gemerktesDesign());
starteNavigation();
starteOffline();
starteUebertragung();

// Hat sich die App mitten im Training geschlossen, geht es dort weiter.
laufendesTraining()
  .then((training) => { if (training) location.replace('#/training'); })
  .catch(() => {});

// Bittet das Gerät, die Daten nicht von selbst zu löschen.
navigator.storage?.persist?.().catch(() => {});
