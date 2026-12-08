import * as THREE from 'three';
import {
  CLASS_SPECS,
  FLAG_DROP_RETURN_TIME,
  HEAVY_SHIELD_MAX,
  MAX_PARTICLES,
  type MapDef,
  type MatchState,
  type Team,
  type UnitState,
} from './types';
import { type SpriteBank, createSpriteBank } from './sprites';
import { getRampAxis, getSurfaceHeight } from './maps';

interface PathVisual {
  group: THREE.Group;
  dashes: THREE.Mesh[];
  dashMat: THREE.MeshBasicMaterial;
  destRing: THREE.Mesh;
  destRingMat: THREE.MeshBasicMaterial;
}

interface UnitVisual {
  group: THREE.Group;
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  shadow: THREE.Mesh;
  selectRing: THREE.Mesh;
  shieldGroup: THREE.Group;
  carrierBeam: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  shieldBar: THREE.Mesh;
  pathVis: PathVisual | null;
}

interface FlagVisual {
  group: THREE.Group;
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  beacon: THREE.Mesh;
  dropRing: THREE.Mesh;
  light: THREE.PointLight;
}

const MAX_PATH_DASHES = 38;

export class ArenaRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  private sprites: SpriteBank;

  private mapGroup = new THREE.Group();
  private unitGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private currentMapId: string | null = null;
  private walkableMeshes: THREE.Object3D[] = [];

  private unitVisuals = new Map<string, UnitVisual>();
  private flagVisuals: Record<Team, FlagVisual>;
  private baseRings: THREE.Mesh[] = [];
  private animatedSpinners: { mesh: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[] = [];
  private animatedBobbers: { mesh: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }[] = [];
  private alarmBeacons: { mat: THREE.MeshBasicMaterial; baseColor: number }[] = [];
  private alarmLight: THREE.PointLight;
  private centerLight: THREE.PointLight;
  private muzzleLight: THREE.PointLight;

  private tutorialBeaconGroup = new THREE.Group();
  private tutorialBeaconRing: THREE.Mesh;
  private tutorialBeaconChevron: THREE.Mesh;

  private projectileMeshes = new Map<number, THREE.Group>();
  private beamMeshes = new Map<number, THREE.Mesh>();
  private ringMeshes = new Map<number, THREE.Mesh>();
  private orderMarkerMeshes = new Map<number, THREE.Group>();
  private afterimageSprites = new Map<number, THREE.Sprite>();

  private particlePoints: THREE.Points;
  private particleGeom: THREE.BufferGeometry;
  private readonly maxParticles = MAX_PARTICLES;

  private motePoints: THREE.Points;
  private moteGeom: THREE.BufferGeometry;
  private moteData: { x: number; y: number; z: number; speed: number; phase: number }[] = [];

  // Shared geometry for terrain-hugging 3D path dashes
  private pathDashGeom = new THREE.BoxGeometry(0.13, 0.045, 0.34);

  // Tactical full-arena camera parameters (manual < / > orbit + pan + zoom + reset)
  private camTarget = new THREE.Vector3(13, 0.3, 8.2);
  private camYaw = 0;
  private camPitch = 0.86;
  private camDist = 25.5;
  private baseDist = 25.5;
  private readonly defaultTarget = new THREE.Vector3(13, 0.3, 8.2);
  private readonly defaultDist = 25.5;

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060b14);
    this.scene.fog = new THREE.FogExp2(0x060b14, 0.013);

    this.camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      120
    );

    this.sprites = createSpriteBank();

    const hemi = new THREE.HemisphereLight(0x98ccff, 0x161d30, 0.88);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xe4f1ff, 1.42);
    dir.position.set(16, 28, 21);
    dir.target.position.set(13, 0, 8);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 5;
    dir.shadow.camera.far = 70;
    dir.shadow.camera.left = -19;
    dir.shadow.camera.right = 19;
    dir.shadow.camera.top = 16;
    dir.shadow.camera.bottom = -16;
    dir.shadow.bias = -0.0008;
    this.scene.add(dir);
    this.scene.add(dir.target);

    const cyanLight = new THREE.PointLight(0x00f0ff, 3.4, 12, 1.5);
    cyanLight.position.set(2.5, 2.4, 8);
    this.scene.add(cyanLight);

    const orangeLight = new THREE.PointLight(0xff7700, 3.4, 12, 1.5);
    orangeLight.position.set(23.5, 2.4, 8);
    this.scene.add(orangeLight);

    this.centerLight = new THREE.PointLight(0x33ccff, 2.6, 16, 1.4);
    this.centerLight.position.set(13, 3.4, 8);
    this.scene.add(this.centerLight);

    this.alarmLight = new THREE.PointLight(0xff3322, 0, 26, 1.4);
    this.alarmLight.position.set(13, 6.5, 8);
    this.scene.add(this.alarmLight);

    this.muzzleLight = new THREE.PointLight(0x99ffff, 0, 5.5, 2.0);
    this.scene.add(this.muzzleLight);

    this.scene.add(this.mapGroup);
    this.scene.add(this.unitGroup);
    this.scene.add(this.fxGroup);

    this.flagVisuals = {
      cyan: this.createFlagVisual('cyan'),
      orange: this.createFlagVisual('orange'),
    };
    this.scene.add(this.flagVisuals.cyan.group);
    this.scene.add(this.flagVisuals.orange.group);

    // Tutorial glowing objective beacon
    const tbRingGeom = new THREE.RingGeometry(0.95, 1.25, 28);
    tbRingGeom.rotateX(-Math.PI / 2);
    this.tutorialBeaconRing = new THREE.Mesh(
      tbRingGeom,
      new THREE.MeshBasicMaterial({
        color: 0x00f6ff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    const tbChevGeom = new THREE.ConeGeometry(0.42, 0.85, 4);
    tbChevGeom.rotateX(Math.PI);
    this.tutorialBeaconChevron = new THREE.Mesh(
      tbChevGeom,
      new THREE.MeshBasicMaterial({ color: 0x00f6ff, transparent: true, opacity: 0.9 })
    );
    this.tutorialBeaconChevron.position.y = 1.9;
    this.tutorialBeaconGroup.add(this.tutorialBeaconRing, this.tutorialBeaconChevron);
    this.tutorialBeaconGroup.visible = false;
    this.scene.add(this.tutorialBeaconGroup);

    // Combat particle point cloud
    this.particleGeom = new THREE.BufferGeometry();
    this.particleGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxParticles * 3), 3));
    this.particleGeom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.maxParticles * 3), 3));
    this.particlePoints = new THREE.Points(
      this.particleGeom,
      new THREE.PointsMaterial({
        size: 0.24,
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Ambient drifting chasm motes
    const moteCount = 72;
    this.moteGeom = new THREE.BufferGeometry();
    const mPos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const m = {
        x: Math.random() * 28 - 1,
        y: -1.4 + Math.random() * 5.2,
        z: Math.random() * 18 - 1,
        speed: 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      };
      this.moteData.push(m);
      mPos[i * 3] = m.x;
      mPos[i * 3 + 1] = m.y;
      mPos[i * 3 + 2] = m.z;
    }
    this.moteGeom.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    this.motePoints = new THREE.Points(
      this.moteGeom,
      new THREE.PointsMaterial({
        size: 0.14,
        color: 0x66e6ff,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.motePoints);

    this.updateCameraTransform();
  }

  private createPathVisual(): PathVisual {
    const group = new THREE.Group();
    group.frustumCulled = false;

    const dashMat = new THREE.MeshBasicMaterial({
      color: 0x00f6ff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });

    const dashes: THREE.Mesh[] = [];
    for (let i = 0; i < MAX_PATH_DASHES; i++) {
      const m = new THREE.Mesh(this.pathDashGeom, dashMat);
      m.visible = false;
      m.frustumCulled = false;
      group.add(m);
      dashes.push(m);
    }

    const ringGeom = new THREE.RingGeometry(0.32, 0.48, 20);
    ringGeom.rotateX(-Math.PI / 2);
    const destRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f6ff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const destRing = new THREE.Mesh(ringGeom, destRingMat);
    destRing.visible = false;
    destRing.frustumCulled = false;
    group.add(destRing);

    this.fxGroup.add(group);
    return { group, dashes, dashMat, destRing, destRingMat };
  }

  private updateUnitPathVisual(state: MatchState, unit: UnitState, pv: PathVisual, t: number): void {
    const isLive = state.phase === 'playing' || state.phase === 'tutorial';
    if (!isLive || !unit.alive) {
      pv.group.visible = false;
      return;
    }

    // Build full polyline from unit to destination (or live attack target)
    const rawPts: { x: number; z: number }[] = [{ x: unit.x, z: unit.z }];
    const isAttack = unit.order.type === 'attack' && !!unit.order.targetUnitId;

    if (isAttack) {
      const tgt = state.units.find((u) => u.id === unit.order.targetUnitId && u.alive);
      if (!tgt) {
        pv.group.visible = false;
        return;
      }
      if (unit.path.length > 0) {
        for (const wp of unit.path) rawPts.push({ x: wp.x, z: wp.z });
      }
      rawPts.push({ x: tgt.x, z: tgt.z });
    } else if (unit.path.length > 0) {
      for (const wp of unit.path) rawPts.push({ x: wp.x, z: wp.z });
    } else {
      pv.group.visible = false;
      return;
    }

    // Compute cumulative segment lengths
    let totalLen = 0;
    const segLens: number[] = [];
    for (let i = 0; i < rawPts.length - 1; i++) {
      const len = Math.hypot(rawPts[i + 1].x - rawPts[i].x, rawPts[i + 1].z - rawPts[i].z);
      segLens.push(len);
      totalLen += len;
    }

    if (totalLen < 0.35) {
      pv.group.visible = false;
      return;
    }

    pv.group.visible = true;
    const colorHex = isAttack ? 0xff453a : 0x00f6ff;
    const opacity = unit.selected ? 0.92 : 0.28;
    pv.dashMat.color.setHex(colorHex);
    pv.dashMat.opacity = opacity;
    pv.destRingMat.color.setHex(colorHex);
    pv.destRingMat.opacity = opacity;

    // Animated flowing dashes along the smoothed polyline
    const spacing = 0.62;
    const flowOffset = (t * 2.4) % spacing;
    let dashIdx = 0;

    for (let dist = flowOffset + 0.3; dist < totalLen - 0.25 && dashIdx < MAX_PATH_DASHES; dist += spacing) {
      // Find which segment `dist` falls into
      let accum = 0;
      let seg = 0;
      while (seg < segLens.length - 1 && accum + segLens[seg] < dist) {
        accum += segLens[seg];
        seg++;
      }
      const segLen = Math.max(0.001, segLens[seg]);
      const localT = Math.min(1, Math.max(0, (dist - accum) / segLen));
      const p0 = rawPts[seg];
      const p1 = rawPts[seg + 1];
      const px = p0.x + (p1.x - p0.x) * localT;
      const pz = p0.z + (p1.z - p0.z) * localT;
      const py = getSurfaceHeight(state.map, px, pz) + 0.16;

      // Sample slight forward lookahead so dashes pitch smoothly up/down 3D ramps!
      const dx = (p1.x - p0.x) / segLen;
      const dz = (p1.z - p0.z) / segLen;
      const aheadX = px + dx * 0.18;
      const aheadZ = pz + dz * 0.18;
      const aheadY = getSurfaceHeight(state.map, aheadX, aheadZ) + 0.16;

      const dash = pv.dashes[dashIdx++];
      dash.visible = true;
      dash.position.set(px, py, pz);
      dash.lookAt(aheadX, aheadY, aheadZ);
    }

    for (let i = dashIdx; i < MAX_PATH_DASHES; i++) {
      pv.dashes[i].visible = false;
    }

    // Pulsing destination ring at final endpoint
    const endPt = rawPts[rawPts.length - 1];
    const endY = getSurfaceHeight(state.map, endPt.x, endPt.z) + 0.08;
    pv.destRing.visible = true;
    pv.destRing.position.set(endPt.x, endY, endPt.z);
    const pulse = 0.88 + Math.sin(t * 7.0) * 0.14;
    pv.destRing.scale.set(pulse, pulse, 1);
  }

  private createFlagVisual(team: Team): FlagVisual {
    const group = new THREE.Group();
    const color = team === 'cyan' ? 0x00f6ff : 0xff7b00;

    const spriteMat = new THREE.SpriteMaterial({
      map: this.sprites.flags[team][0],
      transparent: true,
      alphaTest: 0.1,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(1.18, 1.34, 1);
    sprite.position.set(0, 0.72, 0);
    group.add(sprite);

    const beaconGeom = new THREE.CylinderGeometry(0.08, 0.26, 5.8, 8, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beacon = new THREE.Mesh(beaconGeom, beaconMat);
    beacon.position.y = 2.9;
    group.add(beacon);

    const dropRingGeom = new THREE.RingGeometry(0.48, 0.68, 24);
    dropRingGeom.rotateX(-Math.PI / 2);
    const dropRing = new THREE.Mesh(
      dropRingGeom,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      })
    );
    dropRing.position.y = 0.08;
    dropRing.visible = false;
    group.add(dropRing);

    const light = new THREE.PointLight(color, 2.4, 7.0, 1.6);
    light.position.set(0, 1.25, 0);
    group.add(light);

    return { group, sprite, spriteMat, beacon, dropRing, light };
  }

  private disposeObject3D(root: THREE.Object3D): void {
    const disposedGeoms = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        if (obj.geometry && obj.geometry !== this.pathDashGeom && !disposedGeoms.has(obj.geometry)) {
          disposedGeoms.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      } else if (obj instanceof THREE.Sprite) {
        if (obj.material && !disposedMats.has(obj.material)) {
          disposedMats.add(obj.material);
          obj.material.dispose();
        }
      }
    });
  }

  private buildMapGeometry(map: MapDef): void {
    this.disposeObject3D(this.mapGroup);
    while (this.mapGroup.children.length > 0) {
      this.mapGroup.remove(this.mapGroup.children[0]);
    }
    this.walkableMeshes = [];
    this.baseRings = [];
    this.animatedSpinners = [];
    this.animatedBobbers = [];
    this.alarmBeacons = [];

    this.scene.background = new THREE.Color(map.ambientTint);
    this.scene.fog = new THREE.FogExp2(map.ambientTint, 0.013);
    this.centerLight.color.setHex(map.accentColor);
    (this.motePoints.material as THREE.PointsMaterial).color.setHex(map.accentColor);

    const chasmGeom = new THREE.PlaneGeometry(60, 42);
    chasmGeom.rotateX(-Math.PI / 2);
    const chasmMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.chasm,
      emissive: new THREE.Color(map.chasmColor),
      emissiveIntensity: 0.95,
      roughness: 0.88,
    });
    const chasmMesh = new THREE.Mesh(chasmGeom, chasmMat);
    chasmMesh.position.set(map.width / 2, -1.7, map.height / 2);
    this.mapGroup.add(chasmMesh);

    const deckMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.deck,
      roughness: 0.68,
      metalness: 0.28,
    });
    const deckHighMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.deckHigh,
      roughness: 0.6,
      metalness: 0.34,
    });
    const bridgeMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.bridge,
      emissive: new THREE.Color(0x00a4d6),
      emissiveIntensity: 0.62,
      roughness: 0.32,
      metalness: 0.42,
    });
    const rampMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.ramp,
      roughness: 0.68,
      metalness: 0.28,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.wall,
      emissive: new THREE.Color(0x004c73),
      emissiveIntensity: 0.36,
      roughness: 0.45,
      metalness: 0.5,
    });
    const barrierMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.barrier,
      emissive: new THREE.Color(0x00c8f5),
      emissiveIntensity: 0.58,
      transparent: true,
      opacity: 0.9,
      roughness: 0.25,
    });
    const baseCyanMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.baseCyan,
      emissive: new THREE.Color(0x00aed4),
      emissiveIntensity: 0.48,
      roughness: 0.45,
    });
    const baseOrangeMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.baseOrange,
      emissive: new THREE.Color(0xe05a00),
      emissiveIntensity: 0.48,
      roughness: 0.45,
    });

    const elevStep = 0.55;

    for (let z = 0; z < map.height; z++) {
      for (let x = 0; x < map.width; x++) {
        const cell = map.cells[z][x];
        if (cell.kind === 'void') continue;

        const cx = x + 0.5;
        const cz = z + 0.5;

        if (cell.kind === 'bridge') {
          const topY = cell.elevation * elevStep;
          const slab = new THREE.Mesh(new THREE.BoxGeometry(1, 0.18, 1), bridgeMat);
          slab.position.set(cx, topY - 0.09, cz);
          slab.receiveShadow = true;
          this.mapGroup.add(slab);
          this.walkableMeshes.push(slab);
          continue;
        }

        if (cell.kind === 'ramp') {
          const baseElev = Math.floor(cell.elevation) * elevStep;
          const subBlockH = baseElev + 0.85;
          const sub = new THREE.Mesh(new THREE.BoxGeometry(1, subBlockH, 1), deckMat);
          sub.position.set(cx, baseElev - subBlockH / 2, cz);
          sub.receiveShadow = true;
          this.mapGroup.add(sub);

          const rampInfo = getRampAxis(map, x, z);
          const slopeAngle = Math.atan(elevStep / 1.0);
          const rampGeom =
            rampInfo.axis === 'z'
              ? new THREE.BoxGeometry(1.0, 0.16, 1.08)
              : new THREE.BoxGeometry(1.08, 0.16, 1.0);
          const rampSlab = new THREE.Mesh(rampGeom, rampMat);
          rampSlab.position.set(cx, cell.elevation * elevStep - 0.06, cz);
          if (rampInfo.axis === 'x') {
            rampSlab.rotation.z = rampInfo.endElev > rampInfo.startElev ? slopeAngle : -slopeAngle;
          } else if (rampInfo.axis === 'z') {
            rampSlab.rotation.x = rampInfo.endElev > rampInfo.startElev ? -slopeAngle : slopeAngle;
          }
          rampSlab.receiveShadow = true;
          rampSlab.castShadow = true;
          this.mapGroup.add(rampSlab);
          this.walkableMeshes.push(rampSlab);
          continue;
        }

        const topY = Math.max(0, cell.elevation) * elevStep;
        const blockH = topY + 0.95;
        let floorMat = cell.elevation >= 1 ? deckHighMat : deckMat;
        if (cell.kind === 'base-cyan') floorMat = baseCyanMat;
        if (cell.kind === 'base-orange') floorMat = baseOrangeMat;

        const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(1, blockH, 1), floorMat);
        floorMesh.position.set(cx, topY - blockH / 2, cz);
        floorMesh.receiveShadow = true;
        floorMesh.castShadow = cell.elevation >= 1;
        this.mapGroup.add(floorMesh);
        if (cell.walkable) {
          this.walkableMeshes.push(floorMesh);
        }

        if (cell.kind === 'wall') {
          const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.5, 0.92), wallMat);
          wallMesh.position.set(cx, topY + 0.75, cz);
          wallMesh.castShadow = true;
          wallMesh.receiveShadow = true;
          this.mapGroup.add(wallMesh);
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(0.96, 0.08, 0.96),
            new THREE.MeshBasicMaterial({ color: map.accentColor, transparent: true, opacity: 0.7 })
          );
          cap.position.set(cx, topY + 1.52, cz);
          this.mapGroup.add(cap);
        } else if (cell.kind === 'barrier') {
          const barMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.9), barrierMat);
          barMesh.position.set(cx, topY + 0.31, cz);
          barMesh.castShadow = true;
          barMesh.receiveShadow = true;
          this.mapGroup.add(barMesh);
        }
      }
    }

    this.buildBasePortal(map, map.cyanFlagPos.x - 1.15, map.cyanFlagPos.z, 0x00f6ff);
    this.buildBasePortal(map, map.orangeFlagPos.x + 1.15, map.orangeFlagPos.z, 0xff7b00);
    this.buildPerimeterAlarmPylons(map);
    this.buildSignatureLandmarks(map);

    this.currentMapId = map.id;
  }

  private buildBasePortal(map: MapDef, x: number, z: number, color: number): void {
    const baseY = getSurfaceHeight(map, x, z);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2538, metalness: 0.65, roughness: 0.35 });
    const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });

    const leftPylon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.8, 0.36), frameMat);
    leftPylon.position.set(x, baseY + 1.4, z - 1.45);
    leftPylon.castShadow = true;
    const rightPylon = leftPylon.clone();
    rightPylon.position.z = z + 1.45;

    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 3.25), frameMat);
    arch.position.set(x, baseY + 2.85, z);
    arch.castShadow = true;

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 2.95), glowMat);
    glowStrip.position.set(x, baseY + 2.66, z);

    const portalRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.045, 8, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 })
    );
    portalRing.rotation.y = Math.PI / 2;
    portalRing.position.set(x, baseY + 1.45, z);
    this.animatedSpinners.push({ mesh: portalRing, axis: 'x', speed: 1.4 });

    const flagPos = color === 0x00f6ff ? map.cyanFlagPos : map.orangeFlagPos;
    const padRingGeom = new THREE.RingGeometry(0.78, 0.96, 28);
    padRingGeom.rotateX(-Math.PI / 2);
    const padRing = new THREE.Mesh(
      padRingGeom,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
    );
    padRing.position.set(flagPos.x, getSurfaceHeight(map, flagPos.x, flagPos.z) + 0.04, flagPos.z);
    this.baseRings.push(padRing);

    this.mapGroup.add(leftPylon, rightPylon, arch, glowStrip, portalRing, padRing);
  }

  private buildPerimeterAlarmPylons(map: MapDef): void {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x182130, metalness: 0.65, roughness: 0.4 });
    const coords = [
      { x: 0.4, z: 0.4 },
      { x: map.width - 0.4, z: 0.4 },
      { x: 0.4, z: map.height - 0.4 },
      { x: map.width - 0.4, z: map.height - 0.4 },
    ];

    for (const c of coords) {
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), steelMat);
      mast.position.set(c.x, 0.8, c.z);
      const headMat = new THREE.MeshBasicMaterial({ color: map.accentColor });
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.58), headMat);
      head.position.set(c.x, 3.55, c.z);
      this.alarmBeacons.push({ mat: headMat, baseColor: map.accentColor });
      this.mapGroup.add(mast, head);
    }
  }

  private buildSignatureLandmarks(map: MapDef): void {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1a2436, metalness: 0.65, roughness: 0.35 });

    const midLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.03, map.height - 2.2),
      new THREE.MeshBasicMaterial({ color: map.accentColor, transparent: true, opacity: 0.32 })
    );
    midLine.position.set(map.width / 2, 0.05, map.height / 2);
    this.mapGroup.add(midLine);

    if (map.id === 'reactor-core') {
      const coreBaseY = 2 * 0.55;
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xd088ff,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
      });
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 5.6, 12, 1, true), coreMat);
      column.position.set(13, coreBaseY + 2.8, 8);
      this.mapGroup.add(column);

      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.075, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0x00f6ff, transparent: true, opacity: 0.85 })
      );
      ring1.position.set(13, coreBaseY + 2.4, 8);
      ring1.rotation.x = Math.PI / 3;
      this.animatedSpinners.push({ mesh: ring1, axis: 'y', speed: 1.3 });

      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.065, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xff88ff, transparent: true, opacity: 0.9 })
      );
      ring2.position.set(13, coreBaseY + 2.4, 8);
      ring2.rotation.z = Math.PI / 4;
      this.animatedSpinners.push({ mesh: ring2, axis: 'x', speed: -1.8 });

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55),
        new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })
      );
      crystal.position.set(13, coreBaseY + 2.4, 8);
      this.animatedSpinners.push({ mesh: crystal, axis: 'y', speed: 2.2 });
      this.animatedBobbers.push({ mesh: crystal, baseY: coreBaseY + 2.4, amp: 0.22, speed: 2.6, phase: 0 });

      this.mapGroup.add(ring1, ring2, crystal);
    } else if (map.id === 'neon-bridges') {
      const conduitMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.72,
      });
      [2.0, 8.0, 14.0].forEach((zPos, i) => {
        const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 14, 8), conduitMat);
        conduit.rotation.z = Math.PI / 2;
        conduit.position.set(13, i === 1 ? 0.15 : -0.42, zPos);
        this.mapGroup.add(conduit);
      });

      [
        { x: 7.2, z: 4.5 },
        { x: 7.2, z: 11.5 },
        { x: 18.8, z: 4.5 },
        { x: 18.8, z: 11.5 },
      ].forEach((b, idx) => {
        const buoy = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.32),
          new THREE.MeshBasicMaterial({ color: 0x00f6ff, transparent: true, opacity: 0.85 })
        );
        buoy.position.set(b.x, -0.5, b.z);
        this.animatedBobbers.push({ mesh: buoy, baseY: -0.5, amp: 0.28, speed: 2.1, phase: idx * 1.4 });
        this.animatedSpinners.push({ mesh: buoy, axis: 'y', speed: 1.5 });
        this.mapGroup.add(buoy);
      });
    } else if (map.id === 'canyon-deck') {
      const amberGlow = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
      [1.2, 14.8].forEach((zPos) => {
        const span = new THREE.Mesh(new THREE.BoxGeometry(16, 0.24, 0.34), steelMat);
        span.position.set(13, 3.25, zPos);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.08, 0.12), amberGlow);
        strip.position.set(13, 3.08, zPos);
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, 0.32), steelMat);
        postL.position.set(5.2, 1.5, zPos);
        const postR = postL.clone();
        postR.position.x = 20.8;
        this.mapGroup.add(span, strip, postL, postR);
      });

      [
        { x: 13, z: 0.45 },
        { x: 13, z: 15.55 },
      ].forEach((r) => {
        const dish = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 0.35, 6),
          new THREE.MeshStandardMaterial({ color: 0x526b8c, metalness: 0.7, roughness: 0.3 })
        );
        dish.rotation.z = Math.PI / 3;
        dish.position.set(r.x, 3.65, r.z);
        this.animatedSpinners.push({ mesh: dish, axis: 'y', speed: 1.1 });
        this.mapGroup.add(dish);
      });
    } else if (map.id === 'boot-camp') {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(3.4, 0.06, 8, 32, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0x00f6ff, transparent: true, opacity: 0.55 })
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.set(13, 0.1, 8);
      this.mapGroup.add(arch);
    }
  }

  private ensureUnitVisual(unit: UnitState): UnitVisual {
    const existing = this.unitVisuals.get(unit.id);
    if (existing) return existing;

    const group = new THREE.Group();
    const spec = CLASS_SPECS[unit.unitClass];
    const teamColor = unit.team === 'cyan' ? 0x00f6ff : 0xff7b00;

    const shadowGeom = new THREE.CircleGeometry(spec.radius * 1.12, 16);
    shadowGeom.rotateX(-Math.PI / 2);
    const shadow = new THREE.Mesh(
      shadowGeom,
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false })
    );
    shadow.position.y = 0.03;
    group.add(shadow);

    const selGeom = new THREE.RingGeometry(spec.radius * 1.2, spec.radius * 1.54, 24);
    selGeom.rotateX(-Math.PI / 2);
    const selectRing = new THREE.Mesh(
      selGeom,
      new THREE.MeshBasicMaterial({ color: 0x00ffea, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
    );
    selectRing.position.y = 0.05;
    selectRing.visible = false;
    group.add(selectRing);

    const spriteMat = new THREE.SpriteMaterial({
      map: this.sprites.units[unit.team][unit.unitClass].idle[0],
      transparent: true,
      alphaTest: 0.1,
    });
    const sprite = new THREE.Sprite(spriteMat);
    const spriteSize = unit.unitClass === 'heavy' ? 1.5 : unit.unitClass === 'sniper' ? 1.38 : 1.3;
    sprite.scale.set(spriteSize, spriteSize, 1);
    sprite.position.y = spriteSize * 0.48;
    group.add(sprite);

    // Upgraded Hexagonal Aegis Shield Dome (translucent shell + crisp wireframe)
    const shieldGroup = new THREE.Group();
    const shieldOuter = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.74, 1),
      new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.45, wireframe: true })
    );
    const shieldInner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.7, 1),
      new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.14, depthWrite: false })
    );
    shieldGroup.add(shieldOuter, shieldInner);
    shieldGroup.position.y = 0.62;
    shieldGroup.visible = false;
    group.add(shieldGroup);

    const beamGeom = new THREE.CylinderGeometry(0.1, 0.32, 6.4, 10, 1, true);
    const carrierBeam = new THREE.Mesh(
      beamGeom,
      new THREE.MeshBasicMaterial({
        color: unit.team === 'cyan' ? 0xffaa00 : 0x00f6ff,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    carrierBeam.position.y = 3.2;
    carrierBeam.visible = false;
    group.add(carrierBeam);

    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.98, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x070d17, side: THREE.DoubleSide })
    );
    hpBg.position.y = spriteSize + 0.18;
    group.add(hpBg);

    const hpFillMat = new THREE.MeshBasicMaterial({
      color: unit.team === 'cyan' ? 0x00f6ff : 0xff7b00,
      side: THREE.DoubleSide,
    });
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.09), hpFillMat);
    hpFill.position.z = 0.005;
    hpBg.add(hpFill);

    const shieldBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.045),
      new THREE.MeshBasicMaterial({ color: 0xc2ffff, side: THREE.DoubleSide })
    );
    shieldBar.position.set(0, 0.07, 0.008);
    shieldBar.visible = false;
    hpBg.add(shieldBar);

    const pathVis = unit.team === 'cyan' ? this.createPathVisual() : null;

    this.unitGroup.add(group);
    const vis: UnitVisual = {
      group,
      sprite,
      spriteMat,
      shadow,
      selectRing,
      shieldGroup,
      carrierBeam,
      hpBg,
      hpFill,
      hpFillMat,
      shieldBar,
      pathVis,
    };
    this.unitVisuals.set(unit.id, vis);
    return vis;
  }

  public syncAndRender(state: MatchState, dt = 0.016): void {
    if (this.currentMapId !== state.map.id) {
      this.buildMapGeometry(state.map);
    }

    const t = state.elapsed;
    const stepDt = Math.max(0, Math.min(0.05, dt));

    for (const s of this.animatedSpinners) {
      s.mesh.rotation[s.axis] += s.speed * stepDt;
    }
    for (const b of this.animatedBobbers) {
      b.mesh.position.y = b.baseY + Math.sin(t * b.speed + b.phase) * b.amp;
    }

    this.baseRings.forEach((ring, i) => {
      const s = 1 + Math.sin(t * 3.4 + i * Math.PI) * 0.07;
      ring.scale.set(s, s, 1);
    });
    this.centerLight.intensity = 2.3 + Math.sin(t * 2.6) * 0.45;
    this.sprites.tiles.chasm.offset.set(t * 0.04, t * 0.02);

    // Reactive stolen-flag alarm atmosphere
    const cyanStolen = state.flags.cyan.status !== 'home';
    const orangeStolen = state.flags.orange.status !== 'home';
    const alarmActive = cyanStolen || orangeStolen || state.suddenDeath;
    if (alarmActive) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 8.5);
      const alertHex = cyanStolen ? 0xff3b30 : state.suddenDeath ? 0xffdd33 : 0x00f6ff;
      this.alarmLight.color.setHex(alertHex);
      this.alarmLight.intensity = 1.2 + pulse * 2.2;
      for (const b of this.alarmBeacons) {
        b.mat.color.setHex(pulse > 0.45 ? alertHex : b.baseColor);
      }
    } else {
      this.alarmLight.intensity = 0;
      for (const b of this.alarmBeacons) {
        b.mat.color.setHex(b.baseColor);
      }
    }

    const moteAttr = this.moteGeom.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.moteData.length; i++) {
      const m = this.moteData[i];
      m.y += m.speed * stepDt;
      if (m.y > 4.2) m.y = -1.5;
      moteAttr.setXYZ(i, m.x + Math.sin(t + m.phase) * 0.15, m.y, m.z);
    }
    moteAttr.needsUpdate = true;

    let muzzleUnit: UnitState | null = null;

    for (const unit of state.units) {
      const vis = this.ensureUnitVisual(unit);
      vis.group.visible = unit.alive;
      if (!unit.alive) {
        if (vis.pathVis) vis.pathVis.group.visible = false;
        continue;
      }

      if (unit.muzzleFlash > 0 && (!muzzleUnit || unit.muzzleFlash > muzzleUnit.muzzleFlash)) {
        muzzleUnit = unit;
      }

      const moving = Math.hypot(unit.vx, unit.vz) > 0.2;
      const bounce =
        unit.dashTimer > 0
          ? 0.16
          : moving
            ? Math.abs(Math.sin(unit.animTime * 13)) * 0.08
            : Math.sin(unit.animTime * 2.8) * 0.02;
      vis.group.position.set(unit.x, unit.y, unit.z);

      // 5-State 24x24 Animation Selector
      const bank = this.sprites.units[unit.team][unit.unitClass];
      if (unit.hitFlash > 0) {
        vis.spriteMat.map = bank.flash;
      } else if (unit.stunTimer > 0) {
        vis.spriteMat.map = bank.stun;
      } else if (unit.skillAnimTimer > 0) {
        vis.spriteMat.map = bank.skill;
      } else if (unit.attackAnimTimer > 0) {
        vis.spriteMat.map = bank.attack;
      } else if (moving) {
        vis.spriteMat.map = bank.run[Math.floor(unit.animTime * 10) % bank.run.length];
      } else {
        vis.spriteMat.map = bank.idle[Math.floor(unit.animTime * 2.4) % bank.idle.length];
      }

      const baseScale = unit.unitClass === 'heavy' ? 1.5 : unit.unitClass === 'sniper' ? 1.38 : 1.3;
      const facingLeft = Math.cos(unit.facing) < -0.1;
      const skillPop = unit.skillAnimTimer > 0 ? 1.08 : 1.0;
      vis.sprite.scale.set((facingLeft ? -baseScale : baseScale) * skillPop, baseScale * skillPop, 1);
      vis.sprite.position.y = baseScale * 0.48 + bounce;

      if (unit.stunTimer > 0) {
        vis.spriteMat.color.setHex(0xffe066);
      } else if (unit.invulnTimer > 0) {
        vis.spriteMat.color.setHex(Math.floor(t * 16) % 2 === 0 ? 0xffffff : 0x99eeff);
      } else {
        vis.spriteMat.color.setHex(0xffffff);
      }

      vis.selectRing.visible = unit.team === 'cyan' && unit.selected;
      if (vis.selectRing.visible) {
        const pulse = 1 + Math.sin(t * 6) * 0.05;
        vis.selectRing.scale.set(pulse, pulse, 1);
      }

      vis.shieldGroup.visible = unit.shield > 0;
      if (vis.shieldGroup.visible) {
        vis.shieldGroup.rotation.y = t * 2.2;
        vis.shieldGroup.rotation.x = Math.sin(t * 1.5) * 0.35;
      }
      vis.carrierBeam.visible = unit.carryingFlag;
      if (vis.carrierBeam.visible) vis.carrierBeam.rotation.y = t * 2.0;

      vis.hpBg.quaternion.copy(this.camera.quaternion);
      const hpRatio = Math.max(0.01, unit.hp / unit.maxHp);
      vis.hpFill.scale.x = hpRatio;
      vis.hpFill.position.x = -(1 - hpRatio) * 0.46;
      vis.shieldBar.visible = unit.shield > 0;
      if (unit.shield > 0) {
        const shRatio = Math.min(1, unit.shield / HEAVY_SHIELD_MAX);
        vis.shieldBar.scale.x = shRatio;
        vis.shieldBar.position.x = -(1 - shRatio) * 0.46;
      }

      if (vis.pathVis) {
        this.updateUnitPathVisual(state, unit, vis.pathVis, t);
      }
    }

    if (muzzleUnit) {
      this.muzzleLight.position.set(muzzleUnit.x, muzzleUnit.y + 0.8, muzzleUnit.z);
      this.muzzleLight.color.setHex(muzzleUnit.team === 'cyan' ? 0x00f6ff : 0xff8800);
      this.muzzleLight.intensity = 3.2;
    } else {
      this.muzzleLight.intensity = 0;
    }

    (['cyan', 'orange'] as Team[]).forEach((team) => {
      const flag = state.flags[team];
      const fvis = this.flagVisuals[team];
      const waveIdx = Math.floor(t * 5) % this.sprites.flags[team].length;
      fvis.spriteMat.map = this.sprites.flags[team][waveIdx];

      const hover = flag.status === 'carried' ? 0.55 : Math.sin(t * 4) * 0.08;
      fvis.group.position.set(flag.x, flag.y + hover, flag.z);
      fvis.beacon.visible = flag.status !== 'carried';
      fvis.light.intensity = flag.status === 'home' ? 1.8 : 3.4;

      if (flag.status === 'dropped') {
        fvis.dropRing.visible = true;
        const ratio = Math.max(0.15, flag.dropTimer / FLAG_DROP_RETURN_TIME);
        fvis.dropRing.scale.set(ratio, ratio, 1);
      } else {
        fvis.dropRing.visible = false;
      }
    });

    const beacon = state.tutorial?.beacon ?? null;
    if (beacon && state.phase === 'tutorial') {
      const h = getSurfaceHeight(state.map, beacon.x, beacon.z);
      this.tutorialBeaconGroup.visible = true;
      this.tutorialBeaconGroup.position.set(beacon.x, h + 0.08, beacon.z);
      const pulse = 1 + Math.sin(t * 5.2) * 0.12;
      this.tutorialBeaconRing.scale.set(pulse, pulse, 1);
      (this.tutorialBeaconRing.material as THREE.MeshBasicMaterial).color.setHex(beacon.color);
      (this.tutorialBeaconChevron.material as THREE.MeshBasicMaterial).color.setHex(beacon.color);
      this.tutorialBeaconChevron.position.y = 1.85 + Math.sin(t * 5.2) * 0.25;
      this.tutorialBeaconChevron.rotation.y = t * 2.5;
    } else {
      this.tutorialBeaconGroup.visible = false;
    }

    this.syncProjectiles(state);
    this.syncBeams(state);
    this.syncRings(state);
    this.syncOrderMarkers(state, stepDt);
    this.syncAfterimages(state);
    this.syncParticles(state);

    this.renderer.render(this.scene, this.camera);
  }

  private syncAfterimages(state: MatchState): void {
    const activeIds = new Set<number>();
    for (const img of state.afterimages) {
      activeIds.add(img.id);
      let sp = this.afterimageSprites.get(img.id);
      if (!sp) {
        const mat = new THREE.SpriteMaterial({
          map: this.sprites.units[img.team][img.unitClass].skill,
          color: img.team === 'cyan' ? 0x00f6ff : 0xff851b,
          transparent: true,
          opacity: 0.6,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        sp = new THREE.Sprite(mat);
        const s = 1.32;
        sp.scale.set(img.facingLeft ? -s : s, s, 1);
        sp.position.set(img.x, img.y + s * 0.48 + 0.12, img.z);
        this.fxGroup.add(sp);
        this.afterimageSprites.set(img.id, sp);
      }
      const alpha = Math.max(0, img.life / img.maxLife) * 0.58;
      (sp.material as THREE.SpriteMaterial).opacity = alpha;
    }
    for (const [id, sp] of this.afterimageSprites.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(sp);
        (sp.material as THREE.SpriteMaterial).dispose();
        this.afterimageSprites.delete(id);
      }
    }
  }

  private syncProjectiles(state: MatchState): void {
    const activeIds = new Set<number>();
    for (const p of state.projectiles) {
      activeIds.add(p.id);
      let grp = this.projectileMeshes.get(p.id);
      if (!grp) {
        grp = new THREE.Group();
        const outer = new THREE.Mesh(
          new THREE.BoxGeometry(p.size * 1.15, p.size * 1.15, p.size * 4.4),
          new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.9 })
        );
        const core = new THREE.Mesh(
          new THREE.BoxGeometry(p.size * 0.6, p.size * 0.6, p.size * 2.6),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        grp.add(outer, core);
        this.fxGroup.add(grp);
        this.projectileMeshes.set(p.id, grp);
      }
      grp.position.set(p.x, p.y, p.z);
      grp.rotation.y = Math.atan2(p.vx, p.vz);
    }
    for (const [id, grp] of this.projectileMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(grp);
        this.disposeObject3D(grp);
        this.projectileMeshes.delete(id);
      }
    }
  }

  private syncBeams(state: MatchState): void {
    const activeIds = new Set<number>();
    for (const b of state.beams) {
      activeIds.add(b.id);
      let mesh = this.beamMeshes.get(b.id);
      if (!mesh) {
        const p1 = new THREE.Vector3(b.x1, b.y1, b.z1);
        const p2 = new THREE.Vector3(b.x2, b.y2, b.z2);
        const len = Math.max(0.05, p1.distanceTo(p2));
        const geom = new THREE.CylinderGeometry(b.width, b.width, len, 6);
        geom.rotateX(Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: b.color,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
        });
        mesh = new THREE.Mesh(geom, mat);
        mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
        mesh.lookAt(p2);
        this.fxGroup.add(mesh);
        this.beamMeshes.set(b.id, mesh);
      }
      const alpha = Math.max(0, b.life / b.maxLife);
      (mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
      mesh.scale.set(alpha, alpha, 1);
    }
    for (const [id, mesh] of this.beamMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(mesh);
        this.disposeObject3D(mesh);
        this.beamMeshes.delete(id);
      }
    }
  }

  private syncRings(state: MatchState): void {
    const activeIds = new Set<number>();
    for (const r of state.rings) {
      activeIds.add(r.id);
      let mesh = this.ringMeshes.get(r.id);
      if (!mesh) {
        const geom = new THREE.RingGeometry(0.76, 1.0, 24);
        geom.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: r.color,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(r.x, r.y, r.z);
        this.fxGroup.add(mesh);
        this.ringMeshes.set(r.id, mesh);
      }
      const progress = 1 - r.life / r.maxLife;
      const rad = Math.max(0.15, r.maxRadius * (0.25 + progress * 0.85));
      mesh.scale.set(rad, rad, 1);
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - progress);
    }
    for (const [id, mesh] of this.ringMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(mesh);
        this.disposeObject3D(mesh);
        this.ringMeshes.delete(id);
      }
    }
  }

  private syncOrderMarkers(state: MatchState, dt: number): void {
    const activeIds = new Set<number>();
    for (const m of state.orderMarkers) {
      activeIds.add(m.id);
      let grp = this.orderMarkerMeshes.get(m.id);
      if (!grp) {
        grp = new THREE.Group();
        if (m.kind === 'move') {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.24, 0.52, 4),
            new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: 0.95 })
          );
          cone.rotation.x = Math.PI;
          cone.position.y = 0.65;
          grp.add(cone);
        } else {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.52, 0.68, 4),
            new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
          );
          ring.rotation.x = -Math.PI / 2;
          grp.add(ring);
        }
        grp.position.set(m.x, m.y, m.z);
        this.fxGroup.add(grp);
        this.orderMarkerMeshes.set(m.id, grp);
      }
      const ratio = Math.max(0, m.life / m.maxLife);
      grp.rotation.y += 7.5 * dt;
      if (m.kind === 'move') {
        grp.position.y = m.y + ratio * 0.45;
      } else {
        const s = 0.75 + ratio * 0.45;
        grp.scale.set(s, s, s);
      }
    }
    for (const [id, grp] of this.orderMarkerMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(grp);
        this.disposeObject3D(grp);
        this.orderMarkerMeshes.delete(id);
      }
    }
  }

  private syncParticles(state: MatchState): void {
    const posAttr = this.particleGeom.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = this.particleGeom.getAttribute('color') as THREE.BufferAttribute;
    const count = Math.min(state.particles.length, this.maxParticles);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const p = state.particles[i];
      posAttr.setXYZ(i, p.x, p.y, p.z);
      tmpColor.setHex(p.color);
      const fade = Math.max(0, p.life / p.maxLife);
      colAttr.setXYZ(i, tmpColor.r * fade, tmpColor.g * fade, tmpColor.b * fade);
    }
    this.particleGeom.setDrawRange(0, count);
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  // ---- Tactical Camera Controls (Manual < / > Orbit + Pan + Zoom + Reset) ----

  public panCamera(dx: number, dz: number): void {
    const cos = Math.cos(this.camYaw);
    const sin = Math.sin(this.camYaw);
    const wx = dx * cos + dz * sin;
    const wz = -dx * sin + dz * cos;
    this.camTarget.x = Math.max(4, Math.min(22, this.camTarget.x + wx));
    this.camTarget.z = Math.max(3, Math.min(13, this.camTarget.z + wz));
    this.updateCameraTransform();
  }

  public orbitCamera(deltaYaw: number): void {
    this.camYaw = Math.max(-0.58, Math.min(0.58, this.camYaw + deltaYaw));
    this.updateCameraTransform();
  }

  public zoomCamera(delta: number): void {
    this.camDist = Math.max(14, Math.min(34, this.camDist + delta));
    this.updateCameraTransform();
  }

  public resetCamera(): void {
    this.camTarget.copy(this.defaultTarget);
    this.camYaw = 0;
    this.camDist = this.baseDist;
    this.updateCameraTransform();
  }

  private updateCameraTransform(): void {
    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * horiz,
      this.camTarget.y + vert,
      this.camTarget.z + Math.cos(this.camYaw) * horiz
    );
    this.camera.lookAt(this.camTarget);
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    const aspectBonus = this.camera.aspect < 1.55 ? (1.55 - this.camera.aspect) * 14 : 0;
    this.baseDist = Math.min(34, this.defaultDist + aspectBonus);
    this.camDist = this.baseDist;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.updateCameraTransform();
  }

  public screenToGround(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    if (this.walkableMeshes.length > 0) {
      const hits = this.raycaster.intersectObjects(this.walkableMeshes, false);
      if (hits.length > 0) {
        return { x: hits[0].point.x, z: hits[0].point.z };
      }
    }
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return { x: hit.x, z: hit.z };
    }
    return null;
  }

  public projectToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: 0, y: 0, visible: false };
    }
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
      visible: v.z >= -1 && v.z <= 1,
    };
  }

  public pickUnitAtScreen(
    state: MatchState,
    clientX: number,
    clientY: number,
    teamFilter?: Team
  ): UnitState | null {
    let best: UnitState | null = null;
    let bestDist = 34;
    for (const u of state.units) {
      if (!u.alive) continue;
      if (teamFilter && u.team !== teamFilter) continue;
      const sc = this.projectToScreen(u.x, u.y + 0.55, u.z);
      if (!sc.visible) continue;
      const d = Math.hypot(sc.x - clientX, sc.y - clientY);
      if (d < bestDist) {
        bestDist = d;
        best = u;
      }
    }
    return best;
  }

  public getFriendlyUnitsInBox(
    state: MatchState,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): Set<string> {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    const ids = new Set<string>();

    for (const u of state.units) {
      if (u.team !== 'cyan' || !u.alive) continue;
      const sc = this.projectToScreen(u.x, u.y + 0.55, u.z);
      if (!sc.visible) continue;
      if (sc.x >= minX && sc.x <= maxX && sc.y >= minY && sc.y <= maxY) {
        ids.add(u.id);
      }
    }
    return ids;
  }
}
