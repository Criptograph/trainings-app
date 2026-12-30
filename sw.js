// Service Worker: legt alle Dateien der App auf dem Gerät ab, damit sie ohne Internet startet.

// Der folgende Abschnitt wird von werkzeuge/vor-dem-hochladen.sh geschrieben. Nicht von Hand ändern.
// ANFANG DATEILISTE
const VERSION = '928e91e';
const DATEIEN = [
  'app/abgleich.js',
  'app/angaben.js',
  'app/angabenfragen.js',
  'app/app.js',
  'app/archiv.js',
  'app/auswahl.js',
  'app/auswertung.js',
  'app/balkenbild.js',
  'app/bausteine.js',
  'app/befinden.js',
  'app/begleitdaten.js',
  'app/bestwerte.js',
  'app/bezeichnung.js',
  'app/bildschirme/anderes.js',
  'app/bildschirme/bearbeiten.js',
  'app/bildschirme/bildvorschau.js',
  'app/bildschirme/einstellungen.js',
  'app/bildschirme/eintragen.js',
  'app/bildschirme/funfacts.js',
  'app/bildschirme/geraetetest.js',
  'app/bildschirme/kernwert.js',
  'app/bildschirme/koerper.js',
  'app/bildschirme/langzeit.js',
  'app/bildschirme/nachtragen.js',
  'app/bildschirme/plan.js',
  'app/bildschirme/planeinheit.js',
  'app/bildschirme/rueckblick.js',
  'app/bildschirme/schnelltest.js',
  'app/bildschirme/sicherheit.js',
  'app/bildschirme/start.js',
  'app/bildschirme/statistik.js',
  'app/bildschirme/studie.js',
  'app/bildschirme/tagesform.js',
  'app/bildschirme/test.js',
  'app/bildschirme/testaufbau.js',
  'app/bildschirme/testeintrag.js',
  'app/bildschirme/testlauf.js',
  'app/bildschirme/testtermin.js',
  'app/bildschirme/testvorbereitung.js',
  'app/bildschirme/training.js',
  'app/bildschirme/trainingsstatistik.js',
  'app/bildschirme/uebung.js',
  'app/bildschirme/uebungsstatistik.js',
  'app/bildschirme/verlauf.js',
  'app/bildschirme/vorhersage.js',
  'app/bildschirme/vorhersageeintrag.js',
  'app/bildschirme/vorschau.js',
  'app/bildschirme/wetter.js',
  'app/bildstand.js',
  'app/blockfragen.js',
  'app/bonus.js',
  'app/datenpflege.js',
  'app/design.js',
  'app/designauswahl.js',
  'app/designstart.js',
  'app/dialoge.js',
  'app/editor.js',
  'app/eingabe.js',
  'app/einheit.js',
  'app/eintraege.js',
  'app/eintragsfragen.js',
  'app/entwurf.js',
  'app/format.js',
  'app/fortschritt.js',
  'app/fundauswahl.js',
  'app/funddaten.js',
  'app/funfacts.js',
  'app/gruppenvergleich.js',
  'app/hauptbild.js',
  'app/jahreskalender.js',
  'app/kalender.js',
  'app/kalenderbild.js',
  'app/katalog.js',
  'app/kernwerte.js',
  'app/koerpergewicht.js',
  'app/koerperstatistik.js',
  'app/korrektur.js',
  'app/kurve.js',
  'app/kurvenbild.js',
  'app/langzeit.js',
  'app/last.js',
  'app/laufend.js',
  'app/layout.css',
  'app/levelup.js',
  'app/levelupfragen.js',
  'app/meldung.js',
  'app/messrauschen.js',
  'app/messwerte.js',
  'app/messwerteintraege.js',
  'app/messwertfragen.js',
  'app/methoden.js',
  'app/metronom.js',
  'app/navigation.js',
  'app/neuertag.js',
  'app/offline.js',
  'app/ortsfragen.js',
  'app/programm.js',
  'app/rauschband.js',
  'app/regler.js',
  'app/reihen.js',
  'app/rueckblick.js',
  'app/ruhepuls.js',
  'app/skala.js',
  'app/speicher.js',
  'app/startphase.js',
  'app/starttermine.js',
  'app/statistik.js',
  'app/statistikteile.js',
  'app/streak.js',
  'app/studiendaten.js',
  'app/studienplan.js',
  'app/studientexte.js',
  'app/tagesform.js',
  'app/tagesformstatistik.js',
  'app/teilen.js',
  'app/testablauf.js',
  'app/testanzeige.js',
  'app/testaufbau.js',
  'app/testfragen.js',
  'app/testkatalog.js',
  'app/testlaufend.js',
  'app/testplanung.js',
  'app/testregeln.js',
  'app/testspeicher.js',
  'app/testwertung.js',
  'app/timer.js',
  'app/ton.js',
  'app/training.js',
  'app/trainingsstatistik.js',
  'app/uebertragung.js',
  'app/uebungen.js',
  'app/uebungsstatistik.js',
  'app/uebungswahl.js',
  'app/verschieben.js',
  'app/vorhersage.js',
  'app/wach.js',
  'app/wetter.js',
  'app/wetterabruf.js',
  'app/wetterstatistik.js',
  'app/wochen.js',
  'app/wochenanzeige.js',
  'app/wochentext.js',
  'app/zahlen.js',
  'app/zahlenfeld.js',
  'app/zeitfelder.js',
  'app/zeitraum.js',
  'app/zeitrueckblick.js',
  'app/zuordnung.js',
  'app/zusammenfassung.js',
  'app/zyklus.js',
  'app/zyklusfragen.js',
  'designs/index.js',
  'designs/standard/animationen.css',
  'designs/standard/bilder.js',
  'designs/standard/design.js',
  'designs/standard/farben.css',
  'designs/standard/texte.js',
  'designs/standard/toene.js',
  'designs/winter/animationen.css',
  'designs/winter/bild.css',
  'designs/winter/bilder.js',
  'designs/winter/bilder/klimmzug.svg',
  'designs/winter/bilder/leopard.avif',
  'designs/winter/bilder/schnee-fern.svg',
  'designs/winter/bilder/schnee-mittel.svg',
  'designs/winter/bilder/schnee-nah.svg',
  'designs/winter/bilder/stufe-00.avif',
  'designs/winter/bilder/stufe-01.avif',
  'designs/winter/bilder/stufe-02.avif',
  'designs/winter/bilder/stufe-03.avif',
  'designs/winter/bilder/stufe-04.avif',
  'designs/winter/bilder/stufe-05.avif',
  'designs/winter/bilder/stufe-06.avif',
  'designs/winter/bilder/stufe-07.avif',
  'designs/winter/bilder/stufe-08.avif',
  'designs/winter/bilder/stufe-09.avif',
  'designs/winter/bilder/stufe-10.avif',
  'designs/winter/bilder/stufe-11.avif',
  'designs/winter/bilder/stufe-12.avif',
  'designs/winter/bilder/stufe-13.avif',
  'designs/winter/bilder/stufe-14.avif',
  'designs/winter/bilder/stufe-15.avif',
  'designs/winter/bilder/stufe-16.avif',
  'designs/winter/bilder/stufe-17.avif',
  'designs/winter/bilder/stufe-18.avif',
  'designs/winter/bilder/stufe-19.avif',
  'designs/winter/bilder/stufe-20.avif',
  'designs/winter/bilder/stufe-21.avif',
  'designs/winter/bilder/stufe-22.avif',
  'designs/winter/bilder/stufe-23.avif',
  'designs/winter/bilder/stufe-24.avif',
  'designs/winter/bilder/stufe-25.avif',
  'designs/winter/bilder/stufe-26.avif',
  'designs/winter/bilder/stufe-27.avif',
  'designs/winter/bilder/stufe-28.avif',
  'designs/winter/bilder/stufe-29.avif',
  'designs/winter/bilder/stufe-30.avif',
  'designs/winter/bilder/stufe-31.avif',
  'designs/winter/bilder/stufe-32.avif',
  'designs/winter/bilder/stufe-33.avif',
  'designs/winter/bilder/stufe-34.avif',
  'designs/winter/bilder/stufe-35.avif',
  'designs/winter/bilder/stufe-36.avif',
  'designs/winter/bilder/stufe-37.avif',
  'designs/winter/bilder/stufe-38.avif',
  'designs/winter/bilder/stufe-39.avif',
  'designs/winter/bilder/stufe-40.avif',
  'designs/winter/bilder/stufe-41.avif',
  'designs/winter/bilder/stufe-42.avif',
  'designs/winter/bilder/stufe-43.avif',
  'designs/winter/bilder/stufe-44.avif',
  'designs/winter/bilder/wehe.avif',
  'designs/winter/design.js',
  'designs/winter/farben.css',
  'designs/winter/texte.js',
  'designs/winter/toene.js',
  'index.html',
  'manifest.webmanifest',
  'symbole/symbol-180.png',
  'symbole/symbol-192.png',
  'symbole/symbol-512.png',
  'symbole/symbol.svg',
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

// Ohne „no-cache“ nimmt Safari Dateien bis zu 10 Minuten lang aus dem Arbeitsspeicher, ohne hier zu fragen.
// Direkt nach „Aktualisieren“ liefen dann alte und neue Dateien durcheinander, und die Seite blieb leer.
function ohneFrist(antwort) {
  const headers = new Headers(antwort.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(antwort.body, { status: antwort.status, statusText: antwort.statusText, headers });
}

self.addEventListener('fetch', (ereignis) => {
  const { request } = ereignis;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;

  ereignis.respondWith((async () => {
    const speicher = await caches.open(SPEICHER);
    const gespeichert = request.mode === 'navigate'
      ? await speicher.match('index.html')
      : await speicher.match(request);
    return gespeichert ? ohneFrist(gespeichert) : fetch(request);
  })());
});
