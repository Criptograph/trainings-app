// Prüft, ob das iPhone alles kann, was die App braucht.
import { bild } from '../design.js';
import { schalteTonFrei, spieleTon } from '../ton.js';
import { bildschirmAn, bildschirmFrei } from '../wach.js';
import { offlineStand } from '../offline.js';
import { lies, schreibe } from '../testspeicher.js';

const WACH_ZIEL_SEKUNDEN = 120;
const PAUSE_BIS_ENDTON_MS = 5000;

// Diese Werte gelten für den Start der App, nicht für das Öffnen dieser Seite.
const startId = crypto.randomUUID();
const ohneInternetGestartet = !navigator.onLine;
const nurNeuGeladen = performance.getEntriesByType('navigation')[0]?.type === 'reload'
  && sessionStorage.getItem('sitzung') !== null;
sessionStorage.setItem('sitzung', 'offen');

const vomSymbolGestartet = () =>
  navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const uhrzeit = (zeit) => new Date(zeit).toLocaleString('de-DE', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});

const alsMinuten = (sekunden) =>
  `${Math.floor(sekunden / 60)}:${String(sekunden % 60).padStart(2, '0')}`;

const standTexte = { ja: '✓ Bestanden', nein: '✗ Nicht geklappt', offen: 'Noch offen' };

const seite = () => `
  <header class="kopf">
    <a class="kopf-knopf" href="#/einstellungen" aria-label="Zurück zu den Einstellungen">${bild('symbolZurueck')}</a>
    <h1>Gerätetest</h1>
  </header>

  <p><strong id="summe"></strong></p>
  <dl class="lage">
    <div><dt>Vom Symbol gestartet</dt><dd id="lage-symbol"></dd></div>
    <div><dt>Bereit für offline</dt><dd id="lage-offline">wird geprüft</dd></div>
    <div><dt>Speicher dauerhaft</dt><dd id="lage-speicher">wird geprüft</dd></div>
    <div><dt>Version</dt><dd id="lage-version">wird geprüft</dd></div>
  </dl>
  <p class="hinweis" id="safari-hinweis" hidden>
    Du bist gerade im Browser. Die Tests zählen nur, wenn du die App über das Symbol auf dem Home-Bildschirm öffnest.
  </p>

  <section class="test" data-test="ton">
    <h2>1. Ton</h2>
    <p class="stand"></p>
    <p>Schalte dein iPhone stumm, stelle die Lautstärke hoch und lass Musik laufen. Dann tippe nacheinander auf beide Knöpfe. Du hörst sofort den Takt-Ton und nach 5 Sekunden den End-Ton.</p>
    <button class="knopf" type="button" data-ton="ambient">Ton A abspielen</button>
    <label class="haken"><input type="checkbox" name="a-gehoert"> A: beide Töne gehört</label>
    <label class="haken"><input type="checkbox" name="a-musik"> A: Musik lief weiter</label>
    <button class="knopf" type="button" data-ton="playback">Ton B abspielen</button>
    <label class="haken"><input type="checkbox" name="b-gehoert"> B: beide Töne gehört</label>
    <label class="haken"><input type="checkbox" name="b-musik"> B: Musik lief weiter</label>
    <p class="rueckmeldung" role="status"></p>
  </section>

  <section class="test" data-test="wach">
    <h2>2. Wacher Bildschirm</h2>
    <p class="stand"></p>
    <p>Stelle vorher am iPhone unter Einstellungen, „Anzeige &amp; Helligkeit“, „Automatische Sperre“ den Wert „30 Sekunden“ ein. Dann starte den Test und berühre das iPhone 2 Minuten lang nicht.</p>
    <button class="knopf" type="button" id="wach-knopf">Test starten</button>
    <p class="uhr" id="wach-uhr" hidden>0:00</p>
    <p class="rueckmeldung" role="status"></p>
  </section>

  <section class="test" data-test="speicher">
    <h2>3. Speichern nach Neustart</h2>
    <p class="stand"></p>
    <p>Tippe auf „Testwert speichern“. Schalte dann das iPhone aus und wieder ein. Öffne die App über das Symbol und komm hierher zurück.</p>
    <button class="knopf" type="button" id="speicher-knopf">Testwert speichern</button>
    <p class="rueckmeldung" role="status"></p>
  </section>

  <section class="test" data-test="teilen">
    <h2>4. Teilen mit AirDrop</h2>
    <p class="stand"></p>
    <p>Tippe auf den Knopf, wähle „AirDrop“ und dann dein MacBook. Die Testdatei landet dort im Ordner „Downloads“.</p>
    <button class="knopf" type="button" id="teilen-knopf">Testdatei ans MacBook senden</button>
    <p class="rueckmeldung" role="status"></p>
    <p>Ist die Datei auf dem MacBook angekommen?</p>
    <div class="knopf-paar">
      <button class="knopf knopf-ruhig" type="button" data-antwort="ja">Ja</button>
      <button class="knopf knopf-ruhig" type="button" data-antwort="nein">Nein</button>
    </div>
  </section>

  <section class="test" data-test="flugmodus">
    <h2>5. Start im Flugmodus</h2>
    <p class="stand"></p>
    <p>Oben muss bei „Bereit für offline“ ein Ja stehen. Schalte dann den Flugmodus ein und WLAN aus. Schließe die App ganz: vom unteren Rand nach oben wischen, kurz halten, die App nach oben wegschieben. Öffne sie wieder und komm hierher zurück.</p>
    <p class="rueckmeldung" role="status"></p>
  </section>`;

