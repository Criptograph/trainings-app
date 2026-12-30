// Startpunkt der App.
import { gemerkteWahl, waehleDesign } from './design.js';
import { alsTag } from './format.js';
import { starteFunde } from './funddaten.js';
import { laufendesTraining } from './laufend.js';
import { starteNavigation } from './navigation.js';
import { starteOffline } from './offline.js';
import { laufenderTermin } from './testlaufend.js';
import { starteUebertragung } from './uebertragung.js';
import { starteWetter } from './wetterabruf.js';

const { id, helligkeit } = gemerkteWahl();
waehleDesign(id, helligkeit);
starteNavigation();
starteOffline();
starteUebertragung();
starteFunde();
starteWetter();

// Hat sich die App mitten im Training oder Test geschlossen, geht es dort weiter.
// Einen Test, den der Nutzer unterbrochen hat oder der von gestern ist, findet er unter „Studie“.
Promise.all([laufendesTraining(), laufenderTermin()])
  .then(([training, termin]) => {
    if (training) location.replace('#/training');
    else if (termin && !termin.unterbrochen && termin.datum === alsTag(Date.now())) location.replace('#/testlauf');
  })
  .catch(() => {});

// Bittet das Gerät, die Daten nicht von selbst zu löschen.
navigator.storage?.persist?.().catch(() => {});
