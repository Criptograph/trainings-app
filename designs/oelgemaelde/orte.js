// Was mit jeder Einheit im Gemälde dazukommt: Name und Ort. Gemessen in Punkten des Gemäldes, es ist 1449 breit und 2576 hoch.
// Wann welcher Teil erscheint, steht in bilder/schritte.png: Rot ist die Einheit, Grün der Himmel, Blau der Kessel vor dem Feuer.
export const BREITE = 1449;

export const SCHRITTE = [
  ['Glut im Steinkreis', 615, 2190], ['Gestell und Steine', 615, 2150], ['Kessel über dem Feuer', 620, 2050],
  ['Brennholz', 340, 2130], ['Bank am Feuer', 930, 2320], ['Zweite Bank', 900, 2090],
  ['Gespaltenes Holz', 420, 2390], ['Der Lagerplatz leuchtet', 700, 2150],
  ['Schlitten mit Beute', 990, 1870], ['Vordere Wand', 870, 1650], ['Seitenwand', 1120, 1680],
  ['Verschneites Dach', 980, 1500], ['Schornstein', 1070, 1430], ['Tür und Laterne', 850, 1650],
  ['Licht in den Fenstern', 1000, 1655], ['Schneeschuhe und Vorrat', 930, 1780],
  ['Badezuber', 1285, 2180], ['Hackklotz mit Axt', 690, 1780], ['Steg über den Fluss', 400, 1830],
  ['Der Fluss', 350, 1980], ['Wald am Hang', 1300, 1300], ['Wald am Fluss', 230, 1300],
  ['Der Schneeleopard', 185, 1490], ['Der Mond geht auf', 877, 498],
  ['Nebel im Tal', 560, 1200], ['Der Gletscher', 490, 980], ['Oberer Gletscher', 480, 880], ['Ferne Gipfel', 560, 790],
  ['Linker Hang', 200, 1000], ['Erste Zacken', 60, 680], ['Zweite Zacken', 240, 760], ['Felsnadeln', 690, 780],
  ['Schultern der Berge', 1300, 1000], ['Fuß des Berges', 1000, 1130], ['Wald am Berg', 1012, 1057],
  ['Unterer Hang', 1024, 984], ['Schneerinne', 1035, 911], ['Mittlerer Hang', 1047, 838], ['Felswand', 1059, 765],
  ['Oberer Hang', 1071, 692], ['Schulter', 1083, 619], ['Grat', 1094, 546], ['Letzter Anstieg', 1106, 473],
  ['Licht auf dem Gipfel', 1118, 400],
].map(([name, x, y]) => ({ name, x, y }));

// Zusatz-Einheiten: Windlichter im Schnee rund um das Lager. x, y und Größe, weiter hinten sind sie kleiner.
export const WINDLICHTER = [
  [820, 2010, 0.8], [250, 2290, 1.05], [1120, 2085, 0.85], [560, 1935, 0.7], [1010, 2440, 1.15], [742, 1905, 0.65],
  [1240, 2330, 1.1], [150, 2110, 0.85], [660, 2470, 1.2], [1010, 1985, 0.75], [330, 1745, 0.55], [1330, 1890, 0.65],
  [90, 1965, 0.7], [860, 2500, 1.2], [540, 1760, 0.55], [1090, 1850, 0.62],
].map(([x, y, groesse]) => ({ x, y, groesse }));

export const FEUER = { x: 615, y: 2238 }; // Mitte des Steinkreises

// Der Mann an der Stange: 14 Einzelbilder, vom hängenden Arm bis über die Stange
export const MANN = { x: 1140, y: 1510, breite: 200, hoehe: 465, bilder: 14, jeReihe: 7 };
