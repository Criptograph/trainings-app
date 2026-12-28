// Bilder als SVG. Farben kommen nur über die Rollen aus farben.css.

function symbol(formen) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${formen}</svg>`;
}

// Treppe aus 44 Feldern, eines für jede Einheit des Programms.
function hauptbild() {
  const spalten = [1, 2, 3, 4, 5, 6, 7, 8, 8];
  const schritt = 20;
  const felder = spalten.flatMap((anzahl, spalte) =>
    Array.from({ length: anzahl }, (_, reihe) =>
      `<rect x="${spalte * schritt + 2}" y="${(7 - reihe) * schritt + 2}" width="16" height="16" rx="3"/>`));
  return `<svg viewBox="0 0 180 160" fill="var(--flaeche)" stroke="var(--linie)" stroke-width="1.5"
    aria-hidden="true">${felder.join('')}</svg>`;
}

export const bilder = {
  hauptbild,
  symbolStart: () => symbol('<path d="M4 11l8-7 8 7v9H4z"/>'),
  symbolPlan: () => symbol('<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>'),
  symbolVerlauf: () => symbol('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  symbolStatistik: () => symbol('<path d="M5 20v-5M12 20V10M19 20V4"/>'),
  symbolEinstellungen: () => symbol('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>'),
  symbolSchliessen: () => symbol('<path d="M6 6l12 12M18 6L6 18"/>'),
  symbolHaken: () => symbol('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  symbolZurueck: () => symbol('<path d="M15 5l-7 7 7 7"/>'),
  symbolPlus: () => symbol('<path d="M12 5v14M5 12h14"/>'),
  symbolSuperwoche: () => symbol('<path fill="currentColor" d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>'),
};
