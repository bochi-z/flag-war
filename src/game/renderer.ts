import * as THREE from 'three';
import { CLASS_SPECS, FLAG_DROP_RETURN_TIME, MapDef, MatchState, Team, UnitState } from './types';
import { SpriteBank, createSpriteBank } from './sprites';
import { getCell, getSurfaceHeight } from './maps';

interface UnitVisual {
  group: THREE.Group;
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  shadow: THREE.Mesh;
  selectRing: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  carrierBeam: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  shieldBar: THREE.Mesh;
  pathLine: THREE.Line;
}

interface FlagVisual {
  group: THREE.Group;
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  beacon: THREE.Mesh;
  dropRing: THREE.Mesh;
  light: THREE.PointLight;
}

export class ArenaRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  private sprites: SpriteBank;

  private mapGroup = new THREE.Group();
  private unitGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private currentMapId: string | null = null;

  private unitVisuals = new Map<string, UnitVisual>();
  private flagVisuals: Record<Team, FlagVisual>;
  private baseRings: THREE.Mesh[] = [];
  private centerLight: THREE.PointLight | null = null;

  // Dynamic pools/meshes recreated cleanly each frame for lightweight transient FX
  private projectileMeshes = new Map<number, THREE.Mesh>();
  private beamMeshes = new Map<number, THREE.Mesh>();
  private ringMeshes = new Map<number, THREE.Mesh>();
  private particlePoints: THREE.Points;
  private particleGeom: THREE.BufferGeometry;
  private readonly maxParticles = 260;

  // Tactical full-arena camera parameters
  private camTarget = new THREE.Vector3(13, 0.3, 8.2);
  private camYaw = 0;
  private camPitch = 0.86; // ~49 degrees tactical HD-2D tilt
  private camDist = 25.5;
  private readonly defaultTarget = new THREE.Vector3(13, 0.3, 8.2);
  private readonly defaultDist = 25.5;

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060b14);
    this.scene.fog = new THREE.FogExp2(0x060b14, 0.015);

    this.camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      120
    );

    this.sprites = createSpriteBank();

    this.setupLights();
    this.scene.add(this.mapGroup);
    this.scene.add(this.unitGroup);
    this.scene.add(this.fxGroup);

    this.flagVisuals = {
      cyan: this.createFlagVisual('cyan'),
      orange: this.createFlagVisual('orange'),
    };
    this.scene.add(this.flagVisuals.cyan.group);
    this.scene.add(this.flagVisuals.orange.group);

    // Particle point cloud
    this.particleGeom = new THREE.BufferGeometry();
    const pos = new Float32Array(this.maxParticles * 3);
    const col = new Float32Array(this.maxParticles * 3);
    this.particleGeom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.particleGeom.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particlePoints = new THREE.Points(this.particleGeom, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    this.updateCameraTransform();
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0x88bbff, 0x161c2e, 0.85);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xdceeff, 1.35);
    dir.position.set(16, 26, 20);
    dir.target.position.set(13, 0, 8);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 5;
    dir.shadow.camera.far = 65;
    dir.shadow.camera.left = -18;
    dir.shadow.camera.right = 18;
    dir.shadow.camera.top = 15;
    dir.shadow.camera.bottom = -15;
    dir.shadow.bias = -0.0008;
    this.scene.add(dir);
    this.scene.add(dir.target);

    // Cyan base glow
    const cyanLight = new THREE.PointLight(0x00f0ff, 3.2, 11, 1.5);
    cyanLight.position.set(2.5, 2.2, 8);
    this.scene.add(cyanLight);

    // Orange base glow
    const orangeLight = new THREE.PointLight(0xff7700, 3.2, 11, 1.5);
    orangeLight.position.set(23.5, 2.2, 8);
    this.scene.add(orangeLight);

    // Central tactical accent light
    this.centerLight = new THREE.PointLight(0x33ccff, 2.4, 15, 1.4);
    this.centerLight.position.set(13, 3.2, 8);
    this.scene.add(this.centerLight);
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
    sprite.scale.set(1.15, 1.3, 1);
    sprite.position.set(0, 0.72, 0);
    group.add(sprite);

    const beaconGeom = new THREE.CylinderGeometry(0.08, 0.24, 5.5, 8, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beacon = new THREE.Mesh(beaconGeom, beaconMat);
    beacon.position.y = 2.75;
    group.add(beacon);

    const dropRingGeom = new THREE.RingGeometry(0.48, 0.66, 24);
    dropRingGeom.rotateX(-Math.PI / 2);
    const dropRingMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const dropRing = new THREE.Mesh(dropRingGeom, dropRingMat);
    dropRing.position.y = 0.08;
    dropRing.visible = false;
    group.add(dropRing);

    const light = new THREE.PointLight(color, 2.2, 6.5, 1.6);
    light.position.set(0, 1.2, 0);
    group.add(light);

    return { group, sprite, spriteMat, beacon, dropRing, light };
  }

  private buildMapGeometry(map: MapDef): void {
    // Dispose previous map meshes
    while (this.mapGroup.children.length > 0) {
      const child = this.mapGroup.children[0];
      this.mapGroup.remove(child);
    }
    this.baseRings = [];

    this.scene.background = new THREE.Color(map.ambientTint);
    this.scene.fog = new THREE.FogExp2(map.ambientTint, 0.014);
    if (this.centerLight) {
      this.centerLight.color.setHex(map.accentColor);
    }

    // Glowing plasma chasm floor beneath the entire arena
    const chasmGeom = new THREE.PlaneGeometry(56, 38);
    chasmGeom.rotateX(-Math.PI / 2);
    const chasmMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.chasm,
      emissive: new THREE.Color(map.chasmColor),
      emissiveIntensity: 0.9,
      roughness: 0.9,
    });
    const chasmMesh = new THREE.Mesh(chasmGeom, chasmMat);
    chasmMesh.position.set(map.width / 2, -1.65, map.height / 2);
    this.mapGroup.add(chasmMesh);

    const deckMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.deck,
      roughness: 0.72,
      metalness: 0.25,
    });
    const deckHighMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.deckHigh,
      roughness: 0.65,
      metalness: 0.3,
    });
    const bridgeMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.bridge,
      emissive: new THREE.Color(0x0099cc),
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.4,
    });
    const rampMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.ramp,
      roughness: 0.7,
      metalness: 0.25,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.wall,
      emissive: new THREE.Color(0x004466),
      emissiveIntensity: 0.3,
      roughness: 0.5,
      metalness: 0.45,
    });
    const barrierMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.barrier,
      emissive: new THREE.Color(0x00b8e6),
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.88,
      roughness: 0.3,
    });
    const baseCyanMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.baseCyan,
      emissive: new THREE.Color(0x00a8cc),
      emissiveIntensity: 0.42,
      roughness: 0.5,
    });
    const baseOrangeMat = new THREE.MeshStandardMaterial({
      map: this.sprites.tiles.baseOrange,
      emissive: new THREE.Color(0xd95500),
      emissiveIntensity: 0.42,
      roughness: 0.5,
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
          continue;
        }

        if (cell.kind === 'ramp') {
          // Determine ramp slope orientation from neighboring tiles
          const left = getCell(map, x - 1, z)?.elevation ?? cell.elevation;
          const right = getCell(map, x + 1, z)?.elevation ?? cell.elevation;
          const up = getCell(map, x, z - 1)?.elevation ?? cell.elevation;
          const down = getCell(map, x, z + 1)?.elevation ?? cell.elevation;

          const baseElev = Math.floor(cell.elevation) * elevStep;
          const subBlockH = baseElev + 0.8;
          const sub = new THREE.Mesh(new THREE.BoxGeometry(1, subBlockH, 1), deckMat);
          sub.position.set(cx, baseElev - subBlockH / 2, cz);
          sub.receiveShadow = true;
          this.mapGroup.add(sub);

          // Sloped wedge top
          const rampSlab = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 1.0), rampMat);
          const slopeAngle = Math.atan(elevStep / 1.0);
          rampSlab.position.set(cx, cell.elevation * elevStep - 0.06, cz);
          if (Math.abs(right - left) > 0.4 && left >= 0 && right >= 0) {
            rampSlab.rotation.z = right > left ? slopeAngle : -slopeAngle;
          } else if (Math.abs(down - up) > 0.4 && up >= 0 && down >= 0) {
            rampSlab.rotation.x = down > up ? -slopeAngle : slopeAngle;
            rampSlab.geometry = new THREE.BoxGeometry(1.0, 0.16, 1.08);
          }
          rampSlab.receiveShadow = true;
          rampSlab.castShadow = true;
          this.mapGroup.add(rampSlab);
          continue;
        }

        // Standard solid floor block (deck, base, or foundation under wall/barrier)
        const topY = Math.max(0, cell.elevation) * elevStep;
        const blockH = topY + 0.9;
        let floorMat = cell.elevation >= 1 ? deckHighMat : deckMat;
        if (cell.kind === 'base-cyan') floorMat = baseCyanMat;
        if (cell.kind === 'base-orange') floorMat = baseOrangeMat;

        const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(1, blockH, 1), floorMat);
        floorMesh.position.set(cx, topY - blockH / 2, cz);
        floorMesh.receiveShadow = true;
        floorMesh.castShadow = cell.elevation >= 1;
        this.mapGroup.add(floorMesh);

        if (cell.kind === 'wall') {
          const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.45, 0.92), wallMat);
          wallMesh.position.set(cx, topY + 0.725, cz);
          wallMesh.castShadow = true;
          wallMesh.receiveShadow = true;
          this.mapGroup.add(wallMesh);
        } else if (cell.kind === 'barrier') {
          const barMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.9), barrierMat);
          barMesh.position.set(cx, topY + 0.31, cz);
          barMesh.castShadow = true;
          barMesh.receiveShadow = true;
          this.mapGroup.add(barMesh);
        }
      }
    }

    // Animated capture pad rings at Cyan & Orange flag bases
    const addBaseRing = (x: number, z: number, color: number) => {
      const ringGeom = new THREE.RingGeometry(0.75, 0.92, 24);
      ringGeom.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.position.set(x, getSurfaceHeight(map, x, z) + 0.04, z);
      this.mapGroup.add(ring);
      this.baseRings.push(ring);
    };

    addBaseRing(map.cyanFlagPos.x, map.cyanFlagPos.z, 0x00f6ff);
    addBaseRing(map.orangeFlagPos.x, map.orangeFlagPos.z, 0xff7b00);

    // Subtle outer border neon frame rails
    const frameMat = new THREE.MeshBasicMaterial({ color: map.accentColor, transparent: true, opacity: 0.3 });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(map.width - 1.6, 0.06, 0.08), frameMat);
    topRail.position.set(map.width / 2, 0.02, 0.85);
    const botRail = topRail.clone();
    botRail.position.set(map.width / 2, 0.02, map.height - 0.85);
    this.mapGroup.add(topRail, botRail);

    this.currentMapId = map.id;
  }

  private ensureUnitVisual(unit: UnitState): UnitVisual {
    const existing = this.unitVisuals.get(unit.id);
    if (existing) return existing;

    const group = new THREE.Group();
    const spec = CLASS_SPECS[unit.unitClass];
    const teamColor = unit.team === 'cyan' ? 0x00f6ff : 0xff7b00;

    // Ground contact shadow
    const shadowGeom = new THREE.CircleGeometry(spec.radius * 1.05, 16);
    shadowGeom.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeom, shadowMat);
    shadow.position.y = 0.03;
    group.add(shadow);

    // Selection ring (for cyan squad)
    const selGeom = new THREE.RingGeometry(spec.radius * 1.15, spec.radius * 1.45, 24);
    selGeom.rotateX(-Math.PI / 2);
    const selMat = new THREE.MeshBasicMaterial({
      color: 0x00ffea,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const selectRing = new THREE.Mesh(selGeom, selMat);
    selectRing.position.y = 0.05;
    selectRing.visible = false;
    group.add(selectRing);

    // Pixel sprite billboard
    const spriteMat = new THREE.SpriteMaterial({
      map: this.sprites.units[unit.team][unit.unitClass].frames[0],
      transparent: true,
      alphaTest: 0.1,
    });
    const sprite = new THREE.Sprite(spriteMat);
    const spriteSize = unit.unitClass === 'heavy' ? 1.38 : unit.unitClass === 'sniper' ? 1.25 : 1.18;
    sprite.scale.set(spriteSize, spriteSize, 1);
    sprite.position.y = spriteSize * 0.48;
    group.add(sprite);

    // Aegis energy shield sphere
    const shieldGeom = new THREE.SphereGeometry(0.66, 12, 10);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: teamColor,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    });
    const shieldMesh = new THREE.Mesh(shieldGeom, shieldMat);
    shieldMesh.position.y = 0.58;
    shieldMesh.visible = false;
    group.add(shieldMesh);

    // Tall glowing carrier beacon beam
    const beamGeom = new THREE.CylinderGeometry(0.1, 0.32, 6.2, 10, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: unit.team === 'cyan' ? 0xffaa00 : 0x00f6ff, // enemy flag's color!
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const carrierBeam = new THREE.Mesh(beamGeom, beamMat);
    carrierBeam.position.y = 3.1;
    carrierBeam.visible = false;
    group.add(carrierBeam);

    // Overhead crisp HP bar (oriented toward camera each frame)
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x0a0f18, side: THREE.DoubleSide })
    );
    hpBg.position.y = spriteSize + 0.18;
    group.add(hpBg);

    const hpFillMat = new THREE.MeshBasicMaterial({
      color: unit.team === 'cyan' ? 0x00f6ff : 0xff6a00,
      side: THREE.DoubleSide,
    });
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.085), hpFillMat);
    hpFill.position.z = 0.005;
    hpBg.add(hpFill);

    const shieldBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.045),
      new THREE.MeshBasicMaterial({ color: 0xb8ffff, side: THREE.DoubleSide })
    );
    shieldBar.position.set(0, 0.065, 0.008);
    shieldBar.visible = false;
    hpBg.add(shieldBar);

    // Tactical path line in world space
    const pathGeom = new THREE.BufferGeometry();
    const pathMat = new THREE.LineBasicMaterial({
      color: 0x00f6ff,
      transparent: true,
      opacity: 0.55,
    });
    const pathLine = new THREE.Line(pathGeom, pathMat);
    pathLine.visible = false;
    this.fxGroup.add(pathLine);

    this.unitGroup.add(group);
    const vis: UnitVisual = {
      group,
      sprite,
      spriteMat,
      shadow,
      selectRing,
      shieldMesh,
      carrierBeam,
      hpBg,
      hpFill,
      hpFillMat,
      shieldBar,
      pathLine,
    };
    this.unitVisuals.set(unit.id, vis);
    return vis;
  }

  public syncAndRender(state: MatchState): void {
    if (this.currentMapId !== state.map.id) {
      this.buildMapGeometry(state.map);
    }

    const t = state.elapsed;

    // Animate base pad rings & center pulse
    this.baseRings.forEach((ring, i) => {
      const s = 1 + Math.sin(t * 3.2 + i * Math.PI) * 0.06;
      ring.scale.set(s, s, 1);
    });
    if (this.centerLight) {
      this.centerLight.intensity = 2.1 + Math.sin(t * 2.5) * 0.45;
    }
    this.sprites.tiles.chasm.offset.set(t * 0.04, t * 0.02);

    // Update units
    for (const unit of state.units) {
      const vis = this.ensureUnitVisual(unit);
      vis.group.visible = unit.alive;
      if (!unit.alive) {
        vis.pathLine.visible = false;
        continue;
      }

      const moving = Math.hypot(unit.vx, unit.vz) > 0.2;
      const bounce = moving ? Math.abs(Math.sin(unit.animTime * 12)) * 0.09 : Math.sin(unit.animTime * 3) * 0.025;
      vis.group.position.set(unit.x, unit.y, unit.z);

      // Select animation frame or hit flash
      const bank = this.sprites.units[unit.team][unit.unitClass];
      if (unit.hitFlash > 0) {
        vis.spriteMat.map = bank.flash;
      } else {
        const frameIdx = moving ? Math.floor(unit.animTime * 7) % bank.frames.length : 0;
        vis.spriteMat.map = bank.frames[frameIdx];
      }

      // Flip pixel sprite cleanly left/right based on facing
      const baseScale = unit.unitClass === 'heavy' ? 1.38 : unit.unitClass === 'sniper' ? 1.25 : 1.18;
      const facingLeft = Math.cos(unit.facing) < -0.1;
      vis.sprite.scale.set(facingLeft ? -baseScale : baseScale, baseScale, 1);
      vis.sprite.position.y = baseScale * 0.48 + bounce;

      // Stun tint
      if (unit.stunTimer > 0) {
        vis.spriteMat.color.setHex(0xffe066);
      } else if (unit.invulnTimer > 0) {
        vis.spriteMat.color.setHex(Math.floor(t * 16) % 2 === 0 ? 0xffffff : 0x99eeff);
      } else {
        vis.spriteMat.color.setHex(0xffffff);
      }

      // Selection ring
      vis.selectRing.visible = unit.team === 'cyan' && unit.selected;
      if (vis.selectRing.visible) {
        const pulse = 1 + Math.sin(t * 6) * 0.05;
        vis.selectRing.scale.set(pulse, pulse, 1);
      }

      // Shield & carrier beacon
      vis.shieldMesh.visible = unit.shield > 0;
      if (vis.shieldMesh.visible) {
        vis.shieldMesh.rotation.y = t * 2.5;
      }
      vis.carrierBeam.visible = unit.carryingFlag;
      if (vis.carrierBeam.visible) {
        vis.carrierBeam.rotation.y = t * 2.0;
      }

      // HP bar billboard facing camera
      vis.hpBg.quaternion.copy(this.camera.quaternion);
      const hpRatio = Math.max(0.01, unit.hp / unit.maxHp);
      vis.hpFill.scale.x = hpRatio;
      vis.hpFill.position.x = -(1 - hpRatio) * 0.43;
      vis.shieldBar.visible = unit.shield > 0;
      if (unit.shield > 0) {
        const shRatio = Math.min(1, unit.shield / 85);
        vis.shieldBar.scale.x = shRatio;
        vis.shieldBar.position.x = -(1 - shRatio) * 0.43;
      }

      // Path line for selected cyan units
      if (unit.team === 'cyan' && unit.selected && unit.path.length > 0 && state.phase === 'playing') {
        const pts: THREE.Vector3[] = [new THREE.Vector3(unit.x, unit.y + 0.12, unit.z)];
        for (const wp of unit.path) {
          pts.push(new THREE.Vector3(wp.x, getSurfaceHeight(state.map, wp.x, wp.z) + 0.12, wp.z));
        }
        vis.pathLine.geometry.setFromPoints(pts);
        vis.pathLine.visible = true;
      } else {
        vis.pathLine.visible = false;
      }
    }

    // Update flags
    (['cyan', 'orange'] as Team[]).forEach((team) => {
      const flag = state.flags[team];
      const fvis = this.flagVisuals[team];
      const waveIdx = Math.floor(t * 5) % this.sprites.flags[team].length;
      fvis.spriteMat.map = this.sprites.flags[team][waveIdx];

      const hover = flag.status === 'carried' ? 0.55 : Math.sin(t * 4) * 0.08;
      fvis.group.position.set(flag.x, flag.y + hover, flag.z);
      fvis.beacon.visible = flag.status !== 'carried';
      fvis.light.intensity = flag.status === 'home' ? 1.6 : 3.2;

      if (flag.status === 'dropped') {
        fvis.dropRing.visible = true;
        const ratio = Math.max(0.15, flag.dropTimer / FLAG_DROP_RETURN_TIME);
        fvis.dropRing.scale.set(ratio, ratio, 1);
      } else {
        fvis.dropRing.visible = false;
      }
    });

    this.syncProjectiles(state);
    this.syncBeams(state);
    this.syncRings(state);
    this.syncParticles(state);

    this.renderer.render(this.scene, this.camera);
  }

  private syncProjectiles(state: MatchState): void {
    const activeIds = new Set<number>();
    for (const p of state.projectiles) {
      activeIds.add(p.id);
      let mesh = this.projectileMeshes.get(p.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(p.size * 1.4, p.size, p.size * 2.2),
          new THREE.MeshBasicMaterial({ color: p.color })
        );
        this.fxGroup.add(mesh);
        this.projectileMeshes.set(p.id, mesh);
      }
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.y = Math.atan2(p.vx, p.vz);
    }
    for (const [id, mesh] of this.projectileMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(mesh);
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
        mesh.geometry.dispose();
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
        mesh.geometry.dispose();
        this.ringMeshes.delete(id);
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

  // ---- Tactical Camera Controls ----

  public panCamera(dx: number, dz: number): void {
    const cos = Math.cos(this.camYaw);
    const sin = Math.sin(this.camYaw);
    const wx = dx * cos - dz * sin;
    const wz = dx * sin + dz * cos;
    this.camTarget.x = Math.max(4, Math.min(22, this.camTarget.x + wx));
    this.camTarget.z = Math.max(3, Math.min(13, this.camTarget.z + wz));
    this.updateCameraTransform();
  }

  public orbitCamera(deltaYaw: number): void {
    this.camYaw = Math.max(-0.55, Math.min(0.55, this.camYaw + deltaYaw));
    this.updateCameraTransform();
  }

  public zoomCamera(delta: number): void {
    this.camDist = Math.max(14, Math.min(33, this.camDist + delta));
    this.updateCameraTransform();
  }

  public resetCamera(): void {
    this.camTarget.copy(this.defaultTarget);
    this.camYaw = 0;
    this.camDist = this.defaultDist;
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
    // Automatically pull camera slightly back on narrow viewports so full arena stays visible
    const aspectBonus = this.camera.aspect < 1.55 ? (1.55 - this.camera.aspect) * 14 : 0;
    this.camDist = Math.min(34, this.defaultDist + aspectBonus);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.updateCameraTransform();
  }

  // ---- Screen-to-World Picking & Box Selection ----

  public screenToGround(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return { x: hit.x, z: hit.z };
    }
    return null;
  }

  public projectToScreen(x: number, y: number, z: number): { x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
    };
  }

  public pickUnitAtScreen(
    state: MatchState,
    clientX: number,
    clientY: number,
    teamFilter?: Team
  ): UnitState | null {
    let best: UnitState | null = null;
    let bestDist = 34; // crisp pixel click radius
    for (const u of state.units) {
      if (!u.alive) continue;
      if (teamFilter && u.team !== teamFilter) continue;
      const sc = this.projectToScreen(u.x, u.y + 0.55, u.z);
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
      if (sc.x >= minX && sc.x <= maxX && sc.y >= minY && sc.y <= maxY) {
        ids.add(u.id);
      }
    }
    return ids;
  }
}
