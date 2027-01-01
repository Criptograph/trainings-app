// Das Feuerwerk nach einem Block (Konzept, Kapitel 9.5). <block-feuerwerk block="1"> beginnt von selbst.
// Ist es vorbei, meldet es „feuerwerk-fertig“ und glimmt am unteren Rand weiter. ueberspringe() springt gleich dorthin.
import { Leuchte } from './leuchte.js';

// Je Block vier Farben: Wald, Nacht, Sonnenuntergang und beim letzten alle zusammen. Gold und reines Rot fehlen mit Absicht.
const FARBEN = {
  1: ['#1FDB86', '#0FC3D2', '#86EE8E', '#3A9DFF'],
  2: ['#4A95FF', '#8A55FF', '#C08CFF', '#3A56FF'],
  3: ['#FF4A84', '#FF7433', '#A348FF', '#FF9A70'],
  4: ['#1FDB86', '#4A95FF', '#A348FF', '#FF4A84'],
};
const alsAnteile = (farbe) => [1, 3, 5].map((ab) => parseInt(farbe.slice(ab, ab + 2), 16) / 255);

// Wo die Raketen aufgehen, von links und von unten, und wie groß sie werden, alles als Anteil der Fläche
const KUGELN = [
  [0.5, 0.77, 0.5], [0.22, 0.84, 0.36], [0.79, 0.69, 0.38], [0.2, 0.27, 0.32], [0.82, 0.3, 0.34], [0.34, 0.68, 0.4], [0.72, 0.86, 0.36], [0.5, 0.2, 0.34],
];
const SCHLUSS = [[0.5, 0.78, 0.62], [0.18, 0.64, 0.36], [0.84, 0.88, 0.36], [0.24, 0.24, 0.3]];
const WIE_VIELE = { 1: [3, 1], 2: [5, 2], 3: [6, 3], 4: [8, 4] };
const PLAETZE = 12;

// Mit jedem Block steigen mehr Raketen auf. Eine negative Größe heißt: Sie öffnet sich zu zwei Turnringen.
// Antwort: { raketen: [x, y, Sekunde, Größe] hintereinander, schluss: Sekunde, in der die letzten aufgehen }
function plane(block) {
  const [kugeln, letzte] = WIE_VIELE[block];
  const raketen = KUGELN.slice(0, kugeln).map(([x, y, groesse], stelle) => [x, y, 0.75 + stelle * 0.58, groesse]);
  const schluss = raketen.at(-1)[2] + 1.05;
  SCHLUSS.slice(0, letzte).forEach(([x, y, groesse], stelle) => raketen.push([x, y, schluss, stelle === 0 ? -groesse : groesse]));
  const werte = new Float32Array(PLAETZE * 4);
  raketen.forEach((rakete, stelle) => werte.set(rakete, stelle * 4));
  return { raketen: werte, schluss };
}

