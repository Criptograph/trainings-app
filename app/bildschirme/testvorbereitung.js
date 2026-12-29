// Vor einem Testtermin (Auftrag, Anhang 1, Teil 4): Was kommt, was liegt bereit, wie geht es dir heute?
// Adresse: „#/testvorbereitung/kurztest“. Unter „startphase“ kommt immer der nächste Starttermin. Alle Fragen sind freiwillig. Die App rät nur, der Nutzer entscheidet.
import { liesGewicht } from '../bausteine.js';
import { bild } from '../design.js';
import { alsKurzdatum, alsTag } from '../format.js';
import { gewichtsAenderung, pruefeGewicht } from '../koerpergewicht.js';
import { laufendesTraining, machBereit } from '../laufend.js';
import { schliesseMeldung, zeigeMeldung } from '../meldung.js';
import { liesZahl, pruefeZahl, schlafAenderung } from '../messwerte.js';
import { waehle, zeichneAuswahl } from '../skala.js';
import { alle, speichereZusammen } from '../speicher.js';
import { merkeMessart, neuerTermin } from '../testablauf.js';
import { startphasenlage } from '../startphase.js';
import { beschreibeStarttermin } from '../studientexte.js';
import { aktuellerAufbau, fehlendeAngaben } from '../testaufbau.js';
import { nenneTermin, nenneTerminImSatz, nenneTestMitStufe, RUHIGES, TERMINARTEN, TESTS } from '../testkatalog.js';
import { hatSicherheitGelesen, ladeTermine, laufenderTermin, merkeTermin } from '../testlaufend.js';
import { beschreibeAbstand, kurztestLage, letzteBelastung, letzteMessart, planeStationen, verschiebeGruende } from '../testplanung.js';

const JA_NEIN = [['nein', 'Nein'], ['ja', 'Ja']];

export function zeige(ort, art) {
  if (!Object.hasOwn(TERMINARTEN, art)) {
    location.replace('#/studie');
    return undefined;
  }
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/studie" aria-label="Zurück zur Studie">${bild('symbolZurueck')}</a>
      <h1>${nenneTermin(art)}</h1>
    </header>
    <div id="testvorbereitung"></div>`;
  const bereich = ort.querySelector('#testvorbereitung');

  bereiteVor(bereich, art).catch((fehler) => {
    bereich.textContent = `Der Test lässt sich nicht vorbereiten (${fehler?.name}). Öffne die App neu.`;
  });
  return () => schliesseMeldung('testlauf');
}

async function bereiteVor(bereich, art) {
  const [training, laufender, gespeichert] = await Promise.all([laufendesTraining(), laufenderTermin(), ladeTermine()]);
  const aufbau = aktuellerAufbau(gespeichert.aufbauten);
  const gelesen = await hatSicherheitGelesen(gespeichert.termine);
  if (!bereich.isConnected) return;
  if (training || laufender) {
    bereich.innerHTML = `
      <p>Gerade läuft ${training ? 'ein Training' : `schon dein ${nenneTerminImSatz(laufender.art)}`}. Beende das zuerst.</p>
      <a class="knopf" href="#/${training ? 'training' : 'testlauf'}">${training ? 'Zum Training' : 'Weiter testen'}</a>`;
    return;
  }
  const naechster = art === 'startphase' ? startphasenlage(gespeichert.termine, gespeichert.versuche).naechster : undefined;
  if (art === 'startphase' && !naechster) location.replace('#/studie');
  else if (!gelesen) location.replace(`#/sicherheit/${art}`);
  else if (!aufbau) location.replace(`#/testaufbau/${art}`);
  else {
    const [trainings, buchtests, tageswerte, gewichte] = await Promise.all(['trainings', 'tests', 'tageswerte', 'koerpergewicht'].map(alle));
    if (!bereich.isConnected) return;
    baueAuf(bereich, { adresse: art, art: naechster?.art ?? art, naechster, aufbau, trainings, buchtests: buchtests.filter((eintrag) => eintrag.art === 'test'), tageswerte, gewichte, ...gespeichert });
  }
}

const nenneStation = ({ name, stufe }) => (Object.hasOwn(TESTS, name) ? nenneTestMitStufe(name, stufe) : RUHIGES[name].name);
const alsText = (wert) => wert?.toLocaleString('de-DE', { useGrouping: false }) ?? '';

const zahlenfeld = (name, titel, wert) => `
  <label class="feld">${titel} <input type="text" inputmode="decimal" name="${name}" value="${alsText(wert)}" maxlength="6" autocomplete="off" enterkeyhint="done"></label>`;

