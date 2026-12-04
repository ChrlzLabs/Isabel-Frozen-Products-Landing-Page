import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSealedPackagingGeometryData,
  computeAspectThicknessScale,
  computeSealedHalfThickness,
  computeSeamHalfThickness,
  createDefaultSilhouetteContour,
  extractSilhouetteContourFromAlpha,
  mapGridToContourUv,
  sampleContourPerimeter,
} from './packaging-geometry-math';

/**
 * Synthesize a realistic curved-waist pouch alpha mask (like Skinless Longganisa)
 * where the waist pinches inward by ~6% and corners are gently rounded.
 */
function createPinchedPouchAlpha(width: number, height: number, waistPinch = 0.06): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = 1 - y / (height - 1);
    const waist = Math.sin(v * Math.PI) * waistPinch;
    const corner = Math.pow(Math.max(0, Math.abs(v - 0.5) * 2 - 0.82) / 0.18, 2) * 0.04;
    const leftEdge = 0.01 + waist + corner;
    const rightEdge = 0.99 - waist - corner;

    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const inside = u >= leftEdge && u <= rightEdge && v >= 0.01 && v <= 0.99;
      const idx = (y * width + x) * 4;
      rgba[idx] = 180;
      rgba[idx + 1] = 60;
      rgba[idx + 2] = 30;
      rgba[idx + 3] = inside ? 255 : 0;
    }
  }
  return rgba;
}

