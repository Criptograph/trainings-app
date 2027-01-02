// Das Licht im Countdown und bei „Zeit um“ (Konzept, Kapitel 4.1, 8.2 und 9.4). Es liegt hinter Uhr und Knöpfen auf fast schwarzem Grund.
// <zeit-licht> zeigt, was in seinen Angaben steht:
//   art:   vorlauf, atem, echo, umlauf, herz, strahlen oder rand. Ohne Angabe leuchtet nichts.
//   ab:    Uhrzeit in Millisekunden, seit der es leuchtet. Beim Countdown sind das 5 Sekunden vor dem Start.
//   mitte: Mitte der Uhr. kopf: Mitte der Überschrift. beides von oben in Pixeln
//   feld:  Ober- und Unterkante der Zahlen, von oben in Pixeln. Dort leuchtet es nur schwach, damit alles lesbar bleibt.
import { Leuchte } from './leuchte.js';

const ARTEN = { rand: 0, herz: 1, echo: 2, atem: 4, umlauf: 5, strahlen: 6, vorlauf: 8 };
const WEIT_WEG = '9999 9999'; // Ohne Feld leuchtet es überall.
const VORLAUF_ENDE = 6.2; // Sekunden: fünf für den Countdown, danach springt das Licht nach außen.

// Höchstens dreimal pro Sekunde wird es hell, schnelleres Blinken kann Anfälle auslösen. Ein Schlag dauert 1,6 Sekunden.
// Die ersten drei Schläge sind kräftig, danach geht es schwächer weiter.
// t: Sekunden. still: 1 ohne Bewegung. art: siehe ARTEN. mitte, kopf, feld: Höhen vom unteren Rand aus
const FARBE = `
  uniform float t, still, art, mitte, kopf;
  uniform vec2 feld;
  const float SCHLAG = 1.6;

  // Von Rot über Karmin zu Violett, im Countdown von Rosa über Violett zu Blau. So sind beide nie zu verwechseln.
  vec3 farbe(float s) {
    bool um = art < 7.5;
    s = clamp(s, 0., 1.);
    vec3 a = um ? vec3(.80, .10, .13) : vec3(.76, .27, .56);
    vec3 b = um ? vec3(.84, .20, .38) : vec3(.52, .30, .90);
    vec3 c = um ? vec3(.56, .28, .92) : vec3(.28, .46, .92);
    return s < .5 ? mix(a, b, s * 2.) : mix(b, c, s * 2. - 1.);
  }

  float halb() { return min(g.x, g.y * .62) * .5; } // halbe Breite des iPhones, auf dem MacBook nicht breiter als hoch

  float puls(float x) { float p = fract(x); return smoothstep(0., .26, p) * (1. - smoothstep(.30, .96, p)); }
  float stoss(float x, float a, float b) { return smoothstep(a, a + .09, x) * (1. - smoothstep(a + .09, b, x)); }

  // Abstand zum Rand des Bildschirms, mit runden Ecken
  float rand(vec2 p) {
    vec2 q = abs(p - g * .5) - (g * .5 - 38.);
    return -(length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 38.);
  }

  // Countdown: Jede Sekunde zieht ein Ring zur Zahl, dort wird es immer heller. Ab 5 springt das Licht nach außen.
  vec2 lade(vec2 p, float d) {
    float n = clamp(floor(t), 0., 4.), x = still > .5 ? .62 : fract(t), q = (n + 1.) / 5.;
    if (t >= 5.) {
      float z = t - 5., r = .1 + 2.9 * (1. - pow(1. - clamp(z / 1.15, 0., 1.), 2.)), k = (d - r) / (d > r ? .16 : .55), a = 1. - smoothstep(.4, 1.15, z);
      return vec2(clamp(exp(-k * k) * a * 1.15, 0., 1.), clamp(exp(-k * k) * .55 + exp(-d * d * 1.2) * .35, 0., 1.) * a);
    }
    float r = mix(2.25, .5, 1. - pow(1. - min(1., x / .66), 2.)), k = (d - r) / (d > r ? .30 : .12);
    float ring = exp(-k * k) * smoothstep(0., .12, x) * (1. - smoothstep(.6, .92, x)) * (.55 + .45 * q);
    float an = .62 + .38 * smoothstep(.45, .7, x) * (1. - smoothstep(.7, 1., x)) + .38 * (1. - smoothstep(0., .35, x)) * step(.5, n);
    float kern = exp(-d * d * (3. - 2.3 * q)) * (.2 + .72 * q) * min(1., an);
    return vec2(clamp(ring + kern * 1.1 - .06, 0., 1.), clamp(ring * .5 + kern * .9, 0., 1.) + exp(-rand(p) / 22.) * (.12 + .2 * q));
  }

  // x: Stärke der Sterne, y: Schein
  vec2 kraft(vec2 p) {
    float x = fract(t / SCHLAG), stark = floor(t / SCHLAG) < 3. ? 1. : .62, e = rand(p) / halb(), d = length(p - vec2(g.x * .5, mitte)) / halb();
    if (art > 7.5) return lade(p, d);

    if (art < .5 || still > .5) { // Rand: Das Licht kommt von außen. So sieht ohne Bewegung auch jede andere Art aus.
      float a = mix(puls(t / SCHLAG) * stark, .62, still), w = .10 + .95 * a + .07 * sin(p.y * .017 + t * 1.3) + .05 * sin(p.x * .03 - t);
      return vec2(clamp((w - e) * 1.35, 0., 1.) * (.25 + .75 * a), exp(-rand(p) / (16. + 92. * a)) * (.42 + .58 * a) + .20 * a);
    }
    if (art < 1.5) { // Herzschlag: zwei Stöße, dann Pause
      float a = (stoss(x, 0., .26) * .8 + stoss(x, .24, .86)) * stark, q = .35 + 1.65 * a;
      return vec2(clamp((q - d) * .95, 0., 1.) * a, (exp(-d * d * (1.7 - 1.2 * a)) * .95 + .12) * a + exp(-rand(p) / 26.) * .45);
    }
    if (art < 2.5) { // Echo: Ringe laufen von der Zahl nach außen
      float s = 0.;
      for (int i = 0; i < 3; i++) {
        float a = t / SCHLAG - float(i);
        if (a > 0.) {
          float r = (x + float(i)) * .86, k = (d - r) / (d > r ? .10 : .27);
          s += exp(-k * k) * smoothstep(2.7, .5, r) * (floor(a) < 3. ? 1. : .7);
        }
      }
      return vec2(clamp(s, 0., 1.), clamp(s * .55, 0., 1.) + exp(-rand(p) / 24.) * .34);
    }
    if (art < 4.5) { // Atem: ruhig auf und ab, überall zugleich
      float a = (.5 - .5 * cos(t * 1.96)) * (t < 9.6 ? 1. : .7), k = zufall(floor(p / RASTER * 2. + .5));
      return vec2(clamp(a * 1.35 - k * .55, 0., 1.) * .9, .13 + .42 * a + exp(-rand(p) / 40.) * .3 * a);
    }
    if (art > 5.5) { // Strahlen: schießen hinter der Zahl hervor
      vec2 q = p - vec2(g.x * .5, mitte);
      float a = puls(t / SCHLAG) * stark, w = atan(q.y, q.x), s = pow(.5 + .5 * cos(w * 12. + t * .55), 2.4), f = .16 + .95 * a - length(q) / max(g.x, g.y);
      return vec2(clamp(f * 2.2, 0., 1.) * s * (.4 + .6 * a), clamp(smoothstep(-.1, .5, f) * (.10 + .62 * s) * (.25 + .75 * a), 0., 1.) + exp(-rand(p) / 24.) * .34);
    }
    // Umlauf: Zwei Lichter jagen sich am Rand
    vec2 q = p - g * .5;
    float l = fract((atan(q.x / g.x, q.y / g.y) / 6.2832 + .5) * 2. - t / SCHLAG), k = pow(l, 2.2) * (1. - smoothstep(.86, 1., l)) * 1.15;
    return vec2(clamp(k * 1.3 - e * 1.75, 0., 1.) * mix(stark, 1., .35), (exp(-rand(p) / (14. + 70. * k)) * (.16 + .84 * k) + .05) * mix(stark, 1., .35));
  }

  float ton(vec2 p) {
    float d = length(p - vec2(g.x * .5, mitte)) / (halb() * 2.), e = rand(p) / (halb() * 1.24);
    if (art > 7.5) {
      float n = clamp(t, 0., 4.99);
      return t >= 5. ? .15 + d / 1.5 : 1. - .2 * (floor(n) + smoothstep(0., .25, fract(n))) + .12 * d;
    }
    if (art < .5 || still > .5) return e + .16 * sin(t * .8 + p.y * .006);
    if (art < 2.5) return d / 1.15;
    if (art < 4.5) return .30 + .34 * sin(p.y * .005 + t * .5);
    if (art > 5.5) return length(p - vec2(g.x * .5, mitte)) / (max(g.x, g.y) * .85);
    return e + .25 * sin(t * .8 + p.y * .006);
  }

  float punkt(vec2 p, vec2 m) {
    float s = kraft(m).x;
    return zacken(p - m, 4.7 * pow(s, .8), .4) * min(1., s * 2.);
  }

  void main() {
    vec2 p = v * g;
    // Hinter Schrift leuchtet es schwächer.
    vec2 z = (p - vec2(g.x * .5, mitte - 6.)) / vec2(min(g.x * .47, 220.), 124.);
    float ko = (kopf - p.y) / 26., frei = (1. - .88 * exp(-dot(z, z) * dot(z, z))) * (1. - .8 * exp(-ko * ko));
    frei *= 1. - .86 * smoothstep(feld.x - 24., feld.x + 6., p.y) * (1. - smoothstep(feld.y - 4., feld.y + 34., p.y));

    float s = max(punkt(p, (floor(p / RASTER) + .5) * RASTER), punkt(p, floor(p / RASTER + .5) * RASTER)) * frei;
    float schein = clamp(kraft(p).y, 0., 1.) * mix(1., frei, .72), f = ton(p);
    gl_FragColor = vec4(farbe(f) * schein * (1. - s) + mix(farbe(f + .25), vec3(1.), .22) * s, clamp(schein * .92 * (1. - s) + s, 0., 1.));
  }`;

