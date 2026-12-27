// Merkt sich, was der Nutzer vor dem Training an einer Einheit ändert.
// Der Entwurf gilt nur auf diesem Gerät und steht nicht im Export. Der Buchplan bleibt, wie er ist.
import { weichtAb } from './einheit.js';
import { liesEinstellung, setzeEinstellung } from './speicher.js';

// Änderungen werden der Reihe nach gespeichert, auch bei schnellem Tippen.
let warteschlange = Promise.resolve();

export async function liesEntwurf(einheit) {
  await warteschlange.catch(() => {});
  const entwurf = await liesEinstellung('entwurf');
  return entwurf?.einheitId === einheit.id ? entwurf.gruppen : undefined;
}

export function merkeEntwurf(einheit, gruppen) {
  const entwurf = weichtAb(einheit.gruppen, gruppen) ? { einheitId: einheit.id, gruppen } : undefined;
  warteschlange = warteschlange.catch(() => {}).then(() => setzeEinstellung('entwurf', entwurf));
  return warteschlange;
}
