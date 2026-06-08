import * as THREE from 'three';

const SIZE = 16;

function createTexture(drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, SIZE);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function sprinkle(ctx, size, colors, count = 30) {
  for (let i = 0; i < count; i++) {
    const x = Math.floor(Math.random() * size);
    const y = Math.floor(Math.random() * size);
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    ctx.fillRect(x, y, 1, 1);
  }
}

function drawGrassTop(ctx, size) {
  ctx.fillStyle = '#5a9e2f';
  ctx.fillRect(0, 0, size, size);
  sprinkle(ctx, size, ['#4a8525', '#6bb238', '#3d6e1e'], 45);
}

function drawGrassSide(ctx, size) {
  const grassH = Math.floor(size * 0.3);
  ctx.fillStyle = '#5a9e2f';
  ctx.fillRect(0, 0, size, grassH);
  sprinkle(ctx, size, ['#4a8525', '#6bb238'], 12);

  ctx.fillStyle = '#8B6914';
  ctx.fillRect(0, grassH, size, size - grassH);
  sprinkle(ctx, size, ['#6b4f10', '#9a7520', '#7a5a18'], 25);
}

function drawDirt(ctx, size) {
  ctx.fillStyle = '#8B6914';
  ctx.fillRect(0, 0, size, size);
  sprinkle(ctx, size, ['#6b4f10', '#9a7520', '#7a5a18', '#5c4210'], 50);
}

function drawStone(ctx, size) {
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, size, size);
  sprinkle(ctx, size, ['#6e6e6e', '#a0a0a0', '#787878', '#959595'], 55);
  for (let i = 0; i < 8; i++) {
    const x = Math.floor(Math.random() * (size - 2));
    const y = Math.floor(Math.random() * (size - 2));
    ctx.fillStyle = Math.random() > 0.5 ? '#6e6e6e' : '#a5a5a5';
    ctx.fillRect(x, y, 2, 1);
  }
}

function drawWoodSide(ctx, size) {
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? '#5a3818' : '#7a5030';
    ctx.fillRect(x, 0, 1, size);
  }
  sprinkle(ctx, size, ['#4a2e12', '#8a5a35'], 15);
}

