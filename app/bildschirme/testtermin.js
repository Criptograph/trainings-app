// Ein gespeicherter Testtermin mit Ergebnissen, dem Wert vom letzten Mal und allen Versuchen (Auftrag, Schritt A3).
// Adresse: „#/testtermin/<id>“. Ob eine Änderung echt ist, zeigt die Seite des Kernwerts. Hier steht nur, ob der Unterschied
// zum letzten Mal über das übliche Schwanken hinausgeht.
import { teileInBereiche } from '../bereiche.js';
import { bild } from '../design.js';
import { schliesseDialog } from '../dialoge.js';
import { mitRueckgaengig, schliesseEintragMeldung, versuche as versucheSpeichern } from '../eintraege.js';
import { alsDatum, alsKurzdatum, sicher } from '../format.js';
import { istMehrAlsSchwanken } from '../kernwerte.js';
import { schliesseMeldung } from '../meldung.js';
import { frageMesswert } from '../messwertfragen.js';
import { alle, loesche, speichere, speichereZusammen } from '../speicher.js';
import { nummerImStart } from '../starttermine.js';
import { geaenderterEintrag } from '../testablauf.js';
import { zeichneErgebnisse } from '../testanzeige.js';
import { aktuellerAufbau, hatAnderenAufbau, nimmSchwerereStufe } from '../testaufbau.js';
import { frageVersuch } from '../testfragen.js';
import { KERNWERTE, MESSARTEN, MESSGROESSEN, nenneTermin, nenneTestMitStufe, TESTS } from '../testkatalog.js';
import { ladeTermine, laufenderTermin } from '../testlaufend.js';
import { beschreibeErgebnis, beschreibeVersuch, frueheresErgebnis, zuLeichte } from '../testwertung.js';

