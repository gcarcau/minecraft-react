import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Edges, PointerLockControls, Sky } from '@react-three/drei';
import { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import * as THREE from 'three';
import {
  getInstancedGeometry,
  getInstancedMaterial,
  getBlockPreviewStyle,
} from './blockTextures';
import { createInitialWorld } from './worldGenerator';
import { isWithinReach, raycastBlocks } from './voxelRaycast';
import Pig, { Egg } from './Pig';

const BLOCK_TYPES = {
  grass: { label: 'Herbe' },
  dirt: { label: 'Terre' },
  stone: { label: 'Pierre' },
  wood: { label: 'Bois' },
  sand: { label: 'Sable' },
  egg: { label: 'Oeuf de cochon' },
};

const BLOCK_TYPE_LIST = Object.keys(BLOCK_TYPES);

const PLAYER_HEIGHT = 1.6;
const PLAYER_RADIUS = 0.3;
const MOVE_SPEED = 6;
const FLY_SPEED = 10;
const GRAVITY = -25;
const JUMP_FORCE = 9;
const DOUBLE_TAP_MS = 350;
const BLOCK_HALF = 0.5;
const TARGET_MAX_DISTANCE = 10;

function InstancedBlockGroup({ type, blocks }) {
  const meshRef = useRef();
  const geometry = useMemo(() => getInstancedGeometry(type), [type]);
  const material = useMemo(() => getInstancedMaterial(type), [type]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    blocks.forEach((block, i) => {
      dummy.position.set(block.x, block.y, block.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = blocks.length;
  }, [blocks, dummy]);

  if (blocks.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, blocks.length]}
      name="block"
      frustumCulled={false}
    />
  );
}

function World({ blocks }) {
  const byType = useMemo(() => {
    const groups = {};
    for (const block of blocks) {
      if (!groups[block.type]) groups[block.type] = [];
      groups[block.type].push(block);
    }
    return groups;
  }, [blocks]);

  return (
    <>
      {Object.entries(byType).map(([type, typeBlocks]) => (
        <InstancedBlockGroup
          key={`${type}-${typeBlocks.length}`}
          type={type}
          blocks={typeBlocks}
        />
      ))}
    </>
  );
}

function getPlayerAABB(pos) {
  return {
    minX: pos.x - PLAYER_RADIUS,
    maxX: pos.x + PLAYER_RADIUS,
    minY: pos.y - PLAYER_HEIGHT,
    maxY: pos.y,
    minZ: pos.z - PLAYER_RADIUS,
    maxZ: pos.z + PLAYER_RADIUS,
  };
}

function getBlockAABB(block) {
  return {
    minX: block.x - BLOCK_HALF,
    maxX: block.x + BLOCK_HALF,
    minY: block.y - BLOCK_HALF,
    maxY: block.y + BLOCK_HALF,
    minZ: block.z - BLOCK_HALF,
    maxZ: block.z + BLOCK_HALF,
  };
}

function aabbIntersect(a, b) {
  return (
    a.minX < b.maxX &&
    a.maxX > b.minX &&
    a.minY < b.maxY &&
    a.maxY > b.minY &&
    a.minZ < b.maxZ &&
    a.maxZ > b.minZ
  );
}

function collidesAt(blocks, pos) {
  const player = getPlayerAABB(pos);
  return blocks.some((block) => aabbIntersect(player, getBlockAABB(block)));
}

function getSupportHeight(blocks, x, z, feetY) {
  let top = -Infinity;
  const minX = x - PLAYER_RADIUS;
  const maxX = x + PLAYER_RADIUS;
  const minZ = z - PLAYER_RADIUS;
  const maxZ = z + PLAYER_RADIUS;

  for (const block of blocks) {
    const b = getBlockAABB(block);
    if (minX < b.maxX && maxX > b.minX && minZ < b.maxZ && maxZ > b.minZ) {
      const blockTop = b.maxY;
      if (blockTop <= feetY + 0.1) {
        top = Math.max(top, blockTop);
      }
    }
  }
  return top;
}

function isPlayerInsideBlock(x, y, z, playerPos) {
  return collidesAt([{ x, y, z }], playerPos);
}

const HAND_SKIN = '#d4a574';
const ARM_COLOR = '#b8845a';

function HeldHand({ selectedType }) {
  const { camera } = useThree();
  const groupRef = useRef();
  const innerRef = useRef();
  const swayRef = useRef(0);

  const blockGeometry = useMemo(
    () => getInstancedGeometry(selectedType),
    [selectedType]
  );
  const blockMaterial = useMemo(() => {
    const mat = getInstancedMaterial(selectedType);
    const clone = Array.isArray(mat)
      ? mat.map((m) => m.clone())
      : mat.clone();
    const mats = Array.isArray(clone) ? clone : [clone];
    mats.forEach((m) => {
      m.depthTest = false;
      m.depthWrite = false;
    });
    return clone;
  }, [selectedType]);

  const armMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: ARM_COLOR,
        roughness: 0.95,
        depthTest: false,
        depthWrite: false,
      }),
    []
  );

  const handMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: HAND_SKIN,
        roughness: 0.95,
        depthTest: false,
        depthWrite: false,
      }),
    []
  );

  useFrame((_, delta) => {
    const group = groupRef.current;
    const inner = innerRef.current;
    if (!group || !inner) return;

    if (!document.pointerLockElement) {
      group.visible = false;
      return;
    }

    group.visible = true;
    group.position.copy(camera.position);
    group.quaternion.copy(camera.quaternion);

    swayRef.current += delta * 6;
    inner.position.y = -0.42 + Math.sin(swayRef.current) * 0.025;
    inner.rotation.z = 0.08 + Math.sin(swayRef.current * 0.5) * 0.04;
  });

  return (
    <group ref={groupRef} visible={false} renderOrder={10}>
      <group
        ref={innerRef}
        position={[0.58, -0.42, -0.72]}
        rotation={[0.12, -0.42, 0.08]}
      >
        <mesh position={[0.04, -0.22, 0.04]} material={armMaterial}>
          <boxGeometry args={[0.24, 0.52, 0.24]} />
        </mesh>
        <mesh position={[0.08, 0.04, 0.08]} material={handMaterial}>
          <boxGeometry args={[0.3, 0.3, 0.3]} />
        </mesh>
        <mesh
          geometry={blockGeometry}
          material={blockMaterial}
          position={[0.1, 0.24, 0.14]}
          scale={[0.4, 0.4, 0.4]}
          rotation={[0.15, 0.55, 0.05]}
        />
      </group>
    </group>
  );
}

