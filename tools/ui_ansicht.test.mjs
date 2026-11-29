// Einfache Ansicht (ansicht.js, ansicht.css): Vorgabe „einfach“, „Mehr zeigen“ holt alles zurück, die Wahl bleibt gespeichert, und die
// Schiene springt nicht auf eine ausgeblendete Tafel. jsdom wie in ui_rueckmeldung.test.mjs: über FYOS_JSDOM_DIR oder ein benachbartes fyos-web.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const UI = path.join(HIER, '..', 'app', 'ui', 'agent');
const lies = (n) => fs.readFileSync(path.join(UI, n), 'utf8');

function findeJsdom() {
  for (const k of [process.env.FYOS_JSDOM_DIR, path.join(HIER, '..', '..', '..', '..', 'fyos-web')].filter(Boolean)) {
    try {
      return createRequire(path.join(k, 'x.js'))('jsdom');
    } catch {
      /* nächster */
    }
  }
  return null;
}
const jsdom = findeJsdom();
const dom = (name, fn) => test(name, { skip: jsdom ? false : 'jsdom nicht gefunden (FYOS_JSDOM_DIR setzen)' }, fn);
function logik(...dateien) {
  const w = { FyosPrototyp: {} };
  for (const n of dateien) new Function('window', 'globalThis', lies(n))(w, w);
  return w.FyosPrototyp;
}
const speicherAus = (start = {}) => {
  const m = new Map(Object.entries(start));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), inhalt: m };
};

// --- ohne Fenster ---------------------------------------------------------------------------------------------------------

test('Vorgabe ist „einfach“; nur „alles“ aus dem Speicher schaltet um; ein kaputter Speicher stört nicht', () => {
  const A = logik('ansicht.js').ansicht;
  assert.equal(A.lesen(null), 'einfach');
  assert.equal(A.lesen(speicherAus()), 'einfach');
  assert.equal(A.lesen(speicherAus({ [A.SCHLUESSEL]: 'alles' })), 'alles');
  assert.equal(A.lesen(speicherAus({ [A.SCHLUESSEL]: 'irgendwas' })), 'einfach');
  assert.equal(A.lesen({ getItem: () => { throw new Error('gesperrt'); } }), 'einfach');
});

test('einfach zeigt drei Tafeln, alles zeigt jede', () => {
  const A = logik('ansicht.js').ansicht;
  const alle = ['gespraeche', 'aufgaben', 'laeufe', 'aenderungen', 'dateien', 'wissen', 'betrieb', 'konnektoren'];
  assert.deepEqual(alle.filter((n) => A.tafelErlaubt('einfach', n)), ['gespraeche', 'aufgaben', 'aenderungen']);
  assert.deepEqual(alle.filter((n) => A.tafelErlaubt('alles', n)), alle);
  assert.equal(A.knopfText('einfach'), 'Mehr zeigen');
  assert.equal(A.knopfText('alles'), 'Einfache Ansicht');
});

test('ansicht.css blendet genau das aus, was ansicht.js nennt, und chat.html kennt jede Kennung', () => {
  const css = lies('ansicht.css');
  const html = lies('chat.html');
  const ids = [...css.matchAll(/\[data-ansicht="einfach"\]\s+#([A-Za-z]+)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 15, `zu wenige Regeln: ${ids.length}`);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), `${id} steht nicht in chat.html`);
  // der Kern bleibt
  for (const id of ['schieneGespraeche', 'schieneAufgaben', 'schieneAenderungen', 'freigabenKnopf', 'aenderungenKnopf', 'modus', 'modell', 'kontext', 'senden', 'einstellungenKnopf']) {
    assert.ok(!ids.includes(id), `${id} darf in der einfachen Ansicht nicht verschwinden`);
  }
  // jede ausgeblendete Tafel der Schiene samt ihrem Inhalt
  for (const n of ['Laeufe', 'Dateien', 'Wissen', 'Betrieb', 'Konnektoren']) {
    assert.ok(ids.includes(`schiene${n}`) && ids.includes(`tafel${n}`), n);
  }
  assert.ok(html.includes('href="ansicht.css"') && html.includes('src="ansicht.js"'));
  assert.ok(html.indexOf('src="ansicht.js"') < html.indexOf('src="chat.js"'), 'ansicht.js lädt vor chat.js');
});

// --- im Fenster -----------------------------------------------------------------------------------------------------------

dom('Knopf wechselt die Ansicht, merkt die Wahl und meldet den Wechsel', () => {
  const { JSDOM } = jsdom;
  const d = new JSDOM('<div class="app" id="app"><button id="k"></button></div>');
  const w = d.window;
  new Function('window', 'globalThis', lies('ansicht.js'))(w, w);
  const speicher = speicherAus();
  const wechsel = [];
  const a = w.FyosPrototyp.ansicht.createAnsicht(
    { wurzel: w.document.getElementById('app'), knopf: w.document.getElementById('k') },
    { speicher, beiWechsel: (art) => wechsel.push(art) }
  );
  const wurzel = w.document.getElementById('app');
  const knopf = w.document.getElementById('k');
  assert.equal(wurzel.dataset.ansicht, 'einfach');
  assert.equal(knopf.textContent, 'Mehr zeigen');
  assert.equal(a.erlaubt('wissen'), false);
  knopf.click();
  assert.equal(wurzel.dataset.ansicht, 'alles');
  assert.equal(knopf.textContent, 'Einfache Ansicht');
  assert.equal(knopf.getAttribute('aria-pressed'), 'true');
  assert.equal(a.erlaubt('wissen'), true);
  assert.equal(speicher.inhalt.get(w.FyosPrototyp.ansicht.SCHLUESSEL), 'alles');
  a.umschalten();
  assert.equal(wurzel.dataset.ansicht, 'einfach');
  a.setze('einfach'); // gleiche Wahl: kein Wechsel
  a.setze('quatsch'); // unbekannt: kein Wechsel
  assert.deepEqual(wechsel, ['alles', 'einfach']);
  // ein neues Fenster liest die Wahl
  speicher.setItem(w.FyosPrototyp.ansicht.SCHLUESSEL, 'alles');
  const b = w.FyosPrototyp.ansicht.createAnsicht({ wurzel }, { speicher });
  assert.equal(b.art(), 'alles');
});
