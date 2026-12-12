import { describe, expect, it } from 'vitest';
import { LEGAL, isPlaceholder, placeholderFields, type LegalConfig } from '../src/legal/operator';

describe('legal placeholders', () => {
  it('recognises a bracketed value as unfilled', () => {
    expect(isPlaceholder('[Vorname Nachname]')).toBe(true);
    expect(isPlaceholder(' [PLZ Ort] ')).toBe(true);
    expect(isPlaceholder('Max Mustermann')).toBe(false);
    expect(isPlaceholder('Straße [Hinterhaus]')).toBe(false);
  });

  it('finds every placeholder, nested ones included', () => {
    const config: LegalConfig = {
      ...LEGAL,
      operator: {
        ...LEGAL.operator,
        name: 'Filled In',
        responsibleForContent: {
          name: '[Name]',
          address: { street: 'A 1', postalCodeCity: '[PLZ Ort]', country: 'Deutschland' },
        },
      },
    };
    expect(placeholderFields(config)).toEqual(
      expect.arrayContaining(['operator.responsibleForContent.name', 'operator.responsibleForContent.address.postalCodeCity']),
    );
    expect(placeholderFields(config)).not.toContain('operator.name');
  });

  it('names the hoster the operator chose, with a server location in Germany', () => {
    expect(LEGAL.hosting.name).toBe('Hetzner Online GmbH');
    expect(LEGAL.hosting.serverLocation).toContain('Deutschland');
  });
});
