// Malt das Gemälde: Aus einem einzigen Bild, seiner Nachtfassung und einer Karte der 44 Schritte entsteht jeder Stand.
// Davor bewegen sich Feuer, Mond und der Mann an der Stange.
import { baueMaler } from './webgl.js';
import { feuerhoehe, klemme, MASS, rafft, weich } from './ablauf.js';
import { MANN, WINDLICHTER } from './orte.js';

const FEUER = [165.5, 602.4]; // Mitte des Steinkreises in Einheiten

// v: Ort auf der Fläche von 0 bis 1, y nach unten. Gerechnet wird in Einheiten.
const FARBE = `
  uniform float breite, hoehe, oben, raffung, nah, nahX, nahY, stufe, alt, neu, glanz, zeit, pinsel, dunkel, glut, flackern, mondX, mondY, mondDa, bildNr, mannDa;
  uniform vec3 grund;
  uniform sampler2D tag, nacht, schritte, striche, flamme, mond, mann;
  const vec2 GROESSE = vec2(390., 693.34);

  float schritt(vec2 wo) { return texture2D(schritte, wo).r * 45.; }

  void main() {
    vec2 p = vec2(v.x * breite - (breite - 390.) * .5, v.y * hoehe);
    p = (p - vec2(nahX, nahY)) / nah + vec2(nahX, nahY);
    p.y -= oben;
    vec2 eng = p; // hier sind die Berge zusammengerückt, siehe rafft() in ablauf.js
    for (int i = 0; i < 8; i++) p.y = eng.y + raffung * smoothstep(120., 372., p.y);
    if (p.y > GROESSE.y) { gl_FragColor = vec4(grund, 1.); return; }

    // Über dem Gemälde geht der Himmel gespiegelt weiter.
    vec2 d = p / GROESSE;
    float drueber = max(0., -d.y);
    if (d.y < 0.) d.y = -d.y * .7;

    // Jeder Teil ist Nacht, bis seine Einheit geschafft ist.
    vec4 karte = texture2D(schritte, d);
    vec3 kalt = texture2D(nacht, d).rgb;
    vec3 f = mix(kalt, texture2D(tag, d).rgb, clamp(stufe - karte.r * 45., 0., 1.));

    // Feuerschein auf dem Schnee, stärker mit jeder Woche im Streak
    vec2 e = (p - vec2(165.5, 590.)) / vec2(155., 74.);
    f *= mix(vec3(1.), vec3(1.) + (glut - 1.) * vec3(.44, .31, .15), exp(-dot(e, e)) * clamp(stufe, 0., 1.));

    // Das neue Stück leuchtet auf, alles andere tritt zurück.
    if (glanz > 0.) {
      vec2 u = vec2(3., 0.) / GROESSE, w = vec2(0., 3.) / GROESSE;
      float kante = abs(schritt(d + u) - schritt(d - u)) + abs(schritt(d + w) - schritt(d - w));
      float s = 0.;
      for (int i = 0; i < 9; i++) {
        float j = float(i);
        vec2 daneben9 = i == 0 ? vec2(0.) : vec2(cos(j * .785), sin(j * .785)) * (mod(j, 2.) < .5 ? 3. : 6.);
        float q = schritt(d + daneben9 / GROESSE);
        s += (clamp(neu - q, 0., 1.) - clamp(alt - q, 0., 1.)) / 9.;
      }
      s *= (1. - smoothstep(.22, .6, kante)) * step(s, .93);
      f += s * glanz * (1. - f) * (vec3(.13, .11, .08) + f * .30);
      f *= 1. - .30 * glanz * (1. - s);
    }

    // Flammen. Der Kessel steht davor, sobald er da ist.
    if (glut > 0. && stufe > 1.) {
      vec2 g = (p - vec2(165.5, 602.4)) / vec2(mix(1., glut, .42), glut);
      float hoch = clamp(-g.y / 50., 0., 1.);
      g += vec2(sin(p.y * .17 + zeit * 7.5) * 2.2 + sin(p.y * .31 + zeit * 12.) * .9, sin(zeit * 9. + p.x * .2) * 1.4) * hoch * flackern;
      g = (g / .26915 + vec2(160., 318.)) / vec2(320., 340.);
      if (g.x > .003 && g.x < .997 && g.y > .003 && g.y < .997) {
        float deckt = texture2D(flamme, vec2(g.x * .5 + .5, g.y)).r * (1. - karte.b * step(3., stufe)) * clamp(stufe - 1., 0., 1.);
        f = mix(f, texture2D(flamme, vec2(g.x * .5, g.y)).rgb, deckt);
      }
      f += vec3(1., .42, .10) * exp(-dot(e * 1.7, e * 1.7)) * max(0., glut - 1.) * .10;
    }

    // Der Mond steht hinter den Bergen, deshalb nur dort, wo Himmel ist.
    if (mondDa > 0.) {
      vec2 g = (eng - vec2(mondX, mondY)) / 183.02 + .5;
      if (g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1.) f += texture2D(mond, g).rgb * mondDa * karte.g;
    }

    // Der Mann an der Stange, 7 Einzelbilder je Reihe
    vec2 m = (p - vec2(${(MANN.x * MASS).toFixed(3)}, ${(MANN.y * MASS).toFixed(3)})) / vec2(${(MANN.breite * MASS).toFixed(3)}, ${(MANN.hoehe * MASS).toFixed(3)});
    if (mannDa > 0. && m.x > 0. && m.x < 1. && m.y > 0. && m.y < 1.) {
      vec2 stelle = (clamp(m, .004, .996) + vec2(mod(bildNr, 7.), floor(bildNr / 7.))) / vec2(7., 2.);
      vec4 er = texture2D(mann, stelle);
      float hell = clamp(stufe / 3., 0., 1.);
      vec3 farbe = mix(vec3(dot(er.rgb, vec3(.3, .59, .11))), er.rgb, .45 + .55 * hell) * (.34 + .66 * hell);
      f = mix(f, farbe + f * (1. - er.a), mannDa);
    }

    // Beim Öffnen entsteht das Bild Strich für Strich aus der Nacht.
    if (pinsel < 1.) {
      float da = smoothstep(0., .13, pinsel * 1.15 - texture2D(striche, d).r);
      f = mix(mix(grund, kalt, .75 * dunkel), f, da) + vec3(.16, .19, .24) * da * (1. - da) * 1.2;
    }

    f = mix(f, grund, min(.75, drueber * 3.));
    if (breite > 391.) f = mix(grund, f, smoothstep(0., 34., min(p.x, 390. - p.x)) * smoothstep(0., 40., p.y));
    gl_FragColor = vec4(mix(f, grund, smoothstep(655., 693., p.y)), 1.);
  }`;