function BlockHighlight({ blocks }) {
  const { camera } = useThree();
  const meshRef = useRef();
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    if (!document.pointerLockElement) {
      mesh.visible = false;
      return;
    }

    const hit = raycastBlocks(camera, blocksRef.current, TARGET_MAX_DISTANCE);
    mesh.visible = Boolean(hit);
    if (hit) mesh.position.set(hit.x, hit.y, hit.z);
  });

  return (
    <mesh ref={meshRef} visible={false} renderOrder={1}>
      <boxGeometry args={[1.005, 1.005, 1.005]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      <Edges color="#000000" />
    </mesh>
  );
}

function GameControls({ blocks, setBlocks, selectedType, onLockChange, onFlyingChange, eggs, setEggs, hatchEgg }) {
  const { camera } = useThree();
  const keys = useRef({});
  const velocityY = useRef(0);
  const onGround = useRef(false);
  const flying = useRef(false);
  const lastSpaceTap = useRef(0);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat) {
        const now = Date.now();
        if (now - lastSpaceTap.current < DOUBLE_TAP_MS) {
          flying.current = !flying.current;
          velocityY.current = 0;
          onFlyingChange(flying.current);
          lastSpaceTap.current = 0;
          keys.current.Space = true;
          return;
        }
        lastSpaceTap.current = now;
      }

      keys.current[e.code] = true;

      const typeKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
      const typeIndex = typeKeys.indexOf(e.code);
      if (typeIndex >= 0) {
        window.dispatchEvent(
          new CustomEvent('selectBlockType', { detail: BLOCK_TYPE_LIST[typeIndex] })
        );
      }
    };

    const onKeyUp = (e) => {
      keys.current[e.code] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const handleMouseDown = (e) => {
      if (!document.pointerLockElement) return;

      const hit = raycastBlocks(camera, blocksRef.current, TARGET_MAX_DISTANCE);
      if (!hit) return;

      if (e.button === 0) {
        setBlocks((prev) =>
          prev.filter((b) => !(b.x === hit.x && b.y === hit.y && b.z === hit.z))
        );
      } else if (e.button === 2) {
        const nx = Math.round(hit.point.x + hit.normal.x * 0.5);
        const ny = Math.round(hit.point.y + hit.normal.y * 0.5);
        const nz = Math.round(hit.point.z + hit.normal.z * 0.5);

        if (isPlayerInsideBlock(nx, ny, nz, camera.position)) {
          return;
        }

        if (!isWithinReach(camera.position, nx, ny, nz, TARGET_MAX_DISTANCE)) {
          return;
        }

        // Si le type sélectionné est 'egg', placer un oeuf au lieu d'un bloc
        if (selectedType === 'egg') {
          // Trouver la hauteur du sol sous le bloc visé
          const supportY = ny + 1;
          const eggPos = [nx, supportY + 0.45, nz];
          setEggs((prev) => [...prev, { position: eggPos }]);
          return;
        }

        setBlocks((prev) => {
          if (prev.some((b) => b.x === nx && b.y === ny && b.z === nz)) {
            return prev;
          }
          return [...prev, { x: nx, y: ny, z: nz, type: selectedType }];
        });
      }
    };

    const preventContextMenu = (e) => e.preventDefault();

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('contextmenu', preventContextMenu);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('contextmenu', preventContextMenu);
    };
  }, [camera, setBlocks, selectedType]);

  useFrame((_, delta) => {
    const currentBlocks = blocksRef.current;

    const tryMoveAxis = (axis, amount) => {
      const prev = camera.position[axis];
      camera.position[axis] += amount;
      if (collidesAt(currentBlocks, camera.position)) {
        camera.position[axis] = prev;
      }
    };

    if (flying.current) {
      // Mode vol : ZQSD = déplacement horizontal, Espace = monter, Shift = descendre
      const flyDir = new THREE.Vector3();

      // ZQSD/WASD = déplacement horizontal (avant/arrière par rapport à la caméra)
      if (keys.current.KeyW || keys.current.KeyZ) flyDir.z -= 1;
      if (keys.current.KeyS) flyDir.z += 1;
      if (keys.current.KeyA || keys.current.KeyQ) flyDir.x -= 1;
      if (keys.current.KeyD) flyDir.x += 1;

      // Espace = monter, Shift = descendre (direction Y mondiale)
      if (keys.current.Space) flyDir.y += 1;
      if (keys.current.ShiftLeft || keys.current.ShiftRight) flyDir.y -= 1;

      if (flyDir.lengthSq() > 0) {
        flyDir.normalize();
        // Appliquer la rotation de la caméra uniquement pour le mouvement horizontal (XZ)
        const horizontalDir = new THREE.Vector3(flyDir.x, 0, flyDir.z);
        if (horizontalDir.lengthSq() > 0) {
          horizontalDir.normalize();
          horizontalDir.applyQuaternion(camera.quaternion);
          tryMoveAxis('x', horizontalDir.x * FLY_SPEED * delta);
          tryMoveAxis('z', horizontalDir.z * FLY_SPEED * delta);
        }
        // Le mouvement vertical est absolu (ne suit pas la caméra)
        tryMoveAxis('y', flyDir.y * FLY_SPEED * delta);
      }

      velocityY.current = 0;
      onGround.current = false;
      return;
    }

    // Mode normal (non vol)
    const direction = new THREE.Vector3();

    if (keys.current.KeyW || keys.current.KeyZ) direction.z -= 1;
    if (keys.current.KeyS) direction.z += 1;
    if (keys.current.KeyA || keys.current.KeyQ) direction.x -= 1;
    if (keys.current.KeyD) direction.x += 1;

    if (direction.lengthSq() > 0) {
      direction.normalize();
      direction.applyQuaternion(camera.quaternion);
      direction.y = 0;
      direction.normalize();
    }

    tryMoveAxis('x', direction.x * MOVE_SPEED * delta);
    tryMoveAxis('z', direction.z * MOVE_SPEED * delta);

    if (keys.current.Space && onGround.current) {
      velocityY.current = JUMP_FORCE;
      onGround.current = false;
    }

    velocityY.current += GRAVITY * delta;

    const prevY = camera.position.y;
    camera.position.y += velocityY.current * delta;

    if (collidesAt(currentBlocks, camera.position)) {
      camera.position.y = prevY;

      if (velocityY.current < 0) {
        const feetY = camera.position.y - PLAYER_HEIGHT;
        const support = getSupportHeight(
          currentBlocks,
          camera.position.x,
          camera.position.z,
          feetY
        );
        if (support > -Infinity) {
          camera.position.y = support + PLAYER_HEIGHT;
        }
        velocityY.current = 0;
        onGround.current = true;
      } else {
        velocityY.current = 0;
        onGround.current = false;
      }
    } else {
      const feetY = camera.position.y - PLAYER_HEIGHT;
      const support = getSupportHeight(
        currentBlocks,
        camera.position.x,
        camera.position.z,
        feetY
      );

      if (support > -Infinity && feetY <= support + 0.05 && velocityY.current <= 0) {
        camera.position.y = support + PLAYER_HEIGHT;
        velocityY.current = 0;
        onGround.current = true;
      } else {
        onGround.current = false;
      }
    }

    if (camera.position.y < -30) {
      const respawnSupport = getSupportHeight(
        currentBlocks,
        0,
        0,
        Infinity
      );
      camera.position.set(0, respawnSupport + PLAYER_HEIGHT, 0);
      velocityY.current = 0;
      onGround.current = true;
    }
  });

  return (
    <>
      <HeldHand selectedType={selectedType} />
      <BlockHighlight blocks={blocks} />
      <PointerLockControls
        onLock={() => onLockChange(true)}
        onUnlock={() => onLockChange(false)}
      />
    </>
  );
}

