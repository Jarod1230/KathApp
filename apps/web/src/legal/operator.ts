/**
 * Angaben zum Betreiber für Impressum und Datenschutzerklärung.
 *
 * Diese Angaben sind gesetzlich vorgeschrieben (§ 5 DDG) und werden vom
 * Betreiber selbst eingetragen — nicht von einem Agenten erraten. Solange ein
 * Feld `null` ist, zeigen beide Seiten sichtbar an, dass etwas fehlt, damit
 * eine unvollständige Seite nicht wie eine fertige aussieht.
 *
 * Checkliste vor dem Livegang: docs/deployment.md.
 */
export interface PostalAddress {
  /** Straße und Hausnummer. */
  street: string;
  /** Postleitzahl und Ort. */
  postalCodeCity: string;
  country: string;
}

export interface Operator {
  /** Vollständiger Name (natürliche Person) bzw. Name und Rechtsform. */
  name: string;
  /** Ladungsfähige Anschrift — kein Postfach. */
  address: PostalAddress;
  email: string;
  /** Optional, aber ein zweiter schneller Kontaktweg wird erwartet. */
  phone: string | null;
  /** Verantwortlich nach § 18 Abs. 2 MStV; null = derselbe wie `name`. */
  responsibleForContent: { name: string; address: PostalAddress } | null;
}

export interface HostingProvider {
  /** Firmenname des Hosters, mit dem ein Auftragsverarbeitungsvertrag besteht. */
  name: string;
  address: string;
  /** Link zur Datenschutzerklärung des Hosters. */
  privacyUrl: string;
}

export interface LegalConfig {
  operator: Operator | null;
  hosting: HostingProvider | null;
  /** Datum, zu dem die Datenschutzerklärung zuletzt geprüft wurde (JJJJ-MM-TT). */
  privacyReviewedOn: string | null;
}

export const LEGAL: LegalConfig = {
  operator: null,
  hosting: null,
  privacyReviewedOn: null,
};

/** True when every field the pages need is filled in. */
export function isLegalComplete(config: LegalConfig): boolean {
  return config.operator !== null && config.hosting !== null && config.privacyReviewedOn !== null;
}
