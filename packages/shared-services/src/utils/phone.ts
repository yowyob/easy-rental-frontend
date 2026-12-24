/**
 * Numéros de téléphone : règle unique pour toute l'application (même règle côté backend,
 * classe Java `PhoneNumbers`).
 *
 * - Saisie souple : espaces, points, tirets et parenthèses ignorés. Préfixes camerounais
 *   acceptés : `+237`, `00237`, `237` (suivi de 9 chiffres) ou rien (9 chiffres).
 * - Types : mobile camerounais (9 chiffres, commence par 6), fixe camerounais (9 chiffres,
 *   commence par 2), international (`+` ou `00` puis 8 à 15 chiffres, indicatif ≠ 237).
 * - Stockage : toujours en E.164 (`+237678123456`, `+33612345678`).
 * - Affichage : `+237 6 78 12 34 56` ; international tel quel (E.164). Les anciennes valeurs
 *   (`678123456`) s'affichent correctement.
 */

/**
 * Ce qu'un champ accepte :
 * - `MOBILE_CM` : mobile camerounais uniquement (SMS, paiement mobile money) ;
 * - `CM` : mobile ou fixe camerounais (agence, organisation) ;
 * - `ANY` : mobile/fixe camerounais ou numéro international (client, chauffeur, contacts).
 */
export type PhoneKind = 'MOBILE_CM' | 'CM' | 'ANY';

export const CM_COUNTRY_CODE = '237';

/** Exemple affiché dans les champs (placeholder). */
export const PHONE_PLACEHOLDER = '6 78 12 34 56';

/** Message d'aide unique, selon ce que le champ accepte. */
export const PHONE_HINTS: Record<PhoneKind, string> = {
  MOBILE_CM: 'Mobile camerounais. Ex. 6 78 12 34 56 ou +237 6 78 12 34 56',
  CM: 'Mobile ou fixe camerounais. Ex. 6 78 12 34 56 ou +237 2 22 12 34 56',
  ANY: 'Ex. 6 78 12 34 56 ou +237 6 78 12 34 56 (étranger : +33 6 12 34 56 78)',
};

export const PHONE_ERRORS = {
  required: 'Saisissez un numéro de téléphone.',
  characters: 'Seuls les chiffres et le + initial sont acceptés.',
  tooShort: 'Numéro trop court : 9 chiffres attendus (ex. 6 78 12 34 56).',
  tooLong: 'Numéro trop long : 9 chiffres attendus. Pour un numéro étranger, commencez par + et l’indicatif.',
  cmLength: 'Après l’indicatif +237, saisissez 9 chiffres.',
  cmPrefix: 'Un numéro camerounais commence par 6 (mobile) ou 2 (fixe).',
  mobilePrefix: 'Un mobile commence par 6.',
  mobileOnly: 'Un mobile commence par 6 : les numéros fixes ne sont pas acceptés ici.',
  cmOnly: 'Seuls les numéros camerounais (+237) sont acceptés ici.',
  intlLength: 'Numéro international invalide : l’indicatif et le numéro font 8 à 15 chiffres.',
  intlCountry: 'Indicatif pays invalide.',
} as const;

type ParseResult = { e164: string | null; error: string | null };

const fail = (error: string): ParseResult => ({ e164: null, error });
const success = (e164: string): ParseResult => ({ e164, error: null });

const SEPARATORS = /[\s.\-() ]/g;

function parse(raw: string | null | undefined, kind: PhoneKind): ParseResult {
  const compact = String(raw ?? '').replace(SEPARATORS, '');
  if (!compact) return fail(PHONE_ERRORS.required);
  if (!/^\+?\d+$/.test(compact)) return fail(PHONE_ERRORS.characters);

  let national: string;
  if (compact.startsWith('+') || compact.startsWith('00')) {
    const digits = compact.startsWith('+') ? compact.slice(1) : compact.slice(2);
    if (digits.startsWith(CM_COUNTRY_CODE)) {
      national = digits.slice(CM_COUNTRY_CODE.length);
      if (national.length !== 9) return fail(PHONE_ERRORS.cmLength);
    } else {
      if (kind !== 'ANY') return fail(PHONE_ERRORS.cmOnly);
      if (!digits || digits.startsWith('0')) return fail(PHONE_ERRORS.intlCountry);
      if (digits.length < 8 || digits.length > 15) return fail(PHONE_ERRORS.intlLength);
      return success(`+${digits}`);
    }
  } else if (compact.length === 9) {
    national = compact;
  } else if (compact.length === 12 && compact.startsWith(CM_COUNTRY_CODE)) {
    national = compact.slice(CM_COUNTRY_CODE.length);
  } else if (compact.length < 9) {
    return fail(PHONE_ERRORS.tooShort);
  } else if (compact.startsWith(CM_COUNTRY_CODE) && compact.length < 12) {
    return fail(PHONE_ERRORS.cmLength);
  } else {
    return fail(PHONE_ERRORS.tooLong);
  }

  const first = national.charAt(0);
  if (kind === 'MOBILE_CM') {
    if (first === '2') return fail(PHONE_ERRORS.mobileOnly);
    if (first !== '6') return fail(PHONE_ERRORS.mobilePrefix);
  } else if (first !== '6' && first !== '2') {
    return fail(PHONE_ERRORS.cmPrefix);
  }
  return success(`+${CM_COUNTRY_CODE}${national}`);
}

