// Prüft die Antworten der Offline-Funktion (sw.js), ohne Browser.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

const code = await readFile(new URL('../../sw.js', import.meta.url), 'utf8');

async function hole(gespeichert, request) {
  const horcher = {};
  const self = { addEventListener: (name, tut) => { horcher[name] = tut; }, registration: { scope: 'https://beispiel.test/' } };
  const caches = { open: async () => ({ match: async (gesucht) => gespeichert[gesucht.url ?? gesucht] }) };
  const fetch = async () => new Response('aus dem Netz');
  vm.runInNewContext(code, { self, caches, fetch, Headers, Response, Request });
  let antwort;
  horcher.fetch({ request, respondWith: (versprechen) => { antwort = versprechen; } });
  return antwort;
}

const datei = (inhalt) => new Response(inhalt, { headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'max-age=600' } });

test('Gespeicherte Dateien fragt der Browser jedes Mal neu ab, sonst mischt Safari nach dem Aktualisieren alte und neue', async () => {
  const url = 'https://beispiel.test/app/kalender.js';
  const antwort = await hole({ [url]: datei('neu') }, { url, method: 'GET', mode: 'cors' });
  assert.equal(antwort.headers.get('Cache-Control'), 'no-cache');
  assert.equal(antwort.headers.get('Content-Type'), 'application/javascript');
  assert.equal(antwort.status, 200);
  assert.equal(await antwort.text(), 'neu');
});

test('Eine Seite kommt aus der gespeicherten index.html, ebenfalls ohne Frist', async () => {
  const antwort = await hole({ 'index.html': datei('Seite') }, { url: 'https://beispiel.test/', method: 'GET', mode: 'navigate' });
  assert.equal(antwort.headers.get('Cache-Control'), 'no-cache');
  assert.equal(await antwort.text(), 'Seite');
});

test('Was nicht gespeichert ist, kommt aus dem Netz', async () => {
  const antwort = await hole({}, { url: 'https://beispiel.test/fremd.js', method: 'GET', mode: 'cors' });
  assert.equal(await antwort.text(), 'aus dem Netz');
});