describe('packaging-geometry-math', () => {
  it('extracts pinched-waist silhouette contour cleanly from alpha intersection', () => {
    const front = createPinchedPouchAlpha(128, 128, 0.065);
    const back = createPinchedPouchAlpha(128, 128, 0.055);
    const contour = extractSilhouetteContourFromAlpha(front, back, 128, 128, 64);

    // Mid-waist must reflect the deeper ~7.5%+ inset of the conservative intersection
    const mid = Math.floor(contour.samples / 2);
    assert.ok(contour.leftU[mid] > 0.06, `expected pinched leftU > 0.06, got ${contour.leftU[mid]}`);
    assert.ok(contour.rightU[mid] < 0.94, `expected pinched rightU < 0.94, got ${contour.rightU[mid]}`);

    // Top/bottom shoulder wider than pinched waist
    assert.ok(contour.leftU[8] < contour.leftU[mid], 'shoulder should be wider than waist on left');
    assert.ok(contour.rightU[8] > contour.rightU[mid], 'shoulder should be wider than waist on right');
  });

  it('tapers sealed thickness smoothly to exact seamHalfZ on all 4 silhouette edges', () => {
    const cases = [
      { style: 'vacuum-contoured' as const, puff: 0.056, thick: 0.038, ratio: 1.42 },
      { style: 'flexible-pillow' as const, puff: 0.088, thick: 0.054, ratio: 0.758 },
      { style: 'vacuum-flat' as const, puff: 0.032, thick: 0.026, ratio: 0.583 },
    ];

    for (const c of cases) {
      const seam = computeSeamHalfThickness(c.ratio);
      const center = computeSealedHalfThickness(0.5, 0.5, c.style, c.puff, c.thick, c.ratio);
      assert.ok(center > seam * 5, `center thickness should exceed seam for ${c.style}`);

      // Every perimeter boundary sample must strictly equal seamHalfZ (zero open edge gap)
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        assert.equal(computeSealedHalfThickness(0, t, c.style, c.puff, c.thick, c.ratio), seam);
        assert.equal(computeSealedHalfThickness(1, t, c.style, c.puff, c.thick, c.ratio), seam);
        assert.equal(computeSealedHalfThickness(t, 0, c.style, c.puff, c.thick, c.ratio), seam);
        assert.equal(computeSealedHalfThickness(t, 1, c.style, c.puff, c.thick, c.ratio), seam);
      }
    }
  });

  it('normalizes landscape thickness so Skinless Longganisa and Cheezy Ham are not bloated', () => {
    const portraitScale = computeAspectThicknessScale(1.42);
    const longganisaScale = computeAspectThicknessScale(0.758);
    const hamScale = computeAspectThicknessScale(0.583);

    assert.equal(portraitScale, 1.0);
    assert.ok(longganisaScale < 0.65 && longganisaScale > 0.45);
    assert.ok(hamScale < 0.5 && hamScale > 0.36);

    const longganisa = buildSealedPackagingGeometryData(0.758, 'flexible-pillow', 0.088, 0.054);
    const ham = buildSealedPackagingGeometryData(0.583, 'vacuum-flat', 0.032, 0.026);

    // Full center depth (2 * maxCenterHalfZ) as a fraction of visual height (heightRatio)
    const longganisaDepthRatio = (2 * longganisa.maxCenterHalfZ) / 0.758;
    const hamDepthRatio = (2 * ham.maxCenterHalfZ) / 0.583;
    assert.ok(longganisaDepthRatio < 0.18, `Longganisa depth ratio too thick: ${longganisaDepthRatio}`);
    assert.ok(hamDepthRatio < 0.1, `Cheezy Ham depth ratio too thick: ${hamDepthRatio}`);
  });

  it('stitches front, back, and rim with zero positional gap and outward normals', () => {
    const rgba = createPinchedPouchAlpha(128, 128, 0.06);
    const contour = extractSilhouetteContourFromAlpha(rgba, rgba, 128, 128, 64);
    const segX = 16;
    const segY = 24;
    const data = buildSealedPackagingGeometryData(0.758, 'flexible-pillow', 0.088, 0.054, contour, segX, segY);

    const cols = segX + 1;
    const rimVertPairs = data.rim.positions.length / 6;
    assert.equal(rimVertPairs, 2 * (segX + segY) + 1);

    // Every rim vertex along bottom edge matches front & back boundary vertices exactly
    for (let i = 0; i <= segX; i++) {
      const fOff = i * 3;
      const rFrontOff = i * 6;
      const rBackOff = rFrontOff + 3;

      assert.equal(data.rim.positions[rFrontOff], data.front.positions[fOff]);
      assert.equal(data.rim.positions[rFrontOff + 1], data.front.positions[fOff + 1]);
      assert.equal(data.rim.positions[rFrontOff + 2], data.front.positions[fOff + 2]);

      assert.equal(data.rim.positions[rBackOff], data.back.positions[fOff]);
      assert.equal(data.rim.positions[rBackOff + 1], data.back.positions[fOff + 1]);
      assert.equal(data.rim.positions[rBackOff + 2], data.back.positions[fOff + 2]);

      assert.ok(Math.abs(data.front.positions[fOff + 2] - data.seamHalfZ) < 1e-6);
      assert.ok(Math.abs(data.back.positions[fOff + 2] + data.seamHalfZ) < 1e-6);
    }

    // Back UV mirroring: backU = 1 - frontU, backV = frontV (readable unmirrored at 180°)
    const centerIdx = Math.floor(segY / 2) * cols + Math.floor(segX / 4);
    assert.ok(Math.abs(data.back.uvs[centerIdx * 2] - (1 - data.front.uvs[centerIdx * 2])) < 1e-6);
    assert.equal(data.back.uvs[centerIdx * 2 + 1], data.front.uvs[centerIdx * 2 + 1]);

    // Front triangle normal points +Z, back triangle normal points -Z
    const checkTriNormalZ = (positions: Float32Array, indices: Uint32Array, triIdx: number) => {
      const a = indices[triIdx * 3] * 3;
      const b = indices[triIdx * 3 + 1] * 3;
      const c = indices[triIdx * 3 + 2] * 3;
      const abx = positions[b] - positions[a];
      const aby = positions[b + 1] - positions[a + 1];
      const acx = positions[c] - positions[a];
      const acy = positions[c + 1] - positions[a + 1];
      return abx * acy - aby * acx;
    };

    const midTri = Math.floor((segX * segY) / 2) * 2;
    assert.ok(checkTriNormalZ(data.front.positions, data.front.indices, midTri) > 0, 'Front normal must face +Z');
    assert.ok(checkTriNormalZ(data.back.positions, data.back.indices, midTri) < 0, 'Back normal must face -Z');

    // Perimeter normals point outward
    assert.ok(data.rim.normals !== undefined);
    const midBottom = Math.floor(segX / 2) * 6;
    assert.ok(data.rim.normals[midBottom + 1] < -0.5, 'Bottom rim normal must point outward (-Y)');
    const midRight = (segX + Math.floor(segY / 2)) * 6;
    assert.ok(data.rim.normals[midRight] > 0.5, 'Right rim normal must point outward (+X)');
  });

  it('produces monotonic UV mapping and normalized perimeter arc lengths', () => {
    const contour = createDefaultSilhouetteContour(32);
    const a = mapGridToContourUv(0.2, 0.3, contour);
    const b = mapGridToContourUv(0.8, 0.7, contour);
    assert.ok(b.uTex > a.uTex);
    assert.ok(b.vTex > a.vTex);

    const samples = sampleContourPerimeter(contour, 1.4, 12, 16);
    assert.equal(samples[0].tArc, 0);
    assert.ok(Math.abs(samples[samples.length - 1].tArc - 1) < 1e-6);
  });
});