class Zeitlicht extends Leuchte {
  static observedAttributes = ['art', 'ab', 'mitte', 'kopf', 'feld'];

  get farbe() {
    return FARBE;
  }

  attributeChangedCallback() {
    this.frische();
  }

  // Ohne Grafikkarte oder ohne Grafikspeicher leuchtet der Bildschirm rot wie früher, siehe animationen.css.
  fehlt() {
    document.documentElement.dataset.lichtFehlt = '';
  }

  geht() {
    delete document.documentElement.dataset.lichtFehlt;
  }

  werte(ruhig) {
    const art = ARTEN[this.getAttribute('art')];
    const t = (Date.now() - Number(this.getAttribute('ab'))) / 1000;
    const vorlauf = art === ARTEN.vorlauf;
    if (art === undefined || (vorlauf && t >= (ruhig ? 5 : VORLAUF_ENDE))) return undefined;
    const vonUnten = (hoehe) => this.clientHeight - hoehe;
    const zahl = (name) => Number(this.getAttribute(name)) || 0;
    const [oben, unten] = (this.getAttribute('feld') ?? WEIT_WEG).split(' ').map(Number);
    return {
      weiter: !ruhig || vorlauf, // Ohne Bewegung ändert sich im Countdown nur jede Sekunde die Helligkeit.
      t: ruhig ? (vorlauf ? Math.floor(t) : 0) : Math.max(t, -60) % 3600, still: Number(ruhig), art,
      mitte: vonUnten(zahl('mitte')), kopf: vonUnten(zahl('kopf')), feld: [vonUnten(unten), vonUnten(oben)],
    };
  }
}

customElements.define('zeit-licht', Zeitlicht);
