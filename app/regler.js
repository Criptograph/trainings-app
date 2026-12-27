// Minus und Plus mit dem Wert dazwischen. namen: Beschriftung der beiden Knöpfe für die Sprachausgabe
export const regler = (aktion, stelle, wert, zusatz, namen) => `
  <div class="regler">
    <button type="button" data-aktion="${aktion}" data-stelle="${stelle}" data-richtung="-1" aria-label="${namen[0]}">−</button>
    <output>${wert}${zusatz ? `<small>${zusatz}</small>` : ''}</output>
    <button type="button" data-aktion="${aktion}" data-stelle="${stelle}" data-richtung="1" aria-label="${namen[1]}">+</button>
  </div>`;
