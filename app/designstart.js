// Lädt die Stile des gemerkten Designs, bevor der Browser zum ersten Mal zeichnet. Sonst blitzt das Standard-Design auf.
// Deshalb ist es ein einfaches Skript im Kopf der Seite, das der Browser abwartet, und kein Modul. Alles Weitere macht design.js.
try {
  for (const stil of JSON.parse(localStorage.getItem('design'))?.stile ?? []) {
    // Vor dem Darkmode standen hier nur Pfade.
    const { pfad, medium } = typeof stil === 'string' ? { pfad: stil, medium: 'all' } : stil;
    document.write(`<link rel="stylesheet" href="designs/${encodeURI(pfad)}" media="${medium}" data-design-stil>`);
  }
} catch { /* Dann erscheint kurz das Standard-Design. */ }
