import * as THREE from 'three';
import { blockKey } from './worldGenerator';

const _blockCenter = new THREE.Vector3();

export function isWithinReach(playerPos, x, y, z, maxReach) {
  return playerPos.distanceTo(_blockCenter.set(x, y, z)) <= maxReach;
}

export function raycastBlocks(camera, blocks, maxReach = 5) {
  const blockSet = new Set(blocks.map((b) => blockKey(b.x, b.y, b.z)));
  const playerPos = camera.position;

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

  const origin = raycaster.ray.origin;
  const direction = raycaster.ray.direction;

  let t = 0;
  const step = 0.05;
  const maxRayTravel = maxReach + 2;
  let prevGx;
  let prevGy;
  let prevGz;

  while (t < maxRayTravel) {
    const px = origin.x + direction.x * t;
    const py = origin.y + direction.y * t;
    const pz = origin.z + direction.z * t;
    const gx = Math.round(px);
    const gy = Math.round(py);
    const gz = Math.round(pz);

    if (blockSet.has(blockKey(gx, gy, gz))) {
      if (!isWithinReach(playerPos, gx, gy, gz, maxReach)) {
        return null;
      }

      const normal = new THREE.Vector3(
        prevGx !== undefined ? prevGx - gx : 0,
        prevGy !== undefined ? prevGy - gy : 1,
        prevGz !== undefined ? prevGz - gz : 0
      );
      if (normal.lengthSq() === 0) normal.set(0, 1, 0);
      else normal.normalize();

      return {
        x: gx,
        y: gy,
        z: gz,
        point: new THREE.Vector3(px, py, pz),
        normal,
      };
    }

    prevGx = gx;
    prevGy = gy;
    prevGz = gz;
    t += step;
  }

  return null;
}
