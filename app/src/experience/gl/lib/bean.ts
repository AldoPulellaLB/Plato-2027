// The coffee bean shared by every bean in the story: three modelled beans from
// the client's Beans.glb (bean-model.ts), with a detail map (the photographed
// surface's light and dark, hue removed so each scene tints it green, roasting
// or roasted) and a normal map for the pitting and the crease.
//
// The three beans live in one geometry, tagged by `beanVariant`. An instanced
// mesh draws one of them per instance (instance index modulo three): the other
// two collapse to a point in the vertex shader, so a population gets variety
// without splitting into three meshes.
import * as THREE from "three";

import { BEAN_MODEL } from "./bean-model";

export const BEAN_VARIANTS = BEAN_MODEL.variants;
/** Half the bean's thickness at scale 1 (the modelled beans are ~0.45 thick for length 1). */
export const BEAN_HALF_THICKNESS = 0.225;

/** The detail map's median is 0.6 (linear); this brings the tint back to its intended value. */
const DETAIL_GAIN = 1 / 0.6;

export function createBeanGeometry() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(BEAN_MODEL.position, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(BEAN_MODEL.normal, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(BEAN_MODEL.uv, 2));
  geo.setAttribute("beanVariant", new THREE.Float32BufferAttribute(BEAN_MODEL.variant, 1));
  geo.setIndex(BEAN_MODEL.index);
  geo.computeBoundingSphere();
  return geo;
}

export interface BeanTextures {
  detail: THREE.Texture;
  normal: THREE.Texture;
}

/** The bean maps (2048 desktop, 1024 phones); null if they fail, and the beans render plain. */
export async function loadBeanTextures(isMobile: boolean, maxAnisotropy: number): Promise<BeanTextures | null> {
  const tag = isMobile ? "mobile" : "desktop";
  const loader = new THREE.TextureLoader();
  try {
    const [detail, normal] = await Promise.all([
      loader.loadAsync(`/assets/beans/bean-detail-${tag}.jpg`),
      loader.loadAsync(`/assets/beans/bean-normal-${tag}.jpg`),
    ]);
    for (const t of [detail, normal]) {
      // glTF UV convention (the model's UVs are not flipped).
      t.flipY = false;
      t.anisotropy = Math.min(4, maxAnisotropy);
      t.needsUpdate = true;
    }
    detail.colorSpace = THREE.SRGBColorSpace;
    normal.colorSpace = THREE.NoColorSpace;
    return { detail, normal };
  } catch (error) {
    console.error("Bean textures failed to load", error);
    return null;
  }
}

/**
 * Dress a bean material: the detail and normal maps (when loaded) and the
 * per-instance variant pick. The material's colour stays the bean's tint.
 */
export function dressBean(material: THREE.MeshStandardMaterial, textures: BeanTextures | null, relief = 1) {
  if (textures) {
    material.map = textures.detail;
    material.normalMap = textures.normal;
    // No tangents and unflipped UVs: green flips, as three's glTF loader does.
    material.normalScale.set(relief, -relief);
  }
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float beanVariant;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  if (abs(beanVariant - float(gl_InstanceID % ${BEAN_VARIANTS})) > 0.5) transformed = vec3(0.0);
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#ifdef USE_MAP
  diffuseColor.rgb *= texture2D(map, vMapUv).rgb * ${DETAIL_GAIN.toFixed(4)};
#endif`,
    );
  };
  material.customProgramCacheKey = () => "plato-bean";
  return material;
}

/** Deterministic pseudo-random in [0,1) from an integer seed. */
export function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
