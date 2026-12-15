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

let _mirrorTick = 0;
let _mirrorRenderedThisFrame = false;
export function bumpMirrorFrame() {
  _mirrorTick++;
  _mirrorRenderedThisFrame = false;
}

export function createRealMirror(width, height, options = {}) {
  const {
    color = 0xdce4ea,
    textureWidth = 320,
    textureHeight = 320,
    clipBias = 0.003,
    zone = "all",
    maxDist = 15.0
  } = options;

  const geometry = new THREE.PlaneGeometry(width, height);
  const rw = Math.min(textureWidth, 192);
  const rh = Math.min(textureHeight, 192);
  const renderTarget = new THREE.WebGLRenderTarget(rw, rh, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.UnsignedByteType,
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
  mesh.userData.mirrorActive = true;
  mesh.userData.mirrorRenderTarget = renderTarget;

  // Three.js는 카메라 프러스텀(화면 안)에 들어온 거울에 대해서만 onBeforeRender를 호출함!
  // -> 정면 + 거리 내면 구역 경계와 무관하게 매 프레임 즉시 갱신되어 멈춤/깨짐/왜곡 0%!
  const mirrorSlot = REAL_MIRRORS.length;
  mesh.userData.mirrorSlot = mirrorSlot;
  mesh.userData.mirrorRenderedOnce = false;
  const _lastCamPos = new THREE.Vector3(1e9, 1e9, 1e9);
  const _lastCamQuat = new THREE.Quaternion();
  mesh.onBeforeRender = function (renderer, scene, camera) {
    if (!mesh.userData.mirrorActive || renderer.userData?.isRenderingMirror) return;
    // ★ v31 초저부하 거울 엔진: 정지 시 재렌더 0회 + 이동 시 프레임당 최대 1기 · 4프레임당 1회(15Hz) 교차 갱신! ★
    if (mesh.userData.mirrorRenderedOnce) {
      const movedPos = _lastCamPos.distanceToSquared(camera.position) > 0.0004;
      const movedRot = Math.abs(_lastCamQuat.dot(camera.quaternion)) < 0.99996;
      if (!movedPos && !movedRot) return;
      if (_mirrorRenderedThisFrame) return;
      if ((_mirrorTick + mirrorSlot) % 4 !== 0) return;
    }
    _mirrorRenderedThisFrame = true;
    mesh.userData.mirrorRenderedOnce = true;
    _lastCamPos.copy(camera.position);
    _lastCamQuat.copy(camera.quaternion);

    _reflectorWorldPosition.setFromMatrixPosition(mesh.matrixWorld);
    _cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    if (_reflectorWorldPosition.distanceTo(_cameraWorldPosition) > maxDist) return;

    _rotationMatrix.extractRotation(mesh.matrixWorld);
    _normal.set(0, 0, 1).applyMatrix4(_rotationMatrix);

    _view.subVectors(_reflectorWorldPosition, _cameraWorldPosition);
    // 거울 뒷면에서는 반사 렌더링 생략
    if (_view.dot(_normal) > 0) return;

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
    _virtualCamera.far = camera.far;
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
    const currentShadowEnabled = renderer.shadowMap.enabled;

    if (!renderer.userData) renderer.userData = {};
    renderer.userData.isRenderingMirror = true;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.enabled = false;

    renderer.setRenderTarget(renderTarget);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, _virtualCamera);

    renderer.userData.isRenderingMirror = false;
    renderer.xr.enabled = currentXrEnabled;
    renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
    renderer.shadowMap.enabled = currentShadowEnabled;
    renderer.setRenderTarget(currentRenderTarget);
    mesh.visible = true;
  };

  REAL_MIRRORS.push(mesh);
  return mesh;
}