// bilder: { tag, nacht, schritte, striche, flamme, mond, mann }
// Antwort: Funktion, die eine Szene malt, siehe buehne.js
export function baueGemaelde(flaeche, bilder) {
  const gl = flaeche.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return baueEinfaches(flaeche, bilder);
  const male = baueMaler(gl, FARBE, bilder);
  return ({ breite, hoehe, oben, raffung, nah, nahX, nahY, stufe, alt, neu, glanz, zeit, pinsel, dunkel, streak, flackern, mondX, mondY, mondDa, zug, mannDa, grund }) => male({
    breite, hoehe, oben, raffung, nah, nahX, nahY, stufe, alt, neu, glanz, pinsel, dunkel, flackern, mondX, mondY, mondDa, mannDa,
    grund: grund.map((wert) => wert / 255),
    zeit: zeit % 60,
    glut: feuerhoehe(streak),
    bildNr: klemme(Math.round(zug * (MANN.bilder - 1)), 0, MANN.bilder - 1),
  });
}

// Ohne WebGL, zum Beispiel im Blockierungsmodus des iPhones: dasselbe Bild ohne Flackern, Mond und Pinselstriche
function baueEinfaches(flaeche, { tag, nacht, schritte, flamme, mann }) {
  const x = flaeche.getContext('2d', { alpha: false });
  const [b, h] = [schritte.naturalWidth, schritte.naturalHeight];
  const leinwand = (breite, hoehe) => Object.assign(document.createElement('canvas'), { width: breite, height: hoehe }).getContext('2d', { willReadFrequently: true });
  const m = leinwand(b, h);
  m.drawImage(schritte, 0, 0);
  const karte = m.getImageData(0, 0, b, h).data;

  // Im Bild der Flamme steht links die Farbe und rechts, wie stark sie deckt.
  const feuer = leinwand(640, 340);
  feuer.drawImage(flamme, 0, 0);
  const farbe = feuer.getImageData(0, 0, 320, 340);
  const deckung = feuer.getImageData(320, 0, 320, 340).data;
  for (let i = 0; i < deckung.length; i += 4) farbe.data[i + 3] = deckung[i];
  feuer.clearRect(0, 0, 640, 340);
  feuer.putImageData(farbe, 0, 0);

  return ({ breite, oben, raffung, nah, nahX, nahY, stufe, streak, grund }) => {
    const deckt = m.createImageData(b, h);
    for (let i = 0; i < karte.length; i += 4) deckt.data[i + 3] = 255 * klemme(stufe - (karte[i] * 45) / 255, 0, 1);
    m.globalCompositeOperation = 'source-over';
    m.putImageData(deckt, 0, 0);
    m.globalCompositeOperation = 'source-in';
    m.drawImage(tag, 0, 0, b, h);

    const einheit = flaeche.width / breite;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = `rgb(${grund.join(', ')})`;
    x.fillRect(0, 0, flaeche.width, flaeche.height);
    const e = einheit * nah;
    x.setTransform(e, 0, 0, e, einheit * (nahX * (1 - nah) + (breite - 390) / 2), einheit * ((oben - raffung - nahY) * nah + nahY));
    for (const bild of [nacht, m.canvas]) x.drawImage(bild, 0, 0, 390, (390 * h) / b);
    const glut = feuerhoehe(streak);
    if (glut > 0 && stufe > 1) x.drawImage(feuer.canvas, 0, 0, 320, 340, FEUER[0] - 43 * glut, FEUER[1] - 85.6 * glut, 86 * glut, 91.5 * glut);
    x.drawImage(mann, 0, 0, mann.naturalWidth / 7, mann.naturalHeight / 2, MANN.x * MASS, MANN.y * MASS, MANN.breite * MASS, MANN.hoehe * MASS);
    const unten = x.createLinearGradient(0, 655, 0, 693);
    unten.addColorStop(0, `rgba(${grund.join(', ')}, 0)`);
    unten.addColorStop(1, `rgb(${grund.join(', ')})`);
    x.fillStyle = unten;
    x.fillRect(0, 655, 390, 40);
  };
}

