import { useRef, useMemo, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Couleurs des parties du cochon
const SKIN_COLOR = 0xf7a0b5; // Rose clair
const NOSE_COLOR = 0xd4756a; // Rose foncé (museau)
const EYE_COLOR = 0x1a1a1a; // Noir
const FOOT_COLOR = 0x4a4a4a; // Gris foncé (sabots)

// Dimensions des parties du cochon (en blocs, style voxel)
const BODY_WIDTH = 0.9;
const BODY_HEIGHT = 0.7;
const BODY_DEPTH = 1.3;

const HEAD_SIZE = 0.6;
const NOSE_SIZE = 0.25;

const LEG_WIDTH = 0.18;
const LEG_HEIGHT = 0.45;
const LEG_DEPTH = 0.18;

function PigBody() {
    const bodyRef = useRef();
    const headRef = useRef();
    const noseRef = useRef();
    const leftEyeRef = useRef();
    const rightEyeRef = useRef();
    const leftFrontLegRef = useRef();
    const rightFrontLegRef = useRef();
    const leftBackLegRef = useRef();
    const rightBackLegRef = useRef();
    const leftFrontFootRef = useRef();
    const rightFrontFootRef = useRef();
    const leftBackFootRef = useRef();
    const rightBackFootRef = useRef();

    const materials = useMemo(() => ({
        skin: new THREE.MeshStandardMaterial({ color: SKIN_COLOR, roughness: 0.8 }),
        nose: new THREE.MeshStandardMaterial({ color: NOSE_COLOR, roughness: 0.7 }),
        eye: new THREE.MeshStandardMaterial({ color: EYE_COLOR, roughness: 0.5 }),
        foot: new THREE.MeshStandardMaterial({ color: FOOT_COLOR, roughness: 0.9 }),
    }), []);

    const geometries = useMemo(() => ({
        body: new THREE.BoxGeometry(BODY_WIDTH, BODY_HEIGHT, BODY_DEPTH),
        head: new THREE.BoxGeometry(HEAD_SIZE, HEAD_SIZE, HEAD_SIZE),
        nose: new THREE.BoxGeometry(NOSE_SIZE, NOSE_SIZE * 0.8, NOSE_SIZE * 0.5),
        eye: new THREE.BoxGeometry(0.08, 0.08, 0.08),
        leg: new THREE.BoxGeometry(LEG_WIDTH, LEG_HEIGHT, LEG_DEPTH),
    }), []);

    useFrame((_, delta) => {
        const time = performance.now() * 0.001;

        // Animation des pattes (marche)
        const walkCycle = Math.sin(time * 6);
        const walkCycle2 = Math.sin(time * 6 + Math.PI);

        // Pattes avant : alternance gauche/droite
        if (leftFrontLegRef.current) leftFrontLegRef.current.rotation.x = walkCycle * 0.4;
        if (rightFrontLegRef.current) rightFrontLegRef.current.rotation.x = walkCycle2 * 0.4;
        // Pattes arrière : alternance opposée
        if (leftBackLegRef.current) leftBackLegRef.current.rotation.x = walkCycle2 * 0.35;
        if (rightBackLegRef.current) rightBackLegRef.current.rotation.x = walkCycle * 0.35;

        // Léger rebond du corps
        if (bodyRef.current) {
            bodyRef.current.position.y = BODY_HEIGHT / 2 + LEG_HEIGHT + Math.abs(Math.sin(time * 8)) * 0.02;
        }

        // Position de la tête - elle doit rester fixe par rapport au corps
        if (headRef.current) {
            headRef.current.position.set(
                0,
                BODY_HEIGHT / 2 + LEG_HEIGHT + HEAD_SIZE / 2 + 0.05,
                BODY_DEPTH / 2 + HEAD_SIZE / 2 - 0.05
            );
        }

        // Position du museau
        if (noseRef.current) {
            noseRef.current.position.set(
                0,
                BODY_HEIGHT / 2 + LEG_HEIGHT + HEAD_SIZE / 2 - 0.05,
                BODY_DEPTH / 2 + HEAD_SIZE
            );
        }

        // Position des yeux
        if (leftEyeRef.current) {
            leftEyeRef.current.position.set(
                -HEAD_SIZE / 3,
                BODY_HEIGHT / 2 + LEG_HEIGHT + HEAD_SIZE / 2 + 0.08,
                BODY_DEPTH / 2 + HEAD_SIZE / 2 - 0.05
            );
        }
        if (rightEyeRef.current) {
            rightEyeRef.current.position.set(
                HEAD_SIZE / 3,
                BODY_HEIGHT / 2 + LEG_HEIGHT + HEAD_SIZE / 2 + 0.08,
                BODY_DEPTH / 2 + HEAD_SIZE / 2 - 0.05
            );
        }

        // Position des pattes
        if (leftFrontLegRef.current) {
            leftFrontLegRef.current.position.set(-BODY_WIDTH / 4, LEG_HEIGHT / 2, -BODY_DEPTH / 3);
        }
        if (rightFrontLegRef.current) {
            rightFrontLegRef.current.position.set(BODY_WIDTH / 4, LEG_HEIGHT / 2, -BODY_DEPTH / 3);
        }
        if (leftBackLegRef.current) {
            leftBackLegRef.current.position.set(-BODY_WIDTH / 4, LEG_HEIGHT / 2, BODY_DEPTH / 3);
        }
        if (rightBackLegRef.current) {
            rightBackLegRef.current.position.set(BODY_WIDTH / 4, LEG_HEIGHT / 2, BODY_DEPTH / 3);
        }

        // Position des sabots
        if (leftFrontFootRef.current) leftFrontFootRef.current.position.set(-BODY_WIDTH / 4, 0.02, -BODY_DEPTH / 3);
        if (rightFrontFootRef.current) rightFrontFootRef.current.position.set(BODY_WIDTH / 4, 0.02, -BODY_DEPTH / 3);
        if (leftBackFootRef.current) leftBackFootRef.current.position.set(-BODY_WIDTH / 4, 0.02, BODY_DEPTH / 3);
        if (rightBackFootRef.current) rightBackFootRef.current.position.set(BODY_WIDTH / 4, 0.02, BODY_DEPTH / 3);
    });

    return (
        <group>
            {/* Corps principal */}
            <mesh ref={bodyRef} geometry={geometries.body} material={materials.skin} />

            {/* Tête */}
            <mesh ref={headRef} geometry={geometries.head} material={materials.skin} />

            {/* Museau */}
            <mesh ref={noseRef} geometry={geometries.nose} material={materials.nose} />

            {/* Yeux */}
            <mesh ref={leftEyeRef} geometry={geometries.eye} material={materials.eye} />
            <mesh ref={rightEyeRef} geometry={geometries.eye} material={materials.eye} />

            {/* Pattes (4) */}
            <mesh ref={leftFrontLegRef} geometry={geometries.leg} material={materials.skin} />
            <mesh ref={rightFrontLegRef} geometry={geometries.leg} material={materials.skin} />
            <mesh ref={leftBackLegRef} geometry={geometries.leg} material={materials.skin} />
            <mesh ref={rightBackLegRef} geometry={geometries.leg} material={materials.skin} />

            {/* Sabots (4) */}
            <mesh ref={leftFrontFootRef} geometry={geometries.leg} material={materials.foot} />
            <mesh ref={rightFrontFootRef} geometry={geometries.leg} material={materials.foot} />
            <mesh ref={leftBackFootRef} geometry={geometries.leg} material={materials.foot} />
            <mesh ref={rightBackFootRef} geometry={geometries.leg} material={materials.foot} />
        </group>
    );
}

// Oeuf de cochon
export function Egg({ position, onHatch }) {
    const groupRef = useRef();
    const [hatching, setHatching] = useState(false);
    const [progress, setProgress] = useState(0);
    const hatchTriggered = useRef(false);

    useFrame((_, delta) => {
        const group = groupRef.current;
        if (!group) return;

        // Légère rotation de l'oeuf
        group.rotation.y += delta * 0.5;
        group.position.y = position[1] + Math.sin(performance.now() * 0.003) * 0.02;

        if (hatching) {
            setProgress((p) => {
                const newProgress = p + delta;
                if (newProgress >= 3 && !hatchTriggered.current) {
                    hatchTriggered.current = true;
                    onHatch(position);
                    return 3;
                }
                return newProgress;
            });
        }
    });

    // Démarrer l'incubation après un délai aléatoire
    useEffect(() => {
        hatchTriggered.current = false;
        const delay = 2 + Math.random() * 3;
        const timer = setTimeout(() => setHatching(true), delay * 1000);
        return () => clearTimeout(timer);
    }, []);

    // Animation de l'oeuf qui "secoue" quand il est sur le point d'éclore
    const shake = hatching ? Math.sin(progress * 15) * progress * 0.15 : 0;

    return (
        <group ref={groupRef} position={position}>
            <mesh position={[0, 0.08 + shake, 0]}>
                <sphereGeometry args={[0.15, 8, 6]} />
                <meshStandardMaterial color={0xf5f5dc} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.08 + shake, 0]}>
                <sphereGeometry args={[0.15, 8, 6]} />
                <meshStandardMaterial color={0xffe4b5} roughness={0.6} />
            </mesh>
        </group>
    );
}

