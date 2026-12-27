// Hält den Bildschirm an.
let gewuenscht = false;
let sperre;

const istAktiv = () => sperre && !sperre.released;

async function fordereAn() {
  if (istAktiv()) return;
  const neue = await navigator.wakeLock.request('screen');
  if (gewuenscht && !istAktiv()) sperre = neue;
  else neue.release();
}

// Meldet einen Fehler, wenn das Gerät den Bildschirm nicht wach halten kann.
export async function bildschirmAn() {
  if (!navigator.wakeLock) throw new Error('nicht unterstützt');
  gewuenscht = true;
  try {
    await fordereAn();
  } catch (fehler) {
    gewuenscht = false;
    throw fehler;
  }
}

export function bildschirmFrei() {
  gewuenscht = false;
  sperre?.release().catch(() => {});
  sperre = undefined;
}

// Das iPhone hebt die Sperre auf, sobald die App in den Hintergrund geht.
document.addEventListener('visibilitychange', () => {
  if (gewuenscht && document.visibilityState === 'visible') fordereAn().catch(() => {});
});
