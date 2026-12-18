/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// 职责：只负责 renderer / camera / lights 的初始化，不涉及场景内容。

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  SCENE_TONE_MAPPING_EXPOSURE,
  SCENE_LIGHT_HEMISPHERE,
  SCENE_LIGHT_AMBIENT,
  SCENE_LIGHT_MAIN,
  SCENE_LIGHT_FILL,
  SCENE_ENVIRONMENT_INTENSITY
} from '../utils/Constants.js';

function safePixelRatio() {
  const raw = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
  return Number.isFinite(raw) && raw > 0 ? raw : 1;
}

export function createRenderer(container, canvas = null) {
  const initWidth =
    Number.isFinite(container?.clientWidth) && container.clientWidth > 0
      ? container.clientWidth
      : 1;
  const initHeight =
    Number.isFinite(container?.clientHeight) && container.clientHeight > 0
      ? container.clientHeight
      : 1;

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas ?? undefined,
    antialias: true,
    alpha: true
  });
  renderer.setPixelRatio(safePixelRatio());
  renderer.setSize(initWidth, initHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = SCENE_TONE_MAPPING_EXPOSURE;
  if (!canvas && container) {
    container.appendChild(renderer.domElement);
  }

  const camera = new THREE.PerspectiveCamera(
    45,
    initWidth / initHeight,
    0.1,
    100
  );
  camera.position.set(0, 1.8, 4);
  camera.lookAt(0, 0.6, 0);

  const hemisphereLight = new THREE.HemisphereLight(0xfff8f0, 0xe8e6e1, SCENE_LIGHT_HEMISPHERE);
  const ambientLight = new THREE.AmbientLight(0xffffff, SCENE_LIGHT_AMBIENT);
  const mainLight = new THREE.DirectionalLight(0xffffff, SCENE_LIGHT_MAIN);
  mainLight.position.set(3, 5, 4);
  const fillLight = new THREE.DirectionalLight(0xfff4e8, SCENE_LIGHT_FILL);
  fillLight.position.set(-2, 2, -1);

  const lights = [hemisphereLight, ambientLight, mainLight, fillLight];

  function onResize() {
    const width = container?.clientWidth;
    const height = container?.clientHeight;
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0
    ) {
      return;
    }
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    renderer.setPixelRatio(safePixelRatio());
  }

  let disposed = false;
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', onResize);
    }
    renderer.dispose?.();
  }

  return { renderer, camera, lights, onResize, dispose };
}

/** 为 PBR 材质提供环境反射（无 HDR 文件时用程序化室内环境） */
export function setupSceneEnvironment(renderer, scene) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const environment = new RoomEnvironment();
  try {
    pmremGenerator.compileEquirectangularShader();
    scene.environment = pmremGenerator.fromScene(environment).texture;
    scene.environmentIntensity = SCENE_ENVIRONMENT_INTENSITY;
  } finally {
    environment.dispose();
    pmremGenerator.dispose();
  }
}