// Couleurs des faces des blocs pour la hotbar 3D
const BLOCK_COLORS = {
  grass: { top: '#5a8f29', side: '#6b8f3a', bottom: '#8b6b3a' },
  dirt: { top: '#8b6b3a', side: '#8b6b3a', bottom: '#7a5c2f' },
  stone: { top: '#808080', side: '#757575', bottom: '#6a6a6a' },
  wood: { top: '#9e8460', side: '#6b4c2a', bottom: '#9e8460' },
  sand: { top: '#d4c588', side: '#c8b880', bottom: '#bcae78' },
  egg: { top: '#f5f5dc', side: '#ffe4b5', bottom: '#e8d8c0' },
};

// Bloc 3D CSS pour la hotbar
function CSS3DBlock({ blockType }) {
  const colors = BLOCK_COLORS[blockType] || BLOCK_COLORS.stone;
  const size = 28;
  const half = size / 2;

  // Style de base pour les faces
  const faceStyle = {
    position: 'absolute',
    width: size,
    height: size,
    backgroundColor: '#888',
    border: '1px solid rgba(0,0,0,0.2)',
    backfaceVisibility: 'hidden',
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        position: 'relative',
        transformStyle: 'preserve-3d',
        animation: `hotbarBlockSpin 8s linear infinite`,
      }}
    >
      {/* Face avant */}
      <div style={{ ...faceStyle, backgroundColor: colors.side, transform: `translateZ(${half}px) translateY(${half}px)` }} />
      {/* Face arrière */}
      <div style={{ ...faceStyle, backgroundColor: colors.side, transform: `rotateY(180deg) translateZ(${half}px) translateY(${half}px)` }} />
      {/* Face gauche */}
      <div style={{ ...faceStyle, backgroundColor: colors.side, transform: `rotateY(-90deg) translateZ(${half}px) translateY(${half}px)` }} />
      {/* Face droite */}
      <div style={{ ...faceStyle, backgroundColor: colors.side, transform: `rotateY(90deg) translateZ(${half}px) translateY(${half}px)` }} />
      {/* Face haut */}
      <div style={{ ...faceStyle, backgroundColor: colors.top, transform: `rotateX(90deg) translateZ(${half}px) translateX(${half}px)` }} />
      {/* Face bas */}
      <div style={{ ...faceStyle, backgroundColor: colors.bottom, transform: `rotateX(-90deg) translateZ(${half}px) translateX(${half}px)` }} />
    </div>
  );
}

