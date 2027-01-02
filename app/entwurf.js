// Merkt sich, was der Nutzer angefangen, aber noch nicht gespeichert hat. Jeder Entwurf hat eine Kennung,
// deshalb überschreibt keiner den anderen. Entwürfe gelten nur auf diesem Gerät und stehen nicht im Export.
import { liesEinstellung, setzeEinstellung } from './speicher.js';

function entwurfsliste(name, ausAlterForm = (inhalt) => inhalt) {
  // Änderungen werden der Reihe nach gespeichert, auch bei schnellem Tippen.
  let warteschlange = Promise.resolve();

  const ladeAlle = async () => ausAlterForm(await liesEinstellung(name) ?? {});
  const alle = async () => {
    await warteschlange.catch(() => {});
    return ladeAlle();
  };
  const ohne = async (kennung) => {
    const { [kennung]: _, ...andere } = await ladeAlle();
    return andere;
  };

  return {
    name,
    alle,
    lies: async (kennung) => (await alle())[kennung],
    // Alle anderen Entwürfe, um sie in einem Vorgang mit den fertigen Daten zu speichern
    ohne: async (kennung) => {
      await warteschlange.catch(() => {});
      return ohne(kennung);
    },
    // Ohne Entwurf wird die Kennung vergessen.
    merke: (kennung, entwurf) => {
      warteschlange = warteschlange.catch(() => {}).then(async () => {
        const andere = await ohne(kennung);
        await setzeEinstellung(name, entwurf ? { ...andere, [kennung]: entwurf } : andere);
      });
      return warteschlange;
    },
  };
}

// Änderungen in der Vorschau: { methode, gruppen }. Kennung: siehe schluesselVon() in fortschritt.js
// Bis Schritt 5 gab es nur einen Entwurf: { einheitId, gruppen }.
export const entwuerfe = entwurfsliste('entwurf', (inhalt) =>
  (inhalt.einheitId ? { [inhalt.einheitId]: { gruppen: inhalt.gruppen } } : inhalt));

// Gespeicherte Trainings, die gerade geändert werden, und Nachträge: siehe korrektur.js. Kennung: id des Trainings
export const bearbeitungen = entwurfsliste('bearbeitungen');

// Tests, die gerade eingetragen werden: { datum, felder }, siehe bildschirme/testeintrag.js. Kennung: id des Tests
export const testentwuerfe = entwurfsliste('testentwuerfe');

// Einheiten, die gerade im persönlichen Plan geändert werden: { gruppen }, siehe bildschirme/planeinheit.js. Kennung: id der Einheit
export const planentwuerfe = entwurfsliste('planentwuerfe');

// Der Testaufbau, der gerade eingerichtet wird: { version, felder, stufen }, siehe bildschirme/testaufbau.js. Kennung: „aufbau“
export const aufbauentwuerfe = entwurfsliste('aufbauentwuerfe');

// Vorhersagen, die gerade geschrieben werden: { Feldname: Text }, siehe bildschirme/vorhersageeintrag.js. Kennung: „zyklus-2“
export const vorhersageentwuerfe = entwurfsliste('vorhersageentwuerfe');
