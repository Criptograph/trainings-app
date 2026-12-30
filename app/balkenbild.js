// Balken, Säulen und Raster als HTML. Die Farben kommen aus dem Design, jede Zahl steht auch als Text da.
import { sicher } from './format.js';

const ALLE_BESCHRIFTET = 12; // Mehr Säulen haben auf dem iPhone keinen Platz für Zahlen.

const groessterVon = (balken) => Math.max(...balken.map(({ wert }) => wert), 0) || 1;

// Waagerechte Balken zum Vergleichen. balken: [{ name, wert, text }]. groesster: Wert, bei dem ein Balken ganz voll ist
export function zeichneBalken(balken, groesster = groessterVon(balken)) {
  return `
    <dl class="balken">${balken.map(({ name, wert, text }) => `
      <div><dt>${sicher(name)}</dt><dd><span class="balken-spur"><span style="--anteil: ${wert / groesster}"></span></span><span class="balken-wert">${sicher(text)}</span></dd></div>`).join('')}
    </dl>`;
}

// Mehrere Gruppen von Balken mit derselben Skala, zum Beispiel je Block ein Balken für jeden Zyklus. gruppen: [{ name, balken }]
export function zeichneBalkengruppen(gruppen) {
  const groesster = groessterVon(gruppen.flatMap(({ balken }) => balken));
  return gruppen.map(({ name, balken }) => `<h3 class="unterteilung">${sicher(name)}</h3>${zeichneBalken(balken, groesster)}`).join('');
}

// Senkrechte Säulen in einer Reihenfolge, zum Beispiel Wochen oder Stufen.
// saeulen: [{ name, text, wert, davon, langname }]. davon: Teil, der heller gezeichnet wird. langname: für die Bedienungshilfen
// hervor: Stelle der einzigen kräftigen Säule. Ohne Angabe sind alle kräftig.
export function zeichneSaeulen({ name, saeulen, hervor }) {
  const groesste = Math.max(...saeulen.map(({ wert }) => wert), 0) || 1;
  const eng = saeulen.length > ALLE_BESCHRIFTET;
  // Wie viel Platz die längste Beschriftung braucht. Was in schmalen Säulen wegfällt, entscheidet layout.css.
  const stufe = (texte) => Math.min(6, Math.max(...texte.map((einer) => String(einer).length)));
  const platz = eng ? '' : `wert-${stufe(saeulen.map(({ text }) => text))} name-${stufe(saeulen.map((saeule) => saeule.name))}`;
  const zeigtText = (stelle) => !eng || stelle === hervor;
  const zeigtNamen = (stelle) => !eng || [0, saeulen.length - 1].includes(stelle);
  const beschreibung = `${name}. ${saeulen.map((saeule) => `${saeule.langname ?? saeule.name}: ${saeule.text}`).join(', ')}.`;
  return `
    <div class="saeulen ${platz}" role="img" aria-label="${sicher(beschreibung)}">
      ${saeulen.map(({ name: unten, text, wert, davon = 0 }, stelle) => `
        <div class="saeule ${hervor === undefined || hervor === stelle ? '' : 'saeule-leise'} ${(saeulen.length - 1 - stelle) % 2 === 1 ? 'saeule-zweite' : ''}">
          <span class="saeule-platz"><span class="saeule-wert">${zeigtText(stelle) ? sicher(text) : ''}</span>
            <span class="saeule-balken" style="--anteil: ${wert / groesste}; --davon: ${wert === 0 ? 0 : davon / wert}"></span></span>
          <span class="saeule-name">${zeigtNamen(stelle) ? sicher(unten) : ''}</span>
        </div>`).join('')}
    </div>`;
}

const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

// Raster aus Wochentag und Stunde. felder: [{ tag, stunde, zahl }], siehe lieblingszeit() in trainingsstatistik.js
export function zeichneRaster(felder, beschreibung) {
  const stunden = felder.map(({ stunde }) => stunde);
  const [erste, letzte] = [Math.min(...stunden), Math.max(...stunden)];
  const meiste = Math.max(...felder.map(({ zahl }) => zahl));
  const zahlVon = (tag, stunde) => felder.find((feld) => feld.tag === tag && feld.stunde === stunde)?.zahl ?? 0;
  return `
    <div class="stundenraster" role="img" aria-label="${sicher(beschreibung)}">
      <span></span>${TAGE.map((tag) => `<span class="stundenraster-name">${tag}</span>`).join('')}
      ${Array.from({ length: letzte - erste + 1 }, (_, stelle) => erste + stelle).map((stunde) => `
        <span class="stundenraster-name">${stunde}\u00a0Uhr</span>${TAGE.map((_, tag) => {
          const zahl = zahlVon(tag, stunde);
          return `<span class="stundenraster-feld" style="--staerke: ${zahl / meiste}">${zahl || ''}</span>`;
        }).join('')}`).join('')}
    </div>`;
}
