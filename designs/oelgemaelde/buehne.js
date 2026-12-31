// Die Bühne: Sie hält das Gemälde, lässt Licht aufsteigen und zeigt, was nach einem Training neu ist.
// <oel-buehne> liegt in der Kulisse hinter allen Bildschirmen. <oel-gemaelde> steht dort, wo die App das Hauptbild zeigt, und trägt den Stand.
// Der Funktionsteil weiß nichts davon. Die Bühne schaut nur zu: Sie liest, welcher Bildschirm offen ist und was angetippt wird.
import { blicke, findeNeues, klemme, klimmzug, LETZTE, legeAus, MASS, ortVon, rafft, wachse, weich } from './ablauf.js';
import { baueGemaelde, zeichneDavor } from './gemaelde.js';
import { AUFSTIEG_SEKUNDEN, AUS, baueLicht, WELLE_SEKUNDEN } from './licht.js';
import { FEUER, WINDLICHTER } from './orte.js';

const BILDER = {
  tag: 'gemaelde.avif', nacht: 'nacht.avif', schritte: 'schritte.png', striche: 'pinsel.avif',
  flamme: 'flamme.avif', mond: 'mond.avif', mann: 'klimmzug.avif',
};
const MERKER = 'oelgemaelde'; // Der zuletzt gezeigte Stand, nur auf diesem Gerät. Daran erkennt die Bühne, was neu ist.
const LANGE_WEG_MS = 15 * 60 * 1000; // Danach begrüßt die App wieder mit Licht.
const RUHE_SEKUNDEN = 60; // So lange nach dem letzten Tipp schneit es im Training.
const MOND = { x: 236, y: 134 }; // auf dem Startbildschirm, in Einheiten
const NICHTS = { stufe: 0, zusatz: 0, streak: 0, superwochen: 0 };

let buehne; // Es gibt höchstens eine.

const lichtVon = (zusatz) => WINDLICHTER[klemme(zusatz, 1, WINDLICHTER.length) - 1];
const jetzt = () => performance.now() / 1000;
const langeHer = -1e6;

async function ladeBild(name) {
  const bild = new Image();
  bild.src = new URL(`./bilder/${name}`, import.meta.url).href;
  await bild.decode();
  return bild;
}

function liesMerker() {
  try {
    const stand = JSON.parse(localStorage.getItem(MERKER));
    return stand && Object.fromEntries(Object.keys(NICHTS).map((name) => [name, Number(stand[name]) || 0]));
  } catch {
    return undefined;
  }
}

function merke(stand) {
  try {
    localStorage.setItem(MERKER, JSON.stringify(stand));
  } catch { /* Dann wächst das Bild beim nächsten Öffnen ohne Bewegung. */ }
}

