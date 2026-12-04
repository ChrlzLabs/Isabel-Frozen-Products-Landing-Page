import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveThemeFromRgb,
  extractDominantColorFromRgba,
  isQualifiedPackagingPixel,
  pickAccessibleForeground,
  rgbToHex,
  runDeterministicKMeans,
} from './color-extraction';

test('pixel filter rejects transparent, near-white plastic, neutral grey, and dark shadows', () => {
  assert.equal(isQualifiedPackagingPixel(50, 150, 40, 100), false); // transparent
  assert.equal(isQualifiedPackagingPixel(245, 245, 245, 255), false); // near-white glare
  assert.equal(isQualifiedPackagingPixel(140, 140, 140, 255), false); // neutral plastic
  assert.equal(isQualifiedPackagingPixel(15, 18, 12, 255), false); // dark shadow
  assert.equal(isQualifiedPackagingPixel(46, 134, 34, 255), true); // printed leaf green
});

test('extractDominantColorFromRgba prioritizes printed upper packaging band over meat window', () => {
  const width = 100;
  const height = 120;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (y < 32) {
        // Printed green header shoulders + red Isabel logo in center
        if (x >= 30 && x <= 70) {
          data[idx] = 185;
          data[idx + 1] = 16;
          data[idx + 2] = 22;
          data[idx + 3] = 255;
        } else {
          data[idx] = 48;
          data[idx + 1] = 132;
          data[idx + 2] = 28;
          data[idx + 3] = 255;
        }
      } else {
        // Lower meat photograph window (reddish-brown meat)
        data[idx] = 190;
        data[idx + 1] = 42;
        data[idx + 2] = 32;
        data[idx + 3] = 255;
      }
    }
  }

  const result = extractDominantColorFromRgba(data, width, height);
  assert.ok(result !== null);
  assert.equal(rgbToHex(result.rgb), '#30841C');
});

test('K-means clustering is deterministic and picks accessible WCAG foreground colors', () => {
  const samples = [
    ...Array.from({ length: 30 }, () => ({ r: 244, g: 186, b: 12 })),
    ...Array.from({ length: 8 }, () => ({ r: 180, g: 24, b: 24 })),
  ];
  const clusters = runDeterministicKMeans(samples, 3);
  assert.ok(clusters.length >= 2);
  assert.equal(rgbToHex(clusters[0].centroid), '#F4BA0C');

  // Bright yellow background should pick dark ink (#1D1A22)
  assert.equal(pickAccessibleForeground({ r: 244, g: 186, b: 12 }), '#1D1A22');
  // Deep crimson background should pick cream (#F8F2EA)
  assert.equal(pickAccessibleForeground({ r: 126, g: 12, b: 14 }), '#F8F2EA');

  const theme = deriveThemeFromRgb('cheezy-ham', { r: 244, g: 186, b: 12 }, 30);
  assert.equal(theme.primaryHex, '#F4BA0C');
  assert.equal(theme.foregroundHex, '#1D1A22');
  assert.match(theme.lightHex, /^#[0-9A-F]{6}$/);
  assert.match(theme.darkHex, /^#[0-9A-F]{6}$/);
});
