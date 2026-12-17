export const SCANLINE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SCANLINE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    float distanceToSweep = abs(vUv.y - uProgress);
    float core = 1.0 - smoothstep(0.0, 0.006, distanceToSweep);
    float halo = 1.0 - smoothstep(0.0, 0.045, distanceToSweep);
    float gridX = 1.0 - smoothstep(0.0, 0.045, abs(fract(vUv.x * 40.0) - 0.5));
    float gridY = 1.0 - smoothstep(0.0, 0.045, abs(fract(vUv.y * 24.0) - 0.5));
    float wireframe = max(gridX, gridY) * halo;
    float solid = smoothstep(0.0, 0.18, uProgress - vUv.y) * 0.11;
    float intensity = (core * 0.56 + wireframe * 0.12 + solid) * uOpacity;
    if (intensity < 0.001) discard;
    gl_FragColor = vec4(uColor, intensity);
  }
`;
