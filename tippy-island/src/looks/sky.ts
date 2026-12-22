import * as THREE from 'three';
import { noiseCode, shared, skyCode } from './light.ts';

/** Fills the whole picture behind everything. */
export function skyMesh(): THREE.Mesh {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    uniforms: { time: shared.time, moon: shared.moon },
    depthWrite: false, depthTest: false,
    vertexShader: /* glsl */ `
      varying vec3 vWay;
      void main() {
        vec4 far = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
        vWay = transpose(mat3(viewMatrix)) * (far.xyz / far.w);
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      varying vec3 vWay;
      ${noiseCode}
      ${skyCode}
      void main() { gl_FragColor = vec4(skyAt(normalize(vWay), time), 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