// Rayon du cochon pour les collisions
const PIG_RADIUS = 0.45;
// Demi-taille d'un bloc
const BLOCK_HALF = 0.5;

function checkPigBlockCollision(px, pz, blockX, blockY, blockZ) {
    // AABB du cochon (en XZ, on se fiche de Y car les cochons restent au sol)
    const pigMinX = px - PIG_RADIUS;
    const pigMaxX = px + PIG_RADIUS;
    const pigMinZ = pz - PIG_RADIUS;
    const pigMaxZ = pz + PIG_RADIUS;

    // AABB du bloc
    const blockMinX = blockX - BLOCK_HALF;
    const blockMaxX = blockX + BLOCK_HALF;
    const blockMinZ = blockZ - BLOCK_HALF;
    const blockMaxZ = blockZ + BLOCK_HALF;

    return (
        pigMinX < blockMaxX &&
        pigMaxX > blockMinX &&
        pigMinZ < blockMaxZ &&
        pigMaxZ > blockMinZ
    );
}

export default function Pig({ position = [0, 0, 0], scale = 1, blocks = [] }) {
    const groupRef = useRef();
    const directionRef = useRef(Math.random() * Math.PI * 2);
    const changeTimerRef = useRef(0);
    const isMovingRef = useRef(true);
    const moveTimerRef = useRef(0);
    const turnAnimationRef = useRef(0);
    const initializedRef = useRef(false);

    // Réinitialiser l'état quand le cochon est ajouté (position change de [0,0,0])
    useEffect(() => {
        if (position[0] !== 0 || position[1] !== 0 || position[2] !== 0) {
            initializedRef.current = false;
        }
    }, [position]);

    useFrame((_, delta) => {
        // Réinitialiser l'état au premier frame si pas encore initialisé
        if (!initializedRef.current) {
            directionRef.current = Math.random() * Math.PI * 2;
            changeTimerRef.current = 0;
            isMovingRef.current = true;
            moveTimerRef.current = 0;
            turnAnimationRef.current = 0;
            initializedRef.current = true;
        }
        const group = groupRef.current;
        if (!group) return;

        changeTimerRef.current += delta;
        moveTimerRef.current += delta;

        // Changement de direction aléatoire
        if (changeTimerRef.current > 2 + Math.random() * 3) {
            changeTimerRef.current = 0;

            // 40% de chance de changer de direction, 20% de s'arrêter
            const rand = Math.random();
            if (rand < 0.4) {
                directionRef.current += (Math.random() - 0.5) * Math.PI;
            } else if (rand < 0.6) {
                isMovingRef.current = false;
            } else {
                isMovingRef.current = true;
            }

            // Changer de direction après 1-3 secondes si arrêté
            if (!isMovingRef.current) {
                moveTimerRef.current = 0;
            }
        }

        // Reprendre la marche après un arrêt
        if (!isMovingRef.current && moveTimerRef.current > 1 + Math.random() * 2) {
            isMovingRef.current = true;
            directionRef.current += (Math.random() - 0.5) * Math.PI;
            moveTimerRef.current = 0;
        }

        if (isMovingRef.current) {
            // Vitesse de déplacement
            const speed = 0.8 * delta;

            // Calcul de la nouvelle position
            const newX = group.position.x + Math.sin(directionRef.current) * speed;
            const newZ = group.position.z + Math.cos(directionRef.current) * speed;

            // Limiter le cochon dans le monde
            const worldLimit = 40;

            // Vérifier les collisions avec les blocs
            let hasCollision = false;
            if (blocks && blocks.length > 0) {
                for (const block of blocks) {
                    if (checkPigBlockCollision(newX, newZ, block.x, block.y, block.z)) {
                        hasCollision = true;
                        break;
                    }
                }
            }

            if (!hasCollision && newX > -worldLimit && newX < worldLimit && newZ > -worldLimit && newZ < worldLimit) {
                group.position.x = newX;
                group.position.z = newZ;
            } else {
                // Rebondir si collision ou sortie du monde
                directionRef.current += Math.PI;
            }

            // Rotation douce vers la direction du mouvement
            turnAnimationRef.current += delta * 5;
            const targetRotation = directionRef.current;
            group.rotation.y = targetRotation;
        }
    });

    return (
        <group ref={groupRef} position={position} scale={scale}>
            <PigBody />
        </group>
    );
}