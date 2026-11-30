import * as THREE from 'three';
import { BeardStyleId, HairStyleId, PedestrianArchetype, VehicleType, WeaponId } from './types';
import { BuildingDef } from './buildings';
import {
  createHsrpPlateTexture,
  createSignageTexture,
  ProceduralTextures,
} from './textures';

const plateTexCache = new Map<string, THREE.CanvasTexture>();
function getCachedPlateTexture(plate: string, commercialYellow = false): THREE.CanvasTexture {
  const key = `${plate}_${commercialYellow ? 'Y' : 'W'}`;
  let tex = plateTexCache.get(key);
  if (!tex) {
    tex = createHsrpPlateTexture(plate, commercialYellow);
    plateTexCache.set(key, tex);
  }
  return tex;
}

function buildSignboardMesh(
  title: string,
  bgHex: string,
  fgHex: string,
  width: number,
  height: number,
  accentHex?: string,
  subText?: string,
  doubleSided = false,
): THREE.Group {
  const g = new THREE.Group();
  const tex = createSignageTexture(title, bgHex, fgHex, accentHex, subText);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, height + 0.16, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 }),
  );
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.72,
    roughness: 0.28,
  });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  front.position.z = 0.13;
  g.add(frame, front);
  if (doubleSided) {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
    back.position.z = -0.13;
    back.rotation.y = Math.PI;
    g.add(back);
  }
  return g;
}

export interface CharacterModelConfig {
  jacketColor: number;
  pantsColor: number;
  skinColor: number;
  accentColor?: number;
  hairColor?: number;
  hairStyle?: HairStyleId;
  beardStyle?: BeardStyleId;
  hasSunglasses?: boolean;
  isPolice?: boolean;
  isFemale?: boolean;
  archetype?: PedestrianArchetype;
}

/**
 * Realistic sculpted multi-part humanoid character pivoted at bottom-center (y = 0).
 * Uses CapsuleGeometry, SphereGeometry, CylinderGeometry, sculpted hair & beard, belt, watch, and detailed weapons.
 */
export function buildCharacterModel(
  cfg: CharacterModelConfig,
  shadowTex?: THREE.Texture,
): THREE.Group {
  const root = new THREE.Group();

  // Ground contact shadow
  if (shadowTex) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.48,
      }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    root.add(sh);
  }

  const jacketMat = new THREE.MeshStandardMaterial({
    color: cfg.jacketColor,
    roughness: 0.52,
    metalness: 0.14,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: cfg.accentColor ?? 0xf1f5f9,
    roughness: 0.72,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: cfg.pantsColor,
    roughness: 0.84,
    metalness: 0.04,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: cfg.skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.36,
    metalness: 0.22,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.85,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: cfg.hairColor ?? 0x161412,
    roughness: 0.78,
    metalness: 0.06,
  });

  // Pelvis / Hip block + Leather Belt & Buckle
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.2, 12), pantsMat);
  pelvis.position.y = 0.88;
  pelvis.scale.set(1.18, 1, 0.78);
  root.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.226, 0.226, 0.065, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.4 }),
  );
  belt.position.y = 0.96;
  belt.scale.set(1.18, 1, 0.78);
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.06, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 }),
  );
  buckle.position.set(0, 0.96, 0.175);
  root.add(belt, buckle);

  // Articulated Sculpted Legs (Thigh + Knee + Calf + Sneaker)
  const buildLeg = (xOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.85, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.26, 6, 10), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.27, 6, 10), pantsMat);
    calf.position.y = -0.56;
    calf.castShadow = true;

    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.29), shoeMat);
    sneaker.position.set(0, -0.78, 0.04);
    sneaker.castShadow = true;

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.035, 0.3), soleMat);
    sole.position.set(0, -0.82, 0.04);

    pivot.add(thigh, calf, sneaker, sole);
    return pivot;
  };

  const leftLeg = buildLeg(-0.13);
  const rightLeg = buildLeg(0.13);
  root.add(leftLeg, rightLeg);

  // Sculpted Upper Torso (Chest + Jacket + Shirt V-Neck + Lapels)
  const shoulderW = cfg.isFemale ? 0.23 : 0.27;
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(shoulderW, 0.21, 0.54, 14),
    jacketMat,
  );
  torso.position.y = 1.24;
  torso.scale.set(1.18, 1, 0.72);
  torso.castShadow = true;
  root.add(torso);

  // Inner Shirt V-panel
  const innerShirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.44, 0.04),
    shirtMat,
  );
  innerShirt.position.set(0, 1.25, 0.15);
  root.add(innerShirt);

  // Jacket Collar & Lapels
  [-0.08, 0.08].forEach((lx) => {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.05), jacketMat);
    lapel.position.set(lx, 1.36, 0.16);
    lapel.rotation.z = lx > 0 ? -0.18 : 0.18;
    root.add(lapel);
  });

  // Sculpted Arms (Upper Arm + Forearm + Hand + Wristwatch)
  const buildArm = (xOffset: number, isLeft: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 1.46, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), jacketMat);
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.2, 6, 10), jacketMat);
    upperArm.position.y = -0.15;
    upperArm.castShadow = true;

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.2, 6, 10), jacketMat);
    forearm.position.y = -0.39;
    forearm.castShadow = true;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.75);
    hand.position.y = -0.55;

    pivot.add(shoulder, upperArm, forearm, hand);

    if (isLeft) {
      const watch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.066, 0.066, 0.035, 12),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 }),
      );
      watch.position.y = -0.47;
      pivot.add(watch);
    }
    return pivot;
  };

  const leftArm = buildArm(-(shoulderW + 0.08), true);
  const rightArm = buildArm(shoulderW + 0.08, false);
  root.add(leftArm, rightArm);

  // Detailed Weapon Mount on Right Hand
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.54, 0.15);
  rightArm.add(weaponGroup);

  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.25, metalness: 0.88 });
  const gunWood = new THREE.MeshStandardMaterial({ color: 0x784421, roughness: 0.7 });

  const pistolMesh = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.3), gunMetal);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.075), gunMetal);
  pGrip.position.set(0, -0.08, -0.08);
  pGrip.rotation.x = 0.2;
  pistolMesh.add(pSlide, pGrip);
  pistolMesh.visible = false;

  const rifleMesh = new THREE.Group();
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.58), gunMetal);
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 8), gunMetal);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.02, 0.42);
  const rStock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.24), gunWood);
  rStock.position.set(0, -0.02, -0.35);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.07), gunMetal);
  rMag.position.set(0, -0.12, 0.08);
  rMag.rotation.x = -0.22;
  rifleMesh.add(rBody, rBarrel, rStock, rMag);
  rifleMesh.visible = false;

  const sniperMesh = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.92), gunMetal);
  const sScope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.28, 10), gunMetal);
  sScope.rotation.x = Math.PI / 2;
  sScope.position.set(0, 0.08, 0);
  sniperMesh.add(sBody, sScope);
  sniperMesh.visible = false;

  const muzzleFlash = new THREE.Group();
  const muzzleMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const flashCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), muzzleMat);
  const flashCone = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 6), muzzleMat);
  flashCone.rotation.x = Math.PI / 2;
  flashCone.position.z = 0.14;
  muzzleFlash.add(flashCore, flashCone);
  muzzleFlash.position.set(0, 0.02, 0.24);
  muzzleFlash.visible = false;

  weaponGroup.add(pistolMesh, rifleMesh, sniperMesh, muzzleFlash);

  // Neck & Realistic Sculpted Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.14, 10), skinMat);
  neck.position.y = 1.56;
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.73;
  root.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), skinMat);
  cranium.scale.set(0.88, 1.08, 0.95);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Jawline, Nose, Ears, Eyes
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.18), skinMat);
  jaw.position.set(0, -0.08, 0.025);
  headGroup.add(jaw);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 0.06), skinMat);
  nose.position.set(0, -0.01, 0.16);
  headGroup.add(nose);

  [-0.145, 0.145].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
    ear.scale.set(0.55, 1, 0.75);
    ear.position.set(ex, 0, 0);
    headGroup.add(ear);
  });

  if (!cfg.hasSunglasses) {
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });
    [-0.055, 0.055].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
      eye.position.set(ex, 0.025, 0.145);
      headGroup.add(eye);
    });
  } else {
    const shadesMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.08,
      metalness: 0.92,
    });
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.03), shadesMat);
    lensL.position.set(-0.065, 0.03, 0.155);
    const lensR = lensL.clone();
    lensR.position.x = 0.065;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.025), shadesMat);
    bridge.position.set(0, 0.035, 0.155);
    headGroup.add(lensL, lensR, bridge);
  }

  // Sculpted 3D Hairstyles
  const hairStyle: HairStyleId = cfg.isFemale ? 'long_waves' : (cfg.hairStyle ?? 'pompadour');
  if (hairStyle === 'pompadour') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.172, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    cap.scale.set(0.9, 1.05, 0.98);
    cap.position.y = 0.02;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.22), hairMat);
    crest.position.set(0, 0.16, 0.04);
    crest.rotation.x = -0.18;
    headGroup.add(cap, crest);
  } else if (hairStyle === 'undercut') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.09, 0.25), hairMat);
    top.position.set(0, 0.16, 0);
    headGroup.add(top);
  } else if (hairStyle === 'spiky') {
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
    headGroup.add(base);
    for (let s = 0; s < 6; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 5), hairMat);
      spike.position.set((s % 2 === 0 ? -0.04 : 0.04), 0.18, -0.08 + s * 0.035);
      spike.rotation.x = (s - 2.5) * 0.12;
      headGroup.add(spike);
    }
  } else if (hairStyle === 'long_waves') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.178, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
    dome.position.y = 0.02;
    const backFlow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.28, 10), hairMat);
    backFlow.position.set(0, -0.06, -0.09);
    headGroup.add(dome, backFlow);
  } else {
    // buzz cut
    const buzz = new THREE.Mesh(new THREE.SphereGeometry(0.168, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), hairMat);
    buzz.scale.set(0.89, 1.05, 0.96);
    headGroup.add(buzz);
  }

  // Sculpted 3D Beards & Mustaches
  const beardStyle: BeardStyleId = cfg.isFemale ? 'clean' : (cfg.beardStyle ?? 'stubble');
  if (beardStyle === 'stubble') {
    const stub = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.19), hairMat);
    stub.position.set(0, -0.095, 0.028);
    headGroup.add(stub);
  } else if (beardStyle === 'goatee') {
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.09), hairMat);
    chin.position.set(0, -0.11, 0.115);
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.04), hairMat);
    stache.position.set(0, -0.055, 0.15);
    headGroup.add(chin, stache);
  } else if (beardStyle === 'full_beard') {
    const full = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.21), hairMat);
    full.position.set(0, -0.1, 0.035);
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.05), hairMat);
    stache.position.set(0, -0.052, 0.155);
    headGroup.add(full, stache);
  }

  // Police Cap
  if (cfg.isPolice) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.17, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.2 }),
    );
    cap.position.y = 0.17;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.14), shoeMat);
    visor.position.set(0, 0.13, 0.15);
    headGroup.add(cap, visor);
  }

  // District Pedestrian Archetype 3D Attire & Environment Props
  if (cfg.archetype === 'executive') {
    // Silk Necktie + Leather Briefcase in Right Hand
    const tieMat = new THREE.MeshStandardMaterial({
      color: cfg.accentColor ?? 0xb91c1c,
      roughness: 0.35,
      metalness: 0.15,
    });
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.025), tieMat);
    tie.position.set(0, 1.24, 0.175);
    root.add(tie);

    const briefcase = new THREE.Group();
    briefcase.position.set(0.06, -0.64, 0.04);
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.48, metalness: 0.15 });
    const caseBody = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.38), leatherMat);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.14), leatherMat);
    handle.position.y = 0.16;
    const clasp = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.035, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }),
    );
    clasp.position.y = 0.05;
    briefcase.add(caseBody, handle, clasp);
    rightArm.add(briefcase);
  } else if (cfg.archetype === 'hawker') {
    // Colorful Market Apron + Vendor Basket Tray & Cap
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.56, 0.04),
      new THREE.MeshStandardMaterial({ color: cfg.accentColor ?? 0xf97316, roughness: 0.8 }),
    );
    apron.position.set(0, 1.05, 0.18);
    const trayMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.34), trayMat);
    tray.position.set(0, 1.06, 0.36);
    const goodsA = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 }),
    );
    goodsA.position.set(-0.11, 1.14, 0.36);
    const goodsB = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 }),
    );
    goodsB.position.set(0.09, 1.14, 0.36);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.17, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }),
    );
    cap.position.y = 0.16;
    headGroup.add(cap);
    root.add(apron, tray, goodsA, goodsB);
  } else if (cfg.archetype === 'beachgoer') {
    // Coastal Straw Sun Hat
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xe6c78c, roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 16), strawMat);
    brim.position.y = 0.13;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.11, 14), strawMat);
    crown.position.y = 0.19;
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.165, 0.035, 14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.5 }),
    );
    ribbon.position.y = 0.15;
    headGroup.add(brim, crown, ribbon);
  } else if (cfg.archetype === 'commuter') {
    // Travel Duffel / Wheeled Bag in Right Hand
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.28), bagMat);
    bag.position.set(0.07, -0.66, 0.02);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.06, 0.29),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }),
    );
    strap.position.set(0.07, -0.58, 0.02);
    rightArm.add(bag, strap);
  } else if (cfg.archetype === 'villager') {
    // Traditional Konkan Pagdi / Cap + Woven Basket
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.18, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }),
    );
    cap.position.y = 0.16;
    headGroup.add(cap);
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.12, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.9 }),
    );
    basket.position.set(-0.04, -0.56, 0.08);
    leftArm.add(basket);
  } else if (cfg.archetype === 'engineer') {
    // Safety Hard Hat + High-Vis Vest Stripes
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
    dome.position.y = 0.07;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.025, 14), hatMat);
    brim.position.set(0, 0.09, 0.02);
    headGroup.add(dome, brim);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.12, 0.38),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.3, roughness: 0.45 }),
    );
    stripe.position.y = 1.24;
    root.add(stripe);
  }

  root.userData = {
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    torso,
    weaponGroup,
    muzzleFlash,
    jacketMat,
    pantsMat,
    pistolMesh,
    rifleMesh,
    sniperMesh,
  };

  return root;
}

export function setCharacterWeaponVisual(charGroup: THREE.Group, weaponId: WeaponId) {
  const { pistolMesh, rifleMesh, sniperMesh, muzzleFlash } = charGroup.userData;
  if (!pistolMesh) return;
  pistolMesh.visible = weaponId === 'pistol';
  rifleMesh.visible = weaponId === 'rifle';
  sniperMesh.visible = weaponId === 'sniper';
  if (muzzleFlash) {
    muzzleFlash.visible = false;
    muzzleFlash.position.z =
      weaponId === 'rifle' ? 0.56 : weaponId === 'sniper' ? 0.52 : 0.24;
  }
}

export function applyGangRecruitVisual(charGroup: THREE.Group) {
  if (charGroup.userData.gangMarked) return;
  charGroup.userData.gangMarked = true;

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });

  // Syndicate Saffron-Gold Headband
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.175, 0.06, 14),
    goldMat,
  );
  band.position.set(0, 1.82, 0.01);
  charGroup.add(band);

  // Subtle Ground Squad Ring (emerald-gold)
  const squadRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.52, 20),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    }),
  );
  squadRing.rotation.x = -Math.PI / 2;
  squadRing.position.y = 0.04;
  charGroup.add(squadRing);

  setCharacterWeaponVisual(charGroup, 'pistol');
}

/**
 * Helper to extrude a realistic 2D car side-profile along X and center it.
 */
