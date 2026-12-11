import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PaperCarSvg } from './PaperMotifs';

interface BirthdayDrive3DProps {
  engineOn: boolean;
  onToggleEngine: () => void;
}

type DriveCamPreset = 'wide' | 'chase' | 'side';

const CAM_PRESETS: Record<
  DriveCamPreset,
  { label: string; yaw: number; pitch: number; targetX: number; distMult: number }
> = {
  wide: { label: 'Wide Road', yaw: 0.64, pitch: 0.22, targetX: 0.72, distMult: 1.0 },
  chase: { label: 'Chase Cam', yaw: -1.38, pitch: 0.19, targetX: 1.15, distMult: 0.92 },
  side: { label: 'Side Cruise', yaw: 0.06, pitch: 0.15, targetX: 0.25, distMult: 0.96 },
};

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return false;
    const raw = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(
      raw
    );
  } catch {
    return false;
  }
}

function createHighwayRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#15161c';
    ctx.fillRect(0, 0, width, height);

    // Subtle two-lane tire wear gradients along X
    const topLane = ctx.createLinearGradient(0, height * 0.18, 0, height * 0.44);
    topLane.addColorStop(0, 'rgba(0,0,0,0)');
    topLane.addColorStop(0.5, 'rgba(0,0,0,0.25)');
    topLane.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topLane;
    ctx.fillRect(0, 0, width, height);

    const botLane = ctx.createLinearGradient(0, height * 0.56, 0, height * 0.82);
    botLane.addColorStop(0, 'rgba(0,0,0,0)');
    botLane.addColorStop(0.5, 'rgba(0,0,0,0.25)');
    botLane.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = botLane;
    ctx.fillRect(0, 0, width, height);

    // Crisp asphalt texture aggregate
    for (let i = 0; i < 2800; i++) {
      const x = (i * 89) % width;
      const y = (i * 173) % height;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.24)';
      ctx.fillRect(x, y, 2, 2);
    }

    // White outer shoulder lines
    ctx.fillStyle = 'rgba(255, 254, 250, 0.58)';
    ctx.fillRect(0, 24, width, 7);
    ctx.fillRect(0, height - 31, width, 7);

    // Warm yellow dashed highway center line
    ctx.fillStyle = '#facc15';
    for (let x = 14; x < width; x += 64) {
      ctx.fillRect(x, height / 2 - 5, 36, 10);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(11, 1);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createMoonHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
    grad.addColorStop(0.32, 'rgba(250, 204, 21, 0.25)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function BirthdayDrive3D({
  engineOn,
  onToggleEngine,
}: BirthdayDrive3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineOnRef = useRef(engineOn);
  engineOnRef.current = engineOn;

  const [camPreset, setCamPreset] = useState<DriveCamPreset>('wide');

  const targetOrbitRef = useRef({
    yaw: CAM_PRESETS.wide.yaw,
    pitch: CAM_PRESETS.wide.pitch,
    targetX: CAM_PRESETS.wide.targetX,
    distMult: CAM_PRESETS.wide.distMult,
  });

  const dragRef = useRef<{
    active: boolean;
    captured: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    active: false,
    captured: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const [fallbackActive, setFallbackActive] = useState(false);

  const selectPreset = (preset: DriveCamPreset) => {
    setCamPreset(preset);
    const p = CAM_PRESETS[preset];
    targetOrbitRef.current = {
      yaw: p.yaw,
      pitch: p.pitch,
      targetX: p.targetX,
      distMult: p.distMult,
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const softwareGl = detectSoftwareGl(renderer);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !softwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(
      softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d18);
    scene.fog = new THREE.FogExp2(0x090d18, 0.025);

    const camera = new THREE.PerspectiveCamera(42, 1.8, 0.1, 140);
    camera.position.set(4.5, 2.2, 6.2);
    camera.lookAt(0.7, 0.55, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [envRT];

    // Lighting: Cool moonlight sky + warm amber highway rim
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x161822, 0.72);
    scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xe0e7ff, 1.45);
    moonLight.position.set(-6, 9, 6);
    if (!softwareGl) {
      moonLight.castShadow = true;
      moonLight.shadow.mapSize.set(512, 512);
      moonLight.shadow.camera.near = 1;
      moonLight.shadow.camera.far = 26;
      moonLight.shadow.camera.left = -6;
      moonLight.shadow.camera.right = 6;
      moonLight.shadow.camera.top = 6;
      moonLight.shadow.camera.bottom = -6;
      moonLight.shadow.bias = -0.0005;
    }
    scene.add(moonLight);

    const warmRim = new THREE.DirectionalLight(0xfacc15, 0.65);
    warmRim.position.set(7, 3.6, -5);
    scene.add(warmRim);

    // Wide Open 2-Lane Midnight Highway (car cruises comfortably on near lane z = 1.45)
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const roadTex = createHighwayRoadTexture(maxAniso);
    disposables.push(roadTex);

    const roadGeo = new THREE.PlaneGeometry(92, 6.8);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.82,
      metalness: 0.08,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    scene.add(road);
    disposables.push(roadGeo, roadMat);

    // Shoulder berms & grounded horizon terrain
    const groundGeo = new THREE.PlaneGeometry(140, 80);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0a0d14,
      roughness: 0.96,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    scene.add(ground);
    disposables.push(groundGeo, groundMat);

    // Continuous Steel Guardrails on both highway shoulders
    const railBeamGeo = new THREE.BoxGeometry(92, 0.14, 0.08);
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      roughness: 0.42,
      metalness: 0.72,
    });
    const railFar = new THREE.Mesh(railBeamGeo, steelMat);
    railFar.position.set(0, 0.46, -3.75);
    const railNear = new THREE.Mesh(railBeamGeo, steelMat);
    railNear.position.set(0, 0.46, 3.75);
    scene.add(railFar, railNear);
    disposables.push(railBeamGeo, steelMat);

    // Scrolling Guardrail Stanchion Posts (InstancedMesh)
    const railPostCount = 36;
    const railPostGeo = new THREE.BoxGeometry(0.1, 0.56, 0.1);
    const railPosts = new THREE.InstancedMesh(
      railPostGeo,
      steelMat,
      railPostCount
    );
    railPosts.frustumCulled = false;
    scene.add(railPosts);
    disposables.push(railPostGeo);

    // Glowing Amber Cat's-Eye Center Road Reflectors (InstancedMesh)
    const studCount = 22;
    const studGeo = new THREE.BoxGeometry(0.16, 0.03, 0.1);
    const studMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
    const roadStuds = new THREE.InstancedMesh(studGeo, studMat, studCount);
    roadStuds.frustumCulled = false;
    scene.add(roadStuds);
    disposables.push(studGeo, studMat);

    // Overhead Curved Highway Streetlamp Poles + Amber Lantern Heads (Scrolling)
    const lampCount = 8;
    const lampGroups: THREE.Group[] = [];
    const poleGeo = new THREE.CylinderGeometry(0.055, 0.08, 4.4, 8);
    const armGeo = new THREE.BoxGeometry(0.06, 0.06, 1.35);
    const bulbGeo = new THREE.SphereGeometry(0.16, 12, 12);
    const lampPoleMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.45,
      metalness: 0.7,
    });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfacc15,
      emissiveIntensity: 2.3,
      roughness: 0.2,
    });
    const poolGeo = new THREE.CircleGeometry(1.9, 18);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(
      poleGeo,
      armGeo,
      bulbGeo,
      lampPoleMat,
      lampGlowMat,
      poolGeo,
      poolMat
    );

    for (let i = 0; i < lampCount; i++) {
      const lg = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, lampPoleMat);
      pole.position.set(0, 2.2, -3.95);
      const arm = new THREE.Mesh(armGeo, lampPoleMat);
      arm.position.set(0, 4.38, -3.32);
      const bulb = new THREE.Mesh(bulbGeo, lampGlowMat);
      bulb.position.set(0, 4.26, -2.7);
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.set(0, 0.02, -2.4);

      lg.add(pole, arm, bulb, pool);
      scene.add(lg);
      lampGroups.push(lg);
    }

    // Distant Night Horizon: Moon + Twilight Glow + Silhouetted Hills + Skyline & Roadside Trees
    const moonGeo = new THREE.SphereGeometry(1.15, 24, 24);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(14, 9.2, -26);
    scene.add(moonMesh);

    const haloTex = createMoonHaloTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const moonHalo = new THREE.Sprite(haloMat);
    moonHalo.scale.set(6.4, 6.4, 1);
    moonHalo.position.copy(moonMesh.position);
    scene.add(moonHalo);

    // Subtle warm horizon dusk band behind the far mountains
    const horizonGlowGeo = new THREE.PlaneGeometry(110, 8);
    const horizonGlowMat = new THREE.MeshBasicMaterial({
      color: 0x451a03,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const horizonGlow = new THREE.Mesh(horizonGlowGeo, horizonGlowMat);
    horizonGlow.position.set(0, 3.0, -32);
    scene.add(horizonGlow);
    disposables.push(moonGeo, moonMat, haloTex, haloMat, horizonGlowGeo, horizonGlowMat);

    const hillGeo = new THREE.ConeGeometry(12, 5.2, 6);
    const hillMat = new THREE.MeshBasicMaterial({ color: 0x111626 });
    const hillPositions: Array<[number, number, number, number]> = [
      [-28, 1.9, -24, 1.3],
      [-11, 2.3, -27, 1.5],
      [8, 1.7, -25, 1.1],
      [26, 2.5, -28, 1.6],
    ];
    hillPositions.forEach(([hx, hy, hz, sx]) => {
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(hx, hy, hz);
      hill.scale.set(sx, 1, 0.55);
      scene.add(hill);
    });
    disposables.push(hillGeo, hillMat);

    // Distant glowing city skyline buildings & warm window beacons
    const bldgCount = 26;
    const bldgGeo = new THREE.BoxGeometry(1.4, 1, 1.2);
    const bldgMat = new THREE.MeshBasicMaterial({ color: 0x0c101b });
    const bldgs = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
    const bldgDummy = new THREE.Object3D();
    for (let i = 0; i < bldgCount; i++) {
      const bx = -36 + i * 2.8 + ((i * 7) % 3) * 0.4;
      const bh = 2.0 + ((i * 1.37) % 3.6);
      bldgDummy.position.set(bx, bh * 0.5 - 0.1, -19.5 - (i % 3) * 1.4);
      bldgDummy.scale.set(0.75 + (i % 3) * 0.25, bh, 1);
      bldgDummy.updateMatrix();
      bldgs.setMatrixAt(i, bldgDummy.matrix);
    }
    bldgs.computeBoundingSphere();
    scene.add(bldgs);
    disposables.push(bldgGeo, bldgMat);

    // Scrolling roadside silhouetted pines along far berm (conveys motion & depth)
    const treeCount = 16;
    const treeGeo = new THREE.ConeGeometry(0.68, 2.8, 7);
    const treeMat = new THREE.MeshStandardMaterial({
      color: 0x131b26,
      roughness: 0.9,
      metalness: 0.02,
    });
    const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
    trees.frustumCulled = false;
    scene.add(trees);
    disposables.push(treeGeo, treeMat);

    // Distant starry sky dots + warm skyline glints (InstancedMesh)
    const starCount = softwareGl ? 45 : 95;
    const starGeo = new THREE.SphereGeometry(0.065, 6, 6);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const starDummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const sx = -32 + ((i * 7.3) % 64);
      const sy = 2.6 + ((i * 2.1) % 10.5);
      const sz = -14 - ((i * 3.7) % 18);
      starDummy.position.set(sx, sy, sz);
      starDummy.scale.setScalar(0.55 + (i % 4) * 0.25);
      starDummy.updateMatrix();
      stars.setMatrixAt(i, starDummy.matrix);
    }
    stars.computeBoundingSphere();
    scene.add(stars);
    disposables.push(starGeo, starMat);

    // Subtle Speed Streaks gliding past when high beams / cruising active
    const streakCount = softwareGl ? 18 : 34;
    const streakGeo = new THREE.BoxGeometry(0.95, 0.025, 0.025);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.28,
    });
    const streaks = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
    streaks.frustumCulled = false;
    scene.add(streaks);
    disposables.push(streakGeo, streakMat);

    // Sculpted Multi-Part Crimson Convertible Roadster placed cleanly in the near highway lane (z = 1.42)
    const carGroup = new THREE.Group();
    carGroup.position.set(0, 0, 1.42);
    scene.add(carGroup);

    const chassisGroup = new THREE.Group();
    carGroup.add(chassisGroup);

    // Contact shadow right under convertible
    const shadowGeo = new THREE.PlaneGeometry(3.6, 1.78);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.015, 0);
    carGroup.add(contactShadow);
    disposables.push(shadowGeo, shadowMat);

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      roughness: 0.2,
      metalness: 0.48,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f5,
      roughness: 0.14,
      metalness: 0.92,
    });
    const interiorMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.76,
      metalness: 0.05,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.88,
      metalness: 0.1,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: softwareGl ? 0.42 : 0.72,
      transmission: softwareGl ? 0 : 0.78,
      ior: 1.5,
      clearcoat: 1.0,
    });
    const headlightBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xfacc15),
      emissiveIntensity: 2.8,
      roughness: 0.2,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 2.1,
      roughness: 0.25,
    });
    const dashGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.6,
      roughness: 0.3,
    });
    disposables.push(
      paintMat,
      chromeMat,
      interiorMat,
      darkTrimMat,
      glassMat,
      headlightBulbMat,
      tailLightMat,
      dashGlowMat
    );

    // 1. Lower Underbody Chassis
    const underGeo = new THREE.BoxGeometry(2.86, 0.2, 1.24);
    const underMesh = new THREE.Mesh(underGeo, darkTrimMat);
    underMesh.position.set(0, 0.3, 0);
    chassisGroup.add(underMesh);

    // 2. Sculpted Hood + Nose Taper + Trunk + Doors + Fenders
    const hoodGeo = new THREE.BoxGeometry(1.12, 0.33, 1.28);
    const hoodMesh = new THREE.Mesh(hoodGeo, paintMat);
    hoodMesh.position.set(0.86, 0.54, 0);
    hoodMesh.castShadow = true;
    chassisGroup.add(hoodMesh);

    const noseSlopeGeo = new THREE.BoxGeometry(0.28, 0.26, 1.24);
    const noseSlope = new THREE.Mesh(noseSlopeGeo, paintMat);
    noseSlope.position.set(1.42, 0.49, 0);
    noseSlope.rotation.z = -0.22;
    chassisGroup.add(noseSlope);

    const trunkGeo = new THREE.BoxGeometry(0.8, 0.37, 1.28);
    const trunkMesh = new THREE.Mesh(trunkGeo, paintMat);
    trunkMesh.position.set(-1.02, 0.56, 0);
    trunkMesh.castShadow = true;
    chassisGroup.add(trunkMesh);

    const spoilerGeo = new THREE.BoxGeometry(0.14, 0.05, 1.24);
    const spoiler = new THREE.Mesh(spoilerGeo, paintMat);
    spoiler.position.set(-1.38, 0.77, 0);
    spoiler.rotation.z = 0.2;
    chassisGroup.add(spoiler);

    const doorGeo = new THREE.BoxGeometry(1.02, 0.34, 0.14);
    const leftDoor = new THREE.Mesh(doorGeo, paintMat);
    leftDoor.position.set(-0.14, 0.54, -0.57);
    leftDoor.castShadow = true;
    const rightDoor = new THREE.Mesh(doorGeo, paintMat);
    rightDoor.position.set(-0.14, 0.54, 0.57);
    rightDoor.castShadow = true;
    chassisGroup.add(leftDoor, rightDoor);

    // Subtle Wheel Arch Fenders
    const archGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.16, 16, 1, false, 0, Math.PI);
    archGeo.rotateX(Math.PI / 2);
    const archCoords: Array<[number, number]> = [
      [0.9, -0.62],
      [0.9, 0.62],
      [-0.9, -0.62],
      [-0.9, 0.62],
    ];
    archCoords.forEach(([ax, az]) => {
      const arch = new THREE.Mesh(archGeo, paintMat);
      arch.position.set(ax, 0.34, az);
      chassisGroup.add(arch);
    });

    // Open Cabin Interior: floor, tan bucket seats + headrests, dashboard & steering wheel
    const cabinFloorGeo = new THREE.BoxGeometry(0.98, 0.12, 1.0);
    const cabinFloor = new THREE.Mesh(cabinFloorGeo, darkTrimMat);
    cabinFloor.position.set(-0.14, 0.42, 0);
    chassisGroup.add(cabinFloor);

    const seatBackGeo = new THREE.BoxGeometry(0.14, 0.38, 0.36);
    const headRestGeo = new THREE.BoxGeometry(0.1, 0.14, 0.22);
    [-0.27, 0.27].forEach((sz) => {
      const seat = new THREE.Mesh(seatBackGeo, interiorMat);
      seat.position.set(-0.36, 0.67, sz);
      seat.rotation.z = 0.2;
      const headRest = new THREE.Mesh(headRestGeo, interiorMat);
      headRest.position.set(-0.41, 0.88, sz);
      chassisGroup.add(seat, headRest);
    });

    const dashGeo = new THREE.BoxGeometry(0.24, 0.16, 1.04);
    const dash = new THREE.Mesh(dashGeo, darkTrimMat);
    dash.position.set(0.24, 0.64, 0);
    chassisGroup.add(dash);

    const gaugeGeo = new THREE.BoxGeometry(0.04, 0.07, 0.32);
    const gauge = new THREE.Mesh(gaugeGeo, dashGlowMat);
    gauge.position.set(0.13, 0.67, -0.26);
    chassisGroup.add(gauge);

    const steerGeo = new THREE.TorusGeometry(0.12, 0.02, 8, 18);
    steerGeo.rotateY(Math.PI / 2);
    const steerWheel = new THREE.Mesh(steerGeo, darkTrimMat);
    steerWheel.position.set(0.08, 0.72, -0.26);
    steerWheel.rotation.z = 0.32;
    chassisGroup.add(steerWheel);

    // Chrome Grille, Bumpers, Side Trim, Side Mirrors, Twin Exhausts
    const bumperGeo = new THREE.BoxGeometry(0.12, 0.11, 1.36);
    const frontBumper = new THREE.Mesh(bumperGeo, chromeMat);
    frontBumper.position.set(1.52, 0.34, 0);
    const rearBumper = new THREE.Mesh(bumperGeo, chromeMat);
    rearBumper.position.set(-1.46, 0.35, 0);
    chassisGroup.add(frontBumper, rearBumper);

    const grilleGeo = new THREE.BoxGeometry(0.05, 0.15, 0.64);
    const grille = new THREE.Mesh(grilleGeo, chromeMat);
    grille.position.set(1.54, 0.45, 0);
    chassisGroup.add(grille);

    const trimGeo = new THREE.BoxGeometry(2.84, 0.04, 1.31);
    const sideTrim = new THREE.Mesh(trimGeo, chromeMat);
    sideTrim.position.set(0, 0.52, 0);
    chassisGroup.add(sideTrim);

    const mirrorGeo = new THREE.BoxGeometry(0.09, 0.07, 0.13);
    const mirrorL = new THREE.Mesh(mirrorGeo, chromeMat);
    mirrorL.position.set(0.28, 0.74, -0.7);
    const mirrorR = new THREE.Mesh(mirrorGeo, chromeMat);
    mirrorR.position.set(0.28, 0.74, 0.7);
    chassisGroup.add(mirrorL, mirrorR);

    const pipeGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.18, 10);
    pipeGeo.rotateZ(Math.PI / 2);
    [-0.36, -0.24].forEach((pz) => {
      const pipe = new THREE.Mesh(pipeGeo, chromeMat);
      pipe.position.set(-1.5, 0.25, pz);
      chassisGroup.add(pipe);
    });

    // Raked Chrome-Framed Windshield
    const windshieldGroup = new THREE.Group();
    windshieldGroup.position.set(0.36, 0.72, 0);
    windshieldGroup.rotation.z = 0.48;
    chassisGroup.add(windshieldGroup);

    const glassGeo = new THREE.BoxGeometry(0.03, 0.44, 1.14);
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.y = 0.21;
    windshieldGroup.add(glassMesh);

    const frameTopGeo = new THREE.BoxGeometry(0.05, 0.04, 1.22);
    const frameTop = new THREE.Mesh(frameTopGeo, chromeMat);
    frameTop.position.y = 0.43;
    windshieldGroup.add(frameTop);

    const pillarGeo = new THREE.BoxGeometry(0.05, 0.45, 0.04);
    const pillarL = new THREE.Mesh(pillarGeo, chromeMat);
    pillarL.position.set(0, 0.21, -0.59);
    const pillarR = new THREE.Mesh(pillarGeo, chromeMat);
    pillarR.position.set(0, 0.21, 0.59);
    windshieldGroup.add(pillarL, pillarR);

    // Twin Headlights + Far-Reaching Volumetric Beams + Tail Lights
    const lampGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.06, 16);
    lampGeo.rotateZ(Math.PI / 2);
    const beamGeo = new THREE.ConeGeometry(0.75, 4.6, 18, 1, true);
    beamGeo.translate(0, -2.3, 0);
    beamGeo.rotateZ(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    [-0.44, 0.44].forEach((zOff) => {
      const head = new THREE.Mesh(lampGeo, headlightBulbMat);
      head.position.set(1.5, 0.54, zOff);
      chassisGroup.add(head);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(1.53, 0.54, zOff);
      chassisGroup.add(beam);

      const tail = new THREE.Mesh(lampGeo, tailLightMat);
      tail.position.set(-1.42, 0.57, zOff);
      chassisGroup.add(tail);
    });

    // Headlight SpotLight casting warm yellow glow onto highway asphalt
    const headSpot = new THREE.SpotLight(
      0xfef08a,
      8.2,
      16,
      Math.PI / 4.2,
      0.55,
      1.45
    );
    headSpot.position.set(1.5, 0.6, 0);
    headSpot.target.position.set(7.5, 0, 0);
    chassisGroup.add(headSpot);
    chassisGroup.add(headSpot.target);

    // 4 Spinning Wheels (rubber tire + 5-spoke chrome hubcap)
    const tireGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.19, 24);
    tireGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.2, 16);
    rimGeo.rotateX(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.28, 0.036, 0.21);

    const wheelNodes: THREE.Group[] = [];
    const wheelCoords: Array<[number, number]> = [
      [0.9, -0.64],
      [0.9, 0.64],
      [-0.9, -0.64],
      [-0.9, 0.64],
    ];
    wheelCoords.forEach(([wx, wz]) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.29, wz);
      const tire = new THREE.Mesh(tireGeo, darkTrimMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      const spokeA = new THREE.Mesh(spokeGeo, chromeMat);
      const spokeB = new THREE.Mesh(spokeGeo, chromeMat);
      spokeB.rotation.z = Math.PI / 2;
      wg.add(tire, rim, spokeA, spokeB);
      carGroup.add(wg);
      wheelNodes.push(wg);
    });

    disposables.push(
      underGeo,
      hoodGeo,
      noseSlopeGeo,
      trunkGeo,
      spoilerGeo,
      doorGeo,
      archGeo,
      cabinFloorGeo,
      seatBackGeo,
      headRestGeo,
      dashGeo,
      gaugeGeo,
      steerGeo,
      bumperGeo,
      grilleGeo,
      trimGeo,
      mirrorGeo,
      pipeGeo,
      glassGeo,
      frameTopGeo,
      pillarGeo,
      lampGeo,
      beamGeo,
      beamMat,
      tireGeo,
      rimGeo,
      spokeGeo
    );

    let viewportRadius = 7.4;

    const syncSize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;

      // Adapt FOV & orbit distance on narrow phones so car + road + skyline fit comfortably
      const targetHFov = THREE.MathUtils.degToRad(aspect < 1.15 ? 64 : 66);
      const computedVFov = THREE.MathUtils.radToDeg(
        2 * Math.atan(Math.tan(targetHFov / 2) / Math.max(0.55, aspect))
      );
      camera.fov = THREE.MathUtils.clamp(computedVFov, 40, 56);
      viewportRadius = aspect < 0.9 ? 9.4 : aspect < 1.35 ? 8.3 : 7.2;

      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let inViewport = true;
    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    let contextLost = false;
    const onLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onRestored = () => {
      contextLost = false;
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let prevNow = performance.now();
    let scrollDist = 0;
    let currentYaw = targetOrbitRef.current.yaw;
    let currentPitch = targetOrbitRef.current.pitch;
    let currentTargetX = targetOrbitRef.current.targetX;
    let currentDistMult = targetOrbitRef.current.distMult;

    const postDummy = new THREE.Object3D();
    const studDummy = new THREE.Object3D();
    const streakDummy = new THREE.Object3D();
    const treeDummy = new THREE.Object3D();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 80);
          }
        };
        timerId = window.setTimeout(poll, 5);
      } else {
        timerId = window.setTimeout(cb, 80);
      }
    }

    const scheduleNext = () => {
      if (disposed) return;
      if (softwareGl) {
        afterDraw(() => {
          if (!disposed) rafId = window.requestAnimationFrame(tick);
        });
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      if (
        document.visibilityState === 'hidden' ||
        !inViewport ||
        contextLost
      ) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(tick);
        }, 250);
        prevNow = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;

      const active = engineOnRef.current;

      if (!reducedMotion) {
        const speed = active ? 4.2 : 1.05;
        scrollDist += dt * speed;
        roadTex.offset.x = -scrollDist * 0.42;

        for (let i = 0; i < wheelNodes.length; i++) {
          wheelNodes[i].rotation.z -= dt * speed * 3.4;
        }

        chassisGroup.position.y = active
          ? Math.sin(now * 0.028) * 0.008
          : Math.sin(now * 0.012) * 0.003;
      }

      // Scroll roadside steel guardrail posts cleanly along [-30, +30]
      const halfPosts = railPostCount / 2;
      const postSpan = 60;
      const postSpacing = postSpan / halfPosts;
      for (let i = 0; i < railPostCount; i++) {
        const laneIdx = i % halfPosts;
        const zSide = i < halfPosts ? -3.8 : 3.8;
        const rawX =
          ((laneIdx * postSpacing - scrollDist * 3.5) % postSpan) - postSpan / 2;
        const wrappedX = rawX < -postSpan / 2 ? rawX + postSpan : rawX;
        postDummy.position.set(wrappedX, 0.28, zSide);
        postDummy.updateMatrix();
        railPosts.setMatrixAt(i, postDummy.matrix);
      }
      railPosts.instanceMatrix.needsUpdate = true;

      // Scroll glowing amber centerline road reflectors
      const studSpan = 66;
      const studSpacing = studSpan / studCount;
      for (let i = 0; i < studCount; i++) {
        const rawX =
          ((i * studSpacing - scrollDist * 3.5) % studSpan) - studSpan / 2;
        const wrappedX = rawX < -studSpan / 2 ? rawX + studSpan : rawX;
        studDummy.position.set(wrappedX, 0.018, 0);
        studDummy.updateMatrix();
        roadStuds.setMatrixAt(i, studDummy.matrix);
      }
      roadStuds.instanceMatrix.needsUpdate = true;

      // Scroll tall overhead highway streetlamps along far shoulder
      const lampSpan = 72;
      const lampSpacing = lampSpan / lampCount;
      for (let i = 0; i < lampCount; i++) {
        const rawX =
          ((i * lampSpacing - scrollDist * 3.5) % lampSpan) - lampSpan / 2;
        const wrappedX = rawX < -lampSpan / 2 ? rawX + lampSpan : rawX;
        lampGroups[i].position.x = wrappedX;
      }

      // Scroll roadside silhouetted pine trees along far berm for parallax depth
      const treeSpan = 80;
      const treeSpacing = treeSpan / treeCount;
      for (let i = 0; i < treeCount; i++) {
        const rawX =
          ((i * treeSpacing - scrollDist * 3.1) % treeSpan) - treeSpan / 2;
        const wrappedX = rawX < -treeSpan / 2 ? rawX + treeSpan : rawX;
        const tz = -6.2 - (i % 3) * 1.8;
        const scale = 0.85 + (i % 4) * 0.16;
        treeDummy.position.set(wrappedX, 1.35 * scale, tz);
        treeDummy.scale.set(scale, scale, scale);
        treeDummy.updateMatrix();
        trees.setMatrixAt(i, treeDummy.matrix);
      }
      trees.instanceMatrix.needsUpdate = true;

      // Wind / dusk speed streaks around road
      const streakSpan = 48;
      const streakSpeed = active ? 8.8 : 2.2;
      for (let i = 0; i < streakCount; i++) {
        const sx =
          ((i * 3.1 - scrollDist * streakSpeed) % streakSpan) - streakSpan / 2;
        const wrappedX = sx < -streakSpan / 2 ? sx + streakSpan : sx;
        const sy = 0.45 + ((i * 1.13) % 3.4);
        const sz = -4.5 + ((i * 2.17) % 10.2);
        streakDummy.position.set(wrappedX, sy, sz);
        streakDummy.scale.set(active ? 1.45 : 0.45, 1, 1);
        streakDummy.updateMatrix();
        streaks.setMatrixAt(i, streakDummy.matrix);
      }
      streaks.instanceMatrix.needsUpdate = true;

      // Toggle headlight brightness smoothly
      const targetBeam = active ? 1 : 0.34;
      headlightBulbMat.emissiveIntensity = THREE.MathUtils.damp(
        headlightBulbMat.emissiveIntensity,
        targetBeam * 2.9,
        8,
        dt
      );
      headSpot.intensity = THREE.MathUtils.damp(
        headSpot.intensity,
        active ? 8.6 : 2.4,
        8,
        dt
      );
      beamMat.opacity = THREE.MathUtils.damp(
        beamMat.opacity,
        active ? 0.17 : 0.045,
        8,
        dt
      );

      // Orbit camera cleanly around car + road ahead
      currentYaw = THREE.MathUtils.damp(
        currentYaw,
        targetOrbitRef.current.yaw,
        7.5,
        dt
      );
      currentPitch = THREE.MathUtils.damp(
        currentPitch,
        targetOrbitRef.current.pitch,
        7.5,
        dt
      );
      currentTargetX = THREE.MathUtils.damp(
        currentTargetX,
        targetOrbitRef.current.targetX,
        7.5,
        dt
      );
      currentDistMult = THREE.MathUtils.damp(
        currentDistMult,
        targetOrbitRef.current.distMult,
        7.5,
        dt
      );

      const radius = viewportRadius * currentDistMult;
      camera.position.set(
        currentTargetX + Math.sin(currentYaw) * Math.cos(currentPitch) * radius,
        0.55 + Math.sin(currentPitch) * radius,
        1.42 + Math.cos(currentYaw) * Math.cos(currentPitch) * radius
      );
      camera.lookAt(currentTargetX, 0.56, 1.18);

      renderer.render(scene, camera);
      scheduleNext();
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (fallbackActive) {
    return (
      <div className="relative w-full h-56 sm:h-64 bg-[#0d1220] border-y-4 border-[#262626] overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-14 bg-[#090d18] border-b border-white/10 flex items-center justify-around px-6 font-type text-[10px] tracking-[0.2em] text-[#94a3b8]"
        >
          <span>MILE 12</span>
          <span>·</span>
          <span className="text-[#facc15]/85">ROUTE 27 · MIDNIGHT EXPRESS</span>
          <span>·</span>
          <span>MILE 00</span>
        </div>
        <div className="anim-road-dash absolute left-0 right-0 top-[132px] h-1.5" />
        <div className="anim-car-cross absolute top-[94px] flex items-center">
          <PaperCarSvg className="w-28 h-14 drop-shadow-[2px_3px_0_rgba(0,0,0,0.8)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full border-y-4 border-[#262626] bg-[#090d18] relative select-none">
      <div
        role="button"
        tabIndex={0}
        aria-label="Interactive 3D Midnight Drive convertible — drag horizontally to orbit view or tap to toggle headlights and engine"
        style={{ touchAction: 'pan-y' }}
        onPointerDown={(e) => {
          dragRef.current = {
            active: true,
            captured: false,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const totalDx = Math.abs(e.clientX - dragRef.current.startX);
          const totalDy = Math.abs(e.clientY - dragRef.current.startY);

          // Allow vertical finger swipes on phones to scroll the page naturally
          if (!dragRef.current.captured) {
            if (totalDy > 10 && totalDy > totalDx) {
              dragRef.current.active = false;
              return;
            }
            if (totalDx > 7 && totalDx >= totalDy) {
              dragRef.current.captured = true;
              dragRef.current.moved = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          }

          if (dragRef.current.captured) {
            const dx = e.clientX - dragRef.current.lastX;
            const dy = e.clientY - dragRef.current.lastY;
            targetOrbitRef.current.yaw = THREE.MathUtils.clamp(
              targetOrbitRef.current.yaw - dx * 0.008,
              -1.65,
              1.45
            );
            targetOrbitRef.current.pitch = THREE.MathUtils.clamp(
              targetOrbitRef.current.pitch + dy * 0.005,
              0.08,
              0.56
            );
          }

          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
        }}
        onPointerUp={() => {
          const wasTap = !dragRef.current.moved;
          dragRef.current.active = false;
          dragRef.current.captured = false;
          if (wasTap) {
            onToggleEngine();
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
          dragRef.current.captured = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleEngine();
          }
        }}
        className="w-full h-[310px] sm:h-[385px] md:h-[430px] cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#facc15]"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
      </div>

      {/* Camera & Beam Dock Bar — clean mobile-friendly buttons, no backdrop blur */}
      <div className="bg-[#0e1118] border-t border-white/12 px-3.5 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
          {(Object.keys(CAM_PRESETS) as DriveCamPreset[]).map((key) => {
            const active = camPreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => selectPreset(key)}
                className={`px-3 py-1.5 min-h-[38px] border font-type text-[10px] uppercase tracking-[0.14em] cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#facc15] text-[#0a0a0a] border-[#facc15] font-bold'
                    : 'bg-[#171b26] text-[#d4d4d8] border-white/15 hover:border-[#facc15]/60'
                }`}
              >
                {CAM_PRESETS[key].label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 font-type text-[10px] uppercase tracking-[0.14em] text-[#a1a1aa]">
          <span className="hidden md:inline">Drag horizontally to orbit</span>
          <button
            type="button"
            onClick={onToggleEngine}
            className={`px-3 py-1.5 min-h-[38px] border font-type text-[10px] uppercase tracking-[0.14em] cursor-pointer transition-colors ${
              engineOn
                ? 'bg-[#7f1d1d] text-[#fef08a] border-[#facc15]/70'
                : 'bg-[#171b26] text-[#e4e4e7] border-white/20'
            }`}
          >
            {engineOn ? 'High Beams · Cruising' : 'Low Beams · Tap to Boost'}
          </button>
        </div>
      </div>
    </div>
  );
}
