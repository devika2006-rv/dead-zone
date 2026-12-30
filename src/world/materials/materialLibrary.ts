import * as THREE from 'three';
import {
  createAsphaltTexture,
  createBrickTexture,
  createBrokenGlassTexture,
  createExteriorPlasterTexture,
  createGroundTexture,
  createHospitalTileTexture,
  createInteriorWallTexture,
  createRustedMetalTexture,
  createSignTexture,
} from './textures';

/**
 * Shared cached PBR material library for the entire DEAD ZONE world.
 * Call `dispose()` on unmount to release GPU textures cleanly.
 */
export interface MaterialLibrary {
  extWhite: THREE.MeshStandardMaterial;
  extCream: THREE.MeshStandardMaterial;
  extConcrete: THREE.MeshStandardMaterial;
  extDarkConcrete: THREE.MeshStandardMaterial;
  extBrick: THREE.MeshStandardMaterial;
  compoundWall: THREE.MeshStandardMaterial;
  roofSurface: THREE.MeshStandardMaterial;
  intWallClean: THREE.MeshStandardMaterial;
  intWallMid: THREE.MeshStandardMaterial;
  intWallDirty: THREE.MeshStandardMaterial;
  intCeiling: THREE.MeshStandardMaterial;
  floorHospitalTile: THREE.MeshStandardMaterial;
  floorBathTile: THREE.MeshStandardMaterial;
  floorCorridor: THREE.MeshStandardMaterial;
  floorConcrete: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  asphaltParking: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  groundForest: THREE.MeshStandardMaterial;
  courtyardPath: THREE.MeshStandardMaterial;
  grassBlade: THREE.MeshStandardMaterial;
  shrubFoliage: THREE.MeshStandardMaterial;
  pineFoliage: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  vine: THREE.MeshStandardMaterial;
  rustMetal: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  rustedDoor: THREE.MeshStandardMaterial;
  woodAged: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  fabricBed: THREE.MeshStandardMaterial;
  fabricCurtain: THREE.MeshStandardMaterial;
  plasticOld: THREE.MeshStandardMaterial;
  glassDirty: THREE.MeshStandardMaterial;
  glassBroken: THREE.MeshStandardMaterial;
  ambulanceWhite: THREE.MeshStandardMaterial;
  ambulanceRed: THREE.MeshStandardMaterial;
  carRustBlue: THREE.MeshStandardMaterial;
  carRustGrey: THREE.MeshStandardMaterial;
  carRustGreen: THREE.MeshStandardMaterial;
  carRustRed: THREE.MeshStandardMaterial;
  rubberTire: THREE.MeshStandardMaterial;
  rubble: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  yellowHazard: THREE.MeshStandardMaterial;
  signHospital: THREE.MeshStandardMaterial;
  signEmergency: THREE.MeshStandardMaterial;
  signPolice: THREE.MeshStandardMaterial;
  signGrocery1: THREE.MeshStandardMaterial;
  signGrocery2: THREE.MeshStandardMaterial;
  signPetrol: THREE.MeshStandardMaterial;
  signQuarantine: THREE.MeshStandardMaterial;
  signRestricted: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(): MaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const regTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const tExtWhite = regTex(createExteriorPlasterTexture('#9d9b91', '#3d392f', 101, true));
  const tExtCream = regTex(createExteriorPlasterTexture('#988c74', '#463828', 102, true));
  const tExtConc = regTex(createExteriorPlasterTexture('#6c6f6d', '#2b2d29', 103, false));
  const tBrick = regTex(createBrickTexture(606, '#5c4036'));
  const tRoof = regTex(createExteriorPlasterTexture('#484a46', '#21261f', 104, false));
  const tIntClean = regTex(createInteriorWallTexture(201, '#8c9286', '#4a5c53'));
  const tIntMid = regTex(createInteriorWallTexture(202, '#7d8074', '#3f4d46'));
  const tIntDirty = regTex(createInteriorWallTexture(203, '#67695e', '#343b35'));
  const tTileMain = regTex(createHospitalTileTexture(301, '#71746b', '#525750', 2));
  const tTileBath = regTex(createHospitalTileTexture(302, '#5a6d6c', '#3c4a4b', 3));
  const tTileCorr = regTex(createHospitalTileTexture(303, '#66675f', '#4e4f48', 4));
  const tAsphalt = regTex(createAsphaltTexture(401, 10, 2));
  const tParking = regTex(createAsphaltTexture(402, 5, 4));
  const tGround = regTex(createGroundTexture(801));
  const tRust = regTex(createRustedMetalTexture(501, '#4c5154'));
  const tDoorRust = regTex(createRustedMetalTexture(502, '#3d4542'));
  const tBrokenGlass = regTex(createBrokenGlassTexture(333));