// Hotbar slot avec aperçu 3D du bloc
function HotbarSlot({ blockType, index, isSelected }) {
  return (
    <div
      style={{
        width: 48,
        height: 48,
        background: isSelected
          ? 'rgba(255, 255, 255, 0.25)'
          : 'rgba(0, 0, 0, 0.5)',
        border: isSelected ? '3px solid #fff' : '2px solid rgba(255,255,255,0.3)',
        borderRadius: 4,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'visible',
        transform: isSelected ? 'scale(1.15)' : 'scale(1)',
        transition: 'transform 0.2s ease, background 0.2s ease, border 0.2s ease',
      }}
    >
      {/* Numéro du slot */}
      <div
        style={{
          position: 'absolute',
          top: 2,
          left: 4,
          color: 'rgba(255,255,255,0.6)',
          fontFamily: 'monospace',
          fontSize: 10,
          fontWeight: 'bold',
          textShadow: '1px 1px 1px #000',
          zIndex: 2,
        }}
      >
        {index + 1}
      </div>
      {/* Bloc 3D */}
      <div
        style={{
          position: 'relative',
          width: 32,
          height: 32,
          overflow: 'visible',
        }}
      >
        <CSS3DBlock blockType={blockType} />
      </div>
    </div>
  );
}

function Crosshair() {
  const style = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
    zIndex: 10,
  };

  return (
    <div style={style}>
      <div
        style={{
          width: 20,
          height: 2,
          background: 'rgba(255,255,255,0.9)',
          position: 'absolute',
          left: -10,
          top: -1,
        }}
      />
      <div
        style={{
          width: 2,
          height: 20,
          background: 'rgba(255,255,255,0.9)',
          position: 'absolute',
          left: -1,
          top: -10,
        }}
      />
    </div>
  );
}

