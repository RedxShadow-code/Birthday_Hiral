import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useReducedMotion } from 'motion/react';
import { soundEngine } from '../lib/sound';
import { ScrambleTextReveal, SplitTextReveal } from './KineticText';

export interface FlythroughMemoryItem {
  id: string;
  label: string;
  caption: string;
  era?: string;
  imageUrl?: string | null;
}

interface MemoryRailFlythrough3DProps {
  recipientName: string;
  items: FlythroughMemoryItem[];
}

interface CorridorStation {
  title: string;
  caption: string;
  era: string;
  side: -1 | 1;
  frameT: number;
  imageUrl?: string | null;
}

// Pre-allocated math helpers at module scope to prevent per-frame GC pressure
const _roadPos = new THREE.Vector3();
const _roadTarget = new THREE.Vector3();
const _frameCenter = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _sideVec = new THREE.Vector3();
const _carPos = new THREE.Vector3();
const _carTan = new THREE.Vector3();
const _carSide = new THREE.Vector3();
const _carAhead = new THREE.Vector3();
const _carAheadTan = new THREE.Vector3();
const _carAheadSide = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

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

function createBoulevardRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich dark midnight asphalt surface
    ctx.fillStyle = '#1b1e28';
    ctx.fillRect(0, 0, width, height);

    // Subtle two-lane tire wear gradients along V
    const laneLeft = ctx.createLinearGradient(width * 0.16, 0, width * 0.44, 0);
    laneLeft.addColorStop(0, 'rgba(0,0,0,0)');
    laneLeft.addColorStop(0.5, 'rgba(0,0,0,0.28)');
    laneLeft.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = laneLeft;
    ctx.fillRect(0, 0, width, height);

    const laneRight = ctx.createLinearGradient(width * 0.56, 0, width * 0.84, 0);
    laneRight.addColorStop(0, 'rgba(0,0,0,0)');
    laneRight.addColorStop(0.5, 'rgba(0,0,0,0.28)');
    laneRight.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = laneRight;
    ctx.fillRect(0, 0, width, height);

    // Asphalt grain aggregate
    for (let i = 0; i < 2800; i++) {
      const x = (i * 97) % width;
      const y = (i * 193) % height;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.26)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Crisp outer white highway edge stripes
    ctx.fillStyle = 'rgba(255, 254, 250, 0.72)';
    ctx.fillRect(22, 0, 8, height);
    ctx.fillRect(width - 30, 0, 8, height);

    // Warm yellow dashed highway center lane divider
    ctx.fillStyle = '#facc15';
    for (let y = 16; y < height; y += 128) {
      ctx.fillRect(width / 2 - 6, y, 12, 74);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 16);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function buildRoadRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number,
  yOffset: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tan);
    side.crossVectors(tan, _upVec).normalize();

    const leftX = pt.x - side.x * halfWidth;
    const leftZ = pt.z - side.z * halfWidth;
    const rightX = pt.x + side.x * halfWidth;
    const rightZ = pt.z + side.z * halfWidth;

    positions.push(leftX, yOffset, leftZ);
    positions.push(rightX, yOffset, rightZ);

    uvs.push(0, t);
    uvs.push(1, t);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // Upward-facing (+Y) winding: (a->b) x (a->c) = (+X) x (-Z) = +Y
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function drawMemoryCanvasBase(
  canvas: HTMLCanvasElement,
  station: CorridorStation,
  index: number,
  loadedImg?: HTMLImageElement | null
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#fffefa';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(10, 10, 10, 0.04)';
  ctx.lineWidth = 1;
  for (let y = 14; y < h; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const pad = 26;
  const winX = pad;
  const winY = pad;
  const winW = w - pad * 2;
  const winH = Math.round(h * 0.68);

  const palettes = [
    ['#7f1d1d', '#dc2626', '#facc15'],
    ['#1c1917', '#991b1b', '#fde047'],
    ['#27272a', '#b45309', '#fef08a'],
    ['#450a0a', '#dc2626', '#fffefa'],
    ['#18181b', '#7f1d1d', '#facc15'],
    ['#292524', '#991b1b', '#fef9c3'],
  ];
  const [c0, c1, c2] = palettes[index % palettes.length];

  if (loadedImg && loadedImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();
    const imgAspect = loadedImg.naturalWidth / loadedImg.naturalHeight;
    const boxAspect = winW / winH;
    let drawW = winW;
    let drawH = winH;
    let drawX = winX;
    let drawY = winY;
    if (imgAspect > boxAspect) {
      drawW = winH * imgAspect;
      drawX = winX - (drawW - winW) / 2;
    } else {
      drawH = winW / imgAspect;
      drawY = winY - (drawH - winH) / 2;
    }
    ctx.drawImage(loadedImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  } else {
    const grad = ctx.createLinearGradient(winX, winY, winX + winW, winY + winH);
    grad.addColorStop(0, c0);
    grad.addColorStop(1, c1);
    ctx.fillStyle = grad;
    ctx.fillRect(winX, winY, winW, winH);

    ctx.strokeStyle = c2;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(w / 2, winY + winH / 2, winW * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = c2;
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`STOP 0${index + 1}`, w / 2, winY + winH / 2 - 12);

    ctx.fillStyle = 'rgba(255, 254, 250, 0.88)';
    ctx.font = '15px monospace';
    ctx.fillText(station.era.toUpperCase(), w / 2, winY + winH / 2 + 20);
  }

  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 4;
  ctx.strokeRect(winX, winY, winW, winH);

  ctx.fillStyle = '#0a0a0a';
  ctx.font = 'bold 29px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleText =
    station.title.length > 22
      ? `${station.title.slice(0, 21)}…`
      : station.title;
  ctx.fillText(titleText, w / 2, winY + winH + 44);

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`ROUTE 27 · STOP #${index + 1}`, w / 2, h - 28);
}

function createSoftGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(254, 240, 138, 1)');
    grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.55)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildLeadConvertible(
  softwareGl: boolean,
  disposables: Array<{ dispose: () => void }>
): { group: THREE.Group; wheels: THREE.Group[] } {
  const car = new THREE.Group();
  car.scale.setScalar(1.18);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    roughness: 0.2,
    metalness: 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    roughness: 0.15,
    metalness: 0.92,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.86,
    metalness: 0.1,
  });
  const tanSeatMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.78,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.1,
    transparent: true,
    opacity: softwareGl ? 0.42 : 0.65,
    transmission: softwareGl ? 0 : 0.7,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 3.0,
    roughness: 0.2,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 3.0,
    roughness: 0.2,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  disposables.push(
    paintMat,
    chromeMat,
    trimMat,
    tanSeatMat,
    glassMat,
    tailMat,
    headMat,
    beamMat
  );

  // Car oriented facing +Z locally so lookAt along road tangent aligns cleanly
  const chassisGeo = new THREE.BoxGeometry(1.38, 0.22, 2.86);
  const chassis = new THREE.Mesh(chassisGeo, trimMat);
  chassis.position.set(0, 0.28, 0);
  car.add(chassis);

  const hoodGeo = new THREE.BoxGeometry(1.4, 0.3, 1.16);
  const hood = new THREE.Mesh(hoodGeo, paintMat);
  hood.position.set(0, 0.5, 0.82);
  car.add(hood);

  const trunkGeo = new THREE.BoxGeometry(1.4, 0.35, 0.84);
  const trunk = new THREE.Mesh(trunkGeo, paintMat);
  trunk.position.set(0, 0.52, -0.98);
  car.add(trunk);

  const doorGeo = new THREE.BoxGeometry(0.14, 0.3, 0.96);
  const doorL = new THREE.Mesh(doorGeo, paintMat);
  doorL.position.set(-0.63, 0.5, -0.08);
  const doorR = new THREE.Mesh(doorGeo, paintMat);
  doorR.position.set(0.63, 0.5, -0.08);
  car.add(doorL, doorR);

  const seatGeo = new THREE.BoxGeometry(0.38, 0.4, 0.14);
  const seatL = new THREE.Mesh(seatGeo, tanSeatMat);
  seatL.position.set(-0.28, 0.67, -0.34);
  seatL.rotation.x = -0.18;
  const seatR = new THREE.Mesh(seatGeo, tanSeatMat);
  seatR.position.set(0.28, 0.67, -0.34);
  seatR.rotation.x = -0.18;
  car.add(seatL, seatR);

  const shieldGeo = new THREE.BoxGeometry(1.18, 0.4, 0.03);
  const shield = new THREE.Mesh(shieldGeo, glassMat);
  shield.position.set(0, 0.82, 0.32);
  shield.rotation.x = -0.46;
  car.add(shield);

  const frameBarGeo = new THREE.BoxGeometry(1.24, 0.04, 0.05);
  const frameBar = new THREE.Mesh(frameBarGeo, chromeMat);
  frameBar.position.set(0, 1.0, 0.22);
  car.add(frameBar);

  const bumperGeo = new THREE.BoxGeometry(1.46, 0.11, 0.12);
  const rearBumper = new THREE.Mesh(bumperGeo, chromeMat);
  rearBumper.position.set(0, 0.34, -1.42);
  const frontBumper = new THREE.Mesh(bumperGeo, chromeMat);
  frontBumper.position.set(0, 0.34, 1.42);
  car.add(rearBumper, frontBumper);

  const lampGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14);
  lampGeo.rotateX(Math.PI / 2);
  const beamGeo = new THREE.ConeGeometry(0.95, 5.2, 16, 1, true);
  beamGeo.translate(0, -2.6, 0);
  beamGeo.rotateX(-Math.PI / 2);

  [-0.46, 0.46].forEach((xOff) => {
    const tail = new THREE.Mesh(lampGeo, tailMat);
    tail.position.set(xOff, 0.56, -1.4);
    car.add(tail);

    const head = new THREE.Mesh(lampGeo, headMat);
    head.position.set(xOff, 0.52, 1.42);
    car.add(head);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(xOff, 0.5, 1.45);
    car.add(beam);
  });

  // Glowing ruby tail light onto asphalt + warm forward headlight spot
  const tailGlow = new THREE.PointLight(0xef4444, 2.8, 7, 1.7);
  tailGlow.position.set(0, 0.55, -1.8);
  car.add(tailGlow);

  const headGlow = new THREE.PointLight(0xfacc15, 3.6, 11, 1.6);
  headGlow.position.set(0, 0.65, 2.8);
  car.add(headGlow);

  const tireGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.19, 14);
  rimGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Group[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-0.71, 0.86],
    [0.71, 0.86],
    [-0.71, -0.86],
    [0.71, -0.86],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.28, wz);
    wg.add(new THREE.Mesh(tireGeo, trimMat));
    wg.add(new THREE.Mesh(rimGeo, chromeMat));
    car.add(wg);
    wheels.push(wg);
  });

  disposables.push(
    chassisGeo,
    hoodGeo,
    trunkGeo,
    doorGeo,
    seatGeo,
    shieldGeo,
    frameBarGeo,
    bumperGeo,
    lampGeo,
    beamGeo,
    tireGeo,
    rimGeo
  );

  return { group: car, wheels };
}

