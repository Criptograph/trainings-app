// Statistik zu allen Übungen (Auftrag, Anhang 2, S9, S10, S17 und S18, dazu die Liste der Übungen und die Level-ups).
// Gerechnet wird in uebungsstatistik.js, bei jedem Öffnen frisch aus den Rohdaten.
import { ladeLevelups } from '../archiv.js';
import { teileInBereiche } from '../bereiche.js';
import { alsDatum, alsKurzdatum, alsMinuten, alsTag, sicher } from '../format.js';
import { ladeKatalog } from '../katalog.js';
import { ladeHistorie } from '../laufend.js';
import { beiNeuemTag } from '../neuertag.js';
import { beschreibeLeistungswert, nenneReihe, trainingsreihen, zirkelreihen } from '../reihen.js';
import { uebungenNachBereich } from '../statistik.js';
import { abschnitt, ENTDECKUNG, linkzeile, mehrzahl, noch, textzeile, zeichneKopf, zeichneListe } from '../statistikteile.js';
import { langeNicht, lieblingsuebungen, platzwirkung, rekorde } from '../uebungsstatistik.js';

const NEUESTE = 5; // So viele Einträge stehen gleich da, der Rest ist zugeklappt.
const LIEBLING_AB = 10;
const PLATZ_AB = 10;
const PLAETZE_AB = 2; // Mit nur einem Platz gibt es nichts zu vergleichen.

export function zeige(ort) {
  ort.innerHTML = `${zeichneKopf('Übungen')}<div id="uebungsstatistik"></div>`;
  const bereich = ort.querySelector('#uebungsstatistik');
  const lade = () => Promise.all([ladeHistorie(), ladeKatalog(), ladeLevelups()]).then(([historie, katalog, levelups]) => {
    if (!bereich.isConnected) return;
    bereich.innerHTML = zeichne(historie, katalog, levelups);
    teileInBereiche(bereich);
  }).catch((fehler) => {
    bereich.textContent = `Die Statistik lässt sich nicht anzeigen (${fehler?.name}). Öffne die App neu.`;
  });
  lade();
  return beiNeuemTag(lade);
}

const uebungsadresse = (id) => `#/uebung/${encodeURIComponent(id)}`;

// S9
function zeichneLiebling(historie, katalog, heute) {
  if (historie.length < LIEBLING_AB) return noch(LIEBLING_AB - historie.length, 'Training', 'Trainings', 'bis zu deiner Lieblingsübung');
  const { gesamt, jahr } = lieblingsuebungen(historie, katalog, heute);
  const nenne = (liebling) => {
    if (!liebling) return 'In dieser Zeit gab es kein Training.';
    const { namen, male } = liebling;
    const weitere = namen.length - 3;
    const liste = weitere > 0 ? `${namen.slice(0, 3).join(', ')} und ${weitere} weitere` : namen.join(' und ');
    return `<strong>${sicher(liste)}</strong>, ${namen.length > 1 ? 'je ' : ''}in ${mehrzahl(male, 'Training', 'Trainings')}`;
  };
  return `<p>Insgesamt: ${nenne(gesamt)}</p><p>Letzte 12 Monate: ${nenne(jahr)}</p>`;
}

const zeichneUebungen = (historie, katalog) => uebungenNachBereich(historie, katalog).map(({ bereich, uebungen }) => `
  <h3 class="unterteilung">${sicher(bereich)}</h3>
  <ul class="ergebnisse">${uebungen.map(({ id, name, male, zuletzt }) =>
    linkzeile(uebungsadresse(id), name, `${male}× trainiert, zuletzt ${alsKurzdatum(zuletzt)}`, 'Verlauf')).join('')}</ul>`).join('');

// S18. Ein Rekord aus einem Zirkel hat keine Variante, sondern den Inhalt des ganzen Zirkels.
function zeichneRekorde(reihen, zirkel, katalog) {
  const liste = rekorde([...reihen, ...zirkel.map((reihe) => ({ ...reihe, methode: 'zirkel' }))]);
  if (liste.length === 0) return '<p class="leer">Ein Rekord steht hier, sobald du eine Übung zum zweiten Mal mit derselben Methode machst und mehr schaffst.</p>';
  return `${zeichneListe(liste, NEUESTE, (rekord) => {
    const { varianteId, methode, gruppen, sekunden, datum, wert, bisher, gefeiert } = rekord;
    const name = varianteId ? katalog.nameVon(varianteId)
      : `Zirkel mit ${mehrzahl(gruppen.flatMap(({ uebungen }) => uebungen).length, 'Übung', 'Übungen')}, ${alsMinuten(sekunden)}`;
    const zusaetze = [methode === 'zirkel' ? '' : nenneReihe(rekord), `${alsKurzdatum(datum)}, vorher ${beschreibeLeistungswert(rekord, bisher)}`, gefeiert && 'Rekord nach mindestens 5 Trainings'];
    const ziel = varianteId && katalog.uebungVon(varianteId)?.id;
    const angaben = [name, zusaetze, beschreibeLeistungswert(rekord, wert)];
    return ziel ? linkzeile(uebungsadresse(ziel), ...angaben) : textzeile(...angaben);
  })}
  <p class="leise">Ein Rekord gilt für dieselbe Variante mit derselben Methode. Beim allerersten Mal gibt es noch keinen.</p>`;
}