function drawWoodTop(ctx, size) {
  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = '#c49a6c';
  ctx.fillRect(0, 0, size, size);
  for (let r = 1; r < size / 2; r++) {
    const shade = r % 2 === 0 ? '#b88a5c' : '#d4aa7c';
    ctx.strokeStyle = shade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  sprinkle(ctx, size, ['#a07848', '#deb888'], 10);
}

function drawSand(ctx, size) {
  ctx.fillStyle = '#d4c48a';
  ctx.fillRect(0, 0, size, size);
  sprinkle(ctx, size, ['#c4b47a', '#e4d49a', '#b8a86e', '#ddd0a0'], 50);
}

function drawLeaves(ctx, size) {
  ctx.fillStyle = '#3d8b2f';
  ctx.fillRect(0, 0, size, size);
  sprinkle(ctx, size, ['#2d6b22', '#4da63c', '#358028', '#52b840'], 40);
}

const TEXTURES = {
  grassTop: createTexture(drawGrassTop),
  grassSide: createTexture(drawGrassSide),
  dirt: createTexture(drawDirt),
  stone: createTexture(drawStone),
  woodSide: createTexture(drawWoodSide),
  woodTop: createTexture(drawWoodTop),
  sand: createTexture(drawSand),
  leaves: createTexture(drawLeaves),
};

function makeMat(map) {
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
}

function createAtlas(drawFns) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE * drawFns.length;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');

  drawFns.forEach((drawFn, i) => {
    const tile = document.createElement('canvas');
    tile.width = SIZE;
    tile.height = SIZE;
    drawFn(tile.getContext('2d'), SIZE);
    ctx.drawImage(tile, i * SIZE, 0);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function assignFaceUv(uv, faceIndex, col, totalCols) {
  const u0 = col / totalCols;
  const u1 = (col + 1) / totalCols;
  const base = faceIndex * 4;
  uv.setXY(base, u0, 1);
  uv.setXY(base + 1, u1, 1);
  uv.setXY(base + 2, u0, 0);
  uv.setXY(base + 3, u1, 0);
}

function createAtlasBox(topCol, sideCol, bottomCol, totalCols) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const uv = geometry.attributes.uv;
  [0, 1, 4, 5].forEach((face) => assignFaceUv(uv, face, sideCol, totalCols));
  assignFaceUv(uv, 2, topCol, totalCols);
  assignFaceUv(uv, 3, bottomCol, totalCols);
  return geometry;
}

const GRASS_ATLAS = createAtlas([drawGrassTop, drawGrassSide, drawDirt]);
const WOOD_ATLAS = createAtlas([drawWoodTop, drawWoodSide]);

const SHARED_BOX = new THREE.BoxGeometry(1, 1, 1);
const GRASS_BOX = createAtlasBox(0, 1, 2, 3);
const WOOD_BOX = createAtlasBox(0, 1, 0, 2);

const MATERIAL_CACHE = {};

export function getBlockMaterials(type) {
  if (MATERIAL_CACHE[type]) return MATERIAL_CACHE[type];

  switch (type) {
    case 'grass':
      MATERIAL_CACHE[type] = [
        makeMat(TEXTURES.grassSide),
        makeMat(TEXTURES.grassSide),
        makeMat(TEXTURES.grassTop),
        makeMat(TEXTURES.dirt),
        makeMat(TEXTURES.grassSide),
        makeMat(TEXTURES.grassSide),
      ];
      break;
    case 'dirt':
      MATERIAL_CACHE[type] = makeMat(TEXTURES.dirt);
      break;
    case 'stone':
      MATERIAL_CACHE[type] = makeMat(TEXTURES.stone);
      break;
    case 'wood':
      MATERIAL_CACHE[type] = [
        makeMat(TEXTURES.woodSide),
        makeMat(TEXTURES.woodSide),
        makeMat(TEXTURES.woodTop),
        makeMat(TEXTURES.woodTop),
        makeMat(TEXTURES.woodSide),
        makeMat(TEXTURES.woodSide),
      ];
      break;
    case 'sand':
      MATERIAL_CACHE[type] = makeMat(TEXTURES.sand);
      break;
    case 'leaves':
      MATERIAL_CACHE[type] = makeMat(TEXTURES.leaves);
      break;
    default:
      MATERIAL_CACHE[type] = makeMat(TEXTURES.dirt);
  }

  return MATERIAL_CACHE[type];
}

const INSTANCED_MATERIAL_CACHE = {};

export function getInstancedGeometry(type) {
  switch (type) {
    case 'grass':
      return GRASS_BOX;
    case 'wood':
      return WOOD_BOX;
    default:
      return SHARED_BOX;
  }
}

export function getInstancedMaterial(type) {
  if (INSTANCED_MATERIAL_CACHE[type]) return INSTANCED_MATERIAL_CACHE[type];

  switch (type) {
    case 'grass':
      INSTANCED_MATERIAL_CACHE[type] = makeMat(GRASS_ATLAS);
      break;
    case 'wood':
      INSTANCED_MATERIAL_CACHE[type] = makeMat(WOOD_ATLAS);
      break;
    case 'dirt':
      INSTANCED_MATERIAL_CACHE[type] = makeMat(TEXTURES.dirt);
      break;
    case 'stone':
      INSTANCED_MATERIAL_CACHE[type] = makeMat(TEXTURES.stone);
      break;
    case 'sand':
      INSTANCED_MATERIAL_CACHE[type] = makeMat(TEXTURES.sand);
      break;
    case 'leaves':
      INSTANCED_MATERIAL_CACHE[type] = makeMat(TEXTURES.leaves);
      break;
    default:
      INSTANCED_MATERIAL_CACHE[type] = makeMat(TEXTURES.dirt);
  }

  return INSTANCED_MATERIAL_CACHE[type];
}

export function getBlockPreviewStyle(type) {
  const previewMap = {
    grass: TEXTURES.grassTop,
    dirt: TEXTURES.dirt,
    stone: TEXTURES.stone,
    wood: TEXTURES.woodSide,
    sand: TEXTURES.sand,
    leaves: TEXTURES.leaves,
  };
  const tex = previewMap[type];
  if (!tex?.image) return { background: '#8B6914' };
  return {
    backgroundImage: `url(${tex.image.toDataURL()})`,
    backgroundSize: 'cover',
    imageRendering: 'pixelated',
  };
}