function baueAuf(bereich, { adresse, art, naechster, aufbau, trainings, buchtests, tageswerte, gewichte, termine, versuche }) {
  const heute = alsTag(Date.now());
  const vonHeute = (eintraege) => eintraege.find(({ datum }) => datum === heute);
  const [tageswert, gewicht] = [vonHeute(tageswerte), vonHeute(gewichte)];
  const { rolle, stationen } = planeStationen(art, aufbau, termine, versuche, naechster?.rolle);
  const mitBeiden = new Set(stationen.map(({ name }) => name)).size < stationen.length;
  const belastung = letzteBelastung({ trainings, termine, buchtests }, Date.now());
  const fehlende = fehlendeAngaben(aufbau, art);
  const lage = art === 'kurztest' ? kurztestLage(termine, heute) : {};
  const antworten = {};

  bereich.innerHTML = `
    ${naechster ? `<h2>Termin ${naechster.nummer}</h2><p>${beschreibeStarttermin(naechster.nummer)}</p>` : ''}
    <p>${stationen.filter(({ stufe }) => stufe).length} Tests, etwa ${TERMINARTEN[art].dauer}\u00a0Minuten.</p>
    ${lage.lage === 'entfaellt' ? `<p class="hinweis">Dein Großer Test vom ${alsKurzdatum(lage.datum, 'long')} ist höchstens 10 Tage entfernt. Diesen Kurztest kannst du auslassen.</p>` : ''}
    ${belastung ? `<p class="hinweis">${beschreibeAbstand(belastung)}</p>` : ''}
    <h2 class="abschnitt">Ablauf</h2>
    <ol class="aenderungen">${stationen.map((station) => `<li>${nenneStation(station)}</li>`).join('')}</ol>
    ${mitBeiden ? '<p class="leise">Dreimal misst du alte und neue Stufe am selben Tag, danach nur noch die neue.</p>' : ''}
    <h2 class="abschnitt">Leg dir bereit</h2>
    <ul class="aenderungen">${TERMINARTEN[art].bereit.map((ding) => `<li>${ding}</li>`).join('')}</ul>
    ${fehlende.length > 0 ? `<p class="hinweis">In deinem Testaufbau fehlt noch: ${fehlende.join(', ')}. Trag es am besten vorher ein.</p>` : ''}
    <a class="knopf knopf-ruhig" href="#/testaufbau/${adresse}">Testaufbau ansehen</a>
    <h2 class="abschnitt">Wie geht es dir heute?</h2>
    <p class="leise">Alles freiwillig. Es hilft später, einen ungewöhnlichen Wert zu verstehen.</p>
    <form novalidate>
      <div class="felder">
        ${zahlenfeld('schlafStunden', 'Schlaf in Stunden', tageswert?.schlafStunden)}
        ${zahlenfeld('kg', 'Gewicht in kg', gewicht?.kg)}
      </div>
      ${zeichneAuswahl({ name: 'infekt', frage: 'Erkältet oder krank?', optionen: JA_NEIN })}
      <details class="woche">
        <summary>Mehr <small class="leise">Temperatur, Koffein, Alkohol</small></summary>
        ${zahlenfeld('raumtemperaturC', 'Raumtemperatur in °C')}
        ${zeichneAuswahl({ name: 'koffein', frage: 'Heute schon Koffein?', optionen: JA_NEIN })}
        ${zeichneAuswahl({ name: 'alkoholVortag', frage: 'Gestern Alkohol?', optionen: JA_NEIN })}
      </details>
      <div id="verschieben" role="status"></div>
      <p class="hindernis" role="alert"></p>
      <button class="knopf" type="submit">Test starten</button>
    </form>`;
  const formular = bereich.querySelector('form');
  const hindernis = bereich.querySelector('.hindernis');
  let beschaeftigt = false;

  const lies = () => ({
    schlafStunden: liesZahl(formular.elements.schlafStunden.value),
    kg: liesGewicht(formular.elements.kg.value),
    raumtemperaturC: liesZahl(formular.elements.raumtemperaturC.value),
  });

  function zeigeRat() {
    bereich.querySelector('#verschieben').innerHTML = verschiebeGruende({ ...antworten, ...lies() })
      .map((grund) => `<p class="hinweis">${grund}</p>`).join('');
  }

  const pruefe = ({ schlafStunden, kg, raumtemperaturC }) => [
    ['Schlaf', pruefeZahl(schlafStunden, { von: 0, bis: 24, einheit: ' Stunden' })],
    ['Gewicht', kg === null ? '' : pruefeGewicht({ datum: heute, kg }, heute)],
    ['Raumtemperatur', pruefeZahl(raumtemperaturC, { von: 0, bis: 45, einheit: ' °C' })],
  ].filter(([, fehler]) => fehler).map(([name, fehler]) => `${name}: ${fehler}`)[0] ?? '';

  formular.addEventListener('input', () => {
    hindernis.textContent = '';
    zeigeRat();
  });
  formular.addEventListener('click', ({ target }) => {
    const knopf = target.closest('[data-aktion="skala"]');
    if (!knopf) return;
    const antwort = waehle(knopf);
    antworten[knopf.dataset.name] = antwort === undefined ? undefined : antwort === 'ja';
    zeigeRat();
  });
  formular.addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault();
    machBereit(); // Schaltet den Ton frei. Das geht auf dem iPhone nur direkt bei einem Tipp.
    const angaben = lies();
    hindernis.textContent = pruefe(angaben);
    if (hindernis.textContent || beschaeftigt) return;
    beschaeftigt = true;
    const { schlafStunden, kg, raumtemperaturC } = angaben;
    // Schlaf und Gewicht gehören zum Tag, nicht zum Test.
    const tagesangaben = [
      ...schlafAenderung(tageswert, heute, schlafStunden ?? undefined),
      ...(kg !== null && kg !== gewicht?.kg ? gewichtsAenderung(gewicht, { datum: heute, kg }) : []),
    ];
    try {
      if (tagesangaben.length > 0) await speichereZusammen(tagesangaben);
      const termin = neuerTermin({
        art, rolle, stationen, protokollversion: aufbau.version, angaben: { ...antworten, raumtemperaturC }, jetzt: Date.now(),
      });
      await merkeTermin(merkeMessart(termin, letzteMessart(termine, versuche)));
      location.replace('#/testlauf');
    } catch (fehler) {
      beschaeftigt = false;
      zeigeMeldung({ id: 'testlauf', text: `Deine Angaben konnten nicht gespeichert werden (${fehler?.name}). Versuche es noch einmal.` });
    }
  });
  zeigeRat();
}
