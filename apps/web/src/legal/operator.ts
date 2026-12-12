/**
 * Angaben zum Betreiber für Impressum und Datenschutzerklärung.
 *
 * Diese Angaben sind gesetzlich vorgeschrieben (§ 5 DDG) und werden vom
 * Betreiber selbst eingetragen — nicht von einem Agenten erraten. Werte in
 * eckigen Klammern (`[Vorname Nachname]`) sind Platzhalter: solange einer
 * übrig ist, zeigen beide Seiten sichtbar an, dass etwas fehlt, damit eine
 * unvollständige Seite nicht wie eine fertige aussieht.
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
  /** Wo die Server stehen, wie es in der Datenschutzerklärung erscheint. */
  serverLocation: string;
}

export interface LegalConfig {
  operator: Operator;
  hosting: HostingProvider;
  /** Stand der Datenschutzerklärung (JJJJ-MM-TT). */
  privacyAsOf: string;
}

export const LEGAL: LegalConfig = {
  operator: {
    name: '[Vorname Nachname]',
    address: {
      street: '[Straße Hausnummer]',
      postalCodeCity: '[PLZ Ort]',
      country: 'Deutschland',
    },
    email: '[E-Mail-Adresse]',
    phone: null,
    responsibleForContent: null,
  },
  // Gewählt vom Betreiber am 2026-12-12, mit Auftragsverarbeitungsvertrag.
  // Anschrift: https://www.hetzner.com/de/legal/impressum/
  hosting: {
    name: 'Hetzner Online GmbH',
    address: 'Industriestr. 25, 91710 Gunzenhausen, Deutschland',
    privacyUrl: 'https://www.hetzner.com/de/legal/privacy-policy/',
    // Gilt nur bei Standort Nürnberg oder Falkenstein (nicht Helsinki).
    serverLocation: 'in einem Rechenzentrum in Deutschland',
  },
  privacyAsOf: '2026-12-12',
};

/** A value still in square brackets has not been filled in. */
export function isPlaceholder(value: string): boolean {
  return /^\[.*\]$/.test(value.trim());
}

/** Every string in the config that is still a placeholder, by path. */
export function placeholderFields(config: LegalConfig): string[] {
  const found: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'string') {
      if (isPlaceholder(value)) found.push(path);
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(config, '');
  return found;
}
