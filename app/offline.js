// Meldet den Service Worker an und bietet neue Versionen an.
// Eine neue Version wird nie von selbst aktiv, damit sie kein Training unterbricht.
let registrierung;
let nutzerWillWechsel = false;

function zeigeNeueVersion(wartend) {
  const meldung = document.getElementById('meldung');
  meldung.innerHTML = '<span>Eine neue Version ist da.</span><button class="knopf" type="button">Aktualisieren</button>';
  meldung.querySelector('button').addEventListener('click', () => {
    nutzerWillWechsel = true;
    wartend.postMessage('uebernehmen');
  });
  meldung.hidden = false;
}

function beobachte(neuer) {
  neuer.addEventListener('statechange', () => {
    // Ohne „controller“ ist es die allererste Installation, dann gibt es nichts zu melden.
    if (neuer.state === 'installed' && navigator.serviceWorker.controller) zeigeNeueVersion(neuer);
  });
}

export async function starteOffline() {
  if (!navigator.serviceWorker) return;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (nutzerWillWechsel) location.reload();
  });

  try {
    registrierung = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  } catch {
    return; // Ohne Internet beim ersten Start. Beim nächsten Öffnen klappt es.
  }

  if (registrierung.waiting && navigator.serviceWorker.controller) zeigeNeueVersion(registrierung.waiting);
  if (registrierung.installing) beobachte(registrierung.installing);
  registrierung.addEventListener('updatefound', () => beobachte(registrierung.installing));

  // Das iPhone hält die App oft tagelang im Speicher. Darum bei jeder Rückkehr nachsehen.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registrierung.update().catch(() => {});
  });
}

// Antwort: { bereit, version }. „bereit“ heißt: Alle Dateien liegen auf dem Gerät.
export async function offlineStand() {
  if (!navigator.serviceWorker) return { bereit: false };
  const anmeldung = await navigator.serviceWorker.getRegistration();
  if (!anmeldung?.active) return { bereit: false };

  const version = await new Promise((antwort) => {
    const kanal = new MessageChannel();
    kanal.port1.onmessage = (nachricht) => antwort(nachricht.data);
    anmeldung.active.postMessage('version', [kanal.port2]);
    setTimeout(antwort, 1500);
  });
  return { bereit: true, version };
}