/** Numéro au format E.164 (`+237678123456`), ou `null` si vide ou invalide pour ce champ. */
export function normalizePhone(raw: string | null | undefined, kind: PhoneKind = 'ANY'): string | null {
  return parse(raw, kind).e164;
}

/**
 * Message d'erreur précis, ou `null` si le numéro est valide.
 * Une saisie vide renvoie « Saisissez un numéro » : pour un champ facultatif, tester le vide avant.
 */
export function validatePhone(raw: string | null | undefined, kind: PhoneKind = 'ANY'): string | null {
  return parse(raw, kind).error;
}

/** `true` si la saisie est vide (espaces et séparateurs compris). */
export function isBlankPhone(raw: string | null | undefined): boolean {
  return !String(raw ?? '').replace(SEPARATORS, '');
}

/**
 * Validation d'un champ facultatif : vide → pas d'erreur ; sinon message d'erreur ou `null`.
 */
export function validateOptionalPhone(raw: string | null | undefined, kind: PhoneKind = 'ANY'): string | null {
  return isBlankPhone(raw) ? null : validatePhone(raw, kind);
}

/**
 * Affichage tolérant : `+237 6 78 12 34 56` pour le Cameroun, E.164 pour l'international.
 * Les anciennes valeurs (`678123456`, `+237 699 00 00 00`) sont reformatées ; une valeur
 * illisible est renvoyée telle quelle ; vide → chaîne vide.
 */
export function formatPhone(value: string | null | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const e164 = normalizePhone(raw, 'ANY');
  if (!e164) return raw;
  if (e164.startsWith(`+${CM_COUNTRY_CODE}`)) {
    const n = e164.slice(4);
    return `+${CM_COUNTRY_CODE} ${n.slice(0, 1)} ${n.slice(1, 3)} ${n.slice(3, 5)} ${n.slice(5, 7)} ${n.slice(7, 9)}`;
  }
  return e164;
}

/** Lien `tel:` : E.164 si possible, sinon la valeur sans espaces. */
export function phoneHref(value: string | null | undefined): string {
  const raw = String(value ?? '').trim();
  return `tel:${normalizePhone(raw, 'ANY') ?? raw.replace(/\s/g, '')}`;
}

/** Nombre maximal de chiffres d'un numéro (norme E.164), indicatif compris. */
export const PHONE_MAX_DIGITS = 15;

/**
 * Filtre de frappe : retire les caractères qui ne peuvent pas faire partie d'un numéro et ignore
 * les chiffres au-delà de 15 (maximum E.164, « 00 » initial non compté). Un numéro trop long pour
 * le champ reste signalé par `phoneTypingError` / `validatePhone`.
 */
export function cleanPhoneInput(raw: string): string {
  const cleaned = String(raw ?? '').replace(/[^\d+\s.\-()]/g, '');
  const limit = PHONE_MAX_DIGITS + (cleaned.trimStart().startsWith('00') ? 2 : 0);
  let digits = 0;
  let out = '';
  for (const ch of cleaned) {
    if (/\d/.test(ch)) {
      if (digits >= limit) continue;
      digits += 1;
    }
    out += ch;
  }
  return out;
}

/**
 * Erreur à afficher pendant la frappe : seulement quand le numéro a déjà trop de chiffres
 * (un numéro incomplet n'est pas une erreur tant que l'utilisateur tape). `null` sinon.
 */
export function phoneTypingError(raw: string | null | undefined, kind: PhoneKind = 'ANY'): string | null {
  const error = validatePhone(raw, kind);
  if (!error) return null;
  const compact = String(raw ?? '').replace(SEPARATORS, '');
  let digits: string;
  let max: number;
  if (compact.startsWith('+') || compact.startsWith('00')) {
    digits = compact.slice(compact.startsWith('+') ? 1 : 2).replace(/\D/g, '');
    max = digits.startsWith(CM_COUNTRY_CODE) ? 12 : PHONE_MAX_DIGITS;
  } else {
    digits = compact.replace(/\D/g, '');
    max = digits.startsWith(CM_COUNTRY_CODE) ? 12 : 9;
  }
  return digits.length > max ? error : null;
}

/* ------------------------------------------------------------------ */
/* Anciens noms, conservés pour ne rien casser (anciennes apps mfe-*). */
/* ------------------------------------------------------------------ */

/** @deprecated Utiliser `cleanPhoneInput` (saisie) puis `normalizePhone` (envoi). Ne tronque plus. */
export function normalizeCmPhone(raw: string): string {
  return cleanPhoneInput(raw);
}

/** @deprecated Utiliser `validatePhone(phone, 'MOBILE_CM') === null`. */
export function isValidCmMobile(phone: string): boolean {
  return validatePhone(phone, 'MOBILE_CM') === null;
}

/** @deprecated Utiliser `PHONE_HINTS`. */
export const CM_PHONE_HINT = PHONE_HINTS.MOBILE_CM;
