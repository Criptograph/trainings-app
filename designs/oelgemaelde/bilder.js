// Was das Design der App gibt, sind nur kleine Platzhalter. Gemalt wird in buehne.js.
const datei = (name) => new URL(`./bilder/${name}`, import.meta.url).href;

// Die Bühne lädt erst, wenn dieses Design gewählt ist.
function kulisse() {
  if (globalThis.customElements) import('./buehne.js').catch((fehler) => console.warn('Die Bühne fehlt.', fehler));
  return `<oel-buehne></oel-buehne>
    <div class="oel-schleier"></div>
    <div class="oel-wind"><div class="oel-schnee oel-schnee-fern"></div><div class="oel-schnee oel-schnee-mittel"></div><div class="oel-schnee oel-schnee-nah"></div></div>`;
}

const hauptbild = ({ stufe = 0, zusatz = 0, streak = 0, superwochen = 0 } = {}) =>
  `<oel-gemaelde stufe="${stufe}" zusatz="${zusatz}" streak="${streak}"${superwochen > 0 ? ` superwochen="${superwochen}"` : ''}></oel-gemaelde>`;

// Der Gipfel aus dem Gemälde: Eine Spur aus Licht läuft hinauf, dann leuchtet oben ein Stern.
const levelUp = () => `
  <svg viewBox="0 0 380 285">
    <defs>
      <radialGradient id="oel-rand" cx=".5" cy=".5" r=".5"><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <mask id="oel-maske"><rect width="380" height="285" fill="url(#oel-rand)"/></mask>
      <radialGradient id="oel-schein"><stop offset="0" stop-color="#DDE9FF" stop-opacity=".95"/><stop offset=".3" stop-color="#8FA6FF" stop-opacity=".42"/><stop offset="1" stop-color="#8A6BFF" stop-opacity="0"/></radialGradient>
    </defs>
    <image href="${datei('gipfel.avif')}" width="380" height="285" mask="url(#oel-maske)"/>
    <path class="levelup-spur" d="M150 268C176 252 194 240 188 224S168 208 182 194S208 180 204 164S186 146 197 132S214 118 209 104S207 78 216.5 61" pathLength="100"
      fill="none" stroke="#DDE9FF" stroke-width="2.6" stroke-linecap="round"/>
    <g transform="translate(216.5 61)"><g class="levelup-stern"><circle r="46" fill="url(#oel-schein)"/>
      <path d="M0-26Q2.6-2.6 26 0Q2.6 2.6 0 26Q-2.6 2.6-26 0Q-2.6-2.6 0-26Z" fill="#F4F8FF"/></g></g>
  </svg>`;

export const bilder = { hauptbild, levelUp, kulisse };