  const tSignHosp = regTex(
    createSignTexture(['ST. JUDE HOSPITAL', 'GOVERNMENT GENERAL · EST. 1972'], {
      bg: '#1c2427',
      fg: '#cfd4c8',
      border: '#5f402a',
      rust: 0.72,
      width: 1024,
      height: 256,
      fontSize: 82,
      subFontSize: 34,
      seed: 11,
    })
  );
  const tSignEmer = regTex(
    createSignTexture(['EMERGENCY', 'AMBULANCE ACCESS ONLY'], {
      bg: '#681a18',
      fg: '#e0dcd2',
      border: '#3e1210',
      rust: 0.55,
      width: 768,
      height: 192,
      fontSize: 78,
      subFontSize: 28,
      seed: 22,
    })
  );
  const tSignPol = regTex(
    createSignTexture(['POLICE STATION', 'DISTRICT 4 PRECINCT'], {
      bg: '#1a273d',
      fg: '#d0d7e2',
      border: '#768298',
      rust: 0.5,
      width: 1024,
      height: 220,
      fontSize: 76,
      subFontSize: 32,
      seed: 33,
    })
  );
  const tSignGroc1 = regTex(
    createSignTexture(['CORNER GROCERY', 'FRESH GOODS & PROVISIONS'], {
      bg: '#2c422c',
      fg: '#d8d2b4',
      border: '#825c2c',
      rust: 0.65,
      width: 768,
      height: 192,
      fontSize: 64,
      subFontSize: 26,
      seed: 44,
    })
  );
  const tSignGroc2 = regTex(
    createSignTexture(['PROVISION MART', 'OPEN 7AM – 10PM'], {
      bg: '#4b2d22',
      fg: '#dcd0b8',
      border: '#9c7848',
      rust: 0.7,
      width: 768,
      height: 192,
      fontSize: 66,
      subFontSize: 26,
      seed: 55,
    })
  );
  const tSignFuel = regTex(
    createSignTexture(['FUELCO', 'PETROL · DIESEL · GARAGE'], {
      bg: '#1d3247',
      fg: '#e0b34c',
      border: '#b53f28',
      accentStripe: '#9b3022',
      rust: 0.6,
      width: 768,
      height: 256,
      fontSize: 96,
      subFontSize: 30,
      seed: 66,
    })
  );
  const tSignQuar = regTex(
    createSignTexture(['QUARANTINE', 'ROAD CLOSED · DO NOT ENTER'], {
      bg: '#8a6c1c',
      fg: '#181816',
      border: '#1c1c18',
      rust: 0.65,
      width: 768,
      height: 220,
      fontSize: 80,
      subFontSize: 30,
      seed: 77,
    })
  );
  const tSignRest = regTex(
    createSignTexture(['RESTRICTED AREA', 'AUTHORIZED PERSONNEL ONLY'], {
      bg: '#7d241c',
      fg: '#dfd7c6',
      border: '#c29b36',
      rust: 0.55,
      width: 512,
      height: 192,
      fontSize: 48,
      subFontSize: 22,
      seed: 88,
    })
  );

