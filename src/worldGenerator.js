export const WORLD_HALF = 50;
export const SPAWN_CLEAR_RADIUS = 6;

export function blockKey(x, y, z) {
  return `${x},${y},${z}`;
}

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function setBlock(map, x, y, z, type) {
  map.set(blockKey(x, y, z), { x, y, z, type });
}

function placeTree(map, x, z, rand) {
  const height = 4 + Math.floor(rand() * 3);

  for (let y = 1; y <= height; y++) {
    setBlock(map, x, y, z, 'wood');
  }

  const top = height;
  for (let dy = 0; dy <= 2; dy++) {
    const radius = dy < 2 ? 2 : 1;
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (Math.abs(dx) === radius && Math.abs(dz) === radius && dy === 2) continue;
        if (dx === 0 && dz === 0 && dy === 0) continue;
        setBlock(map, x + dx, top + dy, z + dz, 'leaves');
      }
    }
  }
}

export function createInitialWorld() {
  const blockMap = new Map();
  const rand = seededRandom(12345);

  for (let x = -WORLD_HALF; x < WORLD_HALF; x++) {
    for (let z = -WORLD_HALF; z < WORLD_HALF; z++) {
      setBlock(blockMap, x, 0, z, 'grass');
      setBlock(blockMap, x, -1, z, 'dirt');
      for (let y = -4; y < -1; y++) {
        setBlock(blockMap, x, y, z, 'stone');
      }
    }
  }

  for (let x = -WORLD_HALF; x < WORLD_HALF; x++) {
    for (let z = -WORLD_HALF; z < WORLD_HALF; z++) {
      if (x * x + z * z < SPAWN_CLEAR_RADIUS * SPAWN_CLEAR_RADIUS) continue;
      if (rand() > 0.028) continue;
      placeTree(blockMap, x, z, rand);
    }
  }

  return Array.from(blockMap.values());
}
