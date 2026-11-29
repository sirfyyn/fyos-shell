/**
 * Ansicht der Oberfläche: „einfach“ (Vorgabe) oder „alles“.
 *
 * Die einfache Ansicht zeigt das, was man zum Arbeiten mit dem Agenten braucht: Gespräch, Sitzungen, Aufgaben, Änderungen,
 * Freigaben, Modus, Modell und Kontext. Alles Weitere bleibt gebaut, ist aber ausgeblendet, bis man „Mehr zeigen“ wählt:
 * die Tafeln Läufe, Dateien, Wissen, Betrieb und Konnektoren, der Browser-Knopf, „Bericht speichern“, der Git-Kasten samt
 * Häkchen „Eigener Arbeitsbaum“, Token- und Kostenzeile, Anzeige-Wahl und Töne.
 *
 * Ausgeblendet wird über `data-ansicht` an der Wurzel und Regeln in ansicht.css, nicht über `hidden`: die Module schalten
 * `hidden` selbst, sobald der Runner etwas anbietet, und sollen davon nichts merken. Wer fragt, ob eine Tafel gerade zu sehen
 * ist (Schiene, Palette), fragt zusätzlich `erlaubt(name)`.
 *
 * Die Wahl steht im Speicher des Fensters (localStorage), ohne Speicher gilt die Vorgabe.
 */
(function (G) {
  'use strict';
  const FP = (G.FyosPrototyp = G.FyosPrototyp || {});

  const SCHLUESSEL = 'fyos-agent:ansicht';
  const ARTEN = ['einfach', 'alles'];
  /** Tafeln der Schiene, die die einfache Ansicht zeigt. */
  const TAFELN_EINFACH = ['gespraeche', 'aufgaben', 'aenderungen'];

  /** Rein: die gespeicherte Wahl, sonst die Vorgabe „einfach“. */
  function lesen(speicher) {
    try {
      const v = speicher ? speicher.getItem(SCHLUESSEL) : null;
      return ARTEN.includes(v) ? v : 'einfach';
    } catch (e) {
      return 'einfach';
    }
  }

  /** Rein: ob eine Tafel in dieser Ansicht zur Schiene gehört. */
  function tafelErlaubt(art, name) {
    return art === 'alles' || TAFELN_EINFACH.includes(name);
  }

  /** Rein: Beschriftung des Knopfs, der zur anderen Ansicht wechselt. */
  function knopfText(art) {
    return art === 'alles' ? 'Einfache Ansicht' : 'Mehr zeigen';
  }

  /**
   * refs: { wurzel (trägt data-ansicht), knopf? }
   * opts: { speicher (wie localStorage), beiWechsel(art) }
   * Rückgabe: { art(), setze(art), umschalten(), erlaubt(tafel) }
   */
  function createAnsicht(refs, opts) {
    opts = opts || {};
    let art = lesen(opts.speicher);

    function zeichne() {
      refs.wurzel.dataset.ansicht = art;
      if (!refs.knopf) return;
      refs.knopf.textContent = knopfText(art);
      refs.knopf.setAttribute('aria-pressed', art === 'alles' ? 'true' : 'false');
      refs.knopf.title =
        art === 'alles'
          ? 'Zur einfachen Ansicht: nur Gespräch, Sitzungen, Aufgaben und Änderungen'
          : 'Alle Tafeln und Anzeigen zeigen: Läufe, Dateien, Wissen, Betrieb, Konnektoren, Browser, Git, Töne';
    }

    function setze(neu) {
      if (!ARTEN.includes(neu) || neu === art) return;
      art = neu;
      try {
        if (opts.speicher) opts.speicher.setItem(SCHLUESSEL, art);
      } catch (e) {
        /* ohne Speicher gilt die Wahl bis zum Schließen des Fensters */
      }
      zeichne();
      if (opts.beiWechsel) opts.beiWechsel(art);
    }

    if (refs.knopf) refs.knopf.addEventListener('click', () => setze(art === 'alles' ? 'einfach' : 'alles'));
    zeichne();

    return {
      art: () => art,
      setze,
      umschalten: () => setze(art === 'alles' ? 'einfach' : 'alles'),
      erlaubt: (name) => tafelErlaubt(art, name),
    };
  }

  FP.ansicht = { SCHLUESSEL, ARTEN, TAFELN_EINFACH, lesen, tafelErlaubt, knopfText, createAnsicht };
})(typeof globalThis !== 'undefined' ? globalThis : window);
