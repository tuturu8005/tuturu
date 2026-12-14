import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const _reflectorPlane = new THREE.Plane();
const _normal = new THREE.Vector3();
const _reflectorWorldPosition = new THREE.Vector3();
const _cameraWorldPosition = new THREE.Vector3();
const _rotationMatrix = new THREE.Matrix4();
const _lookAtPosition = new THREE.Vector3(0, 0, -1);
const _clipPlane = new THREE.Vector4();
const _view = new THREE.Vector3();
const _target = new THREE.Vector3();
const _q = new THREE.Vector4();
const _textureMatrix = new THREE.Matrix4();
const _virtualCamera = new THREE.PerspectiveCamera();

export const REAL_MIRRORS = [];
let _frameCounter = 0;

export function bumpMirrorFrame() {
  _frameCounter++;
}

export function createRealMirror(width, height, options = {}) {
  const {
    color = 0xdce4ea,
    textureWidth = 256,
    textureHeight = 256,
    clipBias = 0.003,
    zone = "all",
    maxDist = 8.0
  } = options;

  const geometry = new THREE.PlaneGeometry(width, height);
  // v11: 경량 UnsignedByteType 256x256 (HalfFloat 512 대비 VRAM/대역폭 8배 절감!)
  const renderTarget = new THREE.WebGLRenderTarget(textureWidth, textureHeight, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false
  });

  const material = new THREE.ShaderMaterial({
    name: "RealMirrorShader",
    uniforms: {
      color: { value: new THREE.Color(color) },
      tDiffuse: { value: renderTarget.texture },
      textureMatrix: { value: new THREE.Matrix4() }
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      void main() {
        vUv = textureMatrix * vec4( position, 1.0 );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      varying vec4 vUv;
      void main() {
        vec4 base = texture2DProj( tDiffuse, vUv );
        gl_FragColor = vec4( base.rgb * color, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.isRealMirror = true;
  mesh.userData.mirrorZone = zone;
  mesh.userData.mirrorActive = false;
  mesh.userData.mirrorRenderTarget = renderTarget;
  mesh.userData.lastRenderedFrame = -99;

  mesh.onBeforeRender = function (renderer, scene, camera) {
    if (!mesh.userData.mirrorActive || renderer.userData?.isRenderingMirror) return;

    // 3프레임마다 1회 갱신 (워밍업 첫 1회 즉시 렌더 -> 20Hz 부드러운 반사, 60fps 메인 유지!)
    if (_frameCounter - mesh.userData.lastRenderedFrame < 3 && mesh.userData.lastRenderedFrame >= 0) return;

    _reflectorWorldPosition.setFromMatrixPosition(mesh.matrixWorld);
    _cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    if (_reflectorWorldPosition.distanceTo(_cameraWorldPosition) > maxDist) return;

    _rotationMatrix.extractRotation(mesh.matrixWorld);
    _normal.set(0, 0, 1).applyMatrix4(_rotationMatrix);

    _view.subVectors(_reflectorWorldPosition, _cameraWorldPosition);
    if (_view.dot(_normal) > 0) return;

    mesh.userData.lastRenderedFrame = _frameCounter;

    _view.reflect(_normal).negate();
    _view.add(_reflectorWorldPosition);

    _rotationMatrix.extractRotation(camera.matrixWorld);
    _lookAtPosition.set(0, 0, -1).applyMatrix4(_rotationMatrix);
    _lookAtPosition.add(_cameraWorldPosition);

    _target.subVectors(_reflectorWorldPosition, _lookAtPosition);
    _target.reflect(_normal).negate();
    _target.add(_reflectorWorldPosition);

    _virtualCamera.position.copy(_view);
    _virtualCamera.up.set(0, 1, 0).applyMatrix4(_rotationMatrix);
    _virtualCamera.up.reflect(_normal);
    _virtualCamera.lookAt(_target);
    _virtualCamera.far = Math.min(camera.far, 22);
    _virtualCamera.updateMatrixWorld();
    _virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

    _textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    _textureMatrix.multiply(_virtualCamera.projectionMatrix);
    _textureMatrix.multiply(_virtualCamera.matrixWorldInverse);
    _textureMatrix.multiply(mesh.matrixWorld);
    material.uniforms.textureMatrix.value.copy(_textureMatrix);

    _reflectorPlane.setFromNormalAndCoplanarPoint(_normal, _reflectorWorldPosition);
    _reflectorPlane.applyMatrix4(_virtualCamera.matrixWorldInverse);
    _clipPlane.set(_reflectorPlane.normal.x, _reflectorPlane.normal.y, _reflectorPlane.normal.z, _reflectorPlane.constant);

    const projectionMatrix = _virtualCamera.projectionMatrix;
    _q.x = (Math.sign(_clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0];
    _q.y = (Math.sign(_clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5];
    _q.z = -1.0;
    _q.w = (1.0 + projectionMatrix.elements[10]) / projectionMatrix.elements[14];

    _clipPlane.multiplyScalar(2.0 / _clipPlane.dot(_q));
    projectionMatrix.elements[2] = _clipPlane.x;
    projectionMatrix.elements[6] = _clipPlane.y;
    projectionMatrix.elements[10] = _clipPlane.z + 1.0 - clipBias;
    projectionMatrix.elements[14] = _clipPlane.w;

    mesh.visible = false;
    const currentRenderTarget = renderer.getRenderTarget();
    const currentXrEnabled = renderer.xr.enabled;
    const currentShadowAutoUpdate = renderer.shadowMap.autoUpdate;

    if (!renderer.userData) renderer.userData = {};
    renderer.userData.isRenderingMirror = true;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;

    renderer.setRenderTarget(renderTarget);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, _virtualCamera);

    renderer.userData.isRenderingMirror = false;
    renderer.xr.enabled = currentXrEnabled;
    renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
    renderer.setRenderTarget(currentRenderTarget);
    mesh.visible = true;
  };

  REAL_MIRRORS.push(mesh);
  return mesh;
}
