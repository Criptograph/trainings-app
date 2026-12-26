// Gibt eine Datei weiter: über das Teilen-Menü, sonst als normaler Download.
// Muss direkt nach einem Tipp des Nutzers aufgerufen werden.
// Antwort: { ergebnis: 'gesendet' | 'abgebrochen' | 'heruntergeladen', name }
export async function teileDatei(name, inhalt) {
  // Manche Geräte erlauben im Teilen-Menü keine .json-Dateien, wohl aber .txt.
  const dateien = [
    new File([inhalt], `${name}.json`, { type: 'application/json' }),
    new File([inhalt], `${name}.txt`, { type: 'text/plain' }),
  ];
  const datei = dateien.find((eine) => navigator.canShare?.({ files: [eine] }));

  if (!datei) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(dateien[0]);
    link.download = dateien[0].name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    return { ergebnis: 'heruntergeladen', name: dateien[0].name };
  }
  try {
    await navigator.share({ files: [datei] });
    return { ergebnis: 'gesendet', name: datei.name };
  } catch (fehler) {
    if (fehler.name === 'AbortError') return { ergebnis: 'abgebrochen', name: datei.name };
    throw fehler;
  }
}
