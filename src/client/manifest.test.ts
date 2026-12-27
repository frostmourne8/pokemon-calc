import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

interface ManifestIcon {
  readonly src: string;
  readonly sizes: string;
  readonly purpose: string;
}

interface Manifest {
  readonly icons: readonly ManifestIcon[];
}

function readManifest(): Manifest {
  return JSON.parse(readFileSync(`${ROOT}public/manifest.webmanifest`, 'utf8')) as Manifest;
}

/** A PNG stores its width and height as big-endian numbers at bytes 16 and 20. */
function pngSize(path: string): string {
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

describe('web manifest', () => {
  it('opens in its own window, starting at the home page', () => {
    expect(readManifest()).toMatchObject({
      name: 'PokeCalc',
      short_name: 'PokeCalc',
      start_url: '/',
      scope: '/',
      display: 'standalone',
    });
  });

  it('has the icons Android needs, each at its stated size', () => {
    const { icons } = readManifest();
    expect(icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
    expect(icons.map(({ src }) => pngSize(`${ROOT}public${src}`))).toEqual(
      icons.map(({ sizes }) => sizes),
    );
  });

  it('is linked from the page, with an icon for iPhone and iPad', () => {
    const html = readFileSync(`${ROOT}index.html`, 'utf8');
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />');
    expect(existsSync(`${ROOT}public/icons/apple-touch-icon.png`)).toBe(true);
  });
});