export function zeige(ort) {
  ort.innerHTML = seite();

  let verlassen = false;
  let tonWecker;
  let wachWecker;
  const ergebnisse = {};
  const abschnitt = (test) => ort.querySelector(`[data-test="${test}"]`);
  const melde = (test, nachricht) => {
    abschnitt(test).querySelector('.rueckmeldung').textContent = nachricht;
  };

  function zeigeErgebnisse() {
    const tests = [...ort.querySelectorAll('.test')];
    for (const test of tests) {
      const stand = ergebnisse[test.dataset.test] ?? 'offen';
      test.querySelector('.stand').textContent = standTexte[stand];
      test.dataset.stand = stand;
    }
    const bestanden = tests.filter((test) => test.dataset.stand === 'ja').length;
    ort.querySelector('#summe').textContent = `${bestanden} von ${tests.length} Tests bestanden`;
  }

  async function halteFest(test, stand) {
    ergebnisse[test] = stand;
    zeigeErgebnisse();
    try {
      await schreibe('ergebnisse', { ...ergebnisse });
    } catch (fehler) {
      melde(test, `Das Ergebnis konnte nicht gespeichert werden (${fehler?.name}).`);
    }
  }

  // 1. Ton
  const haken = [...ort.querySelectorAll('.haken input')];
  ort.querySelectorAll('[data-ton]').forEach((knopf) => knopf.addEventListener('click', () => {
    clearTimeout(tonWecker);
    try {
      schalteTonFrei(knopf.dataset.ton);
      spieleTon('takt');
    } catch (fehler) {
      melde('ton', `Der Ton konnte nicht starten (${fehler.name}).`);
      return;
    }
    melde('ton', 'Takt-Ton gespielt. Der End-Ton folgt in 5 Sekunden.');
    tonWecker = setTimeout(() => {
      spieleTon('ende');
      melde('ton', 'End-Ton gespielt. Setze die Haken bei allem, was gestimmt hat.');
    }, PAUSE_BIS_ENDTON_MS);
  }));
  haken.forEach((feld) => feld.addEventListener('change', () => {
    const werte = Object.fromEntries(haken.map(({ name, checked }) => [name, checked]));
    schreibe('ton-haken', werte).catch(() => {});
    halteFest('ton', werte['a-gehoert'] || werte['b-gehoert'] ? 'ja' : 'offen');
  }));

  // 2. Wacher Bildschirm
  const wachKnopf = ort.querySelector('#wach-knopf');
  const wachUhr = ort.querySelector('#wach-uhr');
  let wachBeginn;

  function beendeWachTest() {
    clearInterval(wachWecker);
    wachWecker = undefined;
    bildschirmFrei();
    wachKnopf.textContent = 'Test starten';
  }

  const wachSekunden = () => Math.floor((Date.now() - wachBeginn) / 1000);

  wachKnopf.addEventListener('click', async () => {
    if (wachWecker) {
      beendeWachTest();
      melde('wach', 'Test abgebrochen.');
      return;
    }
    wachKnopf.disabled = true;
    try {
      await bildschirmAn();
    } catch (fehler) {
      halteFest('wach', 'nein');
      melde('wach', `Das iPhone hält den Bildschirm nicht wach (${fehler.name}: ${fehler.message}). Schalte den Stromsparmodus aus und versuche es noch einmal.`);
      return;
    } finally {
      wachKnopf.disabled = false;
    }
    if (verlassen) {
      bildschirmFrei();
      return;
    }
    wachBeginn = Date.now();
    wachUhr.textContent = '0:00';
    wachUhr.hidden = false;
    wachKnopf.textContent = 'Test abbrechen';
    melde('wach', 'Leg das iPhone hin und berühre es nicht.');
    wachWecker = setInterval(() => {
      const sekunden = wachSekunden();
      wachUhr.textContent = alsMinuten(sekunden);
      if (sekunden < WACH_ZIEL_SEKUNDEN) return;
      beendeWachTest();
      halteFest('wach', 'ja');
      melde('wach', 'Der Bildschirm blieb 2 Minuten an. Du kannst die automatische Sperre wieder umstellen.');
    }, 500);
  });

  function beiWechsel() {
    if (document.visibilityState !== 'hidden' || !wachWecker) return;
    const sekunden = wachSekunden();
    beendeWachTest();
    halteFest('wach', 'nein');
    melde('wach', `Nach ${alsMinuten(sekunden)} ging der Bildschirm aus, oder du hast die App verlassen.`);
  }
  document.addEventListener('visibilitychange', beiWechsel);

  // 3. Speichern nach Neustart
  ort.querySelector('#speicher-knopf').addEventListener('click', async () => {
    try {
      await schreibe('testwert', { zeit: Date.now(), startId });
      await halteFest('speicher', 'offen');
      melde('speicher', `Testwert von ${uhrzeit(Date.now())} gespeichert. Starte jetzt das iPhone neu.`);
    } catch (fehler) {
      halteFest('speicher', 'nein');
      melde('speicher', `Der Testwert konnte nicht gespeichert werden (${fehler?.name}).`);
    }
  });

  async function pruefeTestwert() {
    const testwert = await lies('testwert');
    if (verlassen || !testwert) return;
    if (testwert.startId === startId || nurNeuGeladen) {
      if (ergebnisse.speicher !== 'ja') {
        melde('speicher', `Testwert von ${uhrzeit(testwert.zeit)} gespeichert. Starte jetzt das iPhone neu.`);
      }
      return;
    }
    await halteFest('speicher', 'ja');
    melde('speicher', `Der Testwert von ${uhrzeit(testwert.zeit)} ist noch da.`);
  }

  // 4. Teilen
  ort.querySelector('#teilen-knopf').addEventListener('click', async () => {
    const inhalt = JSON.stringify({ app: 'Trainings-App', art: 'Testdatei', erstellt: new Date().toISOString() }, null, 2);
    const dateien = [
      new File([inhalt], 'trainings-app-test.json', { type: 'application/json' }),
      new File([inhalt], 'trainings-app-test.txt', { type: 'text/plain' }),
    ];
    const datei = dateien.find((eine) => navigator.canShare?.({ files: [eine] }));

    if (!datei) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(dateien[0]);
      link.download = dateien[0].name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      melde('teilen', 'Dieses Gerät hat kein Teilen-Menü für Dateien. Die Testdatei wurde stattdessen heruntergeladen.');
      return;
    }
    try {
      await navigator.share({ files: [datei] });
      melde('teilen', `Gesendet: ${datei.name}`);
    } catch (fehler) {
      melde('teilen', fehler.name === 'AbortError'
        ? 'Das Teilen-Menü wurde geschlossen, ohne zu senden.'
        : `Das Teilen hat nicht geklappt (${fehler.name}: ${fehler.message}).`);
    }
  });
  ort.querySelectorAll('[data-antwort]').forEach((knopf) =>
    knopf.addEventListener('click', () => halteFest('teilen', knopf.dataset.antwort)));

  // Lage und gespeicherte Ergebnisse
  async function ladeLage() {
    ort.querySelector('#lage-symbol').textContent = vomSymbolGestartet() ? 'Ja' : 'Nein';
    ort.querySelector('#safari-hinweis').hidden = vomSymbolGestartet();

    const { bereit, version } = await offlineStand();
    const dauerhaft = await navigator.storage?.persisted?.();
    ort.querySelector('#lage-offline')?.replaceChildren(bereit ? 'Ja' : 'Nein, gleich noch einmal öffnen');
    ort.querySelector('#lage-version')?.replaceChildren(version ?? 'unbekannt');
    ort.querySelector('#lage-speicher')?.replaceChildren(dauerhaft ? 'Ja' : 'Nein');
  }

  async function ladeErgebnisse() {
    try {
      Object.assign(ergebnisse, await lies('ergebnisse'));
      const werte = await lies('ton-haken');
      if (verlassen) return;
      haken.forEach((feld) => { feld.checked = Boolean(werte?.[feld.name]); });
      zeigeErgebnisse();
      if (ohneInternetGestartet) {
        await halteFest('flugmodus', 'ja');
        melde('flugmodus', 'Die App ist ohne Internet gestartet.');
      }
      await pruefeTestwert();
    } catch (fehler) {
      if (!verlassen) melde('speicher', `Der Speicher lässt sich nicht öffnen (${fehler?.name}).`);
    }
  }

  zeigeErgebnisse();
  ladeLage();
  ladeErgebnisse();

  return () => {
    verlassen = true;
    clearTimeout(tonWecker);
    clearInterval(wachWecker);
    bildschirmFrei();
    document.removeEventListener('visibilitychange', beiWechsel);
  };
}