export function zeige(ort, id) {
  let geloescht = false;
  ort.innerHTML = `
    <header class="kopf">
      <a class="kopf-knopf" href="#/studie" aria-label="Zurück zur Studie">${bild('symbolZurueck')}</a>
      <h1>Testtermin</h1>
    </header>
    <div id="testtermin"></div>`;
  const bereich = ort.querySelector('#testtermin');
  let stand;

  async function lade() {
    const [laufender, gespeichert, [stammdaten]] = await Promise.all([laufenderTermin(), ladeTermine(), alle('stammdaten')]);
    if (!bereich.isConnected || geloescht) return;
    const termin = gespeichert.termine.find((einer) => einer.id === id);
    // Während eines Tests bleiben alte Werte verborgen.
    if (!termin || laufender) {
      location.replace('#/studie');
      return;
    }
    stand = { ...gespeichert, termin, stammdaten, eigene: gespeichert.versuche.filter(({ terminId }) => terminId === id) };
    ort.querySelector('h1').textContent = nenneTermin(termin.art);
    bereich.innerHTML = zeichne(stand);
    teileInBereiche(bereich);
  }
  const zeichneNeu = () => lade().catch((fehler) => {
    bereich.textContent = `Der Termin lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });

  const aktionen = {
    aendern: async ({ id: versuchId }) => {
      const versuch = stand.eigene.find((einer) => einer.id === versuchId);
      const antwort = await frageVersuch(versuch, { ueberschrift: `${nenneTestMitStufe(versuch.test, versuch.stufe)} ändern` });
      if (antwort && await versucheSpeichern(() => speichere('testversuche', geaenderterEintrag(versuch, antwort)))) zeichneNeu();
    },
    notiz: async () => {
      const { notiz: bisher, ...termin } = stand.termin;
      const antwort = await frageMesswert({ ueberschrift: 'Notiz', felder: [{ art: 'notiz', name: 'notiz', titel: 'War etwas anders als sonst?', wert: bisher }], pruefe: () => '' });
      if (antwort && await versucheSpeichern(() => speichere('testtermine', { ...termin, ...(antwort.notiz && { notiz: antwort.notiz }) }))) zeichneNeu();
    },
    schwerer: async ({ test }) => {
      const neuer = await versucheSpeichern(() => speichere('testaufbau', nimmSchwerereStufe(aktuellerAufbau(stand.aufbauten), test)));
      if (!neuer) return;
      schliesseMeldung('testlauf');
      zeichneNeu();
      mitRueckgaengig(`Ab dem nächsten Termin kommt „${nenneTestMitStufe(test, 2)}“ dazu.`, () => loesche('testaufbau', neuer.id), zeichneNeu);
    },
    loeschen: async () => {
      const eintraege = [['testtermine', stand.termin], ...stand.eigene.map((versuch) => ['testversuche', versuch])];
      if (!await versucheSpeichern(() => speichereZusammen(eintraege.map(([name, eintrag]) => [name, { ...eintrag, geloescht: true }])))) return;
      geloescht = true;
      location.replace('#/studie');
      mitRueckgaengig(`${nenneTermin(stand.termin.art)} vom ${alsDatum(stand.termin.datum)} gelöscht.`, () => speichereZusammen(eintraege),
        () => window.dispatchEvent(new Event('daten-geaendert')));
    },
  };
  bereich.addEventListener('click', ({ target }) => {
    const knopf = target.closest('[data-aktion]');
    if (knopf) aktionen[knopf.dataset.aktion](knopf.dataset);
  });
  zeichneNeu();

  return () => {
    schliesseDialog();
    schliesseMeldung('testlauf');
    if (!geloescht) schliesseEintragMeldung(); // „Rückgängig“ gehört nach dem Löschen auf die Studie-Seite.
  };
}

const JA_NEIN = (wert) => (wert ? 'ja' : 'nein');

function zeichneAngaben({ termin, eigene }) {
  const { protokollversion, raumtemperaturC, koffein, infekt, alkoholVortag, notiz } = termin;
  const messart = eigene.find((versuch) => versuch.messart)?.messart;
  const angaben = [
    ['Testaufbau', `Version ${protokollversion}`], ['Puls gemessen', messart && MESSARTEN[messart]],
    ['Raumtemperatur', raumtemperaturC !== undefined && `${raumtemperaturC.toLocaleString('de-DE')}\u00a0°C`],
    ['Erkältet oder krank', infekt !== undefined && JA_NEIN(infekt)], ['Koffein', koffein !== undefined && JA_NEIN(koffein)],
    ['Alkohol am Vortag', alkoholVortag !== undefined && JA_NEIN(alkoholVortag)], ['Notiz', notiz],
  ].filter(([, wert]) => wert);
  return `<dl class="lage">${angaben.map(([name, wert]) => `<div><dt>${name}</dt><dd>${sicher(wert)}</dd></div>`).join('')}</dl>`;
}

function zeichneVersuche(eigene) {
  const nachTest = Map.groupBy(eigene, ({ test, stufe }) => nenneTestMitStufe(test, stufe));
  return [...nachTest].map(([name, versuche]) => `
    <h3 class="unterteilung">${sicher(name)}</h3>
    <ul class="ergebnisse">${versuche.map((versuch) => {
    const { id, messgroesse, seite, nummer, gueltig, grund } = versuch;
    const mehrere = versuche.filter((einer) => einer.messgroesse === messgroesse && einer.seite === seite).length > 1;
    const wo = [MESSGROESSEN[messgroesse], seite, mehrere && `Versuch ${nummer}`].filter(Boolean).join(', ');
    const inhalt = `
      <span class="karte-uebungen"><span>${sicher([wo, beschreibeVersuch(versuch)].filter(Boolean).join(': '))}</span>
        ${gueltig ? '' : `<small class="leise">zählt nicht: ${sicher(grund)}</small>`}</span>`;
    return `<li>${messgroesse === 'dauer' ? `<div class="zeile">${inhalt}</div>`
      : `<button type="button" data-aktion="aendern" data-id="${sicher(id)}">${inhalt}<span class="karte-dauer"><small>Ändern</small></span></button>`}</li>`;
  }).join('')}</ul>`).join('');
}

function zeichneVorschlag(test) {
  const { zuLeichtAb, einheit, schwerer, seiten } = TESTS[test];
  return `
    <section class="einheit">
      <h3>${sicher(TESTS[test].name)}: Zeit für eine schwerere Stufe?</h3>
      <p>Ab ${beschreibeVersuch({ test, einheit, wert: zuLeichtAb })}${seiten ? ' auf beiden Seiten' : ''} misst der Test vor allem Ausdauer. Die nächste Stufe heißt „${sicher(schwerer.name)}“. Dreimal machst du beide am selben Tag, danach nur noch die neue.</p>
      <button class="knopf knopf-ruhig" type="button" data-aktion="schwerer" data-test="${test}">Schwerere Stufe dazunehmen</button>
    </section>`;
}

function zeichne({ termin, termine, versuche, aufbauten, eigene, stammdaten }) {
  const aufbau = aktuellerAufbau(aufbauten);
  const zuletzt = (ergebnis) => {
    const frueheres = frueheresErgebnis(ergebnis, termin, termine, versuche, stammdaten);
    if (!frueheres) return '';
    const anders = hatAnderenAufbau(ergebnis.test, frueheres.protokollversion, termin.protokollversion, aufbauten);
    // Mit anderem Aufbau lässt sich nicht sagen, woher ein Unterschied kommt.
    const mehr = anders ? undefined : istMehrAlsSchwanken(ergebnis, frueheres, termine, versuche);
    const urteil = anders ? 'anderer Aufbau' : mehr === undefined ? '' : mehr ? 'mehr als das übliche Schwanken' : 'übliches Schwanken';
    return `<br><small class="leise">am ${alsKurzdatum(frueheres.datum)}: ${sicher(beschreibeErgebnis(frueheres))}${urteil && `<br>${urteil}`}</small>`;
  };
  // Eine Stufe gilt für alle Termine. Deshalb schlägt sie nur der neueste vor.
  const vorschlaege = aufbau && termine[0].id === termin.id ? zuLeichte(eigene).filter((test) => !aufbau.stufen?.[test]) : [];
  const ohneBeinlaenge = eigene.some(({ test, seite }) => TESTS[test].anteilDerBeinlaenge && !stammdaten?.[seite === 'links' ? 'beinlaengeLinksCm' : 'beinlaengeRechtsCm']);
  const nummer = nummerImStart(termin, termine);
  const kernwerte = KERNWERTE.filter((name) => eigene.some(({ test, gueltig }) => test === name && gueltig));
  return `
    <p>${[alsDatum(termin.datum), nummer && `Startphase, Termin ${nummer}${nummer === 1 ? ' (Übung)' : ''}`, termin.abgebrochen && 'vor dem Ende beendet'].filter(Boolean).join(', ')}</p>
    ${zeichneErgebnisse(eigene, stammdaten, zuletzt) || '<p class="leer">Kein gültiger Wert. Die einzelnen Versuche stehen weiter unten.</p>'}
    <p class="leise">Kleine Unterschiede sind normal, denn jeder Test schwankt von Tag zu Tag. Ob sich wirklich etwas verändert hat, zeigt der Vergleich über mehrere Termine.</p>
    ${kernwerte.length === 0 ? '' : `<details class="woche"><summary>Vergleich mit deinem Start</summary><ul class="ergebnisse">${kernwerte.map((name) => `
      <li><a href="#/kernwert/${name}"><span class="karte-uebungen"><span>${sicher(TESTS[name].name)}</span></span><span class="karte-dauer"><small>Ansehen</small></span></a></li>`).join('')}</ul></details>`}
    ${ohneBeinlaenge ? '<p class="hinweis">Trägst du unter „Körper und Messwerte“ deine Beinlängen ein, zeigt die Y-Balance den Wert in Prozent davon.</p>' : ''}
    ${vorschlaege.map(zeichneVorschlag).join('')}
    <h2 class="abschnitt">Angaben</h2>
    ${zeichneAngaben({ termin, eigene })}
    <button class="knopf knopf-ruhig" type="button" data-aktion="notiz">${termin.notiz ? 'Notiz ändern' : 'Notiz schreiben'}</button>
    <details class="woche"><summary>Alle Versuche <small class="leise">${eigene.length}</small></summary>${zeichneVersuche(eigene)}</details>
    <button class="knopf knopf-ruhig" type="button" data-aktion="loeschen">Termin löschen</button>`;
}
