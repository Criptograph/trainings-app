// Bilder als SVG. Farben kommen nur über die Rollen aus farben.css.

function symbol(formen) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${formen}</svg>`;
}

// Treppe aus 44 Feldern, eines für jede Einheit des Programms. Darunter ein Punkt je Woche im Streak, Superwochen golden.
// Zusatz-Einheiten stehen als kleine Punkte oben links, wo die Treppe Platz lässt.
const SPALTEN = [1, 2, 3, 4, 5, 6, 7, 8, 8];
const WOCHEN_JE_REIHE = 30;

function hauptbild({ stufe = 0, zusatz = 0, streak = 0, superwochen = 0 } = {}) {
  const felder = SPALTEN.flatMap((anzahl, spalte) => Array.from({ length: anzahl }, (_, reihe) => [spalte * 20 + 2, (7 - reihe) * 20 + 2]))
    .map(([x, y], nummer) => `<rect x="${x}" y="${y}" width="16" height="16" rx="3" fill="var(--${nummer < stufe ? 'akzent' : 'flaeche'})"/>`);
  const wochen = Array.from({ length: Math.min(streak, 2 * WOCHEN_JE_REIHE) }, (_, nummer) =>
    `<circle cx="${(nummer % WOCHEN_JE_REIHE) * 6 + 3}" cy="${168 + Math.floor(nummer / WOCHEN_JE_REIHE) * 6}" r="2.2" fill="var(--${nummer < superwochen ? 'superwoche' : 'text-leise'})"/>`);
  const details = Array.from({ length: Math.min(zusatz, 20) }, (_, nummer) =>
    `<circle cx="${(nummer % 10) * 8 + 4}" cy="${6 + Math.floor(nummer / 10) * 8}" r="2.5" fill="var(--akzent)"/>`);
  return `<svg viewBox="0 0 180 178" aria-hidden="true"><g stroke="var(--linie)" stroke-width="1.5">${felder.join('')}</g>${wochen.join('')}${details.join('')}</svg>`;
}

// Fünf Stufen wachsen nacheinander, auf der letzten steht ein Pfeil nach oben.
function levelUp() {
  const stufen = [28, 50, 72, 94, 116].map((hoehe, nummer) => `<rect class="levelup-stufe" style="--nummer:${nummer}" x="${nummer * 40 + 2}" y="${168 - hoehe}" width="36" height="${hoehe}" rx="4"
    fill="var(--${nummer === 4 ? 'akzent' : 'flaeche'})" stroke="var(--${nummer === 4 ? 'akzent' : 'text-leise'})" stroke-width="2"/>`);
  return `<svg viewBox="0 0 200 170">${stufen.join('')}<path class="levelup-pfeil" d="M180 42V8M166 21L180 7L194 21" fill="none"
    stroke="var(--akzent)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export const bilder = {
  // Angaben: siehe berechneBildstand() in app/bildstand.js
  hauptbild,
  // Bild der Level-up-Feier. Ohne Bewegung zeigt es das Ende.
  levelUp,
  // Liegt hinter allen Bildschirmen, zum Beispiel Schneefall.
  kulisse: () => '',
  symbolStart: () => symbol('<path d="M4 11l8-7 8 7v9H4z"/>'),
  symbolPlan: () => symbol('<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>'),
  symbolVerlauf: () => symbol('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  symbolStatistik: () => symbol('<path d="M5 20v-5M12 20V10M19 20V4"/>'),
  symbolStudie: () => symbol('<path d="M9 4h6M10 4v6l-5 8.6A1 1 0 0 0 5.9 20h12.2a1 1 0 0 0 .9-1.4L14 10V4M8 15h8"/>'),
  symbolEinstellungen: () => symbol('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>'),
  symbolSchliessen: () => symbol('<path d="M6 6l12 12M18 6L6 18"/>'),
  symbolHaken: () => symbol('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  symbolZurueck: () => symbol('<path d="M15 5l-7 7 7 7"/>'),
  symbolPlus: () => symbol('<path d="M12 5v14M5 12h14"/>'),
  symbolSuperwoche: () => symbol('<path fill="currentColor" d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>'),
};
