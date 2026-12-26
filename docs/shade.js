// Shadows: the room is drawn once more from up by the lamp, keeping only how far away things are.
import * as THREE from 'three';

export const KEY = new THREE.Vector3(0.5, 0.62, -0.6).normalize(); // towards the light
const CENTRE = new THREE.Vector3(0.1, -0.1, -0.15);

export class Shade {
  constructor(gl, size) {
    this.gl = gl;
    this.map = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.eye = new THREE.OrthographicCamera(-3.3, 3.3, 2.7, -2.7, 0.1, 10);
    this.eye.position.copy(CENTRE).addScaledVector(KEY, 5);
    this.eye.lookAt(CENTRE);
    this.eye.layers.set(1); // only things that were asked to cast
    this.eye.updateMatrixWorld();
    this.skin = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    const half = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.matrix = half.multiply(this.eye.projectionMatrix).multiply(this.eye.matrixWorldInverse);
  }

  draw(scene) {
    scene.overrideMaterial = this.skin;
    this.gl.setRenderTarget(this.map);
    this.gl.clear();
    this.gl.render(scene, this.eye);
    this.gl.setRenderTarget(null);
    scene.overrideMaterial = null;
  }
}