export default function App() {
  const [blocks, setBlocks] = useState(createInitialWorld);

  // CSS keyframes for hotbar block animations
  useLayoutEffect(() => {
    const styleId = 'hotbar-keyframes';
    if (document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      @keyframes hotbarBlockSpin {
        0% { transform: rotateX(-20deg) rotateY(0deg); }
        100% { transform: rotateX(-20deg) rotateY(360deg); }
      }
      @keyframes hotbarBlockIdle {
        0%, 100% { transform: rotateX(-20deg) rotateY(35deg) translateY(0px); }
        50% { transform: rotateX(-20deg) rotateY(35deg) translateY(-2px); }
      }
    `;
    document.head.appendChild(style);
    return () => { style.remove(); };
  }, []);
  const [selectedType, setSelectedType] = useState('grass');
  const [locked, setLocked] = useState(false);
  const [flying, setFlying] = useState(false);
  const [pigs, setPigs] = useState([
    { id: 1, position: [3, 0.45, 3], scale: 1 },
    { id: 2, position: [-5, 0.45, -8], scale: 0.9 },
    { id: 3, position: [12, 0.45, -5], scale: 1.1 },
    { id: 4, position: [-10, 0.45, 8], scale: 0.85 },
  ]);
  const [eggs, setEggs] = useState([]);
  const nextPigId = useRef(5);

  // Fonction pour faire éclore un oeuf
  const hatchEgg = (position, index) => {
    // Supprimer l'oeuf
    setEggs((prev) => {
      const newEggs = prev.filter((_, i) => i !== index);
      // Ajouter un nouveau cochon à la position de l'oeuf
      const newPig = {
        id: nextPigId.current++,
        position: [position[0], 0.45, position[2]],
        scale: 0.5 + Math.random() * 0.7,
      };
      setPigs((prevPigs) => [...prevPigs, newPig]);
      return newEggs;
    });
  };

  useEffect(() => {
    const handler = (e) => setSelectedType(e.detail);
    window.addEventListener('selectBlockType', handler);
    return () => window.removeEventListener('selectBlockType', handler);
  }, []);

  useEffect(() => {
    const onWheel = (e) => {
      if (!document.pointerLockElement) return;
      e.preventDefault();

      setSelectedType((current) => {
        const idx = BLOCK_TYPE_LIST.indexOf(current);
        const delta = e.deltaY > 0 ? 1 : -1;
        return BLOCK_TYPE_LIST[(idx + delta + BLOCK_TYPE_LIST.length) % BLOCK_TYPE_LIST.length];
      });
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  const blockTypes = BLOCK_TYPE_LIST;

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      <Canvas camera={{ position: [0, 2.1, 0], fov: 75 }}>
        <color attach="background" args={['#87CEEB']} />
        <ambientLight intensity={0.45} />
        <directionalLight position={[60, 80, 40]} intensity={1.1} castShadow />
        <Sky sunPosition={[100, 30, 100]} />
        <World blocks={blocks} />
        {/* Cochons dans le monde */}
        {pigs.map((pig) => (
          <Pig key={pig.id} position={pig.position} scale={pig.scale} blocks={blocks} />
        ))}
        {/* Oeufs dans le monde */}
        {eggs.map((egg, index) => (
          <Egg key={`egg-${index}`} position={egg.position} onHatch={(pos) => hatchEgg(pos, index)} />
        ))}
        <GameControls
          blocks={blocks}
          setBlocks={setBlocks}
          selectedType={selectedType}
          onLockChange={setLocked}
          onFlyingChange={setFlying}
          eggs={eggs}
          setEggs={setEggs}
          hatchEgg={hatchEgg}
        />
      </Canvas>

      {locked && <Crosshair />}

      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          padding: '12px 16px',
          color: '#fff',
          fontFamily: 'monospace',
          fontSize: 14,
          textShadow: '1px 1px 2px #000',
          pointerEvents: 'none',
          zIndex: 5,
        }}
      >
        <div style={{ marginBottom: 8 }}>
          {BLOCK_TYPES[selectedType].label} sélectionné — touches 1-6 ou molette
          {flying && (
            <span style={{ marginLeft: 12, color: '#7ec8ff' }}>✈ Mode vol actif</span>
          )}
          {selectedType === 'egg' && (
            <span style={{ marginLeft: 12, color: '#ffb6c1' }}>🥚 Mode oeuf — clic droit pour placer</span>
          )}
        </div>
        <div style={{ opacity: 0.85, fontSize: 12 }}>
          ZQSD / WASD : déplacer · Espace : sauter · Double Espace : voler · Espace/Shift : monter/descendre (en vol)
          · Clic gauche : détruire · Clic droit : placer / oeuf
        </div>
      </div>

      {!locked && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.45)',
            zIndex: 20,
            cursor: 'pointer',
          }}
          onClick={() => {
            document.querySelector('canvas')?.requestPointerLock();
          }}
        >
          <div
            style={{
              background: 'rgba(0,0,0,0.75)',
              color: '#fff',
              padding: '24px 32px',
              borderRadius: 8,
              fontFamily: 'monospace',
              textAlign: 'center',
              border: '2px solid #5a8f29',
            }}
          >
            <div style={{ fontSize: 22, marginBottom: 12 }}>Minecraft React</div>
            <div style={{ fontSize: 14, opacity: 0.9 }}>Cliquez pour jouer</div>
          </div>
        </div>
      )}

      <div
        style={{
          position: 'absolute',
          bottom: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: 4,
          zIndex: 5,
          pointerEvents: 'none',
        }}
      >
        {blockTypes.map((type, i) => (
          <HotbarSlot
            key={type}
            blockType={type}
            index={i}
            isSelected={selectedType === type}
          />
        ))}
      </div>
    </div>
  );
}