function buildCarSilhouette(
  points: [number, number][],
  width: number,
  mat: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  // Rotate so profile Z (forward) aligns with +Z and depth centers along X
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Composite Multi-Part Real Vehicle / Mount Builder (bottom-center pivot y = 0).
 * Supports supercar, sedan, suv, muscle, taxi, autorickshaw, bus, bike, police, helicopter, horse, submarine.
 */
export function buildVehicleModel(
  type: VehicleType,
  primaryColor: number,
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: primaryColor,
    metalness: 0.68,
    roughness: 0.2,
    clearcoat: isSoftwareGl ? 0 : 1.0,
    clearcoatRoughness: 0.1,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    roughness: 0.72,
    metalness: 0.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.06,
    metalness: 0.12,
    transparent: true,
    opacity: 0.52,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x121418,
    roughness: 0.88,
    metalness: 0.05,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.35,
    metalness: 0.5,
  });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe49e,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xcc1111,
    emissiveIntensity: 1.3,
    roughness: 0.25,
  });

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const addWheel = (x: number, y: number, z: number, radius = 0.42, width = 0.28) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, y, z);

    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 18),
      tireMat,
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 12),
      chromeMat,
    );
    rim.rotation.z = Math.PI / 2;

    // Multi-spoke alloy hub + red brake caliper
    const spokeA = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.03, radius * 1.12, 0.06),
      chromeMat,
    );
    const spokeB = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.03, 0.06, radius * 1.12),
      chromeMat,
    );
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.6, radius * 0.38, radius * 0.28),
      caliperMat,
    );
    caliper.position.set(0, radius * 0.22, -radius * 0.2);

    wheel.add(tire, rim, spokeA, spokeB, caliper);
    steerPivot.add(wheel);
    group.add(steerPivot);
    if (z > 0.2) {
      frontSteerPivots.push(steerPivot);
    }
    return wheel;
  };

  // Contact Shadow
  const shadowScale =
    type === 'bus' || type === 'airplane'
      ? 8.5
      : type === 'helicopter'
        ? 7.5
        : type === 'autorickshaw'
          ? 3.8
          : 5.4;
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowScale * 0.65, shadowScale),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.02;
  group.add(sh);

  const isCommercialPlate = type === 'taxi' || type === 'autorickshaw' || type === 'bus';
  const plateNumber =
    type === 'police'
      ? 'MH 01 P 100'
      : isCommercialPlate
        ? 'MH 01 BV 8842'
        : 'MH 47 W 6934';
  const plateTex = getCachedPlateTexture(plateNumber, isCommercialPlate);
  const plateFaceMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.35,
    metalness: 0.18,
  });

  const addPlate = (y: number, zFront: number, zBack: number) => {
    const backing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.03), darkTrimMat);
    backing.position.set(0, y, zFront);
    const faceF = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.14), plateFaceMat);
    faceF.position.set(0, y, zFront + 0.018);

    const backingB = backing.clone();
    backingB.position.set(0, y, zBack);
    const faceB = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.14), plateFaceMat);
    faceB.position.set(0, y, zBack - 0.018);
    faceB.rotation.y = Math.PI;
    group.add(backing, faceF, backingB, faceB);
  };

  const addDoorHandlesAndTrim = (halfWidth: number, y: number) => {
    [-halfWidth, halfWidth].forEach((sx) => {
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.22), chromeMat);
      h1.position.set(sx, y, 0.25);
      const h2 = h1.clone();
      h2.position.z = -0.65;
      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 2.25), darkTrimMat);
      crease.position.set(sx * 0.99, y - 0.14, -0.15);
      group.add(h1, h2, crease);
    });
  };

  let doorLeftPivot: THREE.Group | undefined;
  const attachDriverDoor = (halfWidth: number, doorY: number, hingeZ: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(-halfWidth, doorY, hingeZ);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 1.1), bodyMat);
    panel.position.set(0, 0, -0.55);
    const glassRim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.96), glassMat);
    glassRim.position.set(0.02, 0.36, -0.55);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.2), chromeMat);
    handle.position.set(-0.03, 0.1, -0.88);
    pivot.add(panel, glassRim, handle);
    group.add(pivot);
    doorLeftPivot = pivot;
  };

  if (type === 'supercar') {
    // Sculpted Exotic V12 Wedge Silhouette
    const body = buildCarSilhouette(
      [
        [-2.3, 0.34],
        [2.3, 0.3],
        [2.36, 0.56],
        [1.15, 0.88],
        [0.35, 1.24],
        [-0.95, 1.22],
        [-2.15, 0.94],
        [-2.35, 0.55],
      ],
      1.98,
      bodyMat,
    );
    group.add(body);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.06, 1.18), glassMat);
    windshield.position.set(0, 1.07, 0.72);
    windshield.rotation.x = 0.42;

    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.28, 1.25), glassMat);
    sideGlass.position.set(0, 1.06, -0.2);

    // Carbon Splitter, Rear Diffuser, Side Skirts & Rear Wing
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.36), darkTrimMat);
    splitter.position.set(0, 0.28, 2.26);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 0.14), darkTrimMat);
    diffuser.position.set(0, 0.36, -2.32);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 0.34), darkTrimMat);
    wing.position.set(0, 1.24, -2.06);
    [-0.65, 0.65].forEach((sx) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.16), darkTrimMat);
      strut.position.set(sx, 1.08, -2.02);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), bodyMat);
      mirror.position.set(sx * 1.65, 0.95, 0.65);
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.55), darkTrimMat);
      intake.position.set(sx * 1.58, 0.64, -0.55);
      group.add(strut, mirror, intake);
    });

    // Quad Exhausts & Headlights/Taillights
    [-0.74, 0.74].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), headLightMat);
      hl.position.set(x, 0.58, 2.34);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.08), tailLightMat);
      tl.position.set(x, 0.76, -2.32);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 10), chromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(x * 0.7, 0.38, -2.35);
      group.add(hl, tl, pipe);
    });

    addPlate(0.45, 2.38, -2.35);
    addDoorHandlesAndTrim(1.01, 0.76);
    attachDriverDoor(1.01, 0.68, 0.7);
    group.add(windshield, sideGlass, splitter, diffuser, wing);
    wheels.push(
      addWheel(-1.02, 0.42, 1.44, 0.42, 0.28),
      addWheel(1.02, 0.42, 1.44, 0.42, 0.28),
      addWheel(-1.02, 0.42, -1.42, 0.44, 0.32),
      addWheel(1.02, 0.42, -1.42, 0.44, 0.32),
    );
  } else if (type === 'sedan' || type === 'police' || type === 'taxi') {
    const isHatchIgnis = type === 'sedan';
    const body = buildCarSilhouette(
      isHatchIgnis
        ? [
            [-2.08, 0.36],
            [2.16, 0.36],
            [2.22, 0.78],
            [1.14, 0.98],
            [0.52, 1.54],
            [-1.18, 1.54],
            [-1.82, 1.06],
            [-2.1, 0.88],
          ]
        : [
            [-2.28, 0.36],
            [2.28, 0.36],
            [2.32, 0.78],
            [1.15, 0.96],
            [0.45, 1.46],
            [-0.92, 1.46],
            [-1.65, 1.02],
            [-2.28, 0.92],
          ],
      1.92,
      bodyMat,
    );
    group.add(body);

    const glassCabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.44, isHatchIgnis ? 1.98 : 1.85),
      glassMat,
    );
    glassCabin.position.set(0, isHatchIgnis ? 1.26 : 1.22, isHatchIgnis ? -0.32 : -0.22);

    // Chrome slatted front grille + center badge (Ignis / Urban hatchback inspired)
    const grilleHousing = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.08), darkTrimMat);
    grilleHousing.position.set(0, 0.66, isHatchIgnis ? 2.22 : 2.34);
    const chromeSlatTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.04, 0.1), chromeMat);
    chromeSlatTop.position.set(0, 0.74, isHatchIgnis ? 2.24 : 2.36);
    const chromeSlatMid = chromeSlatTop.clone();
    chromeSlatMid.position.y = 0.66;
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), chromeMat);
    emblem.position.set(0, 0.66, isHatchIgnis ? 2.28 : 2.4);

    const lowerBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.15), darkTrimMat);
    lowerBumper.position.set(0, 0.42, isHatchIgnis ? 2.18 : 2.31);
    const rearBumper = lowerBumper.clone();
    rearBumper.position.z = isHatchIgnis ? -2.1 : -2.3;
    group.add(glassCabin, grilleHousing, chromeSlatTop, chromeSlatMid, emblem, lowerBumper, rearBumper);

    if (isHatchIgnis) {
      // Roof rails + dark A-pillar + tiny red hanging dashboard charm visible inside windshield
      [-0.72, 0.72].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.55), darkTrimMat);
        rail.position.set(rx, 1.58, -0.35);
        group.add(rail);
      });
      const charm = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.12, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 }),
      );
      charm.position.set(0, 1.32, 0.64);
      group.add(charm);
    }

    // Side mirrors + B-pillar + Lower Bumper Fog Lamps
    [-1.06, 1.06].forEach((mx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.14), darkTrimMat);
      m.position.set(mx, 1.02, 0.65);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.16), darkTrimMat);
      pillar.position.set(mx * 0.86, 1.24, -0.25);
      group.add(m, pillar);
    });

    if (type === 'police') {
      const whiteDoor = new THREE.Mesh(
        new THREE.BoxGeometry(1.98, 0.42, 1.9),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
      );
      whiteDoor.position.set(0, 0.66, -0.1);
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.28), darkTrimMat);
      barBase.position.set(0, 1.54, -0.18);
      const redMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff0000, emissiveIntensity: 2.0 });
      const blueMat = new THREE.MeshStandardMaterial({ color: 0x2266ff, emissive: 0x0066ff, emissiveIntensity: 2.0 });
      const barRed = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.24), redMat);
      barRed.position.set(-0.32, 1.6, -0.18);
      const barBlue = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.24), blueMat);
      barBlue.position.set(0.32, 1.6, -0.18);
      group.add(whiteDoor, barBase, barRed, barBlue);
      group.userData.lightBarRed = redMat;
      group.userData.lightBarBlue = blueMat;
    } else if (type === 'taxi') {
      // Classic Mumbai Kaali-Peeli Yellow Roof + Black Body
      const yellowRoof = new THREE.Mesh(
        new THREE.BoxGeometry(1.76, 0.28, 1.75),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }),
      );
      yellowRoof.position.set(0, 1.44, -0.22);
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.18, 0.26),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.1 }),
      );
      taxiSign.position.set(0, 1.66, 0.1);
      group.add(yellowRoof, taxiSign);
    }

    const zFrontL = isHatchIgnis ? 2.22 : 2.34;
    const zBackL = isHatchIgnis ? -2.1 : -2.31;
    [-0.72, 0.72].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headLightMat);
      hl.position.set(x, 0.68, zFrontL);
      const fogPod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), headLightMat);
      fogPod.rotation.x = Math.PI / 2;
      fogPod.position.set(x * 1.04, 0.44, zFrontL + 0.01);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.08), tailLightMat);
      tl.position.set(x, 0.78, zBackL);
      group.add(hl, fogPod, tl);
    });
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.62, 0.36, zBackL - 0.03);
    group.add(exhaust);

    addPlate(0.45, zFrontL + 0.04, zBackL - 0.04);
    addDoorHandlesAndTrim(0.98, 0.84);
    attachDriverDoor(0.98, 0.76, 0.75);
    wheels.push(
      addWheel(-0.98, 0.4, isHatchIgnis ? 1.32 : 1.42, 0.4, 0.25),
      addWheel(0.98, 0.4, isHatchIgnis ? 1.32 : 1.42, 0.4, 0.25),
      addWheel(-0.98, 0.4, isHatchIgnis ? -1.32 : -1.42, 0.4, 0.25),
      addWheel(0.98, 0.4, isHatchIgnis ? -1.32 : -1.42, 0.4, 0.25),
    );
  } else if (type === 'muscle') {
    // Fastback Muscle GT with Hood Air Scoop & Dual Stripes
    const body = buildCarSilhouette(
      [
        [-2.3, 0.36],
        [2.32, 0.36],
        [2.38, 0.86],
        [1.1, 0.98],
        [0.35, 1.4],
        [-0.95, 1.38],
        [-2.25, 0.92],
      ],
      1.98,
      bodyMat,
    );
    group.add(body);
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.9), darkTrimMat);
    scoop.position.set(0, 1.02, 1.38);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    [-0.22, 0.22].forEach((sx) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 3.6), stripeMat);
      stripe.position.set(sx, 1.0, 0.45);
      group.add(stripe);
    });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.38, 1.75), glassMat);
    glass.position.set(0, 1.18, -0.2);
    [-0.72, 0.72].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), headLightMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(x, 0.68, 2.38);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tailLightMat);
      tl.position.set(x, 0.76, -2.31);
      group.add(hl, tl);
    });
    group.add(scoop, glass);
    attachDriverDoor(1.01, 0.74, 0.72);
    wheels.push(
      addWheel(-1.02, 0.42, 1.44, 0.42, 0.28),
      addWheel(1.02, 0.42, 1.44, 0.42, 0.28),
      addWheel(-1.02, 0.42, -1.42, 0.43, 0.3),
      addWheel(1.02, 0.42, -1.42, 0.43, 0.3),
    );
  } else if (type === 'suv') {
    // Rugged 4x4 Thar / G-Wagon SUV
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.85, 4.35), bodyMat);
    lower.position.y = 0.92;
    lower.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.75, 2.55), bodyMat);
    cabin.position.set(0, 1.7, -0.45);
    cabin.castShadow = true;
    const windows = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.52, 2.35), glassMat);
    windows.position.set(0, 1.72, -0.45);
    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.36, 0.22), darkTrimMat);
    bullbar.position.set(0, 0.72, 2.26);
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 2.1), darkTrimMat);
    roofRack.position.set(0, 2.14, -0.45);
    // Rear Spare Tire
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.26, 16), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, 1.15, -2.28);
    [-0.75, 0.75].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), headLightMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(x, 0.98, 2.2);
      group.add(hl);
    });
    group.add(lower, cabin, windows, bullbar, roofRack, spare);
    attachDriverDoor(1.07, 0.96, 0.75);
    wheels.push(
      addWheel(-1.08, 0.5, 1.42, 0.5, 0.34),
      addWheel(1.08, 0.5, 1.42, 0.5, 0.34),
      addWheel(-1.08, 0.5, -1.42, 0.5, 0.34),
      addWheel(1.08, 0.5, -1.42, 0.5, 0.34),
    );
  } else if (type === 'autorickshaw') {
    // Authentic Mumbai Kaali-Peeli Black & Yellow Auto-Rickshaw
    const blackBodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.36, metalness: 0.35 });
    const yellowCapMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const canvasTopMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.64, 2.3), blackBodyMat);
    base.position.set(0, 0.62, -0.05);
    base.castShadow = true;

    const yellowBelt = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 2.32), yellowCapMat);
    yellowBelt.position.set(0, 0.82, -0.05);

    const yellowCowl = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.52), yellowCapMat);
    yellowCowl.position.set(0, 0.72, 0.98);

    const mudguard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.58), yellowCapMat);
    mudguard.position.set(0, 0.42, 1.12);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.74, 1.98), canvasTopMat);
    canopy.position.set(0, 1.42, -0.18);
    canopy.castShadow = true;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.56, 0.08), glassMat);
    windshield.position.set(0, 1.24, 0.94);
    windshield.rotation.x = -0.22;

    const fareMeter = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.18, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x991b1b, emissiveIntensity: 0.6 }),
    );
    fareMeter.position.set(0.45, 1.05, 0.88);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), headLightMat);
    hl.position.set(0, 0.74, 1.24);
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.06), tailLightMat);
    tlL.position.set(-0.46, 0.64, -1.21);
    const tlR = tlL.clone();
    tlR.position.x = 0.46;

    group.add(base, yellowBelt, yellowCowl, mudguard, canopy, windshield, fareMeter, hl, tlL, tlR);
    addPlate(0.48, 1.25, -1.22);
    wheels.push(
      addWheel(0, 0.28, 1.04, 0.28, 0.16),
      addWheel(-0.68, 0.28, -0.82, 0.28, 0.16),
      addWheel(0.68, 0.28, -0.82, 0.28, 0.16),
    );
  } else if (type === 'bus') {
    // Sleek AC Mumbai City Bus (Blue/White Livery + Illuminated Destination LED)
    const busWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.2 });
    const busBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.35 });
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.15, 7.6), busBlueMat);
    lowerBody.position.y = 1.05;
    lowerBody.castShadow = true;
    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(2.53, 1.2, 7.56), busWhiteMat);
    upperBody.position.y = 2.2;
    upperBody.castShadow = true;
    const windows = new THREE.Mesh(new THREE.BoxGeometry(2.57, 0.88, 6.8), glassMat);
    windows.position.y = 2.08;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.12, 0.1), glassMat);
    windshield.position.set(0, 1.95, 3.78);
    const routeBoard = buildSignboardMesh('CSMT - JUHU AC', '#090d16', '#facc15', 1.85, 0.34);
    routeBoard.position.set(0, 2.66, 3.72);
    const acPod1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.8), chromeMat);
    acPod1.position.set(0, 2.94, 1.2);
    const acPod2 = acPod1.clone();
    acPod2.position.z = -1.6;
    [-0.85, 0.85].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headLightMat);
      hl.position.set(x, 0.8, 3.81);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.08), tailLightMat);
      tl.position.set(x, 0.95, -3.81);
      group.add(hl, tl);
    });
    group.add(lowerBody, upperBody, windows, windshield, routeBoard, acPod1, acPod2);
    addPlate(0.55, 3.82, -3.82);
    wheels.push(
      addWheel(-1.25, 0.52, 2.4, 0.52, 0.34),
      addWheel(1.25, 0.52, 2.4, 0.52, 0.34),
      addWheel(-1.25, 0.52, -2.2, 0.52, 0.34),
      addWheel(1.25, 0.52, -2.2, 0.52, 0.34),
    );
  } else if (type === 'bike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 1.45), darkTrimMat);
    frame.position.set(0, 0.62, 0);
    frame.castShadow = true;
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.72), bodyMat);
    tank.position.set(0, 0.96, 0.25);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.75), darkTrimMat);
    seat.position.set(0, 0.86, -0.38);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.82, 8), chromeMat);
    fork.position.set(0, 0.78, 0.78);
    fork.rotation.x = -0.35;
    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.08), chromeMat);
    handlebar.position.set(0, 1.15, 0.6);
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), headLightMat);
    headlight.position.set(0, 0.94, 0.96);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.24, 0.42, -0.55);
    group.add(frame, tank, seat, fork, handlebar, headlight, exhaust);
    wheels.push(
      addWheel(0, 0.38, 0.88, 0.38, 0.16),
      addWheel(0, 0.38, -0.82, 0.38, 0.18),
    );
  } else if (type === 'helicopter') {
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.55, 3.9), bodyMat);
    fuselage.position.set(0, 1.45, 0.2);
    fuselage.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), glassMat);
    canopy.scale.set(0.95, 0.8, 1.2);
    canopy.position.set(0, 1.45, 1.75);
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 3.8), bodyMat);
    tailBoom.position.set(0, 1.65, -3.2);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.65), bodyMat);
    fin.position.set(0, 2.1, -5.0);

    [-0.95, 0.95].forEach((x) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 8), darkTrimMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(x, 0.08, 0.1);
      const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), darkTrimMat);
      strutF.position.set(x * 0.82, 0.44, 1.0);
      const strutB = strutF.clone();
      strutB.position.z = -0.8;
      group.add(skid, strutF, strutB);
    });

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 2.48, 0.1);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 10), chromeMat);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.05, 0.34), darkTrimMat);
    blade1.position.y = 0.2;
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 8.2), darkTrimMat);
    blade2.position.y = 0.2;
    rotorGroup.add(mast, blade1, blade2);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.18, 2.25, -5.0);
    const tBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 0.16), darkTrimMat);
    const tBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 1.4), darkTrimMat);
    tailRotor.add(tBlade1, tBlade2);

    group.add(fuselage, canopy, tailBoom, fin, rotorGroup, tailRotor);
    group.userData.mainRotor = rotorGroup;
    group.userData.tailRotor = tailRotor;
  } else if (type === 'horse') {
    const coatMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.72, metalness: 0.04 });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.9 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5c2c16, roughness: 0.55 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.35, 8, 12), coatMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 1.25, 0);
    body.castShadow = true;

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.85, 10), coatMat);
    neck.position.set(0, 1.72, 0.86);
    neck.rotation.x = 0.45;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.66), coatMat);
    head.position.set(0, 2.08, 1.22);
    head.rotation.x = 0.32;

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.14), maneMat);
    mane.position.set(0, 1.82, 0.72);
    mane.rotation.x = 0.45;

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.16), maneMat);
    tail.position.set(0, 1.15, -1.08);
    tail.rotation.x = -0.3;

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.75), leatherMat);
    saddle.position.set(0, 1.62, -0.05);

    const horseLegs: THREE.Group[] = [];
    [
      [-0.24, 0.92, 0.7],
      [0.24, 0.92, 0.7],
      [-0.24, 0.92, -0.7],
      [0.24, 0.92, -0.7],
    ].forEach(([lx, ly, lz]) => {
      const legP = new THREE.Group();
      legP.position.set(lx, ly, lz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.88, 8), coatMat);
      leg.position.y = -0.44;
      leg.castShadow = true;
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 8), maneMat);
      hoof.position.y = -0.86;
      legP.add(leg, hoof);
      group.add(legP);
      horseLegs.push(legP);
    });

    group.add(body, neck, head, mane, tail, saddle);
    group.userData.horseLegs = horseLegs;
  } else if (type === 'submarine') {
    const hull = new THREE.Mesh(
      new THREE.CapsuleGeometry(1.15, 4.6, 8, 16),
      new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.35, metalness: 0.7 }),
    );
    hull.rotation.x = Math.PI / 2;
    hull.position.y = 1.2;
    hull.castShadow = true;

    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.25, 1.75), darkTrimMat);
    tower.position.set(0, 2.35, 0.3);

    const periscope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), chromeMat);
    periscope.position.set(0, 3.2, 0.6);

    const noseGlass = new THREE.Mesh(
      new THREE.SphereGeometry(0.82, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.7, roughness: 0.15 }),
    );
    noseGlass.position.set(0, 1.2, 2.75);

    const finL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.8), darkTrimMat);
    finL.position.set(0, 1.2, -2.4);

    const propGroup = new THREE.Group();
    propGroup.position.set(0, 1.2, -3.55);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.08), chromeMat);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.08), chromeMat);
    propGroup.add(p1, p2);

    group.add(hull, tower, periscope, noseGlass, finL, propGroup);
    group.userData.propeller = propGroup;
  } else if (type === 'airplane') {
    // Bharat Executive Jet (Swept-Wing Twin-Turbofan Aircraft)
    const fuselageMat = new THREE.MeshPhysicalMaterial({
      color: primaryColor,
      roughness: 0.22,
      metalness: 0.45,
      clearcoat: isSoftwareGl ? 0 : 0.9,
    });
    const accentStripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 });

    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 7.6, 8, 16), fuselageMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(0, 1.85, 0);
    fuselage.castShadow = true;

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.94, 2.2, 16), fuselageMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.position.set(0, 1.85, 4.9);

    const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 1.65), glassMat);
    cockpitGlass.position.set(0, 2.28, 3.35);
    cockpitGlass.rotation.x = 0.25;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 7.2), accentStripeMat);
    stripe.position.set(0, 1.85, -0.1);

    // Swept Main Wings
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 2.1), fuselageMat);
      wing.position.set(side * 3.1, 1.62, -0.35);
      wing.rotation.y = side * -0.22;
      wing.castShadow = true;

      // Twin Under-wing Turbofan Engines
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 1.75, 12), chromeMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 2.1, 1.24, 0.25);

      const intakeGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.2 }),
      );
      intakeGlow.rotation.x = Math.PI / 2;
      intakeGlow.position.set(side * 2.1, 1.24, 1.12);

      // Wingtip Navigation Lights
      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 8, 8),
        new THREE.MeshStandardMaterial({
          color: side < 0 ? 0xef4444 : 0x22c55e,
          emissive: side < 0 ? 0xef4444 : 0x22c55e,
          emissiveIntensity: 1.8,
        }),
      );
      navLight.position.set(side * 5.75, 1.66, -0.95);
      group.add(wing, pod, intakeGlow, navLight);
    });

    // Tail Vertical Stabilizer & Horizontal Tailplane
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 1.85), accentStripeMat);
    vTail.position.set(0, 3.05, -4.0);
    vTail.rotation.x = -0.25;
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.15), fuselageMat);
    hTail.position.set(0, 2.3, -4.1);

    // Tricycle Landing Gear Struts
    [
      [0, 3.4],
      [-1.35, -0.8],
      [1.35, -0.8],
    ].forEach(([gx, gz]) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), chromeMat);
      strut.position.set(gx, 0.72, gz);
      group.add(strut);
      wheels.push(addWheel(gx, 0.3, gz, 0.3, 0.2));
    });

    group.add(fuselage, noseCone, cockpitGlass, stripe, vTail, hTail);
  }

  group.userData.wheels = wheels;
  group.userData.frontSteerPivots = frontSteerPivots;
  group.userData.doorLeftPivot = doorLeftPivot;
  group.userData.tailLightMat = tailLightMat;
  group.userData.bodyMat = bodyMat;
  return group;
}