  const lib: MaterialLibrary = {
    extWhite: regMat(new THREE.MeshStandardMaterial({ map: tExtWhite, roughness: 0.92, metalness: 0.04 })),
    extCream: regMat(new THREE.MeshStandardMaterial({ map: tExtCream, roughness: 0.94, metalness: 0.04 })),
    extConcrete: regMat(new THREE.MeshStandardMaterial({ map: tExtConc, roughness: 0.95, metalness: 0.05 })),
    extDarkConcrete: regMat(new THREE.MeshStandardMaterial({ color: '#393d3a', roughness: 0.96, metalness: 0.06 })),
    extBrick: regMat(new THREE.MeshStandardMaterial({ map: tBrick, roughness: 0.95, metalness: 0.03 })),
    compoundWall: regMat(new THREE.MeshStandardMaterial({ map: tExtConc, color: '#8d8e84', roughness: 0.96 })),
    roofSurface: regMat(new THREE.MeshStandardMaterial({ map: tRoof, roughness: 0.98, metalness: 0.04 })),
    intWallClean: regMat(new THREE.MeshStandardMaterial({ map: tIntClean, roughness: 0.92, metalness: 0.02 })),
    intWallMid: regMat(new THREE.MeshStandardMaterial({ map: tIntMid, roughness: 0.94, metalness: 0.02 })),
    intWallDirty: regMat(new THREE.MeshStandardMaterial({ map: tIntDirty, roughness: 0.96, metalness: 0.02 })),
    intCeiling: regMat(new THREE.MeshStandardMaterial({ color: '#5b5e57', roughness: 0.96 })),
    floorHospitalTile: regMat(new THREE.MeshStandardMaterial({ map: tTileMain, roughness: 0.78, metalness: 0.06 })),
    floorBathTile: regMat(new THREE.MeshStandardMaterial({ map: tTileBath, roughness: 0.52, metalness: 0.08 })),
    floorCorridor: regMat(new THREE.MeshStandardMaterial({ map: tTileCorr, roughness: 0.82, metalness: 0.04 })),
    floorConcrete: regMat(new THREE.MeshStandardMaterial({ color: '#454844', roughness: 0.95 })),
    asphaltRoad: regMat(new THREE.MeshStandardMaterial({ map: tAsphalt, roughness: 0.93, metalness: 0.05 })),
    asphaltParking: regMat(new THREE.MeshStandardMaterial({ map: tParking, roughness: 0.94, metalness: 0.05 })),
    sidewalk: regMat(new THREE.MeshStandardMaterial({ color: '#555751', roughness: 0.95 })),
    groundForest: regMat(new THREE.MeshStandardMaterial({ map: tGround, roughness: 1.0, metalness: 0.0 })),
    courtyardPath: regMat(new THREE.MeshStandardMaterial({ color: '#585a50', roughness: 0.96 })),
    grassBlade: regMat(new THREE.MeshStandardMaterial({ color: '#2b3822', roughness: 0.98 })),
    shrubFoliage: regMat(new THREE.MeshStandardMaterial({ color: '#22301b', roughness: 0.96 })),
    pineFoliage: regMat(new THREE.MeshStandardMaterial({ color: '#162417', roughness: 0.95 })),
    bark: regMat(new THREE.MeshStandardMaterial({ color: '#2e251d', roughness: 0.98 })),
    vine: regMat(new THREE.MeshStandardMaterial({ color: '#24351d', roughness: 0.95 })),
    rustMetal: regMat(new THREE.MeshStandardMaterial({ map: tRust, roughness: 0.78, metalness: 0.62 })),
    darkSteel: regMat(new THREE.MeshStandardMaterial({ color: '#262b2e', roughness: 0.6, metalness: 0.75 })),
    rustedDoor: regMat(new THREE.MeshStandardMaterial({ map: tDoorRust, roughness: 0.72, metalness: 0.55 })),
    woodAged: regMat(new THREE.MeshStandardMaterial({ color: '#4e3c2c', roughness: 0.92 })),
    woodDark: regMat(new THREE.MeshStandardMaterial({ color: '#33261b', roughness: 0.94 })),
    fabricBed: regMat(new THREE.MeshStandardMaterial({ color: '#6b6a5e', roughness: 0.98 })),
    fabricCurtain: regMat(new THREE.MeshStandardMaterial({ color: '#4d605a', roughness: 0.95, side: THREE.DoubleSide })),
    plasticOld: regMat(new THREE.MeshStandardMaterial({ color: '#7b7c6d', roughness: 0.65, metalness: 0.08 })),
    glassDirty: regMat(
      new THREE.MeshStandardMaterial({
        color: '#526875',
        transparent: true,
        opacity: 0.44,
        roughness: 0.25,
        metalness: 0.35,
        side: THREE.DoubleSide,
      })
    ),
    glassBroken: regMat(
      new THREE.MeshStandardMaterial({
        map: tBrokenGlass,
        transparent: true,
        opacity: 0.62,
        roughness: 0.3,
        metalness: 0.3,
        side: THREE.DoubleSide,
      })
    ),
    ambulanceWhite: regMat(new THREE.MeshStandardMaterial({ color: '#8e8d80', roughness: 0.72, metalness: 0.22 })),
    ambulanceRed: regMat(new THREE.MeshStandardMaterial({ color: '#6e231e', roughness: 0.76, metalness: 0.2 })),
    carRustBlue: regMat(new THREE.MeshStandardMaterial({ color: '#304352', roughness: 0.78, metalness: 0.32 })),
    carRustGrey: regMat(new THREE.MeshStandardMaterial({ color: '#4a4d4c', roughness: 0.8, metalness: 0.35 })),
    carRustGreen: regMat(new THREE.MeshStandardMaterial({ color: '#344234', roughness: 0.82, metalness: 0.28 })),
    carRustRed: regMat(new THREE.MeshStandardMaterial({ color: '#5b2b24', roughness: 0.82, metalness: 0.28 })),
    rubberTire: regMat(new THREE.MeshStandardMaterial({ color: '#17191a', roughness: 0.95 })),
    rubble: regMat(new THREE.MeshStandardMaterial({ color: '#4a4b45', roughness: 0.97 })),
    paper: regMat(new THREE.MeshStandardMaterial({ color: '#9c9680', roughness: 0.96, side: THREE.DoubleSide })),
    yellowHazard: regMat(new THREE.MeshStandardMaterial({ color: '#8e7122', roughness: 0.82, metalness: 0.15 })),
    signHospital: regMat(new THREE.MeshStandardMaterial({ map: tSignHosp, emissive: '#161f22', emissiveMap: tSignHosp, emissiveIntensity: 0.42, roughness: 0.82, metalness: 0.3 })),
    signEmergency: regMat(new THREE.MeshStandardMaterial({ map: tSignEmer, emissive: '#220b0a', emissiveMap: tSignEmer, emissiveIntensity: 0.45, roughness: 0.78, metalness: 0.25 })),
    signPolice: regMat(new THREE.MeshStandardMaterial({ map: tSignPol, emissive: '#121c2c', emissiveMap: tSignPol, emissiveIntensity: 0.42, roughness: 0.78, metalness: 0.28 })),
    signGrocery1: regMat(new THREE.MeshStandardMaterial({ map: tSignGroc1, emissive: '#162016', emissiveMap: tSignGroc1, emissiveIntensity: 0.38, roughness: 0.84, metalness: 0.2 })),
    signGrocery2: regMat(new THREE.MeshStandardMaterial({ map: tSignGroc2, emissive: '#221510', emissiveMap: tSignGroc2, emissiveIntensity: 0.38, roughness: 0.84, metalness: 0.2 })),
    signPetrol: regMat(new THREE.MeshStandardMaterial({ map: tSignFuel, emissive: '#1a2024', emissiveMap: tSignFuel, emissiveIntensity: 0.4, roughness: 0.8, metalness: 0.3 })),
    signQuarantine: regMat(new THREE.MeshStandardMaterial({ map: tSignQuar, emissive: '#28200a', emissiveMap: tSignQuar, emissiveIntensity: 0.38, roughness: 0.82, metalness: 0.22 })),
    signRestricted: regMat(new THREE.MeshStandardMaterial({ map: tSignRest, emissive: '#28100d', emissiveMap: tSignRest, emissiveIntensity: 0.42, roughness: 0.8, metalness: 0.25 })),
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };

  return lib;
}