function zeichneLevelups(levelups, katalog) {
  if (levelups.length === 0) return '<p class="leer">Noch keines. Trainierst du eine schwerere Variante, steht sie hier.</p>';
  const sortiert = levelups.toSorted((a, b) => (`${a.datum} ${a.erstellt}` < `${b.datum} ${b.erstellt}` ? 1 : -1));
  return zeichneListe(sortiert, NEUESTE, ({ uebungId, datum, alteVarianteId, neueVarianteId }) =>
    linkzeile(uebungsadresse(uebungId), katalog.nameVon(neueVarianteId), [`vorher ${katalog.nameVon(alteVarianteId)}`, alsDatum(datum)], 'Weg'));
}

// S10
function zeichneLangeNicht(historie, katalog, heute) {
  const liste = langeNicht(historie, katalog, heute);
  if (liste.length === 0) return '<p class="leer">Hier stehen Übungen, sobald sie zweimal dran waren.</p>';
  const nenne = (tage) => (tage === 0 ? 'heute' : `vor ${mehrzahl(tage, 'Tag', 'Tagen')}`);
  return `<ul class="ergebnisse">${liste.map(({ id, name, tage }) => linkzeile(uebungsadresse(id), name, '', nenne(tage))).join('')}</ul>${ENTDECKUNG}`;
}

// S17
function zeichnePlatzwirkung(reihen) {
  const plaetze = platzwirkung(reihen);
  const genug = plaetze.filter(({ zahl }) => zahl >= PLATZ_AB);
  if (genug.length < PLAETZE_AB) {
    return `<p class="leer">Hier steht, ob dir Übungen am Anfang oder am Ende eines Trainings leichter fallen. Dafür braucht es je ${PLATZ_AB} Vergleichswerte für ${PLAETZE_AB} Plätze${
      plaetze.length > 0 ? `, bisher sind es höchstens ${Math.max(...plaetze.map(({ zahl }) => zahl))}` : ''}.</p>`;
  }
  const nenne = (anteil) => {
    const ganze = Math.round(Math.abs(anteil) * 100);
    return ganze === 0 ? 'genau in deinem Üblichen' : `${ganze}\u00a0% ${anteil > 0 ? 'über' : 'unter'} deinem Üblichen`;
  };
  return `
    <ul class="ergebnisse">${genug.map(({ platz, zahl, anteil }) => textzeile(`${platz}. Übung im Training`, [`im Mittel ${nenne(anteil)}`, `${mehrzahl(zahl, 'Vergleich', 'Vergleiche')}`])).join('')}</ul>
    <p class="leise">Dein Übliches ist der Median der fünf Trainings davor, für jede Variante und Methode einzeln. Zirkel zählen nicht mit.</p>${ENTDECKUNG}`;
}

function zeichne(historie, katalog, levelups) {
  if (historie.length === 0) return '<p class="leer">Nach deinem ersten Training siehst du hier den Verlauf jeder Übung.</p>';
  const heute = alsTag(Date.now());
  const reihen = trainingsreihen(historie, katalog);
  return [
    abschnitt('Lieblingsübung', zeichneLiebling(historie, katalog, heute)),
    abschnitt('Alle Übungen', zeichneUebungen(historie, katalog)),
    abschnitt('Rekorde', zeichneRekorde(reihen, zirkelreihen(historie), katalog)),
    abschnitt(`Level-ups${levelups.length > 0 ? ` <span class="leise">${levelups.length.toLocaleString('de-DE')}</span>` : ''}`, zeichneLevelups(levelups, katalog)),
    abschnitt('Lange nicht gemacht', zeichneLangeNicht(historie, katalog, heute)),
    abschnitt('Früh oder spät im Training', zeichnePlatzwirkung(reihen)),
  ].join('');
}
