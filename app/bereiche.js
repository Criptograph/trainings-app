// Teilt eine Seite in Bereiche auf: jede Überschrift mit allem, was darunter steht (Konzept, Kapitel 9.7).
// Auf dem iPhone stehen sie untereinander wie bisher, auf dem MacBook nebeneinander. Die Anordnung steht in layout.css.

// elemente: { tagName } der Reihe nach
// Antwort: [{ art, elemente, spalte }]
//   'bereich': eine Überschrift mit ihrem Inhalt
//   'fertig': ein eigener Abschnitt, der schon zusammengehört
//   'anfang': alles ohne eigene Überschrift, auch eine Überschrift über mehreren Abschnitten. Geht über die ganze Breite.
// spalte: 1 links, 2 rechts. Sie steht fest, damit beim Aufklappen kein Bereich die Seite wechselt.
export function ordneInBereiche(elemente) {
  const bereiche = [];
  for (const element of elemente) {
    const letzter = bereiche.at(-1);
    if (element.tagName === 'SECTION') {
      if (letzter?.art === 'bereich') letzter.art = 'anfang';
      bereiche.push({ art: 'fertig', elemente: [element] });
    } else if (element.tagName === 'H2') {
      bereiche.push({ art: 'bereich', elemente: [element] });
    } else if (!letzter || letzter.art === 'fertig') {
      bereiche.push({ art: 'anfang', elemente: [element] });
    } else {
      letzter.elemente.push(element);
    }
  }
  let spalte = 2;
  return bereiche.map((bereich) => {
    if (bereich.art === 'anfang') {
      spalte = 2;
      return bereich;
    }
    spalte = spalte === 1 ? 2 : 1;
    return { ...bereich, spalte };
  });
}

// Nach jedem Zeichnen aufrufen. ort: das Element, dessen Kinder die Seite bilden
export function teileInBereiche(ort) {
  const bereiche = ordneInBereiche([...ort.children]);
  ort.classList.add('bereiche');
  ort.replaceChildren(...bereiche.map(({ art, elemente, spalte }) => {
    let huelle = elemente[0];
    if (art !== 'fertig') {
      huelle = document.createElement('div');
      huelle.className = art === 'anfang' ? 'bereich bereich-breit' : 'bereich';
      huelle.append(...elemente);
    }
    if (spalte) huelle.dataset.spalte = spalte;
    return huelle;
  }));
}
