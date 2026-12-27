// Prüft die Zeitregeln des Timers (Konzept, Kapitel 4.1 und 4.2, Annahme 12).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  halteAn, istVergessen, neuerTimer, setzeFort, signal, standVon, vergangen, zeitplan,
} from '../../app/timer.js';

const UM_ACHT = Date.UTC(2026, 11, 28, 8);
const nach = (sekunden) => UM_ACHT + sekunden * 1000;

// Der Timer startet nach 5 Sekunden Vorlauf. gestartet() liefert einen, der um acht bei 0:00 steht.
const gestartet = () => neuerTimer(nach(-5));

// Takte je Methode (Tabelle in Kapitel 4.2)

test('Stufenintervall: 7:30, Ton nur am Ende', () => {
  const { dauer, takte } = zeitplan('stufenintervall', 450);
  assert.equal(dauer, 450);
  assert.deepEqual(takte, []);
});

test('Intervallsatz: 9:00, Takt bei 3:00 und 6:00', () => {
  const { dauer, takte } = zeitplan('intervallsatz', 540);
  assert.equal(dauer, 540);
  assert.deepEqual(takte, [180, 360]);
});

test('Supersatz: 8:00, Takt bei 4:00', () => {
  const { dauer, takte } = zeitplan('supersatz', 480);
  assert.equal(dauer, 480);
  assert.deepEqual(takte, [240]);
});

test('Hochintensitätssatz: 4:00, Takt bei jedem Wechsel zwischen 20 s Training und 10 s Pause', () => {
  const { dauer, takte } = zeitplan('hochintensitaet', 240);
  assert.equal(dauer, 240);
  assert.deepEqual(takte, [20, 30, 50, 60, 80, 90, 110, 120, 140, 150, 170, 180, 200, 210, 230]);
});

test('Zirkel: 20:00, Ton nur am Ende', () => {
  const { dauer, takte } = zeitplan('zirkel', 1200);
  assert.equal(dauer, 1200);
  assert.deepEqual(takte, []);
});

test('eine geänderte Dauer verschiebt keinen Takt, es kommen nur Sätze dazu oder fallen weg', () => {
  assert.deepEqual(zeitplan('intervallsatz', 720).takte, [180, 360, 540]);
  assert.deepEqual(zeitplan('intervallsatz', 180).takte, []);
  assert.deepEqual(zeitplan('hochintensitaet', 60).takte, [20, 30, 50]);
});

test('im Schnelltest sind alle Zeiten im gleichen Verhältnis kürzer', () => {
  assert.deepEqual(zeitplan('intervallsatz', 540, 15).takte, [12, 24]);
  assert.equal(zeitplan('intervallsatz', 540, 15).dauer, 36);
  assert.deepEqual(zeitplan('hochintensitaet', 240, 5).takte.slice(0, 4), [4, 6, 10, 12]);
  assert.equal(zeitplan('hochintensitaet', 240, 5).dauer, 48);
});

// Uhr

test('nach dem Start laufen 5 Sekunden Vorlauf, dann beginnt der Timer bei 0', () => {
  const timer = neuerTimer(UM_ACHT);
  assert.equal(vergangen(timer, nach(0)), -5000);
  assert.equal(vergangen(timer, nach(5)), 0);
  assert.equal(vergangen(timer, nach(65)), 60000);
});

test('war das iPhone 3 Minuten gesperrt, steht der Timer 3 Minuten weiter', () => {
  // Dazwischen läuft keine Zeile der App. Es zählt nur die Uhrzeit.
  const timer = gestartet();
  assert.equal(vergangen(timer, nach(60)), 60000);
  assert.equal(vergangen(timer, nach(240)), 240000);
});

test('der Timer übersteht Speichern und Laden', () => {
  const geladen = structuredClone(halteAn(gestartet(), nach(60)));
  assert.equal(vergangen(setzeFort(geladen, nach(100)), nach(110)), 70000);
});

test('angehalten bleibt der Timer stehen', () => {
  const timer = halteAn(gestartet(), nach(60));
  assert.equal(vergangen(timer, nach(60)), 60000);
  assert.equal(vergangen(timer, nach(600)), 60000);
});

test('nach dem Fortsetzen zählt er dort weiter, wo er stand, auch nach mehreren Pausen', () => {
  let timer = setzeFort(halteAn(gestartet(), nach(60)), nach(90));
  assert.equal(vergangen(timer, nach(100)), 70000);
  timer = setzeFort(halteAn(timer, nach(100)), nach(400));
  assert.equal(vergangen(timer, nach(410)), 80000);
});