export function buildSkyscraper(
  w: number,
  h: number,
  d: number,
  facadeTex: THREE.Texture,
  tintColor: number,
  hasSpire = false,
): THREE.Group {
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.4, 3.4, d + 1.4),
    new THREE.MeshStandardMaterial({ color: 0x222834, roughness: 0.75, metalness: 0.18 }),
  );
  plinth.position.y = 1.7;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Illuminated modern glass lobby entrance
  const lobbyGlass = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.52, 2.4, d + 1.56),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xfde68a,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.3,
    }),
  );
  lobbyGlass.position.y = 1.3;
  g.add(lobbyGlass);

  const towerMat = new THREE.MeshStandardMaterial({
    color: tintColor,
    map: facadeTex,
    roughness: 0.32,
    metalness: 0.45,
  });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerMat);
  tower.position.y = h / 2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  // Horizontal architectural floor cornices for realism
  if (h >= 16) {
    const midLedge = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.55, 0.45, d + 0.55),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.5 }),
    );
    midLedge.position.y = h * 0.55;
    g.add(midLedge);
  }

  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.72, 2.2, d * 0.72),
    new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.5, metalness: 0.6 }),
  );
  crown.position.y = h + 1.1;
  g.add(crown);

  // Rooftop HVAC unit
  const hvac = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.25, 1.1, d * 0.25),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.4 }),
  );
  hvac.position.set(w * 0.16, h + 2.6, -d * 0.12);
  g.add(hvac);

  if (hasSpire) {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.45, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 }),
    );
    spire.position.y = h + 7.2;
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff0000, emissiveIntensity: 2.0 }),
    );
    beacon.position.y = h + 12.2;
    g.add(spire, beacon);
  }

  return g;
}

/**
 * Builds iconic landmarks + detailed 3D Gun Shop, 3D Barbershop (with rotating barber pole!), and 3D Dress Boutique.
 */