const kreis = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 2 * Math.PI); x.fill(); };

function schein(x, a, b, r, farben) {
  const verlauf = x.createRadialGradient(a, b, 0, a, b, r);
  farben.forEach((farbe, stelle) => verlauf.addColorStop(stelle / (farben.length - 1), farbe));
  x.fillStyle = verlauf;
  kreis(x, a, b, r);
}

function zeichneWindlicht(x, a, b, g) {
  schein(x, a, b + 1.5 * g, 17 * g, ['rgba(255, 150, 72, .55)', 'rgba(255, 128, 56, .16)', 'rgba(255, 120, 50, 0)']);
  x.fillStyle = 'rgba(20, 16, 18, .85)';
  x.fillRect(a - 2.3 * g, b - 6.6 * g, 4.6 * g, 1.1 * g);
  x.fillRect(a - 2.3 * g, b - 0.5 * g, 4.6 * g, 1.1 * g);
  x.fillStyle = 'rgba(255, 168, 96, .8)';
  x.fillRect(a - 1.9 * g, b - 5.6 * g, 3.8 * g, 5.1 * g);
  x.fillStyle = '#FFEBCB';
  x.beginPath();
  x.ellipse(a, b - 2.8 * g, 0.8 * g, 1.9 * g, 0, 0, 2 * Math.PI);
  x.fill();
}

// Alles Kleine vor dem Gemälde: Windlichter für Zusatz-Einheiten, Funken und die goldenen Lichter der Superwochen
// gold: Farbe der Superwoche als [Rot, Grün, Blau] von 0 bis 255
export function zeichneDavor(x, szene, gold) {
  const { breite, oben, raffung, nah, nahX, nahY, stufe, zusatz, streak, superwochen, zeit, flackern, eingeblendet } = szene;
  const rand = (breite - 390) / 2;
  const sx = (a) => (a - nahX) * nah + nahX + rand;
  const sy = (b) => (rafft(b, raffung) + oben - nahY) * nah + nahY;

  WINDLICHTER.forEach((licht, nummer) => {
    x.globalAlpha = klemme(zusatz - nummer, 0, 1) * eingeblendet;
    if (x.globalAlpha > 0) zeichneWindlicht(x, sx(licht.x * MASS), sy(licht.y * MASS), licht.groesse * nah);
  });

  if (stufe > 1 && flackern > 0 && streak >= 1) {
    for (let i = 0; i < 18; i++) {
      const u = (i * 0.618) % 1;
      const weg = ((zeit + u * 3) * (34 + ((i * 0.37) % 1) * 46) / 92) % 1;
      x.globalAlpha = (1 - weg) * flackern * eingeblendet;
      x.fillStyle = weg < 0.4 ? '#FFD08A' : '#F07A48';
      kreis(x, sx(FEUER[0] + (u - 0.5) * 17 + Math.sin(weg * 7 + i) * 8 * weg), sy(575 - weg * 105), (0.6 + ((i * 0.53) % 1) * 0.8) * (1 - 0.4 * weg) * nah);
    }
  }

  // Eine Superwoche ist ein goldenes Licht über dem Feuer.
  const farbe = (deckt) => `rgba(${gold.join(', ')}, ${deckt})`;
  for (let i = 0; i < Math.min(superwochen, 40); i++) {
    const u = i * 2.4;
    const hoch = 58 + ((i * 0.618) % 1) * 78;
    const a = sx(FEUER[0] + Math.sin(u) * (9 + hoch * 0.12) + (flackern > 0 ? Math.sin(zeit * 1.3 + u) * 2 : 0));
    const b = sy(598 - hoch - Math.max(0, feuerhoehe(streak) - 1) * 34);
    x.globalAlpha = weich(superwochen - i) * eingeblendet;
    schein(x, a, b, 9.7 * nah, [farbe(0.85), farbe(0.26), farbe(0.08), farbe(0)]);
    x.fillStyle = farbe(1);
    kreis(x, a, b, 1.7 * nah);
  }
  x.globalAlpha = 1;
}
