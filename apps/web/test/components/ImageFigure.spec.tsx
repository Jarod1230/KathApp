import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ImageView } from '@kathapp/shared';
import { ImageFigure, ImageThumb } from '../../src/components/ImageFigure';
import '../../src/i18n';

/** Synthetic on purpose (CLAUDE.md): no real file, creator or subject. */
const image: ImageView = {
  id: 'img_stub',
  position: 0,
  alt: 'Stub alt text (dev)',
  caption: 'Stub caption (dev)',
  creator: 'Stub Creator (dev)',
  license: 'CC-BY-SA-4.0',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Stub_(dev).jpg',
  src: '/v1/images/img_stub/large',
  width: 1280,
  height: 853,
  thumbSrc: '/v1/images/img_stub/thumb',
  thumbWidth: 480,
  thumbHeight: 320,
};

describe('ImageFigure (ADR 0007)', () => {
  afterEach(cleanup);

  it('names creator, license with its deed link, and source', () => {
    render(<ImageFigure image={image} />);
    const credit = screen.getByTestId('image-credit');

    expect(credit.textContent).toContain('Stub Creator (dev)');
    const license = screen.getByRole('link', { name: 'CC BY-SA 4.0' });
    expect(license.getAttribute('href')).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    expect(license.getAttribute('rel')).toContain('license');
    const source = screen.getByRole('link', { name: /Wikimedia Commons/ });
    expect(source.getAttribute('href')).toBe(image.sourceUrl);
  });

  it('loads the picture from the API, not from the source site', () => {
    render(<ImageFigure image={image} />);
    const img = screen.getByRole('img', { name: 'Stub alt text (dev)' });

    expect(img.getAttribute('src')).toMatch(/\/v1\/images\/img_stub\/large$/);
    expect(img.getAttribute('src')).not.toContain('wikimedia');
    expect(img.getAttribute('width')).toBe('1280');
    expect(img.getAttribute('height')).toBe('853');
  });

  it('says public domain and unknown creator in words, without a dead link', () => {
    render(<ImageFigure image={{ ...image, license: 'PD', creator: null }} />);
    const credit = screen.getByTestId('image-credit');

    expect(credit.textContent).toContain('Gemeinfrei');
    expect(credit.textContent).toContain('Urheber unbekannt');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('shows the caption', () => {
    render(<ImageFigure image={image} />);
    expect(screen.getByText('Stub caption (dev)')).toBeTruthy();
  });
});

describe('ImageThumb', () => {
  afterEach(cleanup);

  it('carries the full credit as tooltip', () => {
    render(<ImageThumb image={image} />);
    const img = screen.getByRole('img');

    expect(img.getAttribute('title')).toBe(
      'Bild: Stub Creator (dev) · CC BY-SA 4.0 · Wikimedia Commons',
    );
    expect(img.getAttribute('src')).toMatch(/\/v1\/images\/img_stub\/thumb$/);
  });
});
