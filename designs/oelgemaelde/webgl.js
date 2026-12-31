// Ein Rechteck über die ganze Zeichenfläche, ausgemalt von der Grafikkarte. So kosten weiche Übergänge fast keine Zeit.
const ECKEN = `
  attribute vec2 ecke;
  varying vec2 v;
  void main() {
    v = vec2(ecke.x * .5 + .5, .5 - ecke.y * .5);
    gl_Position = vec4(ecke, 0., 1.);
  }`;

function uebersetze(gl, art, quelle) {
  const teil = gl.createShader(art);
  gl.shaderSource(teil, quelle);
  gl.compileShader(teil);
  return teil;
}

function ladeBild(gl, bild) {
  const textur = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, textur);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); // Die Karte der Schritte sind Zahlen, keine Farben.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild);
  for (const [angabe, wert] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) gl.texParameteri(gl.TEXTURE_2D, angabe, wert);
  return textur;
}

// farbe: Programm, das jeden Punkt ausrechnet. bilder: { name: Bild }, im Programm unter demselben Namen
// Antwort: Funktion, die mit { name: Zahl oder [Rot, Grün, Blau] } zeichnet
export function baueMaler(gl, farbe, bilder = {}) {
  const programm = gl.createProgram();
  const teile = [uebersetze(gl, gl.VERTEX_SHADER, ECKEN), uebersetze(gl, gl.FRAGMENT_SHADER, `precision highp float;\nvarying vec2 v;\n${farbe}`)];
  for (const teil of teile) gl.attachShader(programm, teil);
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

  const ort = (name) => gl.getUniformLocation(programm, name);
  Object.entries(bilder).forEach(([name, bild], platz) => {
    gl.activeTexture(gl.TEXTURE0 + platz);
    ladeBild(gl, bild);
    gl.uniform1i(ort(name), platz);
  });

  const orte = {};
  return (werte) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    for (const [name, wert] of Object.entries(werte)) {
      orte[name] ??= ort(name);
      if (Array.isArray(wert)) gl.uniform3fv(orte[name], wert);
      else gl.uniform1f(orte[name], wert);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