export interface TrafficSignalNode {
  x: number;
  z: number;
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export interface TheaterRig {
  group: THREE.Group;
  mainOrb: THREE.Mesh;
  sideOrbs: THREE.Mesh[];
  stars: THREE.Points;
  spotLights: THREE.SpotLight[];
  pointLights: THREE.PointLight[];
  stageCenter: THREE.Vector3;
}

export interface CelestialRig {
  stars: THREE.Points;
  starsMat: THREE.PointsMaterial;
  moon: THREE.Mesh;
  moonGlow: THREE.Mesh;
  cityCenter: THREE.Vector3;
  cityLights: THREE.PointLight[];
}

export function buildWorldLandmarks(
  scene: THREE.Scene,
  tex: ProceduralTextures,
  groundFn: (x: number, z: number) => number,
): {
  colliders: { x: number; z: number; hw: number; hd: number }[];
  trainGroup: THREE.Group;
  radarDish: THREE.Object3D;
  barberPole: THREE.Object3D;
  ferrisWheel: THREE.Object3D;
  ambientAirliner: THREE.Group;
  trafficSignals: TrafficSignalNode[];
  theaterRig: TheaterRig;
  celestialRig: CelestialRig;
} {
  const colliders: { x: number; z: number; hw: number; hd: number }[] = [];

  const addBoxCollider = (x: number, z: number, w: number, d: number) => {
    colliders.push({ x, z, hw: w / 2 + 0.6, hd: d / 2 + 0.6 });
  };

  // 1. HDFC BANK PLAZA (REAL INDIAN CORPORATE GLASS + CONCRETE + ATM TOTEM) at (14, -22)
  {
    const bank = new THREE.Group();
    bank.position.set(14, groundFn(14, -22), -22);
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.62, metalness: 0.08 });
    const darkGraniteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.15 });
    const blueGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      map: tex.facade,
      roughness: 0.12,
      metalness: 0.55,
      clearcoat: 0.9,
    });

    // Main 3-storey reflective glass building core
    const glassCore = new THREE.Mesh(new THREE.BoxGeometry(17.2, 10.6, 13.0), blueGlassMat);
    glassCore.position.set(0, 5.5, 0);
    glassCore.castShadow = true;
    glassCore.receiveShadow = true;
    bank.add(glassCore);

    // Concrete horizontal slabs & structural end piers
    [0.3, 3.8, 7.2, 10.6].forEach((sy) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.55, 13.8), concreteMat);
      slab.position.set(0, sy, 0);
      slab.castShadow = true;
      bank.add(slab);
    });
    [-8.7, -3.2, 8.7].forEach((px) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10.8, 13.8), concreteMat);
      pier.position.set(px, 5.4, 0);
      pier.castShadow = true;
      bank.add(pier);
    });

    // Granite entry terrace steps + illuminated glass lobby doors
    for (let st = 0; st < 4; st++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.22, 2.2 - st * 0.42),
        darkGraniteMat,
      );
      step.position.set(1.2, 0.11 + st * 0.2, 7.6 - st * 0.22);
      step.receiveShadow = true;
      bank.add(step);
    }
    const lobby = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 2.8, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.15 }),
    );
    lobby.position.set(1.2, 2.1, 6.7);
    bank.add(lobby);

    // Rooftop & Canopy "HDFC BANK" Illuminated Signs with Red/Blue Emblem
    const roofSign = buildSignboardMesh('HDFC BANK', '#004c8f', '#ffffff', 9.2, 2.1, '#ed232a');
    roofSign.position.set(1.2, 12.1, 6.95);
    const canopySign = buildSignboardMesh('HDFC BANK', '#004c8f', '#ffffff', 5.4, 1.15, '#ed232a');
    canopySign.position.set(1.2, 3.9, 7.25);

    // Freestanding Blue "ATM" Totem Kiosk on Plaza Right
    const atmTotem = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 3.4, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x004c8f, roughness: 0.35, metalness: 0.3 }),
    );
    atmTotem.position.set(6.8, 1.7, 7.9);
    atmTotem.castShadow = true;
    const atmLabel = buildSignboardMesh('ATM', '#004c8f', '#ffffff', 1.05, 1.05, '#ed232a', '24x7 CASH');
    atmLabel.position.set(6.8, 2.65, 8.28);

    bank.add(roofSign, canopySign, atmTotem, atmLabel);
    scene.add(bank);
    addBoxCollider(14, -22, 18, 15);
  }

  // 2. NATIONAL ART & DIAMOND MUSEUM at (-34, -18)
  {
    const museum = new THREE.Group();
    museum.position.set(-34, groundFn(-34, -18), -18);
    const stone = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.65 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x67e8f9, roughness: 0.1, transparent: true, opacity: 0.55 });

    const hall = new THREE.Mesh(new THREE.BoxGeometry(18, 7, 15), stone);
    hall.position.y = 3.5;
    hall.castShadow = true;
    hall.receiveShadow = true;
    const pyramid = new THREE.Mesh(new THREE.ConeGeometry(6.5, 6.5, 4), glass);
    pyramid.rotation.y = Math.PI / 4;
    pyramid.position.y = 10.25;
    const sign = buildSignboardMesh('ART MUSEUM', '#1e293b', '#f8fafc', 7.4, 1.4, '#f59e0b');
    sign.position.set(0, 6.2, 7.65);
    museum.add(hall, pyramid, sign);
    scene.add(museum);
    addBoxCollider(-34, -18, 18, 15);
  }

  // 3. GRAND BAZAAR MALL at (28, 18)
  {
    const mall = buildSkyscraper(16, 12, 14, tex.facadeWarm, 0xffe4c4, false);
    mall.position.set(28, groundFn(28, 18), 18);
    const mallSign = buildSignboardMesh('GRAND BAZAAR', '#7c2d12', '#fef3c7', 9.0, 1.7, '#f59e0b');
    mallSign.position.set(0, 10.6, 7.2);
    mall.add(mallSign);
    scene.add(mall);
    addBoxCollider(28, 18, 16, 14);
  }

  // 4. UNDER-CONSTRUCTION SKYSCRAPER + TOWER CRANE at (44, 42)
  {
    const site = new THREE.Group();
    site.position.set(44, groundFn(44, 42), 42);
    const concrete = new THREE.MeshStandardMaterial({ color: 0x7c828d, roughness: 0.9 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.6 });

    for (let fl = 0; fl < 5; fl++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(12, 0.5, 12), concrete);
      slab.position.y = fl * 3.8 + 0.25;
      slab.castShadow = true;
      site.add(slab);
      [[-5.4, -5.4], [5.4, -5.4], [-5.4, 5.4], [5.4, 5.4]].forEach(([px, pz]) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.8, 0.7), concrete);
        pillar.position.set(px, fl * 3.8 + 1.9, pz);
        site.add(pillar);
      });
    }
    const craneMast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 28, 1.1), steel);
    craneMast.position.set(0, 14, 0);
    const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(18, 1, 1), steel);
    craneBoom.position.set(4, 27.5, 0);
    site.add(craneMast, craneBoom);
    scene.add(site);
    addBoxCollider(44, 42, 12, 12);
  }

  // 5. CITY CARE HOSPITAL at (-42, -46) & POLICE HQ at (-16, -48)
  {
    const hosp = buildSkyscraper(14, 14, 12, tex.facade, 0xf8fafc, false);
    hosp.position.set(-42, groundFn(-42, -46), -46);
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 3.6, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 }),
    );
    crossV.position.set(0, 10.6, 6.2);
    const crossH = crossV.clone();
    crossH.rotation.z = Math.PI / 2;
    const hospSign = buildSignboardMesh('HOSPITAL', '#ffffff', '#dc2626', 8.2, 1.75, '#ef4444', '24H EMERGENCY');
    hospSign.position.set(0, 14.9, 5.9);
    hosp.add(crossV, crossH, hospSign);
    scene.add(hosp);
    addBoxCollider(-42, -46, 14, 12);

    const policeHq = buildSkyscraper(15, 13, 12, tex.facade, 0x93c5fd, false);
    policeHq.position.set(-16, groundFn(-16, -48), -48);
    const polSign = buildSignboardMesh('POLICE', '#1e3a8a', '#ffffff', 8.4, 1.85, '#ef4444', 'MUMBAI HQ');
    polSign.position.set(0, 13.9, 5.9);
    const polEntrance = buildSignboardMesh('POLICE STATION', '#1d4ed8', '#facc15', 6.4, 1.05);
    polEntrance.position.set(0, 3.9, 6.75);
    policeHq.add(polSign, polEntrance);
    scene.add(policeHq);
    addBoxCollider(-16, -48, 15, 12);
  }

  // 6. RUGVED'S PENTHOUSE (-12, 42) & VINOD'S SEAFACE VILLA (62, 58)
  const buildSafehouse = (x: number, z: number, color: number) => {
    const house = new THREE.Group();
    house.position.set(x, groundFn(x, z), z);
    const wallMat = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 5.2, 0.6), wallMat);
    backWall.position.set(0, 2.6, -4.5);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 9), wallMat);
    sideL.position.set(-5.7, 2.6, 0);
    const sideR = sideL.clone();
    sideR.position.x = 5.7;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.5, 10.6), roofMat);
    roof.position.set(0, 5.4, 0);
    roof.castShadow = true;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.18, 9.6), new THREE.MeshStandardMaterial({ color: 0xe2d5c1, roughness: 0.4 }));
    floor.position.set(0, 0.09, 0);
    floor.receiveShadow = true;

    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 3.2), woodMat);
    bedFrame.position.set(-3.4, 0.35, -2.2);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 3.0), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));
    mattress.position.set(-3.4, 0.72, -2.2);

    const sofa = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 1.3), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 }));
    sofa.position.set(2.4, 0.5, -2.8);

    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.0), woodMat);
    desk.position.set(3.4, 0.45, 1.2);
    const laptop = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.05, 0.45), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 }));
    laptop.position.set(3.4, 0.9, 1.2);

    house.add(backWall, sideL, sideR, roof, floor, bedFrame, mattress, sofa, desk, laptop);
    scene.add(house);
    addBoxCollider(x, z - 2.5, 12, 4);
  };
  buildSafehouse(-12, 42, 0xf1e8dc);
  buildSafehouse(62, 58, 0xdbeafe);

  // 6B. 3D WALK-IN GUN SHOP (-16, 14) with Illuminated Weapon Wall Racks
  {
    const gunShop = new THREE.Group();
    gunShop.position.set(-16, groundFn(-16, 14), 14);
    const wall = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.65 });
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.5 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.25 });

    const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 0.5), wall);
    back.position.set(0, 2.6, -3.5);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.2, 7.5), wall);
    sideL.position.set(-4.75, 2.6, 0);
    const sideR = sideL.clone();
    sideR.position.x = 4.75;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.5, 8.2), wall);
    roof.position.set(0, 5.4, 0);
    const sign = buildSignboardMesh('AMMU-BAZAAR', '#9a3412', '#fef3c7', 6.8, 1.05, '#f59e0b');
    sign.position.set(0, 5.1, 4.15);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.1, 1.1), counterMat);
    counter.position.set(0, 0.55, -0.8);

    // 3D Wall-Mounted Rifle & Pistol Racks inside the shop!
    for (let g = -3; g <= 3; g += 1.5) {
      const rackGun = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.1), metal);
      rackGun.position.set(g, 2.8, -3.1);
      gunShop.add(rackGun);
    }
    gunShop.add(back, sideL, sideR, roof, sign, counter);
    scene.add(gunShop);
    addBoxCollider(-16, 11.5, 10, 3);
  }

  // 6C. 3D WALK-IN DRESS & TAILOR BOUTIQUE (16, 12) with 3D Mannequins!
  {
    const dressShop = new THREE.Group();
    dressShop.position.set(16, groundFn(16, 12), 12);
    const wall = new THREE.MeshStandardMaterial({ color: 0xf5f3ff, roughness: 0.55 });

    const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 0.5), wall);
    back.position.set(0, 2.6, -3.5);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.2, 7.5), wall);
    sideL.position.set(-4.75, 2.6, 0);
    const sideR = sideL.clone();
    sideR.position.x = 4.75;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.5, 8.2), new THREE.MeshStandardMaterial({ color: 0x3b0764 }));
    roof.position.set(0, 5.4, 0);
    const sign = buildSignboardMesh('TAJ BOUTIQUE', '#581c87', '#fdf4ff', 6.8, 1.05, '#ec4899');
    sign.position.set(0, 5.1, 4.15);

    // 2 Dressed 3D Mannequins on Pedestals
    [[-2.4, 0xf43f5e], [2.4, 0xfacc15]].forEach(([mx, mCol]) => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.7, 0.5, 12), wall);
      ped.position.set(mx, 0.25, -1.2);
      const mannequin = buildCharacterModel({
        jacketColor: mCol,
        pantsColor: 0x111827,
        skinColor: 0xe2e8f0,
        hairStyle: 'pompadour',
        beardStyle: 'clean',
      });
      mannequin.position.set(mx, 0.5, -1.2);
      dressShop.add(ped, mannequin);
    });

    dressShop.add(back, sideL, sideR, roof, sign);
    scene.add(dressShop);
    addBoxCollider(16, 9.5, 10, 3);
  }

  // 6D. 3D WALK-IN BOMBAY BARBERSHOP (-16, -2) with Rotating 3D Barber Pole + Chairs + Mirrors!
  let barberPole!: THREE.Object3D;
  {
    const barber = new THREE.Group();
    barber.position.set(-16, groundFn(-16, -2), -2);
    const wall = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, metalness: 0.95, roughness: 0.08 });

    const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5.0, 0.5), wall);
    back.position.set(0, 2.5, -3.5);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.0, 7.5), wall);
    sideL.position.set(-4.75, 2.5, 0);
    const sideR = sideL.clone();
    sideR.position.x = 4.75;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.5, 8.2), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    roof.position.set(0, 5.2, 0);

    // Wall Mirrors & Leather Barber Chairs
    [-2.2, 2.2].forEach((cx) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.2, 0.1), mirrorMat);
      mirror.position.set(cx, 2.3, -3.15);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 1.0), leather);
      seat.position.set(cx, 0.65, -1.4);
      barber.add(mirror, seat);
    });

    // Iconic Spinning 3D Barber Pole outside
    const poleGroup = new THREE.Group();
    poleGroup.position.set(4.6, 2.2, 3.9);
    const redCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 12), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b }));
    const blueRing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.5, 0.14), new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8 }));
    const whiteRing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.48), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    poleGroup.add(redCyl, blueRing, whiteRing);
    barberPole = poleGroup;

    const sign = buildSignboardMesh('BOMBAY BARBER', '#991b1b', '#ffffff', 6.8, 1.0, '#38bdf8');
    sign.position.set(0, 4.9, 4.1);

    barber.add(back, sideL, sideR, roof, poleGroup, sign);
    scene.add(barber);
    addBoxCollider(-16, -4.5, 10, 3);
  }

  // 7. DOWNTOWN SKYLINE BLOCKS
  const skylineCoords: [number, number, number, number, number, number, boolean][] = [
    [-14, -14, 11, 32, 11, 0x94a3b8, true],
    [16, -48, 12, 26, 10, 0xcbd5e1, false],
    [40, -38, 13, 38, 13, 0x7dd3fc, true],
    [-40, 2, 11, 22, 11, 0xfde68a, false],
    [44, 12, 12, 28, 11, 0xe2e8f0, false],
    [42, -14, 12, 8, 10, 0x93c5fd, false], // Garage
    [-46, 24, 12, 10, 10, 0xfef08a, false], // Driving school & college
  ];
  skylineCoords.forEach(([x, z, w, h, d, color, spire]) => {
    const b = buildSkyscraper(w, h, d, h > 20 ? tex.facade : tex.facadeWarm, color, spire);
    b.position.set(x, groundFn(x, z), z);
    scene.add(b);
    addBoxCollider(x, z, w, d);
  });

  // 8. INTERNATIONAL AIRPORT at (24, -118) + Taxiway Connector
  {
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 96),
      new THREE.MeshStandardMaterial({ map: tex.runway, roughness: 0.85 }),
    );
    runway.rotation.x = -Math.PI / 2;
    runway.rotation.z = Math.PI / 2;
    runway.position.set(22, 0.04, -118);
    runway.receiveShadow = true;
    scene.add(runway);

    // Airport Road Taxiway connector to Link Road (-72)
    const taxiway = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 44),
      new THREE.MeshStandardMaterial({ map: tex.asphalt, roughness: 0.82 }),
    );
    taxiway.rotation.x = -Math.PI / 2;
    taxiway.position.set(0, 0.038, -94);
    taxiway.receiveShadow = true;
    scene.add(taxiway);

    const terminal = buildSkyscraper(24, 9, 10, tex.facade, 0xe0f2fe, false);
    terminal.position.set(22, 0, -138);
    const airportSign = buildSignboardMesh('AIRPORT', '#0f172a', '#38bdf8', 11.5, 2.2, '#f59e0b', 'BHARAT INTL');
    airportSign.position.set(0, 10.2, 5.2);
    terminal.add(airportSign);
    scene.add(terminal);
    addBoxCollider(22, -138, 24, 10);

    const ctrlTower = buildSkyscraper(6, 22, 6, tex.facade, 0xf8fafc, true);
    ctrlTower.position.set(52, 0, -136);
    scene.add(ctrlTower);
    addBoxCollider(52, -136, 6, 6);
  }

  // 8B. COASTAL FERRIS WHEEL AT JUHU SHORE (84, -92)
  let ferrisWheel!: THREE.Object3D;
  {
    const fwRoot = new THREE.Group();
    fwRoot.position.set(84, groundFn(84, -92), -92);
    fwRoot.rotation.y = -Math.PI / 4;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.72 });
    const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 17.5, 8), steelMat);
    legA.position.set(-3.2, 7.6, -2.0);
    legA.rotation.z = -0.34;
    const legB = legA.clone();
    legB.position.x = 3.2;
    legB.rotation.z = 0.34;
    const legC = legA.clone();
    legC.position.z = 2.0;
    const legD = legB.clone();
    legD.position.z = 2.0;
    fwRoot.add(legA, legB, legC, legD);

    const wheelRotor = new THREE.Group();
    wheelRotor.position.set(0, 14.5, 0);
    const rimF = new THREE.Mesh(
      new THREE.TorusGeometry(11.2, 0.24, 8, 40),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65 }),
    );
    rimF.position.z = 0.9;
    const rimB = rimF.clone();
    rimB.position.z = -0.9;
    wheelRotor.add(rimF, rimB);

    const podColors = [0xef4444, 0xfacc15, 0x10b981, 0xec4899, 0x38bdf8, 0xf97316];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 22.2, 6), steelMat);
      spoke.rotation.z = ang;
      spoke.position.z = 0.85;
      const spokeB = spoke.clone();
      spokeB.position.z = -0.85;
      const gondola = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.35, 1.4),
        new THREE.MeshStandardMaterial({
          color: podColors[i % podColors.length],
          emissive: podColors[i % podColors.length],
          emissiveIntensity: 0.28,
          roughness: 0.35,
        }),
      );
      gondola.position.set(Math.cos(ang) * 11.2, Math.sin(ang) * 11.2, 0);
      wheelRotor.add(spoke, spokeB, gondola);
    }
    fwRoot.add(wheelRotor);
    ferrisWheel = wheelRotor;
    scene.add(fwRoot);
    addBoxCollider(84, -92, 9, 6);
  }

  // 8C. JUHU NIGHTCLUB ("CLUB") AT (76, -54) & BHARAT CHOWK STATUE PLAZA AT (48, -56)
  {
    const club = new THREE.Group();
    club.position.set(76, groundFn(76, -54), -54);
    const clubBody = new THREE.Mesh(
      new THREE.BoxGeometry(13, 7.5, 11),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.4, metalness: 0.45 }),
    );
    clubBody.position.y = 3.75;
    clubBody.castShadow = true;
    const neonTrim = new THREE.Mesh(
      new THREE.BoxGeometry(13.4, 0.35, 11.4),
      new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xec4899, emissiveIntensity: 1.5 }),
    );
    neonTrim.position.y = 7.4;
    const clubSign = buildSignboardMesh('CLUB', '#3b0764', '#f472b6', 6.4, 1.8, '#22d3ee', 'JUHU LOUNGE');
    clubSign.position.set(-6.75, 5.4, 0);
    clubSign.rotation.y = -Math.PI / 2;
    club.add(clubBody, neonTrim, clubSign);
    scene.add(club);
    addBoxCollider(76, -54, 13, 11);

    // Bharat Chowk Landscaped Statue Roundabout Plaza at (48, -56)
    const plaza = new THREE.Group();
    plaza.position.set(48, groundFn(48, -56), -56);
    const curb = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.5, 0.35, 28),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 }),
    );
    curb.position.y = 0.175;
    curb.receiveShadow = true;
    const lawn = new THREE.Mesh(
      new THREE.CylinderGeometry(6.4, 6.4, 0.42, 24),
      new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 0.85 }),
    );
    lawn.position.y = 0.22;
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 3.2, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xd6b078, roughness: 0.65 }),
    );
    ped.position.y = 1.8;
    ped.castShadow = true;
    const statue = buildCharacterModel({
      jacketColor: 0xd97706,
      pantsColor: 0xb45309,
      skinColor: 0xfacc15,
      hairColor: 0xd97706,
    });
    statue.scale.setScalar(1.65);
    statue.position.y = 3.4;
    plaza.add(curb, lawn, ped, statue);
    scene.add(plaza);
    addBoxCollider(48, -56, 3.4, 3.4);
  }

  // 9. CENTRAL RAILWAY STATION + HERITAGE CLOCK TOWER + INDIAN EXPRESS TRAIN at (-36, 78)
  {
    const buildStationPlatform = (sx: number, width: number, canopyColor: number) => {
      const station = new THREE.Group();
      station.position.set(sx, groundFn(sx, 78), 78);
      const platform = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }),
      );
      platform.position.set(0, 0.4, 0);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(width - 2, 0.4, 7.5),
        new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.5 }),
      );
      canopy.position.set(0, 5.2, 0);
      [-width * 0.35, 0, width * 0.35].forEach((px) => {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.22, 4.6, 8),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 }),
        );
        pillar.position.set(px, 2.7, 0);
        station.add(pillar);
      });
      station.add(platform, canopy);
      scene.add(station);
      addBoxCollider(sx, 78, width - 2, 6.5);
    };

    // Main Central Railway Junction + Heritage Facade & Clock Tower
    buildStationPlatform(-195, 28, 0x7c3aed);
    buildStationPlatform(-36, 56, 0xb91c1c);
    buildStationPlatform(-95, 24, 0xd97706);
    buildStationPlatform(56, 24, 0x0284c7);

    // Heritage CST-inspired Sandstone Station Hall & Clock Tower behind Main Platform
    const hallGroup = new THREE.Group();
    hallGroup.position.set(-36, groundFn(-36, 71), 71);
    const hallBody = new THREE.Mesh(
      new THREE.BoxGeometry(28, 8.5, 6),
      new THREE.MeshStandardMaterial({ map: tex.facadeHeritage, roughness: 0.72 }),
    );
    hallBody.position.y = 4.25;
    hallBody.castShadow = true;
    const clockShaft = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 16.5, 5.2),
      new THREE.MeshStandardMaterial({ map: tex.facadeHeritage, roughness: 0.7 }),
    );
    clockShaft.position.set(0, 8.25, 0);
    clockShaft.castShadow = true;
    const clockDome = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.35, metalness: 0.55 }),
    );
    clockDome.position.set(0, 16.5, 0);
    const clockFaceMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.7,
    });
    [-1, 1].forEach((dir) => {
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.45, 20), clockFaceMat);
      face.position.set(0, 14.0, dir * 2.66);
      if (dir < 0) face.rotation.y = Math.PI;
      hallGroup.add(face);
    });
    const railSign = buildSignboardMesh('RAILWAY STATION', '#7f1d1d', '#fef3c7', 12.5, 2.0, '#facc15', 'MUMBAI CENTRAL');
    railSign.position.set(0, 9.2, -3.25);
    railSign.rotation.y = Math.PI;
    const railSignFront = buildSignboardMesh('RAILWAY STATION', '#7f1d1d', '#fef3c7', 12.5, 2.0, '#facc15', 'MUMBAI CENTRAL');
    railSignFront.position.set(0, 9.2, 3.25);
    hallGroup.add(hallBody, clockShaft, clockDome, railSign, railSignFront);
    scene.add(hallGroup);
    addBoxCollider(-36, 71, 28, 6);

    // Ballast & Twin Steel Rails spanning West End -> Konkan -> Central -> Juhu Coast
    const ballast = new THREE.Mesh(
      new THREE.BoxGeometry(325, 0.24, 3.6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 }),
    );
    ballast.position.set(-75, 0.12, 86);
    scene.add(ballast);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
    [-0.95, 0.95].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(325, 0.12, 0.14), railMat);
      rail.position.set(-75, 0.28, 86 + rz);
      scene.add(rail);
    });
  }

  const trainGroup = new THREE.Group();
  trainGroup.position.set(-40, 0.3, 86);
  const locoMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.5 });
  const locoStripe = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const coachMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.35 });
  const windowStripMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0xfde68a, emissiveIntensity: 0.35 });

  const loco = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.5, 2.85), locoMat);
  loco.position.set(0, 1.85, 0);
  loco.castShadow = true;
  const locoNose = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 2.75), locoStripe);
  locoNose.position.set(5.8, 1.45, 0);
  const locoHeadlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 2.2 }),
  );
  locoHeadlight.position.set(6.55, 2.1, 0);
  trainGroup.add(loco, locoNose, locoHeadlight);

  [-12.8, -25.8, -38.8].forEach((cx) => {
    const coach = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.3, 2.75), coachMat);
    coach.position.set(cx, 1.75, 0);
    coach.castShadow = true;
    const win = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.9, 2.82), windowStripMat);
    win.position.set(cx, 2.1, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.25, 2.5), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
    roof.position.set(cx, 3.45, 0);
    trainGroup.add(coach, win, roof);
  });
  scene.add(trainGroup);

  // 10. KONKAN DESI VILLAGE HUTS
  const hutCoords: [number, number][] = [
    [-98, 12],
    [-116, 28],
    [-92, 44],
    [-118, 58],
  ];
  hutCoords.forEach(([hx, hz]) => {
    const hut = new THREE.Group();
    hut.position.set(hx, groundFn(hx, hz), hz);
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(7, 4, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.88 }),
    );
    walls.position.y = 2;
    walls.castShadow = true;
    const thatch = new THREE.Mesh(
      new THREE.ConeGeometry(5.6, 2.8, 4),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.92 }),
    );
    thatch.rotation.y = Math.PI / 4;
    thatch.position.y = 5.4;
    thatch.castShadow = true;
    hut.add(walls, thatch);
    scene.add(hut);
    addBoxCollider(hx, hz, 7, 6);
  });

  // 11. MILITARY BASE & RADAR DISH
  const milBase = new THREE.Group();
  milBase.position.set(-115, groundFn(-115, -108), -108);
  const bunker = new THREE.Mesh(
    new THREE.BoxGeometry(22, 7, 16),
    new THREE.MeshStandardMaterial({ color: 0x4b5542, roughness: 0.85, metalness: 0.15 }),
  );
  bunker.position.y = 3.5;
  bunker.castShadow = true;
  const radarTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.1, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.6 }),
  );
  radarTower.position.set(6, 11, 0);
  const radarDish = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 0.6, 1.2, 12),
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.7, roughness: 0.3 }),
  );
  radarDish.rotation.x = Math.PI / 3;
  radarDish.position.set(6, 15.5, 0);
  milBase.add(bunker, radarTower, radarDish);
  scene.add(milBase);
  addBoxCollider(-115, -108, 22, 16);

  // 12. BEACH CLUB SWIMMING POOL, GYM & CRICKET/FOOTBALL GROUND
  {
    const gym = buildSkyscraper(11, 7, 11, tex.facade, 0x2dd4bf, false);
    gym.position.set(76, groundFn(76, 16), 16);
    scene.add(gym);
    addBoxCollider(76, 16, 11, 11);

    const pool = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.25, 14),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.35, roughness: 0.12 }),
    );
    pool.position.set(76, 0.12, 32);
    scene.add(pool);

    const turf = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 34),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 }),
    );
    turf.rotation.x = -Math.PI / 2;
    turf.position.set(72, 0.04, -28);
    turf.receiveShadow = true;
    scene.add(turf);

    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.18, 0.18), postMat);
    bar.position.set(72, 2.4, -43);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.18), postMat);
    postL.position.set(69.3, 1.2, -43);
    const postR = postL.clone();
    postR.position.x = 74.7;
    scene.add(bar, postL, postR);
  }

  // 13. OFFSHORE MAFIA ISLAND VILLA + SUBMARINE PIER
  {
    const villa = buildSkyscraper(16, 11, 14, tex.facadeWarm, 0xfef2f2, false);
    villa.position.set(165, groundFn(165, 162), 162);
    scene.add(villa);
    addBoxCollider(165, 162, 16, 14);

    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.5, 4.5),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }),
    );
    pier.position.set(104, 0.45, 72);
    pier.receiveShadow = true;
    scene.add(pier);
  }

  // 14. GATEWAY OF BHARAT at (84, 0)
  {
    const gw = new THREE.Group();
    gw.position.set(84, groundFn(84, 0), 0);
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0xd6b078, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x9c7244, roughness: 0.65 });

    const pierL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 11, 3.8), basaltMat);
    pierL.position.set(0, 5.5, -4.4);
    pierL.castShadow = true;
    const pierR = pierL.clone();
    pierR.position.z = 4.4;

    const topArch = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.8, 12.6), basaltMat);
    topArch.position.set(0, 12.2, 0);
    topArch.castShadow = true;

    const mainDome = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      trimMat,
    );
    mainDome.position.set(0, 14.1, 0);

    [-4.6, 4.6].forEach((tz) => {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 3.2, 10), basaltMat);
      turret.position.set(0, 15.2, tz);
      const domelet = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8), trimMat);
      domelet.position.set(0, 16.8, tz);
      gw.add(turret, domelet);
    });

    gw.add(pierL, pierR, topArch, mainDome);
    scene.add(gw);
    addBoxCollider(84, -4.4, 3.4, 3.8);
    addBoxCollider(84, 4.4, 3.4, 3.8);
  }

  // 15. HERITAGE SANDSTONE MANDIR at (-86, -10)
  {
    const temple = new THREE.Group();
    temple.position.set(-86, groundFn(-86, -10), -10);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6b88a, roughness: 0.78 });
    const saffronMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(12, 1.4, 12), stoneMat);
    plinth.position.y = 0.7;
    plinth.receiveShadow = true;
    const mandapa = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.5, 7.5), stoneMat);
    mandapa.position.y = 3.65;
    mandapa.castShadow = true;

    for (let s = 0; s < 5; s++) {
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(5.6 - s * 0.9, 1.5, 5.6 - s * 0.9),
        stoneMat,
      );
      tier.position.y = 6.6 + s * 1.45;
      tier.castShadow = true;
      temple.add(tier);
    }
    const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }));
    kalash.position.y = 14.2;
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), stoneMat);
    flagPole.position.y = 15.8;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 0.06), saffronMat);
    flag.position.set(0.7, 16.9, 0);

    temple.add(plinth, mandapa, kalash, flagPole, flag);
    scene.add(temple);
    addBoxCollider(-86, -10, 12, 12);
  }

  // 16. BANDRA-WORLI CABLE-STAYED SEA LINK BRIDGE
  {
    const bridgeGroup = new THREE.Group();
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7 });

    const dx = 136 - 76;
    const dz = 140 - 84;
    const len = Math.hypot(dx, dz) + 12;
    const angle = Math.atan2(dx, dz);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.9, len), deckMat);
    deck.position.set(106, 3.8, 112);
    deck.rotation.y = angle;
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    [[96, 103], [116, 121]].forEach(([px, pz]) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), pylonMat);
      pylon.position.set(px, 12, pz);
      pylon.rotation.y = angle;
      bridgeGroup.add(pylon);
      [-10, 10].forEach((off) => {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 19, 6), cableMat);
        cable.position.set(px + Math.sin(angle) * off * 0.5, 13.5, pz + Math.cos(angle) * off * 0.5);
        cable.rotation.z = 0.52 * (off > 0 ? 1 : -1);
        bridgeGroup.add(cable);
      });
    });
    scene.add(bridgeGroup);
  }

  // 17. BAZAAR MARKET STALLS
  {
    const canopyColors = [0xf97316, 0xec4899, 0x10b981, 0xeab308];
    canopyColors.forEach((col, i) => {
      const stall = new THREE.Group();
      stall.position.set(-18 + i * 7, 0, 25);
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.1, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }),
      );
      counter.position.y = 0.55;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 0.22, 2.8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }),
      );
      canopy.position.y = 2.8;
      stall.add(counter, canopy);
      scene.add(stall);
    });
  }

  // 18. PARKED COMMERCIAL AIRLINER + AMBIENT FLYING AIRLINER OVER AIRPORT
  const buildAirlinerMesh = () => {
    const plane = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.35 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 });
    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 14, 8, 16), whiteMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.y = 2.6;
    fuselage.castShadow = true;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(18, 0.25, 3.2), whiteMat);
    wings.position.set(0, 2.4, 0.5);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.2, 2.6), tailMat);
    tail.position.set(0, 5.2, -6.5);
    plane.add(fuselage, wings, tail);
    return plane;
  };
  {
    const plane = buildAirlinerMesh();
    plane.position.set(6, 0, -125);
    plane.rotation.y = Math.PI / 2;
    scene.add(plane);
    addBoxCollider(6, -125, 16, 16);
  }
  const ambientAirliner = buildAirlinerMesh();
  ambientAirliner.position.set(-60, 32, -118);
  ambientAirliner.rotation.y = Math.PI / 2;
  scene.add(ambientAirliner);

  // 18B. KAALI-PEELI TAXI STAND at (-7, 8)
  {
    const stand = new THREE.Group();
    stand.position.set(-7, 0.08, 8);
    const poleM = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.6 });
    const taxiYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.65 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.4, 8), poleM);
    post.position.y = 1.7;
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 0.22), taxiYellow);
    board.position.y = 3.2;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.48, 0.8), taxiYellow);
    bench.position.set(0, 0.35, -0.7);
    stand.add(post, board, bench);
    scene.add(stand);
  }

  // 19. APARTMENT CLUSTERS
  const aptCoords: [number, number, number, number][] = [
    [-24, 24, 10, 16],
    [22, 42, 11, 20],
    [-46, -16, 10, 18],
    [46, -6, 10, 22],
    [-12, -32, 9, 15],
  ];
  aptCoords.forEach(([ax, az, w, h], idx) => {
    const apt = buildSkyscraper(w, h, 9, tex.facadeWarm, [0xfed7aa, 0xfecdd3, 0xbef264, 0xbae6fd, 0xfde68a][idx % 5], false);
    apt.position.set(ax, groundFn(ax, az), az);
    scene.add(apt);
    addBoxCollider(ax, az, w, 9);
  });

  // 20. REAL CITY INFRASTRUCTURE: Concrete Sidewalk Blocks, Zebra Crosswalks, Traffic Lights & Billboards
  {
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x7c8594, roughness: 0.92, metalness: 0.04 });
    const zebraMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 });

    // Urban concrete city blocks (raised sidewalks under buildings, separated cleanly by roads)
    const cityBlocks: [number, number, number, number][] = [
      [-14, -17, 17, 23],
      [16, -17, 20, 23],
      [-14, 16, 17, 21],
      [16, 16, 20, 21],
      [46, -17, 18, 23],
      [46, 16, 18, 21],
      [-43, -17, 20, 23],
      [-43, 16, 20, 21],
      [-14, -52, 18, 25],
      [16, -52, 20, 25],
    ];
    cityBlocks.forEach(([bx, bz, bw, bd]) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.14, bd), sidewalkMat);
      pad.position.set(bx, 0.02, bz);
      pad.receiveShadow = true;
      scene.add(pad);
    });

    // Zebra Crosswalks + Dynamic 3-Bulb Traffic Signals at Major Intersections
    const trafficSignals: TrafficSignalNode[] = [];
    const intersections: [number, number][] = [
      [0, 0],
      [0, -34],
      [0, 32],
      [-28, 0],
      [32, 0],
      [32, -34],
      [32, 32],
      [-64, -180],
      [0, -180],
      [52, -180],
      [-64, -255],
      [0, -255],
      [-182, -180],
      [-182, -135],
      [-182, 36],
      [-182, 128],
      [-73, 128],
    ];
    intersections.forEach(([ix, iz], idx) => {
      for (let s = -3; s <= 3; s += 1.5) {
        const stripeH = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 2.6), zebraMat);
        stripeH.rotation.x = -Math.PI / 2;
        stripeH.position.set(ix + s, 0.055, iz + 6.5);
        const stripeV = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), zebraMat);
        stripeV.rotation.x = -Math.PI / 2;
        stripeV.position.set(ix + 6.5, 0.055, iz + s);
        scene.add(stripeH, stripeV);
      }

      // Traffic signal mast on NE corner with Red / Amber / Green bulbs
      const mast = new THREE.Group();
      mast.position.set(ix + 6.2, 0, iz - 6.2);
      const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8), poleMat);
      upright.position.y = 2.6;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.14), poleMat);
      arm.position.set(-1.6, 5.1, 0);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, 0.42), poleMat);
      housing.position.set(-2.9, 4.55, 0);
      const greenOn = idx % 2 === 0;
      const redMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: greenOn ? 0.15 : 2.1,
      });
      const amberMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.15,
      });
      const greenMat = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: greenOn ? 2.1 : 0.15,
      });

      const lampRed = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), redMat);
      lampRed.position.set(-2.9, 4.96, 0.21);
      const lampAmber = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), amberMat);
      lampAmber.position.set(-2.9, 4.56, 0.21);
      const lampGreen = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), greenMat);
      lampGreen.position.set(-2.9, 4.16, 0.21);
      mast.add(upright, arm, housing, lampRed, lampAmber, lampGreen);
      scene.add(mast);
      trafficSignals.push({ x: ix, z: iz, redMat, amberMat, greenMat });
    });

    // Roadside Bus Shelters & Neon City Billboards
    [
      [7.2, 16, 0xf59e0b],
      [-7.2, -16, 0x38bdf8],
      [54, 14, 0x10b981],
    ].forEach(([bx, bz, accent]) => {
      const shelter = new THREE.Group();
      shelter.position.set(bx, 0.08, bz);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 4.2), poleMat);
      roof.position.y = 2.5;
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.45, 3.2),
        new THREE.MeshStandardMaterial({ color: accent, roughness: 0.55 }),
      );
      bench.position.y = 0.42;
      const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6), poleMat);
      post1.position.set(0.6, 1.25, -1.8);
      const post2 = post1.clone();
      post2.position.z = 1.8;
      shelter.add(roof, bench, post1, post2);
      scene.add(shelter);
    });

    // Black-and-White Striped Road Medians & Curved Streetlamps along Downtown Mid-Blocks (clear of intersections)
    const medianDarkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78 });
    const medianWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    const medianLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    const buildRoadMedian = (cx: number, cz: number, length: number, alongZ: boolean) => {
      const mGroup = new THREE.Group();
      mGroup.position.set(cx, 0.04, cz);
      if (!alongZ) mGroup.rotation.y = Math.PI / 2;
      const segs = Math.max(4, Math.floor(length / 1.1));
      const segLen = length / segs;
      for (let i = 0; i < segs; i++) {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.22, segLen),
          i % 2 === 0 ? medianDarkMat : medianWhiteMat,
        );
        curb.position.set(0, 0.11, -length / 2 + (i + 0.5) * segLen);
        curb.receiveShadow = true;
        mGroup.add(curb);
      }
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, length - 0.6), medianLeafMat);
      hedge.position.y = 0.42;
      mGroup.add(hedge);

      // Curved steel streetlamp pole at median center
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.4, 8), poleMat);
      pole.position.y = 2.7;
      const armL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.08), poleMat);
      armL.position.set(0, 5.35, 0);
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde047, emissiveIntensity: 1.4 });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.18), bulbMat);
      b1.position.set(-0.68, 5.28, 0);
      const b2 = b1.clone();
      b2.position.x = 0.68;
      mGroup.add(pole, armL, b1, b2);
      scene.add(mGroup);
    };
    buildRoadMedian(0, -17, 15, true);
    buildRoadMedian(0, 16, 13, true);
    buildRoadMedian(16, 0, 14, false);
    buildRoadMedian(-14, 0, 12, false);

    // Illuminated Metro Billboards
    [
      [8.5, -6, 0xec4899, 0],
      [-8.5, 22, 0x06b6d4, 0],
      [38, -28, 0xf59e0b, Math.PI / 2],
    ].forEach(([bx, bz, col, rot]) => {
      const board = new THREE.Group();
      board.position.set(bx, 0, bz);
      board.rotation.y = rot;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7, 8), poleMat);
      leg.position.y = 3.5;
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 2.8, 5.8),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.85, roughness: 0.25 }),
      );
      screen.position.y = 7.4;
      board.add(leg, screen);
      scene.add(board);
    });

    // 21. ROYAL BHARAT GRAND THEATER STAGE & AUDITORIUM at (-54, 54), facing East (+X)
    const theaterGroup = new THREE.Group();
    theaterGroup.position.set(-54, groundFn(-54, 54), 54);
    theaterGroup.rotation.y = Math.PI / 2;

    // Dark reflective auditorium floor
    const audFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 30),
      new THREE.MeshStandardMaterial({
        color: 0x111122,
        roughness: 0.25,
        metalness: 0.72,
        envMapIntensity: 1.1,
      }),
    );
    audFloor.rotation.x = -Math.PI / 2;
    audFloor.position.set(0, 0.05, 3);
    audFloor.receiveShadow = true;
    theaterGroup.add(audFloor);

    // Subtle illuminated purple aisle tiles
    const tileMat = new THREE.MeshStandardMaterial({
      color: 0x332244,
      emissive: 0x3b1d6a,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });
    for (let z = 6; z <= 16; z += 4) {
      [-4.2, 4.2].forEach((x) => {
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.4), tileMat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(x, 0.065, z);
        theaterGroup.add(tile);
      });
    }

    // Main elevated circular stage (polished wood)
    const stageMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(10.5, 10.5, 0.42, 48),
      new THREE.MeshStandardMaterial({
        color: 0x221a15,
        roughness: 0.28,
        metalness: 0.24,
        emissive: 0x110800,
        emissiveIntensity: 0.14,
      }),
    );
    stageMesh.position.set(0, 0.24, 0);
    stageMesh.receiveShadow = true;
    theaterGroup.add(stageMesh);

    const goldStageMat = new THREE.MeshStandardMaterial({
      color: 0xccaa55,
      roughness: 0.24,
      metalness: 0.9,
    });
    const stageRim = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.16, 20, 80), goldStageMat);
    stageRim.rotation.x = Math.PI / 2;
    stageRim.position.y = 0.44;
    theaterGroup.add(stageRim);

    const innerStageCircle = new THREE.Mesh(
      new THREE.CylinderGeometry(8.8, 8.8, 0.06, 48),
      new THREE.MeshStandardMaterial({ color: 0x2a1f1a, roughness: 0.35, metalness: 0.3 }),
    );
    innerStageCircle.position.y = 0.46;
    innerStageCircle.receiveShadow = true;
    theaterGroup.add(innerStageCircle);

    // Central pedestal
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x8a6e4b,
      roughness: 0.4,
      metalness: 0.5,
    });
    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.6, 0.8, 8), pedestalMat);
    pedBase.position.set(0, 0.85, 0);
    pedBase.castShadow = true;
    const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.3, 8), pedestalMat);
    pedTop.position.set(0, 1.4, 0);
    theaterGroup.add(pedBase, pedTop);

    // Hero floating golden orb + 2 flanking azure orbs
    const mainOrb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 2),
      new THREE.MeshStandardMaterial({
        color: 0xffaa33,
        emissive: 0xff5500,
        emissiveIntensity: 1.65,
        roughness: 0.18,
        metalness: 0.72,
      }),
    );
    mainOrb.position.set(0, 2.75, 0);
    mainOrb.castShadow = true;
    theaterGroup.add(mainOrb);

    const sideOrbMat = new THREE.MeshStandardMaterial({
      color: 0x33aaff,
      emissive: 0x0055ff,
      emissiveIntensity: 1.45,
      roughness: 0.15,
      metalness: 0.65,
    });
    const sideOrbs: THREE.Mesh[] = [];
    [-3.4, 3.4].forEach((ox) => {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 20), sideOrbMat);
      orb.position.set(ox, 1.9, -1.6);
      theaterGroup.add(orb);
      sideOrbs.push(orb);
    });

    // Velvet curtains (back curved + angled sides)
    const curtainMat = new THREE.MeshStandardMaterial({
      color: 0x441144,
      roughness: 0.72,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const backCurtain = new THREE.Mesh(
      new THREE.CylinderGeometry(11.8, 11.8, 14, 36, 1, true, Math.PI * 0.65, Math.PI * 0.7),
      curtainMat,
    );
    backCurtain.position.set(0, 7.1, 0);
    theaterGroup.add(backCurtain);

    [-11.2, 11.2].forEach((cx, idx) => {
      const sideCurtain = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 14), curtainMat);
      sideCurtain.position.set(cx, 7.1, -3.5);
      sideCurtain.rotation.y = idx === 0 ? 0.3 : -0.3;
      theaterGroup.add(sideCurtain);
    });

    // Golden proscenium pillars + top arch + glowing finial spheres
    const ornamentMat = new THREE.MeshStandardMaterial({
      color: 0xffcc66,
      emissive: 0xffaa22,
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.85,
    });
    [-12.2, 12.2].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 15.2, 16), goldStageMat);
      pillar.position.set(px, 7.6, -4.5);
      pillar.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 16), ornamentMat);
      cap.position.set(px, 15.5, -4.5);
      theaterGroup.add(pillar, cap);
    });

    const arch = new THREE.Mesh(new THREE.TorusGeometry(12.2, 0.38, 14, 56, Math.PI), goldStageMat);
    arch.position.set(0, 14.5, -4.5);
    theaterGroup.add(arch);

    // Dark theater dome + twinkling starfield
    const domeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(15.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
      new THREE.MeshStandardMaterial({ color: 0x060612, roughness: 0.9, side: THREE.BackSide }),
    );
    domeMesh.position.set(0, 6.2, -1);
    theaterGroup.add(domeMesh);

    const starCount = 1200;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 10 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = 8.5 + r * Math.cos(phi) * 0.72;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const theaterStars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xffeedd,
        size: 0.18,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      }),
    );
    theaterGroup.add(theaterStars);

    // Theatrical SpotLights & PointLights
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, 2.2, 0);
    theaterGroup.add(spotTarget);

    const centerSpot = new THREE.SpotLight(0xffeedd, 4.2, 42, Math.PI / 4.5, 0.6, 1.1);
    centerSpot.position.set(0, 16, 10);
    centerSpot.target = spotTarget;

    const leftSpot = new THREE.SpotLight(0x4466ff, 3.2, 38, Math.PI / 5, 0.7, 1.1);
    leftSpot.position.set(-10, 13, 8);
    leftSpot.target = spotTarget;

    const rightSpot = new THREE.SpotLight(0xffaa44, 3.2, 38, Math.PI / 5, 0.7, 1.1);
    rightSpot.position.set(10, 13, 8);
    rightSpot.target = spotTarget;

    const rimLightLeft = new THREE.PointLight(0x3366cc, 2.2, 26);
    rimLightLeft.position.set(-8, 6, -8);
    const rimLightRight = new THREE.PointLight(0xcc6633, 2.2, 26);
    rimLightRight.position.set(8, 6, -8);

    theaterGroup.add(centerSpot, leftSpot, rightSpot, rimLightLeft, rimLightRight);
    scene.add(theaterGroup);

    // Colliders only on back curtain arc & pillars so player can walk onto stage freely
    addBoxCollider(-65.5, 54, 3.2, 21);
    addBoxCollider(-58.5, 41.8, 2.6, 2.6);
    addBoxCollider(-58.5, 66.2, 2.6, 2.6);

    const theaterRig: TheaterRig = {
      group: theaterGroup,
      mainOrb,
      sideOrbs,
      stars: theaterStars,
      spotLights: [centerSpot, leftSpot, rightSpot],
      pointLights: [rimLightLeft, rimLightRight],
      stageCenter: new THREE.Vector3(-54, groundFn(-54, 54), 54),
    };

    // 22. NEON CITY BOULEVARD at (-112, -55) — Illuminated Urban Boulevard
    const cityGroup = new THREE.Group();
    cityGroup.position.set(-112, groundFn(-112, -55), -55);
    const cityLights: THREE.PointLight[] = [];

    // Main dark asphalt boulevard (88m E-W, 14m wide) + connecting spur to z=-72 link road
    const boulevardMat = new THREE.MeshStandardMaterial({
      color: 0x222226,
      roughness: 0.78,
      metalness: 0.12,
      emissive: 0x111122,
      emissiveIntensity: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const boulevardRoad = new THREE.Mesh(new THREE.PlaneGeometry(88, 14), boulevardMat);
    boulevardRoad.rotation.x = -Math.PI / 2;
    boulevardRoad.position.set(0, 0.04, 0);
    boulevardRoad.receiveShadow = true;
    cityGroup.add(boulevardRoad);

    const spurRoad = new THREE.Mesh(new THREE.PlaneGeometry(10, 14), boulevardMat);
    spurRoad.rotation.x = -Math.PI / 2;
    spurRoad.position.set(42, 0.038, -11);
    spurRoad.receiveShadow = true;
    cityGroup.add(spurRoad);

    // North & South Sidewalks
    const citySidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x44444c,
      roughness: 0.9,
      metalness: 0.1,
    });
    [-9.5, 9.5].forEach((sz) => {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(88, 5), citySidewalkMat);
      sw.rotation.x = -Math.PI / 2;
      sw.position.set(0, 0.05, sz);
      sw.receiveShadow = true;
      cityGroup.add(sw);
    });

    // White dashed lane lines + pedestrian crosswalk stripes
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x8888aa,
      emissiveIntensity: 0.55,
    });
    for (let x = -40; x <= 38; x += 8) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(3, 0.03, 0.3), dashMat);
      dash.position.set(x, 0.055, 0);
      cityGroup.add(dash);
    }
    for (let i = -3; i <= 3; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 0.45), dashMat);
      stripe.position.set(30, 0.055, i * 1.9);
      cityGroup.add(stripe);
    }

    // Warm yellow street lights along both sidewalks + colorful neon accent lights
    const cityPoleMat = new THREE.MeshStandardMaterial({
      color: 0x333338,
      roughness: 0.65,
      metalness: 0.65,
    });
    const cityLampMat = new THREE.MeshStandardMaterial({
      color: 0xffdd88,
      emissive: 0xffaa00,
      emissiveIntensity: 1.7,
    });
    for (let lx = -36; lx <= 36; lx += 18) {
      [-7.5, 7.5].forEach((lz) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 6, 6), cityPoleMat);
        pole.position.set(lx, 3, lz);
        pole.castShadow = true;
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), cityLampMat);
        lamp.position.set(lx, 6, lz);
        cityGroup.add(pole, lamp);
      });
      const streetPt = new THREE.PointLight(0xffaa55, 1.0, 24);
      streetPt.position.set(lx, 6, 0);
      cityGroup.add(streetPt);
      cityLights.push(streetPt);
    }

    const neonPalette = [0x4466ff, 0xff4466, 0x44ffaa, 0xaa44ff];
    neonPalette.forEach((col, i) => {
      const nLight = new THREE.PointLight(col, 0.9, 22);
      nLight.position.set(-28 + i * 18, 8, i % 2 === 0 ? -12 : 12);
      cityGroup.add(nLight);
      cityLights.push(nLight);
    });

    // Procedural Lit-Window Buildings & Tall End-of-Boulevard Landmark Skyscrapers
    const cityPalette = [
      { color: 0x2a2a3a, emissive: 0x1a1a3a },
      { color: 0x3a2a2a, emissive: 0x3a1a1a },
      { color: 0x2a3a2a, emissive: 0x1a3a1a },
      { color: 0x3a3a2a, emissive: 0x3a3a1a },
      { color: 0x1a2a3a, emissive: 0x0a1a3a },
      { color: 0x3a1a2a, emissive: 0x3a0a1a },
    ];
    const windowMatrices: THREE.Matrix4[] = [];
    const _wDummy = new THREE.Object3D();

    const addNeonBuilding = (
      bx: number,
      bz: number,
      bw: number,
      bd: number,
      bh: number,
      col: number,
      emissive: number,
      withSpire = false,
    ) => {
      const bMat = new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.58,
        metalness: 0.32,
        emissive,
        emissiveIntensity: 0.22,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
      body.position.set(bx, bh / 2, bz);
      body.castShadow = true;
      body.receiveShadow = true;
      cityGroup.add(body);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.25, 0.24, bd + 0.25),
        new THREE.MeshStandardMaterial({ color: 0x555560, roughness: 0.75, metalness: 0.45 }),
      );
      roof.position.set(bx, bh + 0.12, bz);
      cityGroup.add(roof);

      if (withSpire) {
        const ant = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.12, 4.2, 6),
          new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.8 }),
        );
        ant.position.set(bx, bh + 2.2, bz);
        cityGroup.add(ant);
      }

      // Collect lit window pane transforms for single-draw InstancedMesh
      const rows = Math.max(2, Math.floor(bh / 1.8));
      const cols = Math.max(2, Math.floor(bw / 1.4));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (((r * 7 + c * 13 + Math.abs(Math.round(bx))) % 5) < 3) {
            const wx = bx + (c - (cols - 1) / 2) * 1.3;
            const wy = 1.1 + r * 1.75;
            // Front face toward boulevard (z=0)
            const faceZ = bz < 0 ? bz + bd / 2 + 0.06 : bz - bd / 2 - 0.06;
            _wDummy.position.set(wx, wy, faceZ);
            _wDummy.rotation.set(0, 0, 0);
            _wDummy.updateMatrix();
            windowMatrices.push(_wDummy.matrix.clone());
          }
        }
      }
      addBoxCollider(-112 + bx, -55 + bz, bw, bd);
    };

    for (let i = 0; i < 10; i++) {
      const bx = -32 + i * 7.2;
      const palN = cityPalette[i % cityPalette.length];
      const palS = cityPalette[(i + 2) % cityPalette.length];
      addNeonBuilding(bx, -15.5, 5.2, 5.2, 8 + ((i * 5) % 10), palN.color, palN.emissive, i % 3 === 0);
      addNeonBuilding(bx, 15.5, 5.2, 5.2, 9 + ((i * 7) % 11), palS.color, palS.emissive, i % 4 === 0);
    }

    // 3 Towering Skyline Landmark Towers at the west end of Neon Boulevard
    addNeonBuilding(-42, -12, 8, 8, 28, 0x2a2a3a, 0x1a1a4a, true);
    addNeonBuilding(-42, 12, 8, 8, 32, 0x2a2a3a, 0x1a1a4a, true);
    addNeonBuilding(-52, 0, 11, 11, 40, 0x1a1a2a, 0x0a0a32, true);

    if (windowMatrices.length > 0) {
      const winGeo = new THREE.BoxGeometry(0.55, 0.8, 0.08);
      const winMat = new THREE.MeshStandardMaterial({
        color: 0xffffaa,
        emissive: 0xffaa44,
        emissiveIntensity: 1.45,
        roughness: 0.25,
      });
      const winInst = new THREE.InstancedMesh(winGeo, winMat, windowMatrices.length);
      windowMatrices.forEach((m, idx) => winInst.setMatrixAt(idx, m));
      winInst.instanceMatrix.needsUpdate = true;
      cityGroup.add(winInst);
    }

    // Sidewalk trees + Glowing parked boulevard cruisers
    const bTreeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.9 });
    const bTreeLeafMat = new THREE.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 0.8 });
    for (let tx = -30; tx <= 30; tx += 15) {
      [-10.8, 10.8].forEach((tz) => {
        const tree = new THREE.Group();
        tree.position.set(tx, 0.05, tz);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 2, 6), bTreeTrunkMat);
        tr.position.y = 1;
        const lf = new THREE.Mesh(new THREE.SphereGeometry(1.05, 7, 7), bTreeLeafMat);
        lf.position.y = 2.6;
        tree.add(tr, lf);
        cityGroup.add(tree);
      });
    }

    // Static glowing parked boulevard cars
    const parkedCars: [number, number, number][] = [
      [-22, -4.4, 0xaa2222],
      [-6, 4.4, 0x2244cc],
      [12, -4.4, 0x22aa55],
      [26, 4.4, 0xaa33aa],
    ];
    parkedCars.forEach(([cx, cz, ccol]) => {
      const car = new THREE.Group();
      car.position.set(cx, 0.06, cz);
      car.rotation.y = cz < 0 ? Math.PI / 2 : -Math.PI / 2;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.6, 4),
        new THREE.MeshStandardMaterial({ color: ccol, roughness: 0.28, metalness: 0.72 }),
      );
      body.position.y = 0.5;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.5, 2),
        new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.2, metalness: 0.8 }),
      );
      cabin.position.set(0, 1.05, -0.2);
      const hlMat = new THREE.MeshStandardMaterial({
        color: 0xffffaa,
        emissive: 0xffff44,
        emissiveIntensity: 2.0,
      });
      const tlMat = new THREE.MeshStandardMaterial({
        color: 0xff3333,
        emissive: 0xff0000,
        emissiveIntensity: 1.6,
      });
      [-0.6, 0.6].forEach((ox) => {
        const hl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), hlMat);
        hl.position.set(ox, 0.5, 2.04);
        const tl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), tlMat);
        tl.position.set(ox, 0.5, -2.04);
        car.add(hl, tl);
      });
      car.add(body, cabin);
      cityGroup.add(car);
    });

    scene.add(cityGroup);

    // 23. BIG CITY EXPANSION DISTRICTS:
    // 23A. BKC CYBER CITY SKYLINE (x: -240..70, z: -185..-285)
    {
      const cyberBlocks: [number, number, number, number][] = [
        [-32, -218, 44, 52],
        [26, -218, 36, 52],
        [-122, -218, 86, 52],
        [-216, -218, 46, 52],
        [-32, -280, 44, 34],
        [26, -280, 36, 34],
        [-122, -280, 86, 34],
      ];
      cyberBlocks.forEach(([bx, bz, bw, bd]) => {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.16, bd), sidewalkMat);
        pad.position.set(bx, 0.02, bz);
        pad.receiveShadow = true;
        scene.add(pad);
      });

      const cyberTowers: [number, number, number, number, number, number, boolean][] = [
        [24, -218, 22, 56, 20, 0x38bdf8, true],   // BKC Stock Exchange Tower (Heist Flagship)
        [-26, -212, 16, 44, 16, 0x94a3b8, true],  // Horizon FinTech Tower
        [-42, -230, 14, 34, 14, 0xbae6fd, false],
        [24, -278, 18, 48, 16, 0x67e8f9, true],
        [-28, -278, 16, 38, 16, 0xcbd5e1, false],
        [-138, -212, 18, 42, 16, 0x7dd3fc, true],
        [-138, -232, 14, 28, 14, 0xfde68a, false],
        [-114, -278, 18, 36, 16, 0xe2e8f0, false],
        [-144, -278, 16, 46, 16, 0xa5b4fc, true],
        [-216, -212, 16, 32, 16, 0x93c5fd, false],
        [-216, -234, 14, 24, 14, 0xfecdd3, false],
        [-216, -278, 16, 30, 16, 0xbae6fd, false],
      ];
      cyberTowers.forEach(([tx, tz, tw, th, td, col, spire]) => {
        const b = buildSkyscraper(tw, th, td, tex.facade, col, spire);
        b.position.set(tx, groundFn(tx, tz), tz);
        scene.add(b);
        addBoxCollider(tx, tz, tw, td);
      });

      // Cyber Central Plaza Monument at (-92, -218)
      const plazaGroup = new THREE.Group();
      plazaGroup.position.set(-92, groundFn(-92, -218), -218);
      const plazaFloor = new THREE.Mesh(
        new THREE.CylinderGeometry(14, 14.5, 0.28, 28),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.35 }),
      );
      plazaFloor.position.y = 0.14;
      plazaFloor.receiveShadow = true;
      const ringGlow = new THREE.Mesh(
        new THREE.TorusGeometry(9.5, 0.22, 10, 48),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.5 }),
      );
      ringGlow.rotation.x = Math.PI / 2;
      ringGlow.position.y = 0.35;
      const obelisk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 2.2, 16, 4),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 }),
      );
      obelisk.position.y = 8.2;
      obelisk.castShadow = true;
      const crownOrb = new THREE.Mesh(
        new THREE.SphereGeometry(1.1, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.0 }),
      );
      crownOrb.position.y = 17.2;
      plazaGroup.add(plazaFloor, ringGlow, obelisk, crownOrb);
      scene.add(plazaGroup);
      addBoxCollider(-92, -218, 4.4, 4.4);
    }

    // 23B. WEST END & BOLLYWOOD FILM CITY (x: -245..-190, z: -155..65)
    {
      const filmStudio = new THREE.Group();
      filmStudio.position.set(-216, groundFn(-216, 8), 8);
      const stageMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.55, metalness: 0.35 });
      const goldTrim = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.9 });
      const neonArch = new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0xa855f7, emissiveIntensity: 1.4 });

      const mainStage = new THREE.Mesh(new THREE.BoxGeometry(24, 11, 18), stageMat);
      mainStage.position.set(0, 5.5, -6);
      mainStage.castShadow = true;
      mainStage.receiveShadow = true;
      const vaultRoof = new THREE.Mesh(
        new THREE.CylinderGeometry(9, 9, 24, 16, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.45, metalness: 0.45 }),
      );
      vaultRoof.rotation.z = Math.PI / 2;
      vaultRoof.position.set(0, 11, -6);
      const marquee = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 0.5), neonArch);
      marquee.position.set(0, 8.2, 3.2);

      // Iconic Film City Entrance Star Gate facing East (+X toward Boulevard)
      const gateL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.5, 1.4), goldTrim);
      gateL.position.set(16, 3.75, 4);
      const gateR = gateL.clone();
      gateR.position.set(16, 3.75, -4);
      const gateTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 10.5), neonArch);
      gateTop.position.set(16, 7.8, 0);
      filmStudio.add(mainStage, vaultRoof, marquee, gateL, gateR, gateTop);
      scene.add(filmStudio);
      addBoxCollider(-216, 2, 24, 18);

      const westTowers: [number, number, number, number, number, number, boolean][] = [
        [-216, -98, 16, 28, 14, 0xc084fc, true],
        [-216, -52, 16, 24, 14, 0xfde68a, false],
        [-216, -158, 16, 26, 14, 0x7dd3fc, false],
        [-216, 54, 16, 22, 14, 0xfecdd3, false],
        [-280, -18, 16, 26, 16, 0x94a3b8, true],
        [-280, -98, 18, 32, 16, 0xa5b4fc, false],
        [-280, 48, 16, 20, 16, 0xfed7aa, false],
      ];
      westTowers.forEach(([tx, tz, tw, th, td, col, spire]) => {
        const b = buildSkyscraper(tw, th, td, tex.facadeWarm, col, spire);
        b.position.set(tx, groundFn(tx, tz), tz);
        scene.add(b);
        addBoxCollider(tx, tz, tw, td);
      });
    }

    // 23C. LOWER PAREL TECH HUB & WORLI HARBOR DOCKS (x: -240..-68, z: 105..215)
    {
      const techTowers: [number, number, number, number, number, number, boolean][] = [
        [-126, 156, 18, 34, 16, 0x38bdf8, true],
        [-98, 156, 14, 24, 14, 0xfdba74, false],
        [-216, 156, 16, 28, 16, 0x94a3b8, true],
        [-118, 108, 16, 22, 12, 0xe2e8f0, false],
        [-216, 108, 16, 20, 12, 0xbae6fd, false],
      ];
      techTowers.forEach(([tx, tz, tw, th, td, col, spire]) => {
        const b = buildSkyscraper(tw, th, td, tex.facade, col, spire);
        b.position.set(tx, groundFn(tx, tz), tz);
        scene.add(b);
        addBoxCollider(tx, tz, tw, td);
      });

      // Worli Container Port Pier, Shipping Containers & Gantry Cranes at (-130, 204)
      const harborGroup = new THREE.Group();
      harborGroup.position.set(-130, 0, 204);
      const dockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
      const craneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.55 });
      const dockDeck = new THREE.Mesh(new THREE.BoxGeometry(92, 1.4, 24), dockMat);
      dockDeck.position.set(0, 0.35, 4);
      dockDeck.receiveShadow = true;
      harborGroup.add(dockDeck);

      const containerPalette = [0xdc2626, 0x0284c7, 0x16a34a, 0xd97706, 0x4f46e5];
      for (let c = 0; c < 10; c++) {
        const cx = -34 + (c % 5) * 16;
        const cz = c < 5 ? -1 : 7;
        const box1 = new THREE.Mesh(
          new THREE.BoxGeometry(8.5, 2.8, 3.4),
          new THREE.MeshStandardMaterial({ color: containerPalette[c % containerPalette.length], roughness: 0.6 }),
        );
        box1.position.set(cx, 2.4, cz);
        box1.castShadow = true;
        harborGroup.add(box1);
        if (c % 2 === 0) {
          const box2 = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 2.8, 3.4),
            new THREE.MeshStandardMaterial({ color: containerPalette[(c + 2) % containerPalette.length], roughness: 0.6 }),
          );
          box2.position.set(cx, 5.2, cz);
          box2.castShadow = true;
          harborGroup.add(box2);
        }
        addBoxCollider(-130 + cx, 204 + cz, 8.5, 3.4);
      }

      // Twin Port Gantry Cranes
      [-22, 22].forEach((gx) => {
        const legL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 18, 1.1), craneMat);
        legL.position.set(gx - 3, 9, 8);
        const legR = legL.clone();
        legR.position.set(gx + 3, 9, 8);
        const boom = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 28), craneMat);
        boom.position.set(gx, 18, 12);
        harborGroup.add(legL, legR, boom);
      });
      scene.add(harborGroup);
    }

    // 23D. RUGVED CITY TOWER at (-38, -98) — Monumental Skyscraper + Huge "RUGVED CITY" TV + Showcase Poster
    {
      const towerRoot = new THREE.Group();
      towerRoot.position.set(-38, groundFn(-38, -98), -98);

      // Stone plaza apron connecting South to Link Road (z=-72)
      const plazaPad = new THREE.Mesh(
        new THREE.BoxGeometry(30, 0.16, 36),
        sidewalkMat,
      );
      plazaPad.position.set(0, 0.04, 10);
      plazaPad.receiveShadow = true;
      towerRoot.add(plazaPad);

      // Flagship Podium + Glass Megatower (62m)
      const podium = new THREE.Mesh(
        new THREE.BoxGeometry(20, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 }),
      );
      podium.position.y = 4;
      podium.castShadow = true;
      podium.receiveShadow = true;
      towerRoot.add(podium);

      const shaft = buildSkyscraper(15, 52, 13, tex.facade, 0x38bdf8, true);
      shaft.position.y = 8;
      towerRoot.add(shaft);

      // Gold architectural accent band around top of podium
      const goldBand = new THREE.Mesh(
        new THREE.BoxGeometry(20.6, 0.7, 16.6),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.55, metalness: 0.85, roughness: 0.25 }),
      );
      goldBand.position.y = 8.1;
      towerRoot.add(goldBand);

      // HUGE 3D LED TV SCREEN mounted on South Face (+Z) displaying "RUGVED CITY" in giant glowing letters
      const tvCanvas = document.createElement('canvas');
      tvCanvas.width = 1024;
      tvCanvas.height = 512;
      const tvCtx = tvCanvas.getContext('2d');
      if (tvCtx) {
        const grad = tvCtx.createLinearGradient(0, 0, 1024, 512);
        grad.addColorStop(0, '#04091a');
        grad.addColorStop(0.5, '#0b1d3a');
        grad.addColorStop(1, '#120b29');
        tvCtx.fillStyle = grad;
        tvCtx.fillRect(0, 0, 1024, 512);

        // Neon frame & scanline accent
        tvCtx.strokeStyle = '#38bdf8';
        tvCtx.lineWidth = 18;
        tvCtx.strokeRect(18, 18, 988, 476);
        tvCtx.strokeStyle = '#facc15';
        tvCtx.lineWidth = 5;
        tvCtx.strokeRect(36, 36, 952, 440);

        tvCtx.textAlign = 'center';
        tvCtx.fillStyle = '#38bdf8';
        tvCtx.font = 'bold 34px sans-serif';
        tvCtx.fillText('WELCOME TO · BHARAT VICE FLAGSHIP', 512, 112);

        // Big glowing "RUGVED CITY" lettering
        tvCtx.shadowColor = '#f59e0b';
        tvCtx.shadowBlur = 28;
        tvCtx.fillStyle = '#facc15';
        tvCtx.font = '900 132px Impact, Arial Black, sans-serif';
        tvCtx.fillText('RUGVED CITY', 512, 276);

        tvCtx.shadowColor = '#22d3ee';
        tvCtx.shadowBlur = 16;
        tvCtx.fillStyle = '#e0f2fe';
        tvCtx.font = 'bold 42px sans-serif';
        tvCtx.fillText('BY RUGVED DESHPANDE · RUGVED & VINOD', 512, 372);

        tvCtx.shadowBlur = 0;
        tvCtx.fillStyle = '#10b981';
        tvCtx.font = 'bold 28px monospace';
        tvCtx.fillText('● LIVE 4K SKYLINE BROADCAST ●', 512, 438);
      }
      const tvTex = new THREE.CanvasTexture(tvCanvas);
      tvTex.colorSpace = THREE.SRGBColorSpace;

      const tvBezel = new THREE.Mesh(
        new THREE.BoxGeometry(16.8, 8.8, 0.7),
        new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.85, roughness: 0.25 }),
      );
      tvBezel.position.set(0, 22, 6.85);
      const tvScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(15.8, 7.9),
        new THREE.MeshBasicMaterial({ map: tvTex }),
      );
      tvScreen.position.set(0, 22, 7.25);
      towerRoot.add(tvBezel, tvScreen);

      // LARGE SHOWCASE POSTER BILLBOARD on the Plaza Entrance displaying Rugved's Photo + Title
      const posterCanvas = document.createElement('canvas');
      posterCanvas.width = 512;
      posterCanvas.height = 640;
      const pCtx = posterCanvas.getContext('2d');
      const posterTex = new THREE.CanvasTexture(posterCanvas);
      posterTex.colorSpace = THREE.SRGBColorSpace;

      const drawPoster = (img?: HTMLImageElement) => {
        if (!pCtx) return;
        const pGrad = pCtx.createLinearGradient(0, 0, 0, 640);
        pGrad.addColorStop(0, '#0f172a');
        pGrad.addColorStop(0.5, '#1e1b4b');
        pGrad.addColorStop(1, '#450a0a');
        pCtx.fillStyle = pGrad;
        pCtx.fillRect(0, 0, 512, 640);

        pCtx.strokeStyle = '#facc15';
        pCtx.lineWidth = 14;
        pCtx.strokeRect(12, 12, 488, 616);

        pCtx.textAlign = 'center';
        pCtx.fillStyle = '#facc15';
        pCtx.font = '900 54px Impact, Arial Black, sans-serif';
        pCtx.fillText('RUGVED CITY', 256, 76);

        // Center photo frame
        pCtx.fillStyle = '#020617';
        pCtx.fillRect(56, 98, 400, 412);
        if (img && img.naturalWidth > 0) {
          const aspect = img.naturalWidth / img.naturalHeight;
          let dw = 392;
          let dh = dw / aspect;
          if (dh < 404) {
            dh = 404;
            dw = dh * aspect;
          }
          pCtx.save();
          pCtx.beginPath();
          pCtx.rect(60, 102, 392, 404);
          pCtx.clip();
          pCtx.drawImage(img, 256 - dw / 2, 102, dw, dh);
          pCtx.restore();
        }
        pCtx.strokeStyle = '#38bdf8';
        pCtx.lineWidth = 6;
        pCtx.strokeRect(60, 102, 392, 404);

        pCtx.fillStyle = '#ffffff';
        pCtx.font = '900 34px Impact, Arial Black, sans-serif';
        pCtx.fillText('RUGVED DESHPANDE', 256, 558);
        pCtx.fillStyle = '#38bdf8';
        pCtx.font = 'bold 22px sans-serif';
        pCtx.fillText('BHARAT VICE · CREATOR SHOWCASE', 256, 598);
        posterTex.needsUpdate = true;
      };
      drawPoster();
      if (typeof Image !== 'undefined') {
        const photoImg = new Image();
        photoImg.crossOrigin = 'anonymous';
        photoImg.onload = () => drawPoster(photoImg);
        photoImg.src = '/assets/aistudio/IMG_20261121_192959_afe0d8f1.jpg';
      }

      const posterBoard = new THREE.Group();
      posterBoard.position.set(11.5, 0, 13);
      posterBoard.rotation.y = -0.25;
      const pLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 8), poleMat);
      pLegL.position.set(-2.1, 1.6, 0);
      const pLegR = pLegL.clone();
      pLegR.position.x = 2.1;
      const pFrame = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 7.0, 0.36),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 }),
      );
      pFrame.position.set(0, 6.2, 0);
      pFrame.castShadow = true;
      const pFaceF = new THREE.Mesh(
        new THREE.PlaneGeometry(5.1, 6.4),
        new THREE.MeshBasicMaterial({ map: posterTex }),
      );
      pFaceF.position.set(0, 6.2, 0.2);
      const pFaceB = pFaceF.clone();
      pFaceB.position.z = -0.2;
      pFaceB.rotation.y = Math.PI;
      posterBoard.add(pLegL, pLegR, pFrame, pFaceF, pFaceB);
      towerRoot.add(posterBoard);

      scene.add(towerRoot);
      addBoxCollider(-38, -98, 20, 16);
      addBoxCollider(-26.5, -85, 5.2, 1.4);
    }

    // 23E. RUGVED & VINOD GANG BASE at (18, 58) — Fortified Syndicate Compound + Gate Sign + Garage + HQ
    {
      const baseGroup = new THREE.Group();
      baseGroup.position.set(18, groundFn(18, 58), 58);

      // Courtyard concrete compound floor + driveway apron West toward x=0 main avenue
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.84, metalness: 0.12 });
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.2 });
      const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.65, metalness: 0.8, roughness: 0.25 });
      const neonEmeraldMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.35 });

      const courtyard = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 19), floorMat);
      courtyard.position.set(0, 0.04, 0);
      courtyard.receiveShadow = true;
      const driveway = new THREE.Mesh(new THREE.BoxGeometry(10, 0.12, 8), floorMat);
      driveway.position.set(-14, 0.03, 0);
      driveway.receiveShadow = true;
      baseGroup.add(courtyard, driveway);

      // Perimeter fortified walls (Open gate on West face at x = -11.5)
      const northWall = new THREE.Mesh(new THREE.BoxGeometry(23, 2.8, 0.9), wallMat);
      northWall.position.set(0, 1.4, -9.0);
      northWall.castShadow = true;
      const southWall = northWall.clone();
      southWall.position.z = 9.0;
      const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 18.8), wallMat);
      eastWall.position.set(11.4, 1.6, 0);
      eastWall.castShadow = true;

      // West gate piers + Overhead Neon "RUGVED & VINOD BASE" Gantry Sign
      const gatePillarN = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.4, 1.4), wallMat);
      gatePillarN.position.set(-11.2, 2.7, -5.2);
      gatePillarN.castShadow = true;
      const gatePillarS = gatePillarN.clone();
      gatePillarS.position.z = 5.2;

      const gantry = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 12.2), wallMat);
      gantry.position.set(-11.2, 5.8, 0);
      const gantryStrip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 12.4), neonEmeraldMat);
      gantryStrip.position.set(-11.2, 5.05, 0);

      const baseSignCanvas = document.createElement('canvas');
      baseSignCanvas.width = 1024;
      baseSignCanvas.height = 256;
      const bsCtx = baseSignCanvas.getContext('2d');
      if (bsCtx) {
        bsCtx.fillStyle = '#07111e';
        bsCtx.fillRect(0, 0, 1024, 256);
        bsCtx.strokeStyle = '#10b981';
        bsCtx.lineWidth = 14;
        bsCtx.strokeRect(12, 12, 1000, 232);
        bsCtx.textAlign = 'center';
        bsCtx.fillStyle = '#facc15';
        bsCtx.font = '900 84px Impact, Arial Black, sans-serif';
        bsCtx.fillText('RUGVED & VINOD', 512, 122);
        bsCtx.fillStyle = '#34d399';
        bsCtx.font = 'bold 54px sans-serif';
        bsCtx.fillText('SYNDICATE GANG BASE', 512, 206);
      }
      const baseSignTex = new THREE.CanvasTexture(baseSignCanvas);
      baseSignTex.colorSpace = THREE.SRGBColorSpace;
      const signFaceW = new THREE.Mesh(
        new THREE.PlaneGeometry(11.4, 2.2),
        new THREE.MeshBasicMaterial({ map: baseSignTex }),
      );
      signFaceW.position.set(-11.9, 6.2, 0);
      signFaceW.rotation.y = -Math.PI / 2;
      const signFaceE = signFaceW.clone();
      signFaceE.position.x = -10.5;
      signFaceE.rotation.y = Math.PI / 2;

      // Main Syndicate Command HQ Building on East side of compound
      const hqBody = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 6.8, 12.0),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.35 }),
      );
      hqBody.position.set(6.2, 3.4, 0);
      hqBody.castShadow = true;
      hqBody.receiveShadow = true;
      const hqRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.45, 12.5), goldTrimMat);
      hqRoofTrim.position.set(6.2, 6.9, 0);
      const hqDoors = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 3.2, 4.6),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7 }),
      );
      hqDoors.position.set(1.9, 1.6, 0);

      // Rooftop Helipad Emblem on HQ
      const heliRing = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.7, 24), neonEmeraldMat);
      heliRing.rotation.x = -Math.PI / 2;
      heliRing.position.set(6.2, 7.18, 0);

      // Tactical Garage / Armory Canopy Bay on South-Center
      const bayRoof = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 5.2), wallMat);
      bayRoof.position.set(-2.5, 3.4, 5.4);
      bayRoof.castShadow = true;
      [[-5.4, 3.2], [0.4, 3.2], [-5.4, 7.6], [0.4, 7.6]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 8), goldTrimMat);
        post.position.set(px, 1.7, pz);
        baseGroup.add(post);
      });

      baseGroup.add(
        northWall,
        southWall,
        eastWall,
        gatePillarN,
        gatePillarS,
        gantry,
        gantryStrip,
        signFaceW,
        signFaceE,
        hqBody,
        hqRoofTrim,
        hqDoors,
        heliRing,
        bayRoof,
      );
      scene.add(baseGroup);

      // Perimeter & HQ Colliders (West gate opening remains clear for driving right inside)
      addBoxCollider(18, 49.0, 23, 1.1);
      addBoxCollider(18, 67.0, 23, 1.1);
      addBoxCollider(29.4, 58, 1.1, 18.8);
      addBoxCollider(24.2, 58, 8.5, 12.0);
      addBoxCollider(6.8, 52.8, 1.4, 1.4);
      addBoxCollider(6.8, 63.2, 1.4, 1.4);
    }

    // 24. OVERARCHING NIGHT SKY: 2,800-Star Skyfield + Glowing Moon & Aura Halo
    const skyStarCount = 2800;
    const skyStarPos = new Float32Array(skyStarCount * 3);
    for (let i = 0; i < skyStarCount; i++) {
      skyStarPos[i * 3] = (Math.random() - 0.5) * 860;
      skyStarPos[i * 3 + 1] = 75 + Math.random() * 145;
      skyStarPos[i * 3 + 2] = (Math.random() - 0.5) * 860;
    }
    const skyStarsGeo = new THREE.BufferGeometry();
    skyStarsGeo.setAttribute('position', new THREE.BufferAttribute(skyStarPos, 3));
    const skyStarsMat = new THREE.PointsMaterial({
      color: 0xccddff,
      size: 0.95,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const skyStars = new THREE.Points(skyStarsGeo, skyStarsMat);
    scene.add(skyStars);

    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(9.5, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0xffffdd,
        emissive: 0xffffaa,
        emissiveIntensity: 1.35,
        roughness: 0.8,
        transparent: true,
        opacity: 0.0,
      }),
    );
    moon.position.set(-245, 140, -295);
    scene.add(moon);

    const moonGlow = new THREE.Mesh(
      new THREE.SphereGeometry(14.5, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0xaaccff,
        transparent: true,
        opacity: 0.0,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    moonGlow.position.copy(moon.position);
    scene.add(moonGlow);

    const celestialRig: CelestialRig = {
      stars: skyStars,
      starsMat: skyStarsMat,
      moon,
      moonGlow,
      cityCenter: new THREE.Vector3(-112, groundFn(-112, -55), -55),
      cityLights,
    };

    return {
      colliders,
      trainGroup,
      radarDish,
      barberPole,
      ferrisWheel,
      ambientAirliner,
      trafficSignals,
      theaterRig,
      celestialRig,
    };
  }
}

