// Auswahl über den ganzen Bildschirm: eine Übung aus der Liste oder die Bausteine einer Übung.
import { liesGewicht, pruefeEintrag, vereinheitliche, WAHLARTEN } from './bausteine.js';
import { bild } from './design.js';
import { sicher } from './format.js';
import { standardGriffeVon, variantenName } from './uebungen.js';

export const NEUE_UEBUNG = 'neu';

let brichAb;

export const schliesseAuswahl = () => brichAb?.();

// richteEin(dialog, beende): beende(ergebnis) schließt die Auswahl. Antwort: das Ergebnis oder undefined, wenn der Nutzer abbricht.
function zeigeVollbild({ klasse = '', titel, inhalt }, richteEin) {
  const dialog = document.createElement('dialog');
  dialog.className = `auswahl ${klasse}`;
  dialog.setAttribute('aria-labelledby', 'auswahl-titel');
  dialog.innerHTML = `
    <div class="kulisse" aria-hidden="true">${bild('kulisse')}</div>
    <header class="kopf">
      <h2 id="auswahl-titel">${sicher(titel)}</h2>
      <button class="kopf-knopf" type="button" aria-label="Abbrechen">${bild('symbolSchliessen')}</button>
    </header>
    ${inhalt}`;
  document.body.append(dialog);

  return new Promise((antwort) => {
    const beende = (ergebnis) => {
      brichAb = undefined;
      dialog.remove();
      antwort(ergebnis);
    };
    brichAb = () => beende();
    dialog.querySelector('.kopf-knopf').addEventListener('click', () => beende());
    // Escape-Taste am Mac
    dialog.addEventListener('cancel', () => beende());
    richteEin(dialog, beende);
    dialog.showModal();
  });
}

// bereiche: Ergebnis von ordneAuswahl(). aktuell: Variante, die gerade eingesetzt ist.
// Antwort: Kennung der gewählten Variante, NEUE_UEBUNG für eine eigene oder undefined, wenn der Nutzer abbricht.
export const waehleUebung = ({ titel, bereiche, aktuell }) => zeigeVollbild({
  titel,
  inhalt: `
    <button class="knopf knopf-ruhig" type="button" data-id="${NEUE_UEBUNG}">Eigene Übung anlegen</button>
    ${bereiche.filter(({ eintraege }) => eintraege.length > 0).map(({ bereich, eintraege }) => `
      <h3>${sicher(bereich)}</h3>
      <ul>${eintraege.map(({ varianteId, name }) => `
        <li><button type="button" data-id="${sicher(varianteId)}" ${varianteId === aktuell ? 'aria-current="true"' : ''}>${sicher(name)}</button></li>`).join('')}
      </ul>`).join('')}`,
}, (dialog, beende) => {
  dialog.querySelectorAll('[data-id]').forEach((knopf) => knopf.addEventListener('click', () => beende(knopf.dataset.id)));
});

// Bausteine

const alsText = (gewichtKg) => (gewichtKg ?? 0).toLocaleString('de-DE', { useGrouping: false });

// Arten mit einem Feld für eigene Einträge
const MIT_EIGENEM = Object.keys(WAHLARTEN).filter((art) => !WAHLARTEN[art].nurBeispiele);

const zeichneWahl = (art, werte, aktuell, uebung) => {
  const { name: titel, nurBeispiele, hinweis } = WAHLARTEN[art];
  const beschriftung = (wert) => (art === 'griffe' && wert === uebung.standardGriffe ? standardGriffeVon(uebung) : wert);
  const punkt = (wert, name, gewaehlt, mehr = '') =>
    `<label><input type="radio" name="${art}" value="${sicher(wert)}" ${gewaehlt ? 'checked' : ''} ${mehr}><span>${sicher(name)}</span></label>`;
  return `
    <fieldset class="baustein">
      <legend>${titel}</legend>
      <div class="wahl">
        ${punkt('', 'Ohne', !aktuell)}
        ${werte.map((wert) => punkt(wert, beschriftung(wert), wert === aktuell)).join('')}
        ${nurBeispiele ? '' : punkt('', 'Eigener Eintrag', false, 'data-eigen')}
      </div>
      ${nurBeispiele ? '' : `<label class="feld" hidden>Eigener Eintrag <input type="text" name="${art}-eigen" maxlength="60" autocomplete="off" enterkeyhint="done"></label>`}
      ${hinweis ? `<p class="leise">${sicher(hinweis)}</p>` : ''}
    </fieldset>`;
};

