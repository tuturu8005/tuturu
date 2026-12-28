// OPERATION NORN — Stage 2 / Unified Texture Kit Entry Point
// Chooses optimal texture resolution and anisotropy for PC vs Mobile (keeps mobile GPU VRAM < ~28 MB).
import {
  createAsphaltTextures,
  createPavingBlockTextures,
  createPlazaGraniteTextures,
  createGrassTexture,
  createRoofTexture,
} from "./ground-textures.js";
import { createFacadeAtlas } from "./facade-atlas.js";
import {
  createSignAtlas,
  createSubwayPoleTexture,
  createBusBITTexture,
  createMediaFacadeTexture,
  createRoadGantryTexture,
  createFoliageTexture,
} from "./sign-atlas.js";

export function buildTextureKit(renderer, { isMobile = false, isHoliday = false } = {}) {
  const maxAniso = renderer ? Math.min(isMobile ? 2 : 8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const groundSize = isMobile ? 512 : 1024;
  const facadeTile = isMobile ? 384 : 768; // 4x2 => 1536x768 mobile, 3072x1536 PC
  const signW = isMobile ? 1024 : 2048;
  const signH = isMobile ? 768 : 1536;

  return {
    asphalt: createAsphaltTextures(groundSize, maxAniso),
    paving: createPavingBlockTextures(groundSize, maxAniso),
    plaza: createPlazaGraniteTextures(groundSize, maxAniso),
    grass: createGrassTexture(isMobile ? 256 : 512, Math.min(2, maxAniso)),
    roof: createRoofTexture(isMobile ? 256 : 512, Math.min(2, maxAniso)),
    facade: createFacadeAtlas(facadeTile, maxAniso),
    signs: createSignAtlas(signW, signH, maxAniso),
    foliage: createFoliageTexture(isMobile ? 192 : 256),
    mediaFacade: createMediaFacadeTexture(isHoliday),
    roadGantry: createRoadGantryTexture(),
    busBIT: createBusBITTexture("을지로입구 · 롯데호텔"),
    subwayPole: (num) => createSubwayPoleTexture(num),
  };
}
