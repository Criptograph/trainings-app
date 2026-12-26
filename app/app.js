// Startpunkt der App.
import { waehleDesign } from './design.js';
import { starteNavigation } from './navigation.js';
import { starteOffline } from './offline.js';
import { starteUebertragung } from './uebertragung.js';

waehleDesign('standard');
starteNavigation();
starteOffline();
starteUebertragung();

// Bittet das Gerät, die Daten nicht von selbst zu löschen.
navigator.storage?.persist?.().catch(() => {});