// bausteine: was gerade gesetzt ist. werte: Auswahl je Art, zum Beispiel { winkel: ['Füße erhöht'], … }
// Antwort: die neuen Bausteine oder undefined
export const waehleBausteine = ({ uebung, bausteine, werte }) => zeigeVollbild({
  klasse: 'auswahl-bausteine',
  titel: uebung.name,
  inhalt: `
    <form novalidate>
      <p>Jede Kombination hat ihren eigenen Bestwert.</p>
      <fieldset class="baustein">
        <legend>Zusatzgewicht</legend>
        <div class="regler">
          <button type="button" data-richtung="-1" aria-label="Ein Kilo weniger">−</button>
          <label><input type="text" name="gewicht" inputmode="decimal" autocomplete="off" maxlength="6" aria-label="Zusatzgewicht in Kilo" value="${alsText(bausteine.gewichtKg)}"> kg</label>
          <button type="button" data-richtung="1" aria-label="Ein Kilo mehr">+</button>
        </div>
      </fieldset>
      ${Object.keys(WAHLARTEN).map((art) => zeichneWahl(art, werte[art], bausteine[art], uebung)).join('')}
      <div class="los-leiste">
        <p class="baustein-name" aria-live="polite"></p>
        <p class="hindernis" role="alert"></p>
        <button class="knopf" type="submit">Übernehmen</button>
      </div>
    </form>`,
}, (dialog, beende) => {
  const formular = dialog.querySelector('form');
  const felder = formular.elements;
  const hindernis = dialog.querySelector('.hindernis');
  const eigenesFeld = (art) => felder[`${art}-eigen`];
  const istEigen = (art) => dialog.querySelector(`[name="${art}"]:checked`).hasAttribute('data-eigen');

  // Antwort: Bausteine und das erste Feld, mit dem etwas nicht stimmt
  function lies() {
    const gewichtKg = liesGewicht(felder.gewicht.value);
    const neue = { gewichtKg: gewichtKg ?? null };
    let fehler = gewichtKg === undefined ? { feld: felder.gewicht, text: 'Trage das Gewicht als Zahl ein, zum Beispiel 2,5.' } : undefined;
    for (const art of Object.keys(WAHLARTEN)) {
      const eingabe = eigenesFeld(art)?.value;
      const text = istEigen(art) && pruefeEintrag(eingabe);
      if (text) fehler ??= { feld: eigenesFeld(art), text: `${WAHLARTEN[art].name}: ${text}` };
      neue[art] = istEigen(art) ? !text && vereinheitliche(art, eingabe, werte[art]) : dialog.querySelector(`[name="${art}"]:checked`).value;
    }
    return { neue, fehler };
  }

  function aktualisiere() {
    for (const art of MIT_EIGENEM) eigenesFeld(art).closest('.feld').hidden = !istEigen(art);
    dialog.querySelector('.baustein-name').textContent = variantenName(uebung, lies().neue);
    hindernis.textContent = '';
  }

  formular.addEventListener('input', aktualisiere);
  formular.addEventListener('change', ({ target }) => {
    if (target.hasAttribute('data-eigen')) eigenesFeld(target.name).focus();
  });
  dialog.querySelector('.regler').addEventListener('click', ({ target }) => {
    const richtung = Number(target.closest('button')?.dataset.richtung ?? 0);
    if (!richtung) return;
    felder.gewicht.value = alsText(liesGewicht(String(Math.max(0, (liesGewicht(felder.gewicht.value) ?? 0) + richtung))) ?? 0);
    aktualisiere();
  });
  formular.addEventListener('submit', (ereignis) => {
    ereignis.preventDefault();
    const { neue, fehler } = lies();
    if (!fehler) {
      beende(neue);
      return;
    }
    hindernis.textContent = fehler.text;
    fehler.feld.focus();
  });
  aktualisiere();
});