// Eine Farbe aus farben.css als [Rot, Grün, Blau]
function liesFarbe(rolle) {
  const [, ...teile] = getComputedStyle(document.documentElement).getPropertyValue(rolle).trim().match(/^#(..)(..)(..)$/) ?? [];
  return teile.length ? teile.map((teil) => parseInt(teil, 16)) : [0, 0, 0];
}

// Oberkante eines Elements, auch während es gerade an seinen Platz gleitet
function oberkante(element) {
  let y = 0;
  for (let e = element; e; e = e.offsetParent) y += e.offsetTop;
  return y - window.scrollY;
}

class Gemaeldefeld extends HTMLElement {
  get stand() {
    return Object.fromEntries(Object.keys(NICHTS).map((name) => [name, Number(this.getAttribute(name)) || 0]));
  }

  connectedCallback() {
    buehne?.betrete(this);
  }

  disconnectedCallback() {
    buehne?.verlasse(this);
  }
}

class Buehne extends HTMLElement {
  connectedCallback() {
    if (this.parentElement?.id !== 'kulisse') return; // In Fenstern über dem ganzen Bildschirm schneit es nur.
    buehne = this;
    this.gemerkt = liesMerker();
    this.stand = this.gemerkt ?? NICHTS; // was gerade zu sehen ist
    this.offen = langeHer; // seit wann das Bild aufgeht
    this.losAb = langeHer;
    this.zugAb = langeHer;
    this.gefeiertAb = langeHer;
    this.letzterTipp = jetzt();
    this.druck = { ab: langeHer, x: 0, y: 0, weite: 1 };
    this.ruhe = matchMedia('(prefers-reduced-motion: reduce)');

    this.bild = document.createElement('div');
    this.bild.className = 'oel-bild';
    this.bild.append(document.createElement('canvas'), document.createElement('canvas'));
    this.append(this.bild);
    this.licht = document.createElement('div');
    this.licht.className = 'oel-licht';
    this.licht.setAttribute('aria-hidden', 'true');
    this.licht.innerHTML = '<canvas hidden></canvas><p class="oel-neu" hidden></p>';
    document.getElementById('navigation').before(this.licht);

    this.horche();
    this.baue().catch((fehler) => console.warn('Das Gemälde lässt sich nicht zeigen.', fehler)); // Die App läuft auch ohne Bild.
  }

  disconnectedCallback() {
    if (buehne !== this) return;
    buehne = undefined;
    this.ende.abort();
    this.groesse.disconnect();
    this.seitenwechsel.disconnect();
    clearInterval(this.uhr);
    cancelAnimationFrame(this.naechstes);
    for (const [flaeche, benutzt] of [[this.bild.firstElementChild, this.male], [this.licht.firstElementChild, this.maleLicht]]) {
      if (benutzt) flaeche.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext(); // gibt den Speicher sofort frei
    }
    this.bild.remove();
    this.licht.remove();
    document.body.classList.remove('oel-oeffnet', 'oel-steigt', 'oel-glas', 'oel-ruht');
  }

  get seite() {
    return document.body.dataset.bildschirm;
  }

  horche() {
    this.ende = new AbortController();
    const { signal } = this.ende;
    document.addEventListener('pointerdown', ({ target }) => {
      this.letzterTipp = jetzt();
      document.body.classList.remove('oel-ruht');
      const knopf = target.closest?.('#navigation a');
      if (knopf) this.druecke(knopf);
    }, { signal, passive: true });
    // Beim Einfangen steht der Knopf noch da. Danach zeichnet die App die Zahlen neu.
    document.addEventListener('click', ({ target }) => this.beimTipp(target), { signal, capture: true });
    document.addEventListener('visibilitychange', () => this.beiRueckkehr(), { signal });
    this.ruhe.addEventListener('change', () => this.frische(), { signal });
    // Liegt die App lange im Hintergrund, nimmt ihr das iPhone den Grafikspeicher weg. Dann wird neu gemalt.
    const gemaelde = this.bild.firstElementChild;
    const licht = this.licht.firstElementChild;
    for (const flaeche of [gemaelde, licht]) {
      flaeche.addEventListener('webglcontextlost', (ereignis) => ereignis.preventDefault(), { signal });
    }
    licht.addEventListener('webglcontextrestored', () => { this.maleLicht = undefined; }, { signal });
    gemaelde.addEventListener('webglcontextrestored', () => {
      this.male = baueGemaelde(gemaelde, this.bilder);
      this.frische();
    }, { signal });

    this.groesse = new ResizeObserver(() => this.miss());
    this.groesse.observe(this.bild);
    this.seitenwechsel = new MutationObserver(() => this.beimSeitenwechsel());
    this.seitenwechsel.observe(document.body, { attributeFilter: ['data-bildschirm'] });
    this.uhr = setInterval(() => this.jedeSekunde(), 1000);
  }

  async baue() {
    const namen = Object.keys(BILDER);
    const bilder = await Promise.all(Object.values(BILDER).map(ladeBild));
    if (buehne !== this) return;
    this.bilder = Object.fromEntries(namen.map((name, stelle) => [name, bilder[stelle]]));
    this.male = baueGemaelde(this.bild.firstElementChild, this.bilder);
    this.miss();
    if (this.neues) this.neues.ab = jetzt();
    this.oeffne();
  }

  // Beim ersten Blick auf den Startbildschirm geht das Bild auf. Ist gerade etwas gewachsen, ist das die Begrüßung.
  oeffne() {
    if (this.geoeffnet || !this.male || this.seite !== 'start') return;
    this.geoeffnet = true;
    if (!this.neues) this.offen = jetzt();
    this.frische();
  }

  betrete(feld) {
    this.feld = feld;
    feld.append(this.bild);
    const zuvor = this.stand;
    this.stand = feld.stand;
    this.blick = this.findeBlick(zuvor);
    if (this.seite === 'start') {
      const neues = !this.ruhe.matches && findeNeues(this.gemerkt, this.stand);
      if (neues) {
        this.neues = { ...neues, gross: jetzt() - this.gefeiertAb < 10, ab: jetzt() };
        this.offen = langeHer;
        this.licht.lastElementChild.textContent = `Neu: ${neues.name}`;
      }
      this.gemerkt = this.stand;
      merke(this.stand);
    }
    this.miss();
    this.oeffne();
  }

  verlasse(feld) {
    if (this.feld !== feld) return;
    this.feld = undefined;
    this.neues = undefined;
    this.prepend(this.bild);
    // Beim Blättern in der Bildvorschau kommt sofort das nächste Feld. Nur sonst gilt wieder der eigene Stand.
    queueMicrotask(() => {
      if (this.feld) return;
      this.stand = this.gemerkt ?? NICHTS;
      this.frische();
    });
  }

  // Ein flaches Feld zeigt den Teil des Gemäldes, der sich gerade geändert hat.
  findeBlick(zuvor) {
    const { stufe, zusatz, streak, superwochen } = this.stand;
    if (stufe !== zuvor.stufe) return ortVon(stufe);
    if (zusatz !== zuvor.zusatz) return lichtVon(zusatz);
    if (streak !== zuvor.streak || superwochen !== zuvor.superwochen) return { x: FEUER.x, y: FEUER.y - 260 };
    return this.blick ?? ortVon(stufe);
  }

  beimSeitenwechsel() {
    const vonLos = this.seite === 'training' && jetzt() - this.losGetippt < 5;
    this.losGetippt = langeHer;
    if (vonLos && !this.ruhe.matches) {
      this.losAb = jetzt();
      this.offen = this.losAb;
    } else if (this.seite !== 'start') {
      this.offen = langeHer;
    }
    this.letzterTipp = jetzt();
    document.body.classList.remove('oel-ruht');
    this.frische();
    this.oeffne();
  }

  beimTipp(ziel) {
    if (ziel.closest?.('[data-aktion="los"]')) this.losGetippt = jetzt();
    if (ziel.closest?.('.feier [data-antwort]')) this.gefeiertAb = jetzt();
    const reiter = ziel.closest?.('#navigation a');
    if (reiter && jetzt() - this.druck.ab > 1) this.druecke(reiter); // mit der Tastatur
    const zahl = ziel.closest?.('.zahlen [data-aktion="zahl"], #runde');
    if (!zahl || document.querySelector('.anzeige[data-zustand="um"]')) return; // Bei „Zeit um“ leuchtet nur Rot.
    this.druecke(zahl, Math.min(zahl.offsetWidth, 100) + 12);
    if (this.seite === 'training') this.zugAb = jetzt();
  }

  beiRueckkehr() {
    if (document.visibilityState === 'hidden') {
      this.wegSeit = Date.now();
      return;
    }
    if (this.seite === 'start' && this.male && !this.neues && Date.now() - this.wegSeit > LANGE_WEG_MS) this.offen = jetzt();
    this.frische();
  }

  jedeSekunde() {
    if (this.seite !== 'training' || document.hidden) return;
    document.body.classList.toggle('oel-ruht', jetzt() - this.letzterTipp > RUHE_SEKUNDEN);
    this.frische(); // Der Mond zieht weiter.
  }

  // Eine Welle bis zur Mitte des Nachbarn. weite: Reichweite in Pixeln
  druecke(knopf, weite) {
    if (this.ruhe.matches) return;
    const { left, top, width, height } = knopf.getBoundingClientRect();
    const einheit = this.lichteinheit;
    this.druck = {
      ab: jetzt(),
      x: (left + width / 2) / einheit,
      y: (innerHeight - top - height / 2) / einheit,
      weite: (weite ?? Math.min(width, height * 1.5)) / einheit,
    };
    this.frische();
  }

  get lichteinheit() {
    return innerWidth <= 560 ? innerWidth / 390 : 1;
  }

  miss() {
    const { clientWidth: b, clientHeight: h } = this.bild;
    if (!b || !h) return;
    const vorher = this.lage;
    const gleich = vorher?.seite === this.seite && vorher?.b === b && vorher?.h === h;
    if (gleich && document.querySelector('.start-unten details[open]')) return; // Aufgeklappter Text liegt über dem Bild.
    this.lage = { ...legeAus({ breite: b, hoehe: h, stufe: this.stand.stufe, blick: this.blick, frei: this.messeFrei() }), seite: this.seite, b, h };
    this.gleitet = gleich && !this.ruhe.matches && jetzt() - this.offen > 3.3 && this.szene ? { ab: jetzt(), von: this.szene } : undefined;
    const { breite, hoehe, einheit } = this.lage;
    const fein = Math.min(devicePixelRatio * einheit, 3, Math.sqrt(3.4e6 / (breite * hoehe)));
    [...this.bild.children].forEach((flaeche, stelle) => {
      const punkte = stelle ? Math.min(fein, 2) : fein;
      const [w, g] = [Math.round(breite * punkte), Math.round(hoehe * punkte)];
      if (flaeche.width !== w) flaeche.width = w;
      if (flaeche.height !== g) flaeche.height = g;
    });
    this.zeichne(); // sofort, sonst blitzt die leere Fläche auf
    this.frische();
  }

  // Der Platz zwischen Titel und Knöpfen auf dem Startbildschirm. Auf dem Mac stehen sie neben dem Bild.
  messeFrei() {
    const [titel, unten] = ['.start-kopf #titel', '.start-unten'].map((wo) => document.querySelector(wo));
    if (this.unten !== unten) {
      if (this.unten) this.groesse.unobserve(this.unten);
      if (unten) this.groesse.observe(unten);
      this.unten = unten;
    }
    if (!this.feld || !titel || !unten || matchMedia('(min-width: 1000px)').matches) return undefined;
    return { von: oberkante(titel), bis: oberkante(unten) };
  }

  // Zeichnet nur, solange sich etwas bewegt.
  frische() {
    this.naechstes ??= requestAnimationFrame(() => {
      this.naechstes = undefined;
      if (this.zeichne()) this.frische();
    });
  }

  // Antwort: true, solange die Bewegung weitergeht
  zeichne() {
    if (!this.male || !this.lage) return this.leuchte(jetzt());
    const zeit = jetzt();
    const training = this.seite === 'training';
    const still = this.ruhe.matches;
    const seit = still ? AUS : Math.min(AUS, zeit - this.offen);
    const wuchs = this.neues && wachse(this.neues, zeit - this.neues.ab);
    if (!wuchs) this.neues = undefined;

    const { breite, hoehe, flach } = this.lage;
    let { oben, raffung } = this.lage;
    if (this.gleitet) {
      const anteil = weich((zeit - this.gleitet.ab) / 0.6);
      oben = this.gleitet.von.oben + (oben - this.gleitet.von.oben) * anteil;
      raffung = this.gleitet.von.raffung + (raffung - this.gleitet.von.raffung) * anteil;
      if (anteil === 1) this.gleitet = undefined;
    }
    let naehe = { nah: 1, nahX: 195, nahY: 0 };
    const fahre = (ort, weit, anteil) => {
      const [nahX, nahY] = blicke(ort, weit, this.lage);
      naehe = { nah: 1 + (weit - 1) * anteil, nahX, nahY };
    };
    if (wuchs) fahre(this.neuerOrt(), 1.5, wuchs.naehe);
    else if (!training && !flach && seit < 3.3) fahre({ x: 190, y: 1380 }, 1.75, 1 - weich((seit - 0.4) / 2.9));

    const { stufe, zusatz, streak, superwochen } = { ...this.stand, ...wuchs };
    const anteil = training ? klemme(Number(document.querySelector('.anzeige')?.style.getPropertyValue('--anteil')) || 0, 0, 1) : 0;
    this.szene = {
      breite, hoehe, oben, raffung, ...naehe, stufe: Math.min(LETZTE, stufe), zusatz, streak, superwochen, zeit,
      alt: this.neues?.alt.stufe ?? stufe,
      neu: this.neues?.neu.stufe ?? stufe,
      glanz: wuchs?.glanz ?? 0,
      pinsel: klemme((seit - 0.5) / 2.3, 0, 1),
      dunkel: weich((seit - 0.35) / 0.9),
      eingeblendet: weich((seit - 1.6) / 0.8),
      mannDa: weich((seit - 1.3) / 0.7),
      flackern: still ? 0 : Math.max(training || flach ? 0 : 1 - weich((seit - 2.2) / 1.2), wuchs?.glanz ?? 0, wuchs?.flackern ?? 0),
      zug: still ? 0 : Math.max(klimmzug(zeit - this.zugAb), klimmzug(seit - 2.9), klimmzug(wuchs?.zug ?? 0)),
      // Im Training steigt der Mond hinter dem Berg auf und zeigt, wie weit die Übung ist.
      mondX: training ? 361 - 10 * Math.sin(anteil * 1.6) : MOND.x,
      mondY: rafft(training ? 186 - anteil * 64 : MOND.y, raffung),
      mondDa: training ? 1 : klemme(stufe - 23, 0, 1),
      grund: liesFarbe('--hintergrund'),
    };
    this.male(this.szene);
    const davor = this.bild.lastElementChild;
    const x = davor.getContext('2d');
    x.setTransform(davor.width / breite, 0, 0, davor.width / breite, 0, 0);
    x.clearRect(0, 0, breite, hoehe);
    zeichneDavor(x, this.szene, liesFarbe('--superwoche'));

    const schild = this.licht.lastElementChild;
    schild.hidden = !wuchs?.schrift;
    if (wuchs?.schrift) {
      schild.style.opacity = wuchs.schrift;
      schild.style.bottom = `${innerHeight - oberkante(document.querySelector('.start-unten') ?? this.licht)}px`;
    }
    const leuchtet = this.leuchte(zeit, wuchs);
    return leuchtet || Boolean(wuchs) || Boolean(this.gleitet) || seit < 5.3 || zeit - this.zugAb < 2.2;
  }

  neuerOrt() {
    const { alt, neu } = this.neues;
    return neu.stufe > alt.stufe ? ortVon(neu.stufe) : lichtVon(neu.zusatz);
  }

  // Antwort: true, solange etwas leuchtet
  leuchte(zeit, wuchs) {
    const flaeche = this.licht.firstElementChild;
    let [auf, druck, gold] = [AUS, AUS, 0];
    let welle = this.druck;
    const oeffnet = this.seite === 'start' && zeit - this.offen < AUFSTIEG_SEKUNDEN;
    if (!this.ruhe.matches) {
      if (oeffnet) auf = zeit - this.offen;
      if (this.seite === 'training' && zeit - this.losAb < AUFSTIEG_SEKUNDEN) auf = zeit - this.losAb;
      if (zeit - this.druck.ab < WELLE_SEKUNDEN) druck = zeit - this.druck.ab;
      if (wuchs?.welle > 0 && wuchs.welle < 2 * WELLE_SEKUNDEN) {
        druck = wuchs.welle / 2;
        gold = Number(this.neues.superwoche);
        welle = this.welleUmsNeue();
      }
    }
    document.body.classList.toggle('oel-oeffnet', auf < 0.8 && oeffnet);
    document.body.classList.toggle('oel-steigt', auf < AUS);
    document.body.classList.toggle('oel-glas', auf < 1.05 && oeffnet);
    if (auf === AUS && druck === AUS) {
      flaeche.hidden = true;
      return false;
    }

    this.maleLicht ??= baueLicht(flaeche) ?? (() => {});
    const einheit = this.lichteinheit;
    const [breite, ganz] = [innerWidth / einheit, innerHeight / einheit];
    const ziel = ganz / 2;
    const hoehe = Math.min(ganz, Math.ceil(Math.max(190, auf < AUS ? ziel + 130 : 0, druck < AUS ? welle.y + welle.weite * 1.15 : 0)));
    const fein = Math.min(2, 1600 / breite);
    const [w, h] = [Math.round(breite * fein), Math.round(hoehe * fein)];
    if (flaeche.width !== w) flaeche.width = w;
    if (flaeche.height !== h) flaeche.height = h;
    flaeche.style.height = `${hoehe * einheit}px`;
    flaeche.hidden = false;
    this.maleLicht({ breite, hoehe, auf, ziel, ...this.messeKnopf(ganz, einheit), druck, x: welle.x, y: welle.y, weite: welle.weite, gold });
    return true;
  }

  // Wo steht der große Knopf, hinter dem das Licht aufsteigt, und wo beginnt die Schrift darüber? Höhen vom unteren Rand
  messeKnopf(ganz, einheit) {
    const start = document.querySelector('.start-unten');
    const reihe = [...document.querySelectorAll('.start-unten .knopf-paar, .los-leiste')].at(-1);
    const knopf = reihe ? ganz - oberkante(reihe) / einheit : 166;
    return { knopf, text: start ? Math.max(knopf + 32, ganz - oberkante(start) / einheit - 24) : knopf + 32 };
  }

  welleUmsNeue() {
    const { nah, nahX, nahY, oben, raffung, breite } = this.szene;
    const { x, y } = this.neuerOrt();
    const { left, top } = this.bild.getBoundingClientRect();
    const { einheit } = this.lage;
    const e = this.lichteinheit;
    return {
      x: (left + ((x * MASS - nahX) * nah + nahX + (breite - 390) / 2) * einheit) / e,
      y: (innerHeight - top - ((rafft(y * MASS, raffung) + oben - nahY) * nah + nahY) * einheit) / e,
      weite: ((this.neues.gross || this.neues.blockende ? 205 : 145) * einheit) / e,
    };
  }
}

customElements.define('oel-buehne', Buehne);
customElements.define('oel-gemaelde', Gemaeldefeld);
