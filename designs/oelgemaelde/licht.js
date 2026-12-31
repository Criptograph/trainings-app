// Licht aus kleinen Sternen: Die Farbe wandert von Rosé über Violett zu Eisblau, bei einer Superwoche ist sie golden.
// Beim Öffnen steigt es hinter dem Startknopf bis zur Mitte des Bildschirms auf. Nach 2,5 Sekunden ist es still.
// Beim Drücken läuft eine Welle vom Knopf bis zur Mitte des Nachbarn. Nach 0,7 Sekunden ist sie vorbei.
import { baueMaler } from './webgl.js';

export const AUFSTIEG_SEKUNDEN = 2.65;
export const WELLE_SEKUNDEN = 0.7;
export const AUS = 99; // Zeit, zu der nichts leuchtet

// Alle Längen in Einheiten, Höhen vom unteren Rand aus. breite, hoehe: die Fläche
// auf: Sekunden seit dem Öffnen. knopf: Oberkante des Startknopfs, text: Oberkante der Zeilen darüber, ziel: so hoch steigt das Licht
// druck: Sekunden seit dem Drücken. x, y, weite: Mitte und Reichweite der Welle
const FARBE = `
  uniform float breite, hoehe, auf, knopf, text, ziel, druck, x, y, weite, gold;
  const float RASTER = 9.6;

  vec3 farbe(float s) {
    if (gold > 0.) return mix(vec3(.93, .62, .16), vec3(1., .88, .52), clamp(s, 0., 1.));
    vec3 rose = vec3(.86, .36, .66), violett = vec3(.60, .38, .96), blau = vec3(.34, .50, 1.), eis = vec3(.62, .82, 1.);
    return s < .4 ? mix(rose, violett, clamp(s / .4, 0., 1.))
      : s < .75 ? mix(violett, blau, (s - .4) / .35)
      : mix(blau, eis, clamp((s - .75) / .6, 0., 1.));
  }

  // Zwei Hügel, die langsam wandern
  float huegel(float q) {
    float a = (q - .297 * breite - 16. * sin(auf * 1.7)) / (.195 * breite), b = (q - .723 * breite + 18. * sin(auf * 1.4 + .6)) / (.164 * breite);
    return mix(knopf, ziel, .52) + (ziel - knopf) * (.56 * exp(-a * a) + .42 * exp(-b * b));
  }

  float weg(vec2 q) { return length(vec2(q.x - x, (q.y - y) * 1.28)) / weite; }

  float welle(float e) {
    float front = 1.12 * (1. - pow(1. - clamp(druck / .42, 0., 1.), 2.2));
    float d = (e - front) / (e > front ? .31 : .24);
    return (.86 * exp(-d * d) + .34 * smoothstep(front, front - .5, e))
      * (1. - smoothstep(.62, 1.14, e)) * smoothstep(0., .05, druck) * (1. - smoothstep(.34, .68, druck));
  }

  // Vierzackiger Stern, staerke von 0 bis 1
  float stern(vec2 e, float staerke) {
    float r = 4.6 * pow(staerke, .8);
    if (r < .35) return 0.;
    e = abs(e);
    float form = pow(pow(e.x + .01, .72) + pow(e.y + .01, .72), 1. / .72);
    return smoothstep(r + .35, r - .35, form) * min(1., staerke * 2.2);
  }

  float punkt(vec2 p, vec2 platz, float steigt, float faellt) {
    vec2 m = platz * RASTER;
    float s = 0.;
    if (auf < 3.) {
      s = clamp((huegel(m.x) * steigt - m.y) / (ziel * .52), 0., 1.) * smoothstep(-10., 150., m.y);
      s *= 1. - smoothstep(0., 1., faellt * 1.5 - (1. - m.y / ziel) * .5);
    }
    if (druck < 1.) s = max(s, min(1., welle(weg(m))));
    return stern(p - m, s);
  }

  void main() {
    vec2 p = vec2(v.x * breite, (1. - v.y) * hoehe);
    float a = clamp((auf - .12) / .5, 0., 1.);
    float steigt = 1. - pow(1. - a, 3.) * cos(a * 3.6), faellt = clamp((auf - .85) / .8, 0., 1.);
    float sterne = max(punkt(p, floor(p / RASTER) + .5, steigt, faellt), punkt(p, floor(p / RASTER + .5), steigt, faellt));
    float ton = 0., schein = 0.;

    if (auf < 3.) {
      ton = min(.9, (auf - .28) / 1.05 + (1. - p.y / ziel) * .34 - .12);
      // Hinter Schrift ist das Licht schwächer, damit sie lesbar bleibt.
      float ruhig = 1. - .66 * (smoothstep(knopf - 4., knopf + 13., p.y) - smoothstep(text, text + 34., p.y)) - .66 * (1. - smoothstep(knopf - 78., knopf - 34., p.y));
      sterne *= .95 * ruhig;
      float da = smoothstep(.15, .6, auf) * (1. - smoothstep(1.15, 2.5, auf)), wandert = smoothstep(.7, 2.4, auf), z = ziel / 300., b = breite / 390.;
      vec2 g = (p - vec2(mix(110., 250., wandert) * b, knopf + 10.)) / vec2(150. * b, mix(125., 165., wandert) * z);
      vec2 h = (p - vec2(mix(290., 345., wandert) * b, knopf - 10.)) / vec2(130. * b, mix(108., 140., wandert) * z);
      schein = (exp(-dot(g, g)) * .42 + exp(-dot(h, h)) * .36) * da * (.55 + .45 * ruhig) * (1. - smoothstep(hoehe - 120., hoehe - 4., p.y));
    }

    if (druck < 1.) {
      float e = weg(p), w = welle(e), eigen = druck * 1.45 + .12 * e, anteil = w / (w + schein + .02);
      ton = auf < 3. ? mix(ton, eigen, anteil) : eigen;
      sterne *= 1. - .50 * anteil * (smoothstep(y - 26., y - 20., p.y) - smoothstep(y - 8., y - 2., p.y)); // die Beschriftung unter dem Symbol
      schein = max(schein, .40 * exp(-e * e * 3.2) * smoothstep(0., .08, druck) * (1. - smoothstep(.30, .70, druck)));
    }

    vec3 f = farbe(ton) * sterne + farbe(min(.8, ton + .12)) * schein * (1. - sterne);
    gl_FragColor = vec4(f, sterne + schein * .8 * (1. - sterne));
  }`;

export function baueLicht(flaeche) {
  const gl = flaeche.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  return gl ? baueMaler(gl, FARBE) : undefined;
}