export function buildInstancedTrees(
  scene: THREE.Scene,
  groundFn: (x: number, z: number) => number,
): void {
  const positions: [number, number, number][] = [];
  for (let i = 0; i < 220; i++) {
    const angle = (i / 220) * Math.PI * 2;
    let x = 0;
    let z = 0;
    if (i < 34) {
      // Juhu Beach coastal palms
      x = 84 + Math.sin(i * 1.7) * 5;
      z = -95 + i * 5.6;
    } else if (i < 80) {
      // Cyber City & Film City avenue trees
      const idx = i - 34;
      x = idx % 2 === 0 ? -156 + Math.sin(idx) * 18 : -16 + Math.cos(idx) * 34;
      z = -245 + (idx % 12) * 14;
    } else if (i < 170) {
      // Sahyadri hills & outer suburban perimeter ring
      const r = 275 + (i % 7) * 22;
      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
    } else {
      // Mafia Island lush palms
      const ia = ((i - 170) / 50) * Math.PI * 2;
      const ir = 20 + (i % 4) * 7.5;
      x = 165 + Math.cos(ia) * ir;
      z = 162 + Math.sin(ia) * ir;
    }
    const y = groundFn(x, z);
    if (y > -0.1) {
      positions.push([x, y, z]);
    }
  }

  if (positions.length === 0) return;

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 4.8, 7);
  trunkGeo.translate(0, 2.4, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });

  const crownGeo = new THREE.ConeGeometry(2.3, 2.2, 7);
  crownGeo.translate(0, 5.2, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.78 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, positions.length);
  trunks.castShadow = true;
  crowns.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  positions.forEach(([x, y, z], idx) => {
    const scale = 0.85 + ((idx * 37) % 30) / 100;
    dummy.position.set(x, y, z);
    dummy.rotation.y = idx * 1.1;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    crowns.setMatrixAt(idx, dummy.matrix);
    color.setHSL(0.32 + ((idx % 7) - 3) * 0.015, 0.55, 0.32 + (idx % 4) * 0.03);
    crowns.setColorAt(idx, color);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  scene.add(trunks, crowns);
}

/**
 * Adds lush urban plants, potted palms, flowering planters & trimmed hedges along city sidewalks and plazas.
 */
export function buildCityPlants(
  scene: THREE.Scene,
  groundFn: (x: number, z: number) => number,
): void {
  const potMat = new THREE.MeshStandardMaterial({ color: 0x9a4b26, roughness: 0.82 });
  const concretePlanterMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const foliageDarkMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.76 });
  const foliageBrightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.9 });
  const flowerColors = [0xf43f5e, 0xf59e0b, 0xec4899, 0xfacc15];
  const flowerMats = flowerColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }),
  );

  const addFlowerPlanter = (x: number, z: number, colorIdx: number) => {
    const g = new THREE.Group();
    const y = groundFn(x, z);
    if (y < -0.1) return;
    g.position.set(x, y, z);

    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.95), concretePlanterMat);
    box.position.y = 0.275;
    box.castShadow = true;
    box.receiveShadow = true;

    const bushA = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 7), foliageDarkMat);
    bushA.position.set(-0.34, 0.72, 0);
    const bushB = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 7), foliageBrightMat);
    bushB.position.set(0.18, 0.78, 0.04);
    const fMat = flowerMats[colorIdx % flowerMats.length];
    const bloom1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), fMat);
    bloom1.position.set(-0.28, 1.08, 0.14);
    const bloom2 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), fMat);
    bloom2.position.set(0.24, 1.15, -0.06);
    const bloom3 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), fMat);
    bloom3.position.set(0.02, 1.05, 0.24);

    g.add(box, bushA, bushB, bloom1, bloom2, bloom3);
    scene.add(g);
  };

  const addPottedPalm = (x: number, z: number) => {
    const g = new THREE.Group();
    const y = groundFn(x, z);
    if (y < -0.1) return;
    g.position.set(x, y, z);

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.65, 10), potMat);
    pot.position.y = 0.325;
    pot.castShadow = true;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.85, 7), stemMat);
    stem.position.y = 1.45;
    stem.castShadow = true;

    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 5), foliageBrightMat);
      frond.position.set(Math.cos(ang) * 0.45, 2.38, Math.sin(ang) * 0.45);
      frond.rotation.z = -Math.cos(ang) * 0.85;
      frond.rotation.x = Math.sin(ang) * 0.85;
      g.add(frond);
    }

    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.35, 7, 7), foliageDarkMat);
    crown.position.y = 2.45;

    g.add(pot, stem, crown);
    scene.add(g);
  };

  // Downtown Main Avenue sidewalk flower planters & potted palms
  for (let z = -60; z <= 60; z += 15) {
    if (Math.abs(z) < 6 || Math.abs(z - 32) < 6 || Math.abs(z + 34) < 6) continue;
    addFlowerPlanter(-6.3, z, Math.abs(z));
    addFlowerPlanter(6.3, z + 4, Math.abs(z) + 1);
    if (z % 30 === 0) {
      addPottedPalm(-7.0, z - 4);
      addPottedPalm(7.0, z - 3);
    }
  }

  // E-W Street sidewalk plants
  for (let x = -56; x <= 56; x += 18) {
    if (Math.abs(x) < 8 || Math.abs(x - 32) < 7 || Math.abs(x + 28) < 7) continue;
    addFlowerPlanter(x, 6.2, Math.abs(x));
    addPottedPalm(x + 3, -6.4);
    addFlowerPlanter(x, 26.2, Math.abs(x) + 2);
  }

  // Rugved City Tower Plaza Greenery (-38, -84..-78)
  [-48, -42, -32, -24].forEach((px, i) => {
    addPottedPalm(px, -78.5);
    addFlowerPlanter(px + 2.5, -80.5, i);
  });

  // Rugved & Vinod Gang Base Courtyard Plants
  addPottedPalm(8.2, 52.0);
  addPottedPalm(8.2, 64.0);
  addFlowerPlanter(14.5, 51.0, 0);
  addFlowerPlanter(19.5, 51.0, 3);
  addFlowerPlanter(16.0, 65.2, 1);

  // Reserve Bank, Diamond Museum, Grand Bazaar, Rugved's Penthouse & Vinod's Villa
  const plazaSpots: [number, number][] = [
    [6, -15], [22, -15],
    [-25, -12], [-42, -12],
    [20, 12], [35, 12],
    [-18, 45], [-6, 45],
    [54, 54], [69, 54],
    [-40, 44], [-40, 64],
  ];
  plazaSpots.forEach(([x, z], idx) => {
    if (idx % 2 === 0) addPottedPalm(x, z);
    else addFlowerPlanter(x, z, idx);
  });

  // Cyber City Central Plaza (-92, -218) & Film City Entrance (-200, 8)
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    addFlowerPlanter(-92 + Math.cos(ang) * 12.2, -218 + Math.sin(ang) * 12.2, a);
    if (a % 2 === 0) {
      addPottedPalm(-92 + Math.cos(ang + 0.35) * 13.4, -218 + Math.sin(ang + 0.35) * 13.4);
    }
  }
  addPottedPalm(-196, 2);
  addPottedPalm(-196, 14);
  addFlowerPlanter(-196, -2, 2);
  addFlowerPlanter(-196, 18, 0);
}

