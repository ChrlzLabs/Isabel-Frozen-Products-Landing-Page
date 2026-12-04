import * as THREE from 'three';
import type { Product } from '../data/products';
import type { ProductTextureBundle } from './texture-manager';
import {
  buildSealedPackagingGeometryData,
  type PackagingMeshBuffers,
} from '../lib/packaging-geometry-math';

export interface ProductMeshInstance {
  group: THREE.Group;
  frontMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  backMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  rimMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  shadowMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  productId: string;
  heightRatio: number;
  setOpacity: (opacity: number, shadowIntensity?: number) => void;
  dispose: () => void;
}

let sharedShadowTexture: THREE.CanvasTexture | null = null;

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTexture) return sharedShadowTexture;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.48);
    grad.addColorStop(0, 'rgba(18, 15, 22, 0.56)');
    grad.addColorStop(0.45, 'rgba(18, 15, 22, 0.24)');
    grad.addColorStop(0.78, 'rgba(18, 15, 22, 0.06)');
    grad.addColorStop(1, 'rgba(18, 15, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedShadowTexture = tex;
  return tex;
}

function createBufferGeometryFromData(
  buffers: PackagingMeshBuffers,
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(buffers.uvs, 2));
  geom.setIndex(new THREE.BufferAttribute(buffers.indices, 1));
  if (buffers.normals) {
    geom.setAttribute('normal', new THREE.BufferAttribute(buffers.normals, 3));
  } else {
    geom.computeVertexNormals();
  }
  return geom;
}

function createPackagingMaterial(
  texture: THREE.Texture,
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, // Neutral tint preserves exact original packaging artwork
    map: texture,
    transparent: true,
    alphaTest: 0.5,
    opacity: 1,
    roughness: 0.65,
    metalness: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.6,
    specularIntensity: 0.16,
    envMapIntensity: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    toneMapped: false,
    side: THREE.FrontSide,
  });
}

export function createProductPackagingMesh(
  product: Product,
  bundle: ProductTextureBundle,
): ProductMeshInstance {
  const heightRatio = bundle.heightRatio;
  const group = new THREE.Group();
  group.name = `packaging-${product.id}`;
  group.userData = { productId: product.id };

  const sealedData = buildSealedPackagingGeometryData(
    heightRatio,
    product.packagingStyle,
    product.puffAmount,
    product.thickness,
    bundle.contour,
    36,
    52,
  );

  // Front face: silhouette-conforming surface with outward +Z normals and 1:1 artwork UVs
  const frontGeometry = createBufferGeometryFromData(sealedData.front);
  const frontMaterial = createPackagingMaterial(bundle.frontTexture);
  const frontMesh = new THREE.Mesh(frontGeometry, frontMaterial);
  frontMesh.name = `${product.id}-front`;
  frontMesh.userData = { productId: product.id, isPackagingClickable: true };
  group.add(frontMesh);

  // Back face: shares exact (x, y) silhouette contour with z = -halfZ, outward -Z normals,
  // and unmirrored UVs (1 - uTex, vTex) so the back label reads accurately at 180° rotation
  const backGeometry = createBufferGeometryFromData(sealedData.back);
  const backMaterial = createPackagingMaterial(bundle.backTexture);
  const backMesh = new THREE.Mesh(backGeometry, backMaterial);
  backMesh.name = `${product.id}-back`;
  backMesh.userData = { productId: product.id, isPackagingClickable: true };
  group.add(backMesh);

  // Continuous heat-sealed perimeter seam: shares exact boundary vertices with front & back
  // and uses edge-sampled sRGB colors directly from the authentic front & back packaging assets
  const rimGeometry = createBufferGeometryFromData(sealedData.rim);
  const rimMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: bundle.rimTexture,
    roughness: 0.65,
    metalness: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.6,
    specularIntensity: 0.12,
    envMapIntensity: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    toneMapped: false,
    transparent: true,
    opacity: 1,
    side: THREE.FrontSide,
  });
  const rimMesh = new THREE.Mesh(rimGeometry, rimMaterial);
  rimMesh.name = `${product.id}-rim`;
  rimMesh.userData = { productId: product.id, isPackagingClickable: true };
  group.add(rimMesh);

  // Soft contact shadow plane directly beneath the pack
  const shadowGeometry = new THREE.PlaneGeometry(1.18, 0.42);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeometry, shadowMaterial);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, -heightRatio * 0.5 - 0.1, -0.02);
  shadowMesh.name = `${product.id}-shadow`;
  group.add(shadowMesh);

  const setOpacity = (opacity: number, shadowIntensity = 1) => {
    const clamped = Math.max(0, Math.min(1, opacity));
    const shadowClamped = Math.max(0, Math.min(1.5, shadowIntensity));
    const visible = clamped > 0.01;
    group.visible = visible;
    frontMaterial.opacity = clamped;
    backMaterial.opacity = clamped;
    rimMaterial.opacity = clamped;
    shadowMaterial.opacity = clamped * 0.32 * shadowClamped;
  };

  const dispose = () => {
    frontGeometry.dispose();
    backGeometry.dispose();
    rimGeometry.dispose();
    shadowGeometry.dispose();
    frontMaterial.dispose();
    backMaterial.dispose();
    rimMaterial.dispose();
    shadowMaterial.dispose();
  };

  return {
    group,
    frontMesh,
    backMesh,
    rimMesh,
    shadowMesh,
    productId: product.id,
    heightRatio,
    setOpacity,
    dispose,
  };
}
