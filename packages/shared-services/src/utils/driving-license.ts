/**
 * Validité du permis de conduire du conducteur d'une location (même règle que le backend,
 * `DrivingLicenseRules.java`) : le permis doit être valide pendant toute la location.
 * Une date d'expiration absente n'est pas contrôlée (le permis est vérifié avant la remise des clés).
 */

/** Date locale `AAAA-MM-JJ` d'une date ou d'une chaîne ISO (sans décalage de fuseau). */
function toDay(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
    if (match) return match[1];
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `AAAA-MM-JJ` → `JJ/MM/AAAA`. */
function frDay(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Message d'erreur en français si le permis est expiré au départ ou expire avant le retour, sinon `null`.
 *
 * @param driverDesc conducteur concerné, ex. « du chauffeur Jean Mbarga » ou « du client »
 */
export function drivingLicenseIssue(
  expiry: Date | string | null | undefined,
  start: Date | string | null | undefined,
  end: Date | string | null | undefined,
  driverDesc: string,
): string | null {
  const expiryDay = toDay(expiry);
  const startDay = toDay(start);
  if (!expiryDay || !startDay) return null;
  const endDay = toDay(end) ?? startDay;
  if (expiryDay < startDay) {
    return `Le permis de conduire ${driverDesc} a expiré le ${frDay(expiryDay)}.`;
  }
  if (expiryDay < endDay) {
    return `Le permis de conduire ${driverDesc} expire le ${frDay(expiryDay)}, avant la fin de la location (${frDay(endDay)}).`;
  }
  return null;
}

/** « du chauffeur Prénom Nom » (ou « du chauffeur » si le nom est inconnu). */
export function driverLicenseLabel(firstname?: string | null, lastname?: string | null): string {
  const name = `${firstname ?? ''} ${lastname ?? ''}`.trim();
  return name ? `du chauffeur ${name}` : 'du chauffeur';
}
