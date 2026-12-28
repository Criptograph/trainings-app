// Service Worker: legt alle Dateien der App auf dem Gerät ab, damit sie ohne Internet startet.

// Der folgende Abschnitt wird von werkzeuge/vor-dem-hochladen.sh geschrieben. Nicht von Hand ändern.
// ANFANG DATEILISTE
const VERSION = '3ac2490';
const DATEIEN = [
  'app/abgleich.js',
  'app/app.js',
  'app/archiv.js',
  'app/auswahl.js',
  'app/auswertung.js',
  'app/bezeichnung.js',
  'app/bildschirme/anderes.js',
  'app/bildschirme/bearbeiten.js',
  'app/bildschirme/einstellungen.js',
  'app/bildschirme/eintragen.js',
  'app/bildschirme/geraetetest.js',
  'app/bildschirme/nachtragen.js',
  'app/bildschirme/plan.js',
  'app/bildschirme/planeinheit.js',
  'app/bildschirme/schnelltest.js',
  'app/bildschirme/start.js',
  'app/bildschirme/statistik.js',
  'app/bildschirme/training.js',
  'app/bildschirme/verlauf.js',
  'app/bildschirme/vorschau.js',
  'app/blockfragen.js',
  'app/bonus.js',
  'app/design.js',
  'app/dialoge.js',
  'app/editor.js',
  'app/eingabe.js',
  'app/einheit.js',
  'app/eintraege.js',
  'app/eintragsfragen.js',
  'app/entwurf.js',
  'app/format.js',
  'app/fortschritt.js',
  'app/kalender.js',
  'app/katalog.js',
  'app/korrektur.js',
  'app/laufend.js',
  'app/layout.css',
  'app/meldung.js',
  'app/methoden.js',
  'app/navigation.js',
  'app/neuertag.js',
  'app/offline.js',
  'app/programm.js',
  'app/regler.js',
  'app/rueckblick.js',
  'app/speicher.js',
  'app/streak.js',
  'app/teilen.js',
  'app/testspeicher.js',
  'app/timer.js',
  'app/ton.js',
  'app/training.js',
  'app/uebertragung.js',
  'app/uebungen.js',
  'app/verschieben.js',
  'app/wach.js',
  'app/wochen.js',
  'app/wochenanzeige.js',
  'app/wochentext.js',
  'app/zahlen.js',
  'app/zahlenfeld.js',
  'app/zeitfelder.js',
  'app/zeitraum.js',
  'app/zuordnung.js',
  'app/zusammenfassung.js',
  'designs/index.js',
  'designs/standard/animationen.css',
  'designs/standard/bilder.js',
  'designs/standard/design.js',
  'designs/standard/farben.css',
  'designs/standard/texte.js',
  'designs/standard/toene.js',
  'index.html',
  'manifest.webmanifest',
  'symbole/symbol-180.png',
  'symbole/symbol-192.png',
  'symbole/symbol-512.png',
];
// ENDE DATEILISTE

// Alle Seiten unter derselben github.io-Adresse teilen sich den Zwischenspeicher.
// Der Vorsatz verhindert, dass die App fremde Einträge anfasst.
const VORSATZ = 'trainings-app-';
const SPEICHER = VORSATZ + VERSION;

self.addEventListener('install', (ereignis) => {
  ereignis.waitUntil((async () => {
    const speicher = await caches.open(SPEICHER);
    await speicher.addAll(DATEIEN.map((datei) => new Request(datei, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (ereignis) => {
  ereignis.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(VORSATZ) && name !== SPEICHER) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (ereignis) => {
  if (ereignis.data === 'uebernehmen') self.skipWaiting();
  if (ereignis.data === 'version') ereignis.ports[0].postMessage(VERSION);
});

self.addEventListener('fetch', (ereignis) => {
  const { request } = ereignis;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;

  ereignis.respondWith((async () => {
    const speicher = await caches.open(SPEICHER);
    const gespeichert = request.mode === 'navigate'
      ? await speicher.match('index.html')
      : await speicher.match(request);
    return gespeichert ?? fetch(request);
  })());
});
