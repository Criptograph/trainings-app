// Lädt alles, was die Studie braucht, und rechnet aus, was gerade dran ist. Gerechnet wird in startphase.js und studienplan.js.
import { alsTag } from './format.js';
import { ladeProgramm } from './programm.js';
import { alle } from './speicher.js';
import { startphasenlage } from './startphase.js';
import { faelliges } from './studienplan.js';
import { ladeTermine } from './testlaufend.js';

// Antwort: { termine, versuche, aufbauten, programm, trainings, buchtests, vorhersagen, startphase, faellig, jetzt, heute }
export async function ladeStudie() {
  const [gespeichert, programm, trainings, tests, vorhersagen] = await Promise.all([ladeTermine(), ladeProgramm(), ...['trainings', 'tests', 'vorhersagen'].map(alle)]);
  const jetzt = Date.now();
  const stand = {
    ...gespeichert, programm, trainings, buchtests: tests.filter(({ art }) => art === 'test'), vorhersagen,
    startphase: startphasenlage(gespeichert.termine, gespeichert.versuche), jetzt, heute: alsTag(jetzt),
  };
  return { ...stand, faellig: programm.lage === 'ohne-plan' ? undefined : faelliges(stand) };
}
