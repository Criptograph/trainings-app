// Jeder Klang besteht aus mehreren Teiltönen, die zusammen anfangen und verschieden lang nachklingen.
const klang = (beginn, teiltoene) =>
  teiltoene.map(([hoehe, dauer, lautstaerke, welle = 'sine']) => ({ welle, hoehe, beginn, dauer, lautstaerke }));

// Unter 200 Hertz ist der Lautsprecher des iPhones kaum zu hören. Die höheren Teiltöne tragen den Gong.
const gong = (beginn, laenge) => klang(beginn, [
  [147, laenge, 0.2, 'triangle'],
  [220, laenge, 0.28, 'triangle'],
  [223, laenge * 0.9, 0.2, 'triangle'],
  [349, laenge * 0.6, 0.17],
  [523, laenge * 0.35, 0.12],
]);

export const toene = {
  // heller Glockenton
  takt: klang(0, [[1760, 0.8, 0.5], [3520, 0.5, 0.22], [4860, 0.3, 0.16]]),
  // tiefer Gong, zweimal geschlagen
  ende: [...gong(0, 1.4), ...gong(1.4, 2.6)],
};
