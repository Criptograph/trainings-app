// Kleine eigene Datenbank nur für den Gerätetest.
// Sie ist getrennt vom späteren Trainingsspeicher und darf jederzeit gelöscht werden.
const NAME = 'trainings-app-geraetetest';

function oeffne() {
  return new Promise((erfolg, fehler) => {
    const anfrage = indexedDB.open(NAME, 1);
    anfrage.onupgradeneeded = () => anfrage.result.createObjectStore('werte');
    anfrage.onsuccess = () => erfolg(anfrage.result);
    anfrage.onerror = () => fehler(anfrage.error);
  });
}

async function fuehreAus(modus, aktion) {
  const datenbank = await oeffne();
  try {
    return await new Promise((erfolg, fehler) => {
      const vorgang = datenbank.transaction('werte', modus);
      const anfrage = aktion(vorgang.objectStore('werte'));
      // Erst „complete“ heißt, dass der Wert wirklich gespeichert ist.
      vorgang.oncomplete = () => erfolg(anfrage.result);
      vorgang.onerror = () => fehler(vorgang.error);
      vorgang.onabort = () => fehler(vorgang.error);
    });
  } finally {
    datenbank.close();
  }
}

export const lies = (schluessel) => fuehreAus('readonly', (werte) => werte.get(schluessel));
export const schreibe = (schluessel, wert) => fuehreAus('readwrite', (werte) => werte.put(wert, schluessel));
