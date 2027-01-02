// Grundlage für alles Licht: eine Zeichenfläche, auf der die Grafikkarte jeden Punkt ausrechnet.
// Gemalt wird nur, solange etwas leuchtet. Der Platz auf der Grafikkarte wird beim Entfernen sofort wieder frei.
const ECKEN = `
  attribute vec2 ecke;
  varying vec2 v;
  void main() {
    v = ecke * .5 + .5;
    gl_Position = vec4(ecke, 0., 1.);
  }`;

// In jedem Programm gleich. g: Breite und Höhe der Fläche in Pixeln, v: Ort von links unten, 0 bis 1
const ANFANG = `
  precision highp float;
  varying vec2 v;
  uniform vec2 g;
  const float RASTER = 9.6;

  float zufall(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // Vierzackiger Stern mit Radius r, weich: wie breit der Rand ausläuft
  float zacken(vec2 e, float r, float weich) {
    if (r < .35) return 0.;
    e = abs(e);
    return smoothstep(r + weich, r - weich, pow(pow(e.x + .01, .72) + pow(e.y + .01, .72), 1. / .72));
  }
`;

function baueMaler(flaeche, farbe) {
  const gl = flaeche.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return undefined;
  const programm = gl.createProgram();
  const teile = [[gl.VERTEX_SHADER, ECKEN], [gl.FRAGMENT_SHADER, ANFANG + farbe]].map(([art, quelle]) => {
    const teil = gl.createShader(art);
    gl.shaderSource(teil, quelle);
    gl.compileShader(teil);
    gl.attachShader(programm, teil);
    return teil;
  });
  gl.linkProgram(programm);
  if (!gl.getProgramParameter(programm, gl.LINK_STATUS)) {
    throw new Error(teile.map((teil) => gl.getShaderInfoLog(teil)).join('\n') || gl.getProgramInfoLog(programm));
  }
  gl.useProgram(programm);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const ecke = gl.getAttribLocation(programm, 'ecke');
  gl.enableVertexAttribArray(ecke);
  gl.vertexAttribPointer(ecke, 2, gl.FLOAT, false, 0, 0);

  const orte = {};
  const ort = (name) => { orte[name] ??= gl.getUniformLocation(programm, name); return orte[name]; };
  const setze = { 2: 'uniform2fv', 3: 'uniform3fv' };
  // werte: { name: Zahl, [x, y], [Rot, Grün, Blau] oder Float32Array mit Vierergruppen }
  return (werte) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    for (const [name, wert] of Object.entries(werte)) {
      if (typeof wert === 'number') gl.uniform1f(ort(name), wert);
      else gl[setze[wert.length] ?? 'uniform4fv'](ort(name), wert);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

const FEIN = 2; // höchstens so viele Bildpunkte je Pixel
const SPARSAM = 1.2; // wenn das Gerät sonst nicht mitkommt
const ZU_LANGSAM_MS = 34;

// fehlt() und geht() sind freiwillig: Das Licht lässt sich gerade nicht zeigen, und es geht (wieder).
// Wer davon erbt, hat farbe (das Programm) und werte(ruhig). werte() gibt { weiter, ...Werte } zurück oder undefined, wenn nichts leuchtet.
// weiter: Ob sich noch etwas bewegt. ruhig: Der Nutzer möchte keine Bewegung.
export class Leuchte extends HTMLElement {
  connectedCallback() {
    this.flaeche = document.createElement('canvas');
    this.flaeche.hidden = true;
    this.replaceChildren(this.flaeche);
    this.verloren = false;
    this.ruhe = matchMedia('(prefers-reduced-motion: reduce)');
    this.ende = new AbortController();
    const { signal } = this.ende;
    this.ruhe.addEventListener('change', () => this.frische(), { signal });
    // Liegt die App lange im Hintergrund, nimmt ihr das iPhone den Grafikspeicher weg. Dann wird neu gemalt.
    this.flaeche.addEventListener('webglcontextlost', (ereignis) => {
      ereignis.preventDefault();
      this.verloren = true;
      this.fehlt?.();
      this.frische();
    }, { signal });
    this.flaeche.addEventListener('webglcontextrestored', () => {
      this.verloren = false;
      this.male = undefined;
      this.frische();
    }, { signal });
    this.groesse = new ResizeObserver(() => this.frische());
    this.groesse.observe(this);
    this.frische();
  }

  disconnectedCallback() {
    this.ende.abort();
    this.groesse.disconnect();
    cancelAnimationFrame(this.naechstes);
    this.naechstes = undefined;
    if (this.male) this.flaeche.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
    this.male = undefined;
  }

  // Zeichnet beim nächsten Bild und danach weiter, solange sich etwas bewegt.
  frische() {
    if (!this.isConnected) return;
    this.naechstes ??= requestAnimationFrame((zeit) => {
      this.naechstes = undefined;
      if (this.zeichne(zeit)) this.frische();
      else this.zuletzt = undefined;
    });
  }

  zeichne(zeit) {
    const { weiter, ...werte } = this.werte(this.ruhe.matches) ?? {};
    const [breite, hoehe] = [this.clientWidth, this.clientHeight];
    const leuchtet = !this.verloren && weiter !== undefined && breite > 0 && hoehe > 0;
    this.flaeche.hidden = !leuchtet;
    if (!leuchtet) return false;
    if (!this.male && !this.baue()) return false;

    this.pruefeTempo(zeit);
    const fein = Math.min(devicePixelRatio, this.sparsam ? SPARSAM : FEIN);
    const [w, h] = [Math.round(breite * fein), Math.round(hoehe * fein)];
    if (this.flaeche.width !== w) this.flaeche.width = w;
    if (this.flaeche.height !== h) this.flaeche.height = h;
    this.male({ g: [breite, hoehe], ...werte });
    return weiter;
  }

  baue() {
    try {
      this.male = baueMaler(this.flaeche, this.farbe);
    } catch (fehler) {
      console.warn('Das Licht lässt sich nicht zeigen.', fehler);
    }
    if (this.male) this.geht?.();
    else this.fehlt?.();
    return Boolean(this.male);
  }

  // Schafft das Gerät die Bilder nicht flüssig, werden sie etwas gröber.
  pruefeTempo(zeit) {
    if (this.zuletzt) this.mittel = (this.mittel ?? 16) * 0.95 + Math.min(200, zeit - this.zuletzt) * 0.05;
    this.zuletzt = zeit;
    if (this.mittel > ZU_LANGSAM_MS) this.sparsam = true;
  }
}
