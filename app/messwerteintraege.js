// Stammdaten, Tageswerte, Ruhepuls, Körpermaße und Hub-Messungen eintragen, ändern und löschen (Auftrag, Schritt A2).
// danach(): zeichnet den Bildschirm neu, auch nach „Rückgängig“. Regeln: messwerte.js
import { entferne, mitRueckgaengig, versuche } from './eintraege.js';
import { alsDatum } from './format.js';
import {
  aendereStammdaten, BEDINGUNG, einheitVon, MESSPUNKTE, messstelleVon, MESSSTELLEN, pruefeHubmessung,
  pruefeKoerpermass, pruefeRuhepuls, pruefeStammwert, pruefeTageswert, tagesAenderung, TAGESSKALEN,
} from './messwerte.js';
import { frageMesswert } from './messwertfragen.js';
import { speichere, speichereZusammen } from './speicher.js';

const tag = (datum, heute) => ({ art: 'tag', name: 'datum', titel: 'Datum', wert: datum, heute });
const ohneLeere = (angaben) => Object.fromEntries(Object.entries(angaben).filter(([, wert]) => wert !== undefined && wert !== null));

// Stammdaten

// ich: der gespeicherte Eintrag oder undefined. feld: aus STAMMFELDER
export async function bearbeiteStammwert(feld, ich, danach) {
  const { name, titel, werte, hinweis, startwert, herkunft } = feld;
  const antwort = await frageMesswert({
    ueberschrift: titel,
    hinweise: [hinweis, startwert !== undefined && `Bis du selbst misst, rechnet die App mit ${startwert} cm (${herkunft}).`],
    felder: [werte
      ? { art: 'wahl', name, titel: 'Seite', wert: ich?.[name], werte: [['', 'Nicht angegeben'], ...werte.map((wert) => [wert, wert])] }
      : { art: 'zahl', name, titel: 'Länge in cm', wert: ich?.[name] }],
    loeschbar: ich?.[name] !== undefined,
    pruefe: (angaben) => pruefeStammwert(feld, angaben[name]),
  });
  if (!antwort) return;
  const wert = antwort === 'loeschen' ? undefined : antwort[name] ?? undefined;
  if (wert !== ich?.[name] && await versuche(() => speichere(...aendereStammdaten(ich, name, wert)))) danach();
}

// Je Tag ein Eintrag

// Steht an dem neuen Tag schon etwas, lässt es sich zurückholen.
async function speichereTag(bereich, eintrag, angaben, eintraege, danach) {
  if (!await versuche(() => speichereZusammen(tagesAenderung(bereich, eintrag, angaben)))) return;
  danach();
  const ersetzter = eintraege.find(({ id, datum }) => datum === angaben.datum && id !== eintrag?.id);
  if (!ersetzter) return;
  const bisherige = [ersetzter, eintrag].filter(Boolean).map((einer) => [bereich, einer]);
  mitRueckgaengig(`Für ${alsDatum(angaben.datum)} stand schon etwas da. Es ist jetzt ersetzt.`, () => speichereZusammen(bisherige), danach);
}

// vorhandener: ein gespeicherter oder { datum } für einen neuen. Gibt es für den Tag schon einen, geht der auf.
// hinweis: ein Satz, der nur für diesen Eintrag gilt, oder undefined
export async function bearbeiteTageswert(vorhandener, eintraege, heute, danach, hinweis) {
  const eintrag = vorhandener.id ? vorhandener : eintraege.find(({ datum }) => datum === vorhandener.datum) ?? vorhandener;
  const antwort = await frageMesswert({
    ueberschrift: `Tageswert ${eintrag.id ? 'ändern' : 'eintragen'}`,
    hinweise: [hinweis, 'Trag ein, was du weißt. Der Schlaf zählt zu dem Tag, an dem du aufgewacht bist.'],
    felder: [
      tag(eintrag.datum, heute),
      { art: 'zahl', name: 'schlafStunden', titel: 'Schlafdauer in Stunden', wert: eintrag.schlafStunden },
      ...Object.entries(TAGESSKALEN).map(([name, skala]) => ({ art: 'skala', name, ...skala, wert: eintrag[name] })),
    ],
    loeschbar: eintrag.id,
    pruefe: (angaben) => pruefeTageswert(angaben, heute),
  });
  if (antwort === 'loeschen') await entferne('tageswerte', eintrag, `Tageswert vom ${alsDatum(eintrag.datum)} gelöscht.`, danach);
  else if (antwort) await speichereTag('tageswerte', eintrag.id ? eintrag : undefined, antwort, eintraege, danach);
}

