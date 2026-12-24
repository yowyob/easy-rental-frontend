'use client';

import { useEffect } from 'react';

/**
 * Garde globale des champs numériques : aucune lettre ne peut y être tapée, collée ou dictée.
 *
 * Concerne `<input type="number">` et les champs texte `inputMode="numeric" | "decimal"`
 * (les champs téléphone, `type="tel"`, ont leur propre filtre `cleanPhoneInput`).
 * Firefox laisse taper n'importe quelle lettre dans un champ « number », et tous les
 * navigateurs y acceptent « e », « + », « - » (notation scientifique : « 1500e » donne une
 * valeur vide). Règles :
 *  - chiffres toujours acceptés ;
 *  - « . » et « , » seulement pour un champ décimal (step non entier, `step="any"`,
 *    `inputMode="decimal"`, ou champ « number » sans step ni `inputMode="numeric"`) ;
 *  - « - » seulement pour un champ « number » qui accepte une valeur négative (pas de `min`,
 *    ou `min` < 0) ;
 *  - « e », « E », « + » et toute lettre : refusés.
 */

function guardedInput(target: EventTarget | null): HTMLInputElement | null {
  if (!(target instanceof HTMLInputElement) || target.readOnly || target.disabled) return null;
  if (target.type === 'number') return target;
  if (target.type === 'text' || target.type === 'search' || target.type === '') {
    const mode = target.inputMode;
    if (mode === 'numeric' || mode === 'decimal') return target;
  }
  return null;
}

function allowsDecimal(input: HTMLInputElement): boolean {
  if (input.inputMode === 'decimal') return true;
  if (input.inputMode === 'numeric') return false;
  if (input.type !== 'number') return false;
  const step = input.getAttribute('step');
  if (!step) return true;
  if (step === 'any') return true;
  const n = Number(step);
  return !Number.isInteger(n);
}

function allowsNegative(input: HTMLInputElement): boolean {
  // Champs texte numériques de l'application : prix et codes, jamais négatifs.
  if (input.type !== 'number') return false;
  const min = input.getAttribute('min');
  if (min === null || min === '') return true;
  const n = Number(min);
  return Number.isFinite(n) && n < 0;
}

function isAllowedChar(ch: string, input: HTMLInputElement): boolean {
  if (ch >= '0' && ch <= '9') return true;
  if ((ch === '.' || ch === ',') && allowsDecimal(input)) return true;
  if (ch === '-' && allowsNegative(input)) return true;
  return false;
}

/** Ne garde que les caractères autorisés ; « , » devient « . » dans un champ « number ». */
function sanitize(text: string, input: HTMLInputElement): string {
  let out = '';
  for (const ch of text.trim()) {
    if (!isAllowedChar(ch, input)) continue;
    if (ch === '-' && out.length > 0) continue;
    out += ch === ',' && input.type === 'number' ? '.' : ch;
  }
  return out;
}

/** Écrit une valeur en passant par le setter natif, pour que React voie le changement. */
function setNativeValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function NumericInputGuard() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const input = guardedInput(e.target);
      if (!input || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
      if (!isAllowedChar(e.key, input)) e.preventDefault();
    };

    // Claviers mobiles (key « Unidentified »), dictée, saisie prédictive.
    const onBeforeInput = (e: InputEvent) => {
      const input = guardedInput(e.target);
      if (!input || !e.data || e.inputType === 'insertFromPaste') return;
      for (const ch of e.data) {
        if (!isAllowedChar(ch, input)) {
          e.preventDefault();
          return;
        }
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const input = guardedInput(e.target);
      if (!input) return;
      const text = e.clipboardData?.getData('text') ?? '';
      const clean = sanitize(text, input);
      if (clean === text) return;
      e.preventDefault();
      if (!clean) return;
      if (input.type === 'number') {
        setNativeValue(input, clean);
        return;
      }
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      setNativeValue(input, input.value.slice(0, start) + clean + input.value.slice(end));
    };

    const onDrop = (e: DragEvent) => {
      const input = guardedInput(e.target);
      if (!input) return;
      const text = e.dataTransfer?.getData('text') ?? '';
      if (text && sanitize(text, input) !== text) e.preventDefault();
    };

    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('beforeinput', onBeforeInput as EventListener, true);
    document.addEventListener('paste', onPaste, true);
    document.addEventListener('drop', onDrop, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('beforeinput', onBeforeInput as EventListener, true);
      document.removeEventListener('paste', onPaste, true);
      document.removeEventListener('drop', onDrop, true);
    };
  }, []);

  return null;
}
