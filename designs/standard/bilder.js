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

// Symbole der Leiste in zwei Helligkeiten: das Wichtige kräftig, der Rest blass (Konzept, Kapitel 8.2).
const zweifarbig = (formen) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke-linecap="round" stroke-linejoin="round">${formen}</svg>`;
const flaeche = (d, deckung = 1) => `<path d="${d}"${deckung < 1 ? ` opacity="${deckung}"` : ''}/>`;
const linie = (d, breite, deckung = 1) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${breite}"${deckung < 1 ? ` opacity="${deckung}"` : ''}/>`;
const ring = (x, y, r, breite) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="${breite}"/>`;
const punkt = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;

// Schneidet Linien aus einer Fläche aus. Jede Maske braucht eine eigene Kennung.
let masken = 0;
function mitSchnitt(inhalt, schnitt, breite) {
  masken += 1;
  return `<mask id="schnitt-${masken}"><rect x="-2" y="-2" width="28" height="28" fill="#FFFFFF"/><path d="${schnitt}" fill="none" stroke="#000000" stroke-width="${breite}"/></mask><g mask="url(#schnitt-${masken})">${inhalt}</g>`;
}

const HIRNHAELFTE = flaeche('M11.3 4.7C10.4 3 7.5 2.9 6.7 5 4.6 5 3.3 7 4.1 8.9 2.2 9.9 2 12.6 3.7 13.8 3.1 16 4.7 17.9 6.7 17.8 7.4 20.4 10.6 20.9 11.3 18.9z');
const FALTEN = 'M6.9 8.2C8.2 8 9.1 8.7 9.2 9.9M4.6 13.4C5.9 12.9 7 13.3 7.5 14.4M8.8 17.2C8.8 16 9.5 15.3 10.6 15.2';
const halbesHirn = () => mitSchnitt(HIRNHAELFTE, FALTEN, 1.35);

const turnringe = () => zweifarbig(linie('M7.2 4.5V11.5M16.8 4.5V11.5', 1.7, 0.42) + linie('M2.4 3.7H21.6', 2.8) + ring(7.2, 16, 4, 2.7) + ring(16.8, 16, 4, 2.7));
const kartenstapel = () => zweifarbig(
  flaeche('M7.4 2.6H16.6A1.3 1.3 0 0 1 16.6 5.2H7.4A1.3 1.3 0 0 1 7.4 2.6z', 0.3)
  + flaeche('M5.7 6.3H18.3A1.4 1.4 0 0 1 18.3 9.1H5.7A1.4 1.4 0 0 1 5.7 6.3z', 0.5)
  + mitSchnitt(flaeche('M5.4 10.3H18.6A2.6 2.6 0 0 1 21.2 12.9V18.9A2.6 2.6 0 0 1 18.6 21.5H5.4A2.6 2.6 0 0 1 2.8 18.9V12.9A2.6 2.6 0 0 1 5.4 10.3z'), 'M8.6 15.9 11 18.2 15.4 13.5', 2.1));
const stoppuhr = () => zweifarbig(
  flaeche('M12 5.6A8.1 8.1 0 1 0 12 21.8 8.1 8.1 0 0 0 12 5.6z', 0.26) + ring(12, 13.7, 7.9, 2)
  + flaeche('M9.8 1.3H14.2A1 1 0 0 1 15.2 2.3V2.9A1 1 0 0 1 14.2 3.9H13.1V5.5H10.9V3.9H9.8A1 1 0 0 1 8.8 2.9V2.3A1 1 0 0 1 9.8 1.3z')
  + linie('M18.7 5.6 20.4 7.3', 2.3) + linie('M12 13.7 15.3 10.4', 2.1) + punkt(12, 13.7, 1.7)
  + linie('M12 8.3V8.6M12 18.8V19.1M6.6 13.7H6.9M17.1 13.7H17.4', 1.3, 0.85));
const kurve = () => zweifarbig(
  flaeche('M3 21V16.8C6 16.8 7 11.6 10 11.6S13.5 14.6 15.6 12C17.4 9.8 18 6.6 20.2 5.4V19A2 2 0 0 1 18.2 21z', 0.42)
  + linie('M3 15.6C6 15.6 7 10.4 10 10.4S13.5 13.4 15.6 10.8C17 9 17.8 6.6 19 5.2', 2.7) + punkt(19.8, 4.3, 2.5));
const gehirn = () => zweifarbig(`${halbesHirn()}<g transform="matrix(-1 0 0 1 24 0)" opacity=".46">${halbesHirn()}</g>`);

// Lichter aus kleinen Sternen. Jedes ist ein eigenes Element, das seine Datei erst lädt, wenn die App es zeigt.
// fehlt: was geschieht, wenn sie sich nicht laden lässt
function leuchte(name, datei, angaben = {}, fehlt = () => {}) {
  if (globalThis.customElements) {
    import(`./${datei}`).catch((fehler) => {
      console.warn('Ein Licht fehlt.', fehler);
      fehlt();
    });
  }
  return `<${name}${Object.entries(angaben).map(([art, wert]) => ` ${art}="${wert}"`).join('')}></${name}>`;
}

export const bilder = {
  // Angaben: siehe berechneBildstand() in app/bildstand.js
  hauptbild,
  // Bild der Level-up-Feier. Ohne Bewegung zeigt es das Ende.
  levelUp,
  // Liegt hinter allen Bildschirmen, zum Beispiel Schneefall.
  kulisse: () => '',
  // Welle aus Licht, wenn der Nutzer einen Reiter der Leiste antippt
  leistenlicht: () => leuchte('leisten-licht', 'leistenlicht.js'),
  // Licht im Countdown und bei „Zeit um“. Was es gerade zeigt, steht in seinen Angaben, siehe app/uhrbild.js.
  // Ohne seine Datei wird der Bildschirm bei „Zeit um“ rot, siehe animationen.css.
  zeitlicht: () => leuchte('zeit-licht', 'zeitlicht.js', {}, () => { document.documentElement.dataset.lichtFehlt = ''; }),
  // Feuerwerk nach einem Block. block: 1 bis 4
  feuerwerk: ({ block }) => leuchte('block-feuerwerk', 'feuerwerk.js', { block }),
  symbolStart: turnringe,
  symbolPlan: kartenstapel,
  symbolVerlauf: stoppuhr,
  symbolStatistik: kurve,
  symbolStudie: gehirn,
  symbolEinstellungen: () => symbol('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>'),
  symbolSchliessen: () => symbol('<path d="M6 6l12 12M18 6L6 18"/>'),
  symbolHaken: () => symbol('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  symbolZurueck: () => symbol('<path d="M15 5l-7 7 7 7"/>'),
  symbolPlus: () => symbol('<path d="M12 5v14M5 12h14"/>'),
  symbolSuperwoche: () => symbol('<path fill="currentColor" d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>'),
};
