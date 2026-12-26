// Startpunkt der App.
import { waehleDesign } from './design.js';
import { starteNavigation } from './navigation.js';
import { starteOffline } from './offline.js';

waehleDesign('standard');
starteNavigation();
starteOffline();

// Bittet das Gerät, die Daten nicht von selbst zu löschen.
navigator.storage?.persist?.().catch(() => {});