// t: Sekunden. ende: wann die letzten Raketen aufgehen. f0 bis f3: Farben. b: Raketen, siehe plane()
const FARBE = `
  uniform float t, ende;
  uniform vec3 f0, f1, f2, f3;
  uniform vec4 b[${PLAETZE}];

  vec3 farbe(float i) {
    i = mod(i + .5, 4.);
    return i < 1. ? f0 : i < 2. ? f1 : i < 3. ? f2 : f3;
  }

  float stern(vec2 e, float r) { return zacken(e, r, .6); }

  // Kranz aus n Sternen mit Radius r, dahinter Schweife. x: Sterne, y: Schweife
  vec2 kranz(vec2 q, float n, float r, float dreh, float gross, float schweif, float saat, float streu) {
    float w = (atan(q.y, q.x) / 6.28318 + .5) * n + dreh, id = floor(w), z = zufall(vec2(mod(id, n) + 1., saat));
    float a = ((id + .5 + (z - .5) * .35 - dreh) / n - .5) * 6.28318;
    vec2 v = vec2(cos(a), sin(a));
    float weit = r * (1. - streu * zufall(vec2(saat, mod(id, n) + 4.))), l = dot(q, v) - weit, d = dot(q, vec2(-v.y, v.x));
    return vec2(stern(q - v * weit, gross * (.75 + .5 * z)),
      l < 0. ? exp(-d * d / 2.6) * smoothstep(-schweif, 0., l) * smoothstep(0., schweif * .25, dot(q, v)) : 0.);
  }

  void main() {
    vec2 p = v * g, ra = (floor(p / RASTER) + .5) * RASTER, rb = floor(p / RASTER + .5) * RASTER, ms = length(p - ra) < length(p - rb) ? ra : rb;
    vec3 c = vec3(0.), schein = vec3(0.), rf = f0;
    float raster = 0., breit = min(g.x, g.y * .62);

    for (int i = 0; i < ${PLAETZE}; i++) {
      vec4 B = b[i];
      if (abs(B.w) < .01) continue;
      bool ringe = B.w < 0.;
      float u = t - B.z, k = float(i);
      if (u < -.75 || u > 3.) continue;
      vec2 m = B.xy * g;
      float S = abs(B.w) * breit;

      if (u < 0.) { // steigt auf
        float q = 1. + u / .75, y = mix(-10., m.y, 1. - pow(1. - q, 2.)), x = m.x + (1. - q) * 26. * sin(k * 2.3 + 1.);
        vec2 e = p - vec2(x, y);
        c += mix(farbe(k), vec3(1.), .6) * stern(e, 5. * (1. - .5 * q));
        if (e.y < 0.) c += farbe(k) * exp(-e.x * e.x / 4.) * smoothstep(-90. * (1. - q) - 16., 0., e.y) * (.45 + .55 * zufall(floor(p / 2.4) + floor(t * 24.))) * .8;
        continue;
      }

      // geht auf, sinkt und verglüht
      float E = 1. - exp(-3.4 * u), leb = 1. - smoothstep(1.2, 2.7, u), funkeln = u > .7 ? .62 + .38 * sin(u * 17. + zufall(floor(p / 16.)) * 6.28) : 1.;
      vec2 q = p - m + vec2(0., (ringe ? 9. : 24.) * u * u);
      float l = length(q);
      schein += farbe(k) * (exp(-l * l / (S * S * .55)) * exp(-3.2 * u) * .66 + exp(-l * l / (S * S * 2.2)) * exp(-1.3 * u) * .24);
      float wl = S * (.25 + 2.5 * (1. - exp(-1.3 * u))), dw = (length(ms - m) - wl) / (length(ms - m) > wl ? 16. : 58.), wr = exp(-dw * dw) * exp(-1.9 * u) * .78;
      if (wr > raster) { raster = wr; rf = mix(farbe(k), farbe(k + 1.), .4); }
      if (l > S * 2.4 + 10.) continue;

      if (ringe) {
        for (int j = 0; j < 2; j++) {
          vec2 o = q - vec2((j == 0 ? -1. : 1.) * S * .5 * E, -S * .16 * E);
          vec2 a = kranz(o, 26., S * .42 * E, 0., 6.6 * leb, S * .16 * exp(-2. * u), k + float(j), 0.);
          vec3 f = farbe(k + (j == 0 ? 0. : 2.));
          c += (mix(f, vec3(1.), .16) * a.x * funkeln * 1.25 + f * a.y * .7) * leb;
          float oy = o.y - S * .42 * E; // das Band
          if (oy > 0. && oy < S * .72 * E) c += mix(f, vec3(1.), .2) * stern(vec2(o.x, mod(oy, 11.) - 5.5), 3.6 * leb) * leb * .9;
        }
      } else {
        float schweif = S * .52 * exp(-1.25 * u), hell = .10 + .5 * exp(-3. * u);
        vec2 a = kranz(q, 24., S * E, k * .37, 6.6 * leb, schweif, k + 1., .16);
        vec2 d = kranz(q, 17., S * .68 * E, k * .61 + .5, 5.8 * leb, schweif * .8, k + 5., .14);
        vec2 h = kranz(q, 10., S * .36 * E, k * .2, 5. * leb, schweif * .5, k + 9., .1);
        vec3 x = farbe(k), y = farbe(k + 1.), z = farbe(k + 2.);
        c += ((mix(x, vec3(1.), hell) * a.x + mix(y, vec3(1.), hell) * d.x + mix(z, vec3(1.), hell) * h.x) * funkeln * 1.3
          + x * a.y * .95 + y * d.y * .85 + z * h.y * .6) * leb;
      }
    }

    // Was bleibt: ein ruhiger Schein von unten
    float nach = smoothstep(0., 1.8, t - ende), y = p.y / g.y, z = zufall(floor(ms / RASTER * 2. + .5));
    float glimmen = nach * (1. - smoothstep(.0, .34, y + .10 * sin(p.x * .02 + 1.))) * (.35 + .65 * pow(.5 + .5 * sin(t * .9 + z * 6.28), 2.));
    schein += mix(mix(f0, f1, smoothstep(0., .5, v.x)), f2, smoothstep(.5, 1., v.x)) * nach * exp(-y * 6.) * .42;
    glimmen = max(glimmen, nach * step(.955, z) * smoothstep(.55, .75, y) * (.25 + .6 * pow(.5 + .5 * sin(t * (.5 + z) + z * 90.), 3.)));
    if (glimmen * .8 > raster) { raster = glimmen * .8; rf = farbe(floor(z * 97.)); }

    // Hinter der Schrift leuchtet es schwächer.
    float st = stern(p - ms, 4.7 * pow(raster, .8)) * min(1., raster * 2.);
    vec2 s = (p - vec2(g.x * .5, g.y * .475)) / vec2(breit * .46, g.y * .13);
    float frei = 1. - .72 * exp(-dot(s, s) * dot(s, s));
    c = (c + mix(rf, vec3(1.), .15) * st * .8) * frei + schein * mix(1., frei, .4);
    float hoch = max(c.r, max(c.g, c.b));
    c *= (1. - exp(-hoch * 1.7)) / max(hoch, .001);
    gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0., 1.));
  }`;

const FERTIG_NACH = 0.8; // Sekunden nach den letzten Raketen
const STANDBILD = 0.55; // Ohne Bewegung ist dieser Augenblick zu sehen.

class Feuerwerk extends Leuchte {
  get farbe() {
    return FARBE;
  }

  connectedCallback() {
    const block = Math.min(4, Math.max(1, Number(this.getAttribute('block')) || 1));
    this.plan = plane(block);
    this.farben = Object.fromEntries(FARBEN[block].map((farbe, stelle) => [`f${stelle}`, alsAnteile(farbe)]));
    super.connectedCallback();
  }

  fehlt() {
    this.melde();
  }

  melde() {
    if (this.gemeldet) return;
    this.gemeldet = true;
    this.dispatchEvent(new CustomEvent('feuerwerk-fertig', { bubbles: true }));
  }

  ueberspringe() {
    this.ab = Math.min(this.ab ?? Infinity, performance.now() - (this.plan.schluss + FERTIG_NACH) * 1000);
  }

  werte(ruhig) {
    this.ab ??= performance.now();
    const { raketen, schluss } = this.plan;
    const t = ruhig ? schluss + STANDBILD : (performance.now() - this.ab) / 1000;
    if (ruhig || t > schluss + FERTIG_NACH) this.melde();
    return { weiter: !ruhig, t: t % 3600, ende: schluss, b: raketen, ...this.farben };
  }
}

customElements.define('block-feuerwerk', Feuerwerk);