// Anzeige

test('im Vorlauf zählt die Anzeige von 5 bis 1 herunter', () => {
  const plan = zeitplan('stufenintervall', 450);
  const timer = neuerTimer(UM_ACHT);
  const bei = (sekunden) => standVon(plan, timer, nach(sekunden));
  assert.deepEqual([0, 0.5, 1, 4, 4.9].map((s) => bei(s).sekunden), [5, 5, 4, 1, 1]);
  assert.equal(bei(4.9).zustand, 'vorlauf');
  assert.equal(bei(5).zustand, 'laeuft');
  assert.equal(bei(5).sekunden, 0);
});

test('die Zeit ist genau mit der geplanten Dauer um, danach zählt der Timer weiter', () => {
  const plan = zeitplan('stufenintervall', 450);
  const bei = (sekunden) => standVon(plan, gestartet(), nach(sekunden));
  assert.equal(bei(449.9).zustand, 'laeuft');
  assert.equal(bei(450).zustand, 'um');
  assert.equal(bei(462.4).zustand, 'um');
  assert.equal(bei(462.4).sekunden, 462);
});

test('beim Intervallsatz zeigt der Stand den Satz und die Zeit bis zum nächsten', () => {
  const plan = zeitplan('intervallsatz', 540);
  const bei = (sekunden) => standVon(plan, gestartet(), nach(sekunden));
  assert.equal(bei(0).abschnitt.nummer, 1);
  assert.equal(bei(0).rest, 180);
  assert.equal(bei(179.9).abschnitt.nummer, 1);
  assert.equal(bei(179.9).rest, 1);
  assert.equal(bei(180).abschnitt.nummer, 2);
  assert.equal(bei(539).abschnitt.nummer, 3);
});

test('beim Hochintensitätssatz wechseln Training und Pause, die Runde zählt bis 8', () => {
  const plan = zeitplan('hochintensitaet', 240);
  const bei = (sekunden) => {
    const { abschnitt: { nummer, art }, rest } = standVon(plan, gestartet(), nach(sekunden));
    return [nummer, art, rest];
  };
  assert.deepEqual(bei(0), [1, 'training', 20]);
  assert.deepEqual(bei(19), [1, 'training', 1]);
  assert.deepEqual(bei(20), [1, 'pause', 10]);
  assert.deepEqual(bei(30), [2, 'training', 20]);
  assert.deepEqual(bei(239), [8, 'pause', 1]);
});

test('ohne Sätze und Runden gibt es keinen Abschnitt, nach Ablauf auch nicht', () => {
  assert.equal(standVon(zeitplan('zirkel', 1200), gestartet(), nach(60)).abschnitt, undefined);
  assert.equal(standVon(zeitplan('intervallsatz', 540), gestartet(), nach(541)).abschnitt, undefined);
});

// Töne. signal() bekommt den Stand der letzten und der jetzigen Prüfung in Millisekunden.

test('jeder Takt ertönt genau einmal und der End-Ton nur zur geplanten Zeit', () => {
  const plan = zeitplan('hochintensitaet', 240);
  const toene = [];
  for (let ms = -5000; ms < 300000; ms += 100) {
    const ton = signal(plan, ms - 100, ms);
    if (ton) toene.push([ton, ms / 1000]);
  }
  assert.deepEqual(toene, [...plan.takte.map((sekunde) => ['takt', sekunde]), ['ende', 240]]);
});

test('ein Takt, der beim Sperren verpasst wurde, wird nicht nachgeholt', () => {
  const plan = zeitplan('intervallsatz', 540);
  assert.equal(signal(plan, 100000, 200000), undefined);
  assert.equal(signal(plan, 100000, 180500), 'takt');
});

test('das Ende wird nach dem Sperren nachgeholt, aber nur einmal', () => {
  const plan = zeitplan('intervallsatz', 540);
  assert.equal(signal(plan, 100000, 900000), 'ende');
  assert.equal(signal(plan, 900000, 900100), undefined);
});

test('angehalten ertönt nichts', () => {
  const plan = zeitplan('intervallsatz', 540);
  assert.equal(signal(plan, 180000, 180000), undefined);
});

// Vergessenes Beenden

test('ab der doppelten geplanten Zeit fragt die App nach', () => {
  const plan = zeitplan('stufenintervall', 450);
  assert.equal(istVergessen(plan, 899), false);
  assert.equal(istVergessen(plan, 900), true);
});
