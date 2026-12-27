// Einträge einer Liste durch langes Drücken anheben und an eine andere Stelle ziehen.
// Funktioniert mit Finger und Maus. Kurzes Tippen und Scrollen bleiben unberührt.

const HALTEZEIT = 400; // Millisekunden bis zum Anheben
const SPIELRAUM = 8; // So viele Pixel darf der Finger beim Halten zittern.
const RAND_OBEN = 90; // Nahe am Rand scrollt die Seite mit.
const RAND_UNTEN = 180; // Unten liegen „Los“ und die Navigation.
const SCROLLSCHRITT = 6;
const KLICKSPERRE = 300; // Das Loslassen soll die Karte nicht öffnen oder schließen.

// rahmen: Lage aller Einträge ({ oben, hoehe }) vor dem Ziehen.
// Der Platz wechselt, sobald die vordere Kante die Mitte des Nachbarn erreicht.
export function zielStelle(rahmen, von, verschiebung) {
  const oben = rahmen[von].oben + verschiebung;
  const unten = oben + rahmen[von].hoehe;
  const mitte = (eintrag) => eintrag.oben + eintrag.hoehe / 2;

  const davor = rahmen.findIndex((eintrag, i) => i < von && oben <= mitte(eintrag));
  if (davor !== -1) return davor;
  return rahmen.findLastIndex((eintrag, i) => i === von || (i > von && unten >= mitte(eintrag)));
}

// findeEintrag(ziel): { element, eintraege } für die berührte Stelle oder undefined
// beimAblegen(element, von, nach): wird nur gerufen, wenn sich die Reihenfolge ändert
export function macheVerschiebbar(ort, { findeEintrag, beimAblegen }) {
  let zug;
  let klickGesperrtBis = 0;

  function hebeAn() {
    const { element, eintraege } = zug;
    zug.rahmen = eintraege.map((eintrag) => {
      const { top, height } = eintrag.getBoundingClientRect();
      return { oben: top + scrollY, hoehe: height };
    });
    zug.startScroll = scrollY;
    zug.angehoben = true;
    eintraege.forEach((eintrag) => eintrag.classList.add(eintrag === element ? 'angehoben' : 'weicht-aus'));
    scrolleMit();
  }

  function zeichne() {
    const { element, eintraege, rahmen, von } = zug;
    const eigener = rahmen[von];
    const letzter = rahmen.at(-1);
    const hoechstens = letzter.oben + letzter.hoehe - eigener.oben - eigener.hoehe;
    const weg = zug.y - zug.startY + scrollY - zug.startScroll;
    const verschiebung = Math.min(hoechstens, Math.max(rahmen[0].oben - eigener.oben, weg));
    const platz = eigener.hoehe + rahmen[1].oben - rahmen[0].oben - rahmen[0].hoehe;

    zug.nach = zielStelle(rahmen, von, verschiebung);
    eintraege.forEach((eintrag, i) => {
      let y = 0;
      if (eintrag === element) y = verschiebung;
      else if (i > von && i <= zug.nach) y = -platz;
      else if (i < von && i >= zug.nach) y = platz;
      eintrag.style.transform = y ? `translateY(${y}px)` : '';
    });
  }

  function scrolleMit() {
    if (!zug?.angehoben) return;
    const erster = zug.rahmen[0].oben - scrollY;
    const letzter = zug.rahmen.at(-1).oben + zug.rahmen.at(-1).hoehe - scrollY;
    if (zug.y < RAND_OBEN && erster < RAND_OBEN) scrollBy(0, -SCROLLSCHRITT);
    if (zug.y > innerHeight - RAND_UNTEN && letzter > innerHeight - RAND_UNTEN) scrollBy(0, SCROLLSCHRITT);
    zeichne();
    requestAnimationFrame(scrolleMit);
  }

  function beende(ablegen) {
    const { element, eintraege, angehoben, von, nach, uhr } = zug;
    zug = undefined;
    clearTimeout(uhr);
    removeEventListener('pointermove', bewege);
    removeEventListener('pointerup', lasseLos);
    removeEventListener('pointercancel', brichAb);
    if (!angehoben) return;

    klickGesperrtBis = performance.now() + KLICKSPERRE;
    eintraege.forEach((eintrag) => {
      eintrag.classList.remove('angehoben', 'weicht-aus');
      eintrag.style.transform = '';
    });
    if (ablegen && nach !== von) beimAblegen(element, von, nach);
  }

  function bewege(ereignis) {
    if (ereignis.pointerId !== zug.zeiger) return;
    zug.y = ereignis.clientY;
    if (zug.angehoben) zeichne();
    else if (Math.hypot(ereignis.clientX - zug.startX, zug.y - zug.startY) > SPIELRAUM) beende(false);
  }

  function lasseLos({ pointerId }) {
    if (pointerId === zug.zeiger) beende(true);
  }

  function brichAb({ pointerId }) {
    if (pointerId === zug.zeiger) beende(false);
  }

  ort.addEventListener('pointerdown', (ereignis) => {
    if (zug || ereignis.button !== 0) return;
    klickGesperrtBis = 0;
    const fund = findeEintrag(ereignis.target);
    if (!fund || fund.eintraege.length < 2) return;

    const von = fund.eintraege.indexOf(fund.element);
    const { pointerId: zeiger, clientX: startX, clientY: startY } = ereignis;
    zug = { ...fund, von, nach: von, zeiger, startX, startY, y: startY, uhr: setTimeout(hebeAn, HALTEZEIT) };
    addEventListener('pointermove', bewege);
    addEventListener('pointerup', lasseLos);
    addEventListener('pointercancel', brichAb);
  });

  // Hält die Seite fest, solange ein Eintrag angehoben ist. Safari braucht dafür dieses Ereignis.
  ort.addEventListener('touchmove', (ereignis) => {
    if (zug?.angehoben) ereignis.preventDefault();
  }, { passive: false });

  ort.addEventListener('click', (ereignis) => {
    if (performance.now() >= klickGesperrtBis) return;
    ereignis.preventDefault();
    ereignis.stopPropagation();
  }, true);
}