/**
 * Composite 4–9 part procedural 3D building driven by BuildingDef footprint, maxHealth, and buildTime.
 */
export function buildConstructedBuildingModel(
  def: BuildingDef,
  shadowTex?: THREE.Texture,
): THREE.Group {
  const root = new THREE.Group();
  const w = Math.max(2.6, def.footprint.w);
  const d = Math.max(2.6, def.footprint.h);
  const accent = def.accentColor ?? 0xf59e0b;

  if (shadowTex) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.28, d * 1.28),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.03;
    root.add(sh);
  }

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.12 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.18 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.35,
    roughness: 0.45,
    metalness: 0.3,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 });

  // Grounded concrete foundation slab matching footprint w x h
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), concreteMat);
  slab.position.y = 0.14;
  slab.receiveShadow = true;
  slab.castShadow = true;
  root.add(slab);

  // Rising architectural superstructure
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.28;
  root.add(bodyGroup);

  if (def.id === 'chai_tapri_front') {
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 2.5, d * 0.72), wallMat);
    kiosk.position.y = 1.25;
    kiosk.castShadow = true;
    bodyGroup.add(kiosk);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.24, 0.65), metalMat);
    counter.position.set(0, 1.05, d * 0.38);
    bodyGroup.add(counter);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.14, d * 0.92), accentMat);
    awning.position.set(0, 2.62, 0.2);
    awning.rotation.x = 0.12;
    awning.castShadow = true;
    bodyGroup.add(awning);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), accentMat);
    lantern.position.set(0, 3.0, d * 0.35);
    bodyGroup.add(lantern);
  } else if (def.id === 'watchtower_turret') {
    const legOffsets: [number, number][] = [
      [-w * 0.35, -d * 0.35],
      [w * 0.35, -d * 0.35],
      [-w * 0.35, d * 0.35],
      [w * 0.35, d * 0.35],
    ];
    for (const [lx, lz] of legOffsets) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.4, 8), metalMat);
      pillar.position.set(lx, 2.2, lz);
      pillar.castShadow = true;
      bodyGroup.add(pillar);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.35, d * 0.92), concreteMat);
    deck.position.y = 4.4;
    deck.castShadow = true;
    bodyGroup.add(deck);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.85, d * 0.86), wallMat);
    parapet.position.y = 4.95;
    bodyGroup.add(parapet);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.68, 1.25, 4), accentMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 6.35;
    roof.castShadow = true;
    bodyGroup.add(roof);
  } else if (def.id === 'helipad_pad') {
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.5, 0.42, 8), concreteMat);
    deck.position.y = 0.21;
    deck.receiveShadow = true;
    bodyGroup.add(deck);

    const ring = new THREE.Mesh(new THREE.RingGeometry(w * 0.3, w * 0.35, 24), accentMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.44;
    bodyGroup.add(ring);

    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, w * 0.36), accentMat);
    hLeft.position.set(-w * 0.11, 0.44, 0);
    const hRight = hLeft.clone();
    hRight.position.x = w * 0.11;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.22, 0.05, 0.45), accentMat);
    hBar.position.set(0, 0.44, 0);
    bodyGroup.add(hLeft, hRight, hBar);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8), accentMat);
      beacon.position.set(Math.cos(a) * w * 0.43, 0.48, Math.sin(a) * w * 0.43);
      bodyGroup.add(beacon);
    }
  } else if (def.id === 'smuggler_warehouse') {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 4.2, d * 0.88), wallMat);
    hall.position.y = 2.1;
    hall.castShadow = true;
    hall.receiveShadow = true;
    bodyGroup.add(hall);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.35, d * 0.92), metalMat);
    roof.position.y = 4.35;
    roof.castShadow = true;
    bodyGroup.add(roof);

    const shutter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 2.7, 0.16), metalMat);
    shutter.position.set(0, 1.35, d * 0.44 + 0.05);
    bodyGroup.add(shutter);

    const neonBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.24, 0.18), accentMat);
    neonBar.position.set(0, 3.6, d * 0.44 + 0.08);
    bodyGroup.add(neonBar);
  } else {
    // Safehouse Bunker / Default Structure
    const bunker = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 3.2, d * 0.86), concreteMat);
    bunker.position.y = 1.6;
    bunker.castShadow = true;
    bunker.receiveShadow = true;
    bodyGroup.add(bunker);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 1.3, d * 0.62), wallMat);
    upper.position.y = 3.85;
    upper.castShadow = true;
    bodyGroup.add(upper);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.1, 0.16), metalMat);
    door.position.set(0, 1.05, d * 0.43 + 0.05);
    bodyGroup.add(door);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.2, d * 0.88), accentMat);
    trim.position.y = 3.22;
    bodyGroup.add(trim);
  }

  // Yellow construction scaffolding poles visible while buildProgress < 1
  const scaffoldGroup = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, metalness: 0.45 });
  const corners: [number, number][] = [
    [-w * 0.47, -d * 0.47],
    [w * 0.47, -d * 0.47],
    [-w * 0.47, d * 0.47],
    [w * 0.47, d * 0.47],
  ];
  for (const [cx, cz] of corners) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 6), poleMat);
    pole.position.set(cx, 1.8, cz);
    scaffoldGroup.add(pole);
  }
  const railFront = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.1, 0.1), poleMat);
  railFront.position.set(0, 2.4, d * 0.47);
  const railBack = railFront.clone();
  railBack.position.z = -d * 0.47;
  scaffoldGroup.add(railFront, railBack);
  root.add(scaffoldGroup);

  root.userData = {
    bodyGroup,
    scaffoldGroup,
  };

  return root;
}