export function MemoryRailFlythrough3D({
  recipientName,
  items,
}: MemoryRailFlythrough3DProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [activeStationIdx, setActiveStationIdx] = useState(0);
  const [scrollPct, setScrollPct] = useState(0);

  const stations = useMemo<CorridorStation[]>(() => {
    const defaults: Array<{ title: string; caption: string; era: string }> = [
      {
        title: 'First Morning Espresso',
        caption: 'Two ceramic cups, quiet sunlight, and zero rush.',
        era: 'Café Morning',
      },
      {
        title: 'Polaroid Margin Notes',
        caption: 'Little scribbles in crimson ink saved for this birthday.',
        era: 'Snapshots',
      },
      {
        title: 'Casebooks & Midnight Coffee',
        caption: 'Every brief read late into the night turned into pride.',
        era: 'Counsel Years',
      },
      {
        title: 'Butterflies on the Tablecloth',
        caption: 'Small folded notes waiting right beneath the spotlight.',
        era: 'Keepsakes',
      },
      {
        title: '35mm Print Issue · Vol. 27',
        caption: 'Curated frames gliding down the midnight boulevard.',
        era: 'Print Archive',
      },
      {
        title: `For ${recipientName} Tonight`,
        caption: 'Ahead lies the Frame Room — keep cruising into the lights.',
        era: 'Table No. 27',
      },
    ];

    // Place frames comfortably ahead along the S-curve road [0.15 .. 0.87]
    return defaults.map((def, idx) => {
      const source = items[idx];
      return {
        title: source?.label || def.title,
        caption: source?.caption || def.caption,
        era: source?.era || def.era,
        side: idx % 2 === 0 ? -1 : 1,
        frameT: 0.15 + idx * 0.144,
        imageUrl: source?.imageUrl ?? null,
      };
    });
  }, [items, recipientName]);

  const stationsRef = useRef(stations);
  stationsRef.current = stations;

  const activeIdxRef = useRef(0);
  const scrollPctRef = useRef(0);

  useEffect(() => {
    const outer = outerRef.current;
    const container = mountRef.current;
    if (!outer || !container || prefersReduced) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const softwareGl = detectSoftwareGl(renderer);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = false;
    renderer.setPixelRatio(
      softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setClearColor(0x0b0e17, 1);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const disposables: Array<{ dispose: () => void }> = [];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0e17);
    scene.fog = new THREE.FogExp2(0x0b0e17, 0.024);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();
    disposables.push(envRT);

    const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 160);

    // Midnight Highway Lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1a1412, 0.85);
    scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xfff4d6, 1.85);
    moonKey.position.set(10, 16, 14);
    scene.add(moonKey);

    const warmRim = new THREE.DirectionalLight(0xdc2626, 0.65);
    warmRim.position.set(-10, 6, -32);
    scene.add(warmRim);

    // Winding Midnight Boulevard Curve (gentle S-curve extending ~92 units)
    const roadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.8, 22),
      new THREE.Vector3(-2.3, 1.9, 6),
      new THREE.Vector3(2.4, 1.85, -12),
      new THREE.Vector3(-2.2, 1.95, -30),
      new THREE.Vector3(2.1, 1.9, -48),
      new THREE.Vector3(0, 1.95, -68),
    ]);

    const roadGroundCurve = new THREE.CatmullRomCurve3(
      roadCurve.getPoints(160).map((p) => new THREE.Vector3(p.x, -0.9, p.z))
    );

    // Grounded Night Earth Terrain
    const earthGeo = new THREE.PlaneGeometry(180, 180);
    const earthMat = new THREE.MeshStandardMaterial({
      color: 0x080b12,
      roughness: 0.96,
      metalness: 0.04,
    });
    const earth = new THREE.Mesh(earthGeo, earthMat);
    earth.rotation.x = -Math.PI / 2;
    earth.position.set(0, -0.98, -22);
    scene.add(earth);
    disposables.push(earthGeo, earthMat);

    // Upward-Facing Continuous Asphalt Highway Ribbon + Curb Shoulder Verge
    const roadTex = createBoulevardRoadTexture(maxAniso);
    const roadRibbonGeo = buildRoadRibbonGeometry(roadGroundCurve, 180, 2.75, -0.9);
    const roadRibbonMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.82,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const roadMesh = new THREE.Mesh(roadRibbonGeo, roadRibbonMat);
    scene.add(roadMesh);

    const vergeRibbonGeo = buildRoadRibbonGeometry(roadGroundCurve, 180, 3.45, -0.94);
    const vergeMat = new THREE.MeshStandardMaterial({
      color: 0x262220,
      roughness: 0.92,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const vergeMesh = new THREE.Mesh(vergeRibbonGeo, vergeMat);
    scene.add(vergeMesh);
    disposables.push(roadTex, roadRibbonGeo, roadRibbonMat, vergeRibbonGeo, vergeMat);

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      metalness: 0.65,
      roughness: 0.38,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.78,
      roughness: 0.28,
    });
    const crimsonWaxMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      metalness: 0.05,
      roughness: 0.85,
    });
    const darkTimberMat = new THREE.MeshStandardMaterial({
      color: 0x1c1714,
      metalness: 0.12,
      roughness: 0.64,
    });
    const creamMatBoard = new THREE.MeshStandardMaterial({
      color: 0xfffefa,
      metalness: 0.02,
      roughness: 0.72,
    });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 2.3,
      roughness: 0.2,
    });
    const poolGeo = new THREE.CircleGeometry(1.75, 16);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(
      darkMetalMat,
      brassMat,
      crimsonWaxMat,
      darkTimberMat,
      creamMatBoard,
      lampGlowMat,
      poolGeo,
      poolMat
    );

    // Moon in sky ahead
    const moonGeo = new THREE.SphereGeometry(2.1, 20, 20);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.set(16, 15, -84);
    scene.add(moon);
    disposables.push(moonGeo, moonMat);

    // Slender Glowing Boulevard Streetlamp Posts along alternating shoulders
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.07, 4.4, 8);
    const armGeo = new THREE.BoxGeometry(1.05, 0.055, 0.055);
    const bulbGeo = new THREE.SphereGeometry(0.15, 12, 12);
    disposables.push(poleGeo, armGeo, bulbGeo);

    const lampStops = [0.06, 0.18, 0.30, 0.42, 0.54, 0.66, 0.78, 0.90];
    lampStops.forEach((t, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      roadGroundCurve.getPointAt(t, _roadPos);
      roadGroundCurve.getTangentAt(t, _tangent);
      _sideVec.crossVectors(_tangent, _upVec).normalize();

      const lampGroup = new THREE.Group();
      lampGroup.position.set(
        _roadPos.x + _sideVec.x * (3.35 * side),
        -0.94,
        _roadPos.z + _sideVec.z * (3.35 * side)
      );
      lampGroup.lookAt(_roadPos.x, -0.94, _roadPos.z);

      const pole = new THREE.Mesh(poleGeo, darkMetalMat);
      pole.position.y = 2.2;
      lampGroup.add(pole);

      const arm = new THREE.Mesh(armGeo, darkMetalMat);
      arm.position.set(0, 4.38, 0.5);
      lampGroup.add(arm);

      const bulb = new THREE.Mesh(bulbGeo, lampGlowMat);
      bulb.position.set(0, 4.24, 0.98);
      lampGroup.add(bulb);

      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.set(0, 0.08, 1.1);
      lampGroup.add(pool);

      if (idx % 2 === 0) {
        const pt = new THREE.PointLight(0xfacc15, 4.0, 16, 1.65);
        pt.position.set(0, 3.9, 0.95);
        lampGroup.add(pt);
      }

      scene.add(lampGroup);
    });

    // Sleek Lead Crimson Convertible Driving in the Right Highway Lane
    const leadCar = buildLeadConvertible(softwareGl, disposables);
    scene.add(leadCar.group);

    // Well-Spaced Roadside Memory Billboards (framed cleanly ~9-11 units ahead of camera when active)
    const backingGeo = new THREE.BoxGeometry(1.9, 2.32, 0.13);
    const matGeo = new THREE.BoxGeometry(1.72, 2.12, 0.05);
    const photoPlaneGeo = new THREE.PlaneGeometry(1.56, 1.96);
    const bracketGeo = new THREE.BoxGeometry(0.19, 0.19, 0.16);
    const waxSealGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.055, 16);
    const easelPostGeo = new THREE.CylinderGeometry(0.045, 0.055, 2.4, 8);
    disposables.push(
      backingGeo,
      matGeo,
      photoPlaneGeo,
      bracketGeo,
      waxSealGeo,
      easelPostGeo
    );

    const stationGroups: Array<{
      group: THREE.Group;
      basePos: THREE.Vector3;
      sideVec: THREE.Vector3;
      side: -1 | 1;
      baseY: number;
      phase: number;
    }> = [];

    stationsRef.current.forEach((station, idx) => {
      const stationGroup = new THREE.Group();
      const safeStationT = THREE.MathUtils.clamp(station.frameT, 0, 0.99);
      roadCurve.getPointAt(safeStationT, _roadPos);
      roadCurve.getTangentAt(safeStationT, _tangent);
      _sideVec.crossVectors(_tangent, _upVec).normalize();

      const offsetDist = 3.25 * station.side;
      _frameCenter
        .copy(_roadPos)
        .addScaledVector(_sideVec, offsetDist)
        .setY(1.22 + (idx % 2 === 0 ? 0.08 : -0.04));

      stationGroup.position.copy(_frameCenter);
      const lookPos = roadCurve.getPointAt(Math.max(0, safeStationT - 0.12));
      stationGroup.lookAt(lookPos.x, _frameCenter.y, lookPos.z);

      const post = new THREE.Mesh(easelPostGeo, darkMetalMat);
      post.position.set(0, -1.65, -0.04);
      stationGroup.add(post);

      const backing = new THREE.Mesh(backingGeo, darkTimberMat);
      stationGroup.add(backing);

      const matBoard = new THREE.Mesh(matGeo, creamMatBoard);
      matBoard.position.z = 0.062;
      stationGroup.add(matBoard);

      const pCanvas = document.createElement('canvas');
      pCanvas.width = 384;
      pCanvas.height = 480;
      drawMemoryCanvasBase(pCanvas, station, idx, null);
      const tex = new THREE.CanvasTexture(pCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;

      if (station.imageUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          drawMemoryCanvasBase(pCanvas, station, idx, img);
          tex.needsUpdate = true;
        };
        img.src = station.imageUrl;
      }

      const printMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.42,
        metalness: 0.02,
      });
      disposables.push(tex, printMat);

      const printPlane = new THREE.Mesh(photoPlaneGeo, printMat);
      printPlane.position.z = 0.09;
      stationGroup.add(printPlane);

      const corners: Array<[number, number]> = [
        [-0.86, 1.06],
        [0.86, 1.06],
        [-0.86, -1.06],
        [0.86, -1.06],
      ];
      corners.forEach(([cx, cy]) => {
        const bracket = new THREE.Mesh(bracketGeo, brassMat);
        bracket.position.set(cx, cy, 0.03);
        stationGroup.add(bracket);
      });

      const wax = new THREE.Mesh(waxSealGeo, crimsonWaxMat);
      wax.rotation.x = Math.PI / 2;
      wax.position.set(0.6, -0.85, 0.105);
      stationGroup.add(wax);

      scene.add(stationGroup);
      stationGroups.push({
        group: stationGroup,
        basePos: _roadPos.clone(),
        sideVec: _sideVec.clone(),
        side: station.side,
        baseY: _frameCenter.y,
        phase: idx * 1.15,
      });
    });

    // Night Sky Stars + Soft Dust Motes
    const moteCount = softwareGl ? 90 : 210;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 18;
      motePos[i * 3 + 1] = 0.2 + Math.random() * 6.5;
      motePos[i * 3 + 2] = 20 - Math.random() * 90;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteSprite = createSoftGlowSpriteTexture();
    const moteMat = new THREE.PointsMaterial({
      size: 0.16,
      map: moteSprite,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);
    disposables.push(moteGeo, moteSprite, moteMat);

    // Aspect-adaptive FOV & lateral spacing so frames sit cleanly inside mobile portrait screens
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      const aspect = w / h;
      camera.aspect = aspect;

      const targetHFovRad = THREE.MathUtils.degToRad(aspect < 0.85 ? 64 : 68);
      const computedVFovDeg = THREE.MathUtils.radToDeg(
        2 * Math.atan(Math.tan(targetHFovRad / 2) / Math.max(0.45, aspect))
      );
      camera.fov = THREE.MathUtils.clamp(computedVFovDeg, 45, 74);
      camera.updateProjectionMatrix();

      // Keep frames right alongside road verge (3.15 on phone, 3.65 on desktop)
      const lateralOffset = aspect < 0.85 ? 3.1 : 3.6;
      stationGroups.forEach((sg) => {
        sg.group.position.x = sg.basePos.x + sg.sideVec.x * lateralOffset * sg.side;
        sg.group.position.z = sg.basePos.z + sg.sideVec.z * lateralOffset * sg.side;
      });

      renderer.setSize(w, h, false);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    let ptrX = 0;
    let ptrY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ptrX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptrY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let targetT = 0.02;
    let currentT = 0.02;
    const computeScrollProgress = () => {
      const rect = outer.getBoundingClientRect();
      const totalScroll = Math.max(1, outer.offsetHeight - window.innerHeight);
      const rawRatio = Number.isFinite(rect.top) ? -rect.top / totalScroll : 0;
      const raw = Number.isFinite(rawRatio)
        ? THREE.MathUtils.clamp(rawRatio, 0, 1)
        : 0;
      targetT = 0.02 + raw * 0.72;
      const pct = Math.round(raw * 100);
      if (Math.abs(pct - scrollPctRef.current) >= 1) {
        scrollPctRef.current = pct;
        setScrollPct(pct);
      }

      // Highlight the frame currently ~10-12 units ahead in the camera focal zone!
      const focusT = targetT + 0.13;
      let closestIdx = 0;
      let bestDist = Infinity;
      stationsRef.current.forEach((st, idx) => {
        const d = Math.abs(focusT - st.frameT);
        if (d < bestDist) {
          bestDist = d;
          closestIdx = idx;
        }
      });
      if (closestIdx !== activeIdxRef.current) {
        activeIdxRef.current = closestIdx;
        setActiveStationIdx(closestIdx);
        soundEngine.playRailClickTick(closestIdx);
      }
    };
    computeScrollProgress();
    window.addEventListener('scroll', computeScrollProgress, { passive: true });

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setWebglUnavailable(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let disposed = false;
    let prevCarT = 0.09;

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

    const animate = (now: number) => {
      if (disposed) return;
      if (document.visibilityState === 'hidden' || contextLost) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(animate);
        }, 250);
        lastTime = now;
        return;
      }

      const safeNow = Number.isFinite(now) ? now : performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (safeNow - lastTime) / 1000));
      lastTime = safeNow;

      const dampedT = THREE.MathUtils.damp(currentT, targetT, 6.2, dt);
      currentT = Number.isFinite(dampedT)
        ? THREE.MathUtils.clamp(dampedT, 0.01, 0.78)
        : 0.02;
      const lookT = THREE.MathUtils.clamp(currentT + 0.125, 0.05, 0.99);

      roadCurve.getPointAt(currentT, _roadPos);
      roadCurve.getPointAt(lookT, _roadTarget);

      // Chase camera perched comfortably above the midnight highway
      camera.position.set(
        _roadPos.x + ptrX * 0.28,
        _roadPos.y + Math.sin(safeNow * 0.0014) * 0.04 - ptrY * 0.14,
        _roadPos.z
      );
      camera.lookAt(
        _roadTarget.x + ptrX * 0.48,
        _roadTarget.y - 0.65 - ptrY * 0.18,
        _roadTarget.z
      );

      // Position crimson convertible cruising smoothly in the right lane ahead of the camera
      const carT = THREE.MathUtils.clamp(currentT + 0.085, 0.02, 0.94);
      const carAheadT = THREE.MathUtils.clamp(carT + 0.022, 0.03, 0.99);
      roadGroundCurve.getPointAt(carT, _carPos);
      roadGroundCurve.getTangentAt(carT, _carTan);
      _carSide.crossVectors(_carTan, _upVec).normalize();

      roadGroundCurve.getPointAt(carAheadT, _carAhead);
      roadGroundCurve.getTangentAt(carAheadT, _carAheadTan);
      _carAheadSide.crossVectors(_carAheadTan, _upVec).normalize();

      const laneOffset = 0.9;
      leadCar.group.position.set(
        _carPos.x + _carSide.x * laneOffset,
        -0.89 + Math.sin(safeNow * 0.015) * 0.008,
        _carPos.z + _carSide.z * laneOffset
      );
      leadCar.group.lookAt(
        _carAhead.x + _carAheadSide.x * laneOffset,
        -0.89,
        _carAhead.z + _carAheadSide.z * laneOffset
      );

      const deltaCar = carT - prevCarT;
      prevCarT = carT;
      const wheelSpin = dt * 2.6 + deltaCar * 95;
      for (let i = 0; i < leadCar.wheels.length; i++) {
        leadCar.wheels[i].rotation.x += wheelSpin;
      }

      for (let i = 0; i < stationGroups.length; i++) {
        const sg = stationGroups[i];
        sg.group.position.y = sg.baseY + Math.sin(safeNow * 0.0015 + sg.phase) * 0.04;
      }

      motes.rotation.z = Math.sin(safeNow * 0.00025) * 0.025;

      renderer.render(scene, camera);
      if (softwareGl) {
        afterDraw(() => {
          if (!disposed) rafId = window.requestAnimationFrame(animate);
        });
      } else {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', computeScrollProgress);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [prefersReduced]);

  const activeStation = stations[activeStationIdx] ?? stations[0];

  if (prefersReduced || webglUnavailable) {
    return (
      <section className="relative bg-[#0b0e17] text-white px-5 py-16 border-y-2 border-[#facc15]/40">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <span className="font-type text-xs uppercase tracking-[0.18em] text-[#facc15]">
              Route 27 · Midnight Road Stops
            </span>
            <h2 className="font-hand font-bold text-4xl sm:text-5xl text-white mt-1">
              Six Roadside Stops Along Memory Lane
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {stations.map((st, idx) => (
              <div
                key={`${st.title}-${idx}`}
                className="paper-card bg-[#fffefa] text-[#0a0a0a] p-4 border-2 border-[#0a0a0a] text-left"
              >
                <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#dc2626]">
                  Stop 0{idx + 1} · {st.era}
                </span>
                <h3 className="font-hand font-bold text-2xl mt-1 leading-tight">
                  {st.title}
                </h3>
                <p className="font-type text-xs text-[#404040] mt-1.5">
                  {st.caption}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={outerRef}
      aria-label="Scroll-driven 3D midnight road drive"
      className="relative h-[235svh] sm:h-[265svh] bg-[#0b0e17] text-white border-y-2 border-[#facc15]/35"
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* Isolated WebGL Canvas Container */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {/* Compact HUD Overlay keeping center viewport completely clear */}
        <div className="relative z-10 pointer-events-none h-full max-w-5xl mx-auto px-3.5 py-4 sm:px-6 sm:py-8 flex flex-col justify-between">
          {/* Top Compact Title Bar */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="bg-[#0a0a0a]/92 border-2 border-[#facc15]/60 px-3 py-1.5 sm:px-4 sm:py-2.5 shadow-[4px_4px_0_rgba(0,0,0,0.85)]">
              <span className="font-type text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-[#facc15] block">
                <ScrambleTextReveal
                  text="Route 27 · Midnight Memory Lane"
                  durationMs={640}
                />
              </span>
              <SplitTextReveal
                as="h2"
                text="Cruising Through Table No. 27"
                staggerMs={20}
                className="font-hand font-bold text-2xl sm:text-4xl text-white leading-none mt-0.5"
              />
            </div>

            <div className="bg-[#0a0a0a]/92 border border-[#facc15]/45 px-2.5 py-1.5 font-type text-[9px] sm:text-[10px] uppercase tracking-[0.15em] text-[#fef08a] tabular-nums">
              Mile {scrollPct}% · Stop 0{activeStationIdx + 1}/0{stations.length}
            </div>
          </div>

          {/* Bottom Compact Station Caption & Progress Hairline */}
          <div className="flex flex-col gap-2 max-w-md">
            <div
              key={activeStationIdx}
              className="anim-stepped-pop bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] px-3.5 py-2 sm:px-4 sm:py-3 shadow-[4px_5px_0_rgba(0,0,0,0.8)] text-left"
            >
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="font-type text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.16em] text-[#dc2626]">
                  Stop 0{activeStationIdx + 1} · {activeStation.era}
                </span>
                <span className="font-type text-[9px] uppercase tracking-wider text-[#525252]">
                  Scroll to cruise ↓
                </span>
              </div>
              <h3 className="font-hand font-bold text-xl sm:text-3xl leading-none text-[#0a0a0a]">
                {activeStation.title}
              </h3>
              <p className="font-type text-[11px] sm:text-xs text-[#262626] mt-1">
                {activeStation.caption}
              </p>
            </div>

            <div className="h-[3px] w-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-[#facc15] transition-[width] duration-75"
                style={{ width: `${Math.max(4, scrollPct)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
