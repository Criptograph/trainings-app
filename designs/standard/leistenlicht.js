// Eine Welle aus kleinen Sternen, wenn der Nutzer einen Reiter der Leiste antippt. Nach 0,7 Sekunden ist sie vorbei.
// <leisten-licht> liegt in der Navigation über den Reitern und lässt jeden Tipp durch.
import { Leuchte } from './leuchte.js';

const SEKUNDEN = 0.7;
const WARTET_MS = 150; // So lange hebt sich erst der Hügel.
const WEITE = 94;

// druck: Sekunden seit dem Antippen. x, y: Mitte der Welle von links und unten. weite: Reichweite in Pixeln
const FARBE = `
  uniform float druck, x, y, weite;

  vec3 farbe(float s) {
    vec3 rose = vec3(.86, .36, .66), violett = vec3(.60, .38, .96), blau = vec3(.34, .50, 1.), eis = vec3(.62, .82, 1.);
    return s < .4 ? mix(rose, violett, clamp(s / .4, 0., 1.))
      : s < .75 ? mix(violett, blau, (s - .4) / .35)
      : mix(blau, eis, clamp((s - .75) / .6, 0., 1.));
  }

  float weg(vec2 q) { return length(vec2(q.x - x, (q.y - y) * 1.28)) / weite; }

  float welle(float e) {
    float front = 1.12 * (1. - pow(1. - clamp(druck / .42, 0., 1.), 2.2));
    float d = (e - front) / (e > front ? .31 : .24);
    return (.86 * exp(-d * d) + .34 * smoothstep(front, front - .5, e))
      * (1. - smoothstep(.62, 1.14, e)) * smoothstep(0., .05, druck) * (1. - smoothstep(.34, .68, druck));
  }

  float punkt(vec2 p, vec2 platz) {
    vec2 m = platz * RASTER;
    float staerke = min(1., welle(weg(m)));
    return zacken(p - m, 4.6 * pow(staerke, .8), .35) * min(1., staerke * 2.2);
  }

  void main() {
    vec2 p = v * g;
    float sterne = max(punkt(p, floor(p / RASTER) + .5), punkt(p, floor(p / RASTER + .5)));
    float e = weg(p), ton = druck * 1.45 + .12 * e;
    sterne *= 1. - .5 * (smoothstep(y - 45., y - 39., p.y) - smoothstep(y - 27., y - 21., p.y)) * (1. - smoothstep(.45, .6, e)); // die Beschriftung
    float schein = .40 * exp(-e * e * 3.2) * smoothstep(0., .08, druck) * (1. - smoothstep(.30, .70, druck));
    gl_FragColor = vec4(farbe(ton) * sterne + farbe(min(.8, ton + .12)) * schein * (1. - sterne), sterne + schein * .8 * (1. - sterne));
  }`;

class Leistenlicht extends Leuchte {
  get farbe() {
    return FARBE;
  }

  connectedCallback() {
    super.connectedCallback();
    this.parentElement.addEventListener('click', ({ target }) => {
      const symbol = target.closest('a')?.querySelector('svg');
      if (symbol) setTimeout(() => this.leuchte(symbol), WARTET_MS);
    }, { signal: this.ende.signal });
  }

  leuchte(symbol) {
    if (!this.isConnected) return;
    const [hier, dort] = [this, symbol].map((element) => element.getBoundingClientRect());
    this.welle = { ab: performance.now(), x: dort.left + dort.width / 2 - hier.left, y: hier.bottom - dort.top - dort.height / 2, weite: WEITE };
    this.frische();
  }

  werte(ruhig) {
    const druck = (performance.now() - this.welle?.ab) / 1000;
    if (ruhig || !(druck < SEKUNDEN)) return undefined;
    const { x, y, weite } = this.welle;
    return { weiter: true, druck, x, y, weite };
  }
}

customElements.define('leisten-licht', Leistenlicht);
