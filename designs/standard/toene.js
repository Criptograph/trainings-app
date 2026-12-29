// Töne als Liste einzelner Noten.
// hoehe in Hertz, beginn und dauer in Sekunden, lautstaerke von 0 bis 1.
export const toene = {
  takt: [
    { welle: 'sine', hoehe: 1175, beginn: 0, dauer: 0.14, lautstaerke: 0.6 },
    { welle: 'sine', hoehe: 1568, beginn: 0.16, dauer: 0.2, lautstaerke: 0.6 },
  ],
  ende: [
    { welle: 'triangle', hoehe: 523, beginn: 0, dauer: 0.45, lautstaerke: 0.9 },
    { welle: 'triangle', hoehe: 440, beginn: 0.5, dauer: 0.45, lautstaerke: 0.9 },
    { welle: 'triangle', hoehe: 349, beginn: 1, dauer: 1.1, lautstaerke: 0.9 },
  ],
  // Metronom: kurz und hell, damit es aus dem Lautsprecher des iPhones durchdringt. Betont ist der erste Schlag jeder Wiederholung.
  schlag: [{ welle: 'triangle', hoehe: 1175, beginn: 0, dauer: 0.06, lautstaerke: 0.8 }],
  schlagBetont: [{ welle: 'triangle', hoehe: 1760, beginn: 0, dauer: 0.08, lautstaerke: 1 }],
};
