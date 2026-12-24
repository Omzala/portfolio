import * as THREE from 'three';

// The shadows on the salt. Whatever stands there is flattened onto the ground along the light and drawn from
// straight above into one small picture: red where there is shade, green how high the thing casting it was. The
// salt reads it once and blurs by that height, so shadows are crisp at the foot and soft at the far end.
export function createShade(renderer, size) {
  const target = new THREE.WebGLRenderTarget(size * 2, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const uniforms = { uTo: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector4() } };
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform vec3 uTo; uniform vec4 uBox; varying float vTall;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vTall = at.y;
        vec2 ground = at.xz - uTo.xz * (max(at.y, 0.0) / uTo.y);
        gl_Position = vec4((ground - uBox.xy) / uBox.zw * 2.0, at.y / 20.0, 1.0);
      }`,
    fragmentShader: 'varying float vTall; void main() { if (vTall < 0.0) discard; gl_FragColor = vec4(1.0, clamp(vTall / 6.0, 0.0, 1.0), 0.0, 1.0); }',
  });
  // The shader does its own projecting; this camera only has to be wide enough that nothing is left out.
  const camera = new THREE.OrthographicCamera(-200, 200, 200, -200, -200, 200);
  camera.layers.set(1);
  return {
    target, texture: target.texture,
    draw(scene, light, box) {
      uniforms.uTo.value.copy(light);
      uniforms.uBox.value.copy(box);
      scene.overrideMaterial = material;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null;
    },
    dispose() { target.dispose(); material.dispose(); },
  };
}
