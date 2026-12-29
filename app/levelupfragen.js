// „Schwerer als letztes Mal?“ und die Level-up-Feier, nach dem Training und beim Ändern gleich (Konzept, Kapitel 5.3 und 9.5).
// Die Regeln stehen in levelup.js.
import { bild, text } from './design.js';
import { frage } from './dialoge.js';
import { sicher } from './format.js';
import { baueLevelups, findeNeueVarianten } from './levelup.js';

// Antwort: 'ja', 'nein' oder undefined, wenn der Nutzer die Frage schließt
const frageSchwerer = ({ davor, jetzt, zaehler }) => frage(`
  <h2 id="frage-titel">Schwerer als letztes Mal?</h2>
  ${zaehler ? `<p class="leise">${zaehler}</p>` : ''}
  <dl class="wechsel">
    <div><dt>Letztes Mal</dt><dd>${sicher(davor)}</dd></div>
    <div><dt>Neu</dt><dd>${sicher(jetzt)}</dd></div>
  </dl>
  <button class="knopf" type="button" data-antwort="ja">Ja, schwerer</button>
  <button class="knopf knopf-ruhig" type="button" data-antwort="nein">Nein</button>
  <p class="leise">Einen eigenen Bestwert bekommt die neue Variante in jedem Fall.</p>`);

// training, andere, buchVarianten, schonDa: siehe findeNeueVarianten()
// Antwort: Level-ups zum Speichern oder undefined, wenn der Nutzer eine Frage schließt. Dann wird noch nichts gespeichert.
export async function frageLevelups({ training, andere, katalog, buchVarianten, schonDa = new Set() }) {
  const neue = findeNeueVarianten({ training, andere, varianteVon: katalog.varianteVon, buchVarianten, schonDa });
  const zuFragen = neue.filter(({ klar }) => !klar);
  const abgelehnte = new Set();
  for (const [nummer, einer] of zuFragen.entries()) {
    const antwort = await frageSchwerer({
      davor: katalog.nameVon(einer.alteVarianteId),
      jetzt: katalog.nameVon(einer.neueVarianteId),
      zaehler: zuFragen.length > 1 && `Frage ${nummer + 1} von ${zuFragen.length}`,
    });
    if (!antwort) return undefined;
    if (antwort === 'nein') abgelehnte.add(einer);
  }
  return baueLevelups(training, neue.filter((einer) => !abgelehnte.has(einer)));
}

// Kommt erst nach dem Speichern. So geht nichts verloren, wenn sich die App dabei schließt.
// Der Titel bekommt den Fokus, damit eine lange Liste oben beginnt.
export async function feiere(levelups, katalog) {
  if (levelups.length === 0) return;
  await frage(`
    <div class="kulisse" aria-hidden="true">${bild('kulisse')}</div>
    <div class="feier-bild" aria-hidden="true">${bild('levelUp')}</div>
    <h2 id="frage-titel" tabindex="-1" autofocus>${sicher(text('levelUp'))}</h2>
    <ul>${levelups.map(({ alteVarianteId, neueVarianteId }) => `
      <li><small class="leise">${sicher(katalog.nameVon(alteVarianteId))}</small>${sicher(katalog.nameVon(neueVarianteId))}</li>`).join('')}
    </ul>
    <p class="leise">${levelups.length === 1 ? 'Dein neuer Bestwert beginnt.' : 'Deine neuen Bestwerte beginnen.'}</p>
    <button class="knopf" type="button" data-antwort="weiter">Weiter</button>`, (dialog) => dialog.classList.add('feier'));
}