export async function bearbeiteRuhepuls(eintrag, eintraege, heute, danach) {
  const antwort = await frageMesswert({
    ueberschrift: `Ruhepuls ${eintrag ? 'ändern' : 'eintragen'}`,
    hinweise: ['Nimm das Wochenmittel: Health öffnen, „Ruheherzfrequenz“ suchen, oben „W“ wählen und den Durchschnitt ablesen.'],
    felder: [
      { art: 'zahl', name: 'schlaege', titel: 'Schläge pro Minute', wert: eintrag?.schlaege },
      tag(eintrag?.datum ?? heute, heute),
    ],
    loeschbar: eintrag,
    pruefe: (angaben) => pruefeRuhepuls(angaben, heute),
  });
  if (antwort === 'loeschen') await entferne('ruhepuls', eintrag, `Ruhepuls vom ${alsDatum(eintrag.datum)} gelöscht.`, danach);
  else if (antwort) await speichereTag('ruhepuls', eintrag, antwort, eintraege, danach);
}

// Körpermaße und Hub: beliebig viele Einträge

async function speichereMesswert(bereich, eintrag, angaben, danach) {
  const { id } = eintrag ?? {};
  if (await versuche(() => speichere(bereich, ohneLeere({ id, ...angaben })))) danach();
}

export async function bearbeiteKoerpermass(eintrag, heute, danach) {
  const stelle = eintrag?.stelle ?? await frageMessstelle();
  if (!stelle) return;
  const { seitig, hinweis } = messstelleVon(stelle) ?? {};
  const { einheit, zeichen } = einheitVon(stelle);
  const ausFeldern = ({ erste, zweite, ...angaben }) => ({ ...angaben, stelle, einheit, werte: [erste, zweite] });
  const antwort = await frageMesswert({
    ueberschrift: `${stelle} ${eintrag ? 'ändern' : 'messen'}`,
    hinweise: [hinweis, 'Miss am besten zweimal. Die App zeigt das Mittel.'],
    felder: [
      ...(seitig ? [{ art: 'wahl', name: 'seite', titel: 'Seite', wert: eintrag?.seite ?? 'links', werte: [['links', 'links'], ['rechts', 'rechts']] }] : []),
      { art: 'zahl', name: 'erste', titel: `Erste Messung in ${zeichen}`, wert: eintrag?.werte[0] },
      { art: 'zahl', name: 'zweite', titel: `Zweite Messung in ${zeichen}, freiwillig`, wert: eintrag?.werte[1] },
      tag(eintrag?.datum ?? heute, heute),
      { art: 'uhrzeit', name: 'uhrzeit', titel: 'Uhrzeit', wert: eintrag ? eintrag.uhrzeit : new Date().toTimeString().slice(0, 5) },
      { art: 'text', name: 'bedingung', titel: 'Bedingung', wert: eintrag ? eintrag.bedingung : BEDINGUNG },
    ],
    loeschbar: eintrag,
    pruefe: (angaben) => pruefeKoerpermass(ausFeldern(angaben), heute),
  });
  if (antwort === 'loeschen') {
    await entferne('koerpermasse', eintrag, `${stelle} vom ${alsDatum(eintrag.datum)} gelöscht.`, danach);
  } else if (antwort) {
    const angaben = ausFeldern(antwort);
    await speichereMesswert('koerpermasse', eintrag, { ...angaben, werte: angaben.werte.filter((wert) => wert !== null) }, danach);
  }
}

async function frageMessstelle() {
  const antwort = await frageMesswert({
    ueberschrift: 'Was misst du?',
    felder: [{ art: 'wahl', name: 'stelle', titel: 'Stelle', wert: MESSSTELLEN[0].name, werte: MESSSTELLEN.map(({ name }) => [name, name]) }],
    speichern: 'Weiter',
    pruefe: () => '',
  });
  return antwort?.stelle;
}

// uebung: { uebungId, varianteId, name }. varianteId nur, wenn die Messung für Bausteine wie „Füße erhöht“ gilt
export async function bearbeiteHubmessung(eintrag, { uebungId, varianteId, name }, heute, danach) {
  const antwort = await frageMesswert({
    ueberschrift: `Hub: ${name}`,
    hinweise: [
      'Film dich von der Seite: Kamera auf Hüfthöhe, etwa 3 m Abstand, ein Maßband mit im Bild.',
      'Lies die Höhe der Schulter ganz oben und ganz unten ab, bei Kniebeugen die Höhe der Hüfte. Der Unterschied ist der Weg.',
      'Wie weit sich dabei dein ganzer Körper hebt, rechnet die App daraus selbst aus.',
    ],
    felder: [
      { art: 'zahl', name: 'cm', titel: 'Weg in cm', wert: eintrag?.cm },
      { art: 'wahl', name: 'punkt', titel: 'Gemessen an', wert: eintrag?.punkt, werte: [['', 'Bitte wählen'], ...Object.entries(MESSPUNKTE)] },
      tag(eintrag?.datum ?? heute, heute),
    ],
    loeschbar: eintrag,
    pruefe: (angaben) => pruefeHubmessung(angaben, heute),
  });
  if (antwort === 'loeschen') await entferne('hubmessungen', eintrag, `Hub-Messung vom ${alsDatum(eintrag.datum)} gelöscht.`, danach);
  else if (antwort) await speichereMesswert('hubmessungen', eintrag, { uebungId, varianteId, ...antwort }, danach);
}
