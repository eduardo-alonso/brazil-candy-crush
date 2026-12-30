/**
 * Paints the ground for each point of the screen: finds which spot of the land is seen there,
 * then mixes grass, path and light. Same view and path as in world.ts.
 */
export const GROUND = `
uniform float2 size;
uniform float unit;
uniform float vanish;
uniform float crest;
uniform float halfway;
uniform float dome;
uniform float camera;
uniform float start;
uniform float finish;
uniform float lit;
uniform float time;
uniform float region;
// The four regions around the screen: the first one, the color of each ground and the kind of path.
uniform float first;
uniform float4 land0;
uniform float4 land1;
uniform float4 land2;
uniform float4 land3;
uniform float4 paths;
uniform float last;
uniform float borderBack;
uniform shader grass;
uniform shader stone;
uniform shader mosaic;

float4 landOf(float index) {
  float n = index - first;
  if (n < 0.5) return land0;
  if (n < 1.5) return land1;
  if (n < 2.5) return land2;
  return land3;
}

float pathOf(float index) {
  float n = index - first;
  if (n < 0.5) return paths.x;
  if (n < 1.5) return paths.y;
  if (n < 2.5) return paths.z;
  return paths.w;
}

float hash(float n) {
  return fract(sin(n * 12.9898) * 43.7585);
}

half4 main(float2 point) {
  float side = (point.x - size.x * 0.5) / (size.x * 0.5);
  float y = point.y - dome * side * side;
  float reach = size.y - vanish;
  float scale = (y - vanish) / reach;
  float edge = (scale - crest) * reach;
  if (edge < -1.0) return half4(0.0);

  float z = camera + halfway * (1.0 / scale - 1.0);
  float x = (point.x - size.x * 0.5) / (scale * unit);
  float far = smoothstep(0.72, crest, scale);

  float place = (z + borderBack) / region;
  // The land before level 1 looks like the first region, and past the end like the last.
  float index = clamp(floor(place), 0.0, last);
  float inside = (place - index) * region;
  float4 land = mix(landOf(max(index - 1.0, 0.0)), landOf(index), smoothstep(0.0, 300.0, inside));
  half3 plain = half3(land.rgb);
  half sand = half(land.a);
  half3 blades = grass.eval(float2(x, z) * 1.9).rgb;
  half light = dot(blades, half3(0.3, 0.6, 0.1)) / 0.622;
  // Over sand, the same picture is only a faint grain.
  half3 color = mix(blades * plain / half3(0.54, 0.74, 0.16), plain * (0.8 + 0.2 * light), sand);
  // Long blades fade into a plain green far away, where they would only flicker.
  color = mix(color, plain, half(far * 0.7));
  // Gentle hills of light, and the shadows of clouds passing by.
  float hills = sin(x * 0.011 + z * 0.004) * sin(z * 0.0073 - x * 0.003);
  float clouds = sin(x * 0.0041 + time * 0.09) * sin(z * 0.0033 + time * 0.13);
  color *= half(1.0 + hills * 0.09 - smoothstep(0.25, 0.8, clouds) * 0.16);

  float phase = z * 0.00628;
  float bend = 104.0 * sin(phase) + 22.0 * sin(z * 0.00233 + 1.0);
  float slope = 0.653 * cos(phase) + 0.051 * cos(z * 0.00233 + 1.0);
  float across = (x - bend) / sqrt(1.0 + slope * slope);
  float away = abs(across);
  // Read outside the branch: phones pick the size of a texture by comparing neighbouring points.
  half4 flags = stone.eval(float2(across * 4.9 + 256.0, z * 4.9));
  half4 tiles = mosaic.eval(float2(across * 4.6 + 256.0, z * 4.6));
  if (away < 72.0) {
    float soft = 1.2 / (scale * unit);
    float kind = pathOf(index);
    // Worn grass and shade along the path.
    float worn = 1.0 - smoothstep(38.0, 70.0, away + sin(z * 0.09) * 3.0);
    // The path begins under level 1.
    float begun = smoothstep(start - 34.0, start - 14.0, z) * (1.0 - smoothstep(finish + 14.0, finish + 34.0, z));
    worn *= begun;
    color = mix(color, mix(half3(0.55, 0.5, 0.22), plain * 0.74, sand), half(worn * 0.72));
    half4 top;
    if (kind > 2.5) {
      // Beaten earth, with the marks of wheels.
      float rough = sin(z * 0.13 + across * 0.05) * 2.5 + sin(z * 0.31) * 1.5;
      float worn2 = smoothstep(9.0, 0.0, abs(away - 22.0 + rough * 0.6));
      half3 earth = half3(0.8, 0.47, 0.26) * (0.86 + 0.16 * light) * half(1.0 - worn2 * 0.13);
      top = half4(earth, 1.0) * half(1.0 - smoothstep(42.0, 56.0, away + rough));
    } else if (kind > 1.5) {
      // Planks of a deck.
      float row = z / 17.0;
      float plank = floor(row);
      float edge2 = abs(fract(row) - 0.5) * 17.0;
      float grain = sin(across * 0.21 + hash(plank) * 40.0 + sin(z * 0.9) * 0.6) * 0.04;
      half3 wood = half3(0.76, 0.5, 0.28) * half(0.84 + hash(plank + 3.0) * 0.28 + grain);
      wood *= half(1.0 - 0.55 * smoothstep(7.4 - soft, 8.2 + soft, edge2));
      wood = mix(wood, half3(0.42, 0.24, 0.13), half(smoothstep(2.6, 1.4, abs(away - 45.0)) * smoothstep(2.6, 1.4, edge2)));
      top = half4(wood, 1.0) * half(1.0 - smoothstep(52.0 - soft, 52.0 + soft, away + (hash(plank + 9.0) - 0.5) * 5.0));
    } else if (kind > 0.5) {
      top = tiles * half(1.0 - smoothstep(55.0 - soft, 55.0 + soft, away));
    } else {
      top = flags * half(1.0 - smoothstep(51.0 - soft, 51.0 + soft, away));
    }
    top *= half(begun);
    color = color * (1.0 - top.a) + top.rgb;
    // The way still to be opened waits in the shade.
    float closed = smoothstep(20.0, 150.0, z - lit) * begun * (1.0 - smoothstep(52.0, 66.0, away));
    half grey = dot(color, half3(0.3, 0.55, 0.15));
    color = mix(color, half3(grey * 0.72, grey * 0.76, grey * 0.8), half(closed * 0.5));
  }

  // Sunlight on the crest, soft shade at the feet of the screen.
  color = mix(color, mix(half3(0.86, 0.95, 0.42), plain * 1.1, sand), half(far * far * 0.42));
  color *= half(1.0 - smoothstep(0.86, 1.0, scale) * 0.16);
  return half4(min(color, half3(1.0)), 1.0) * half(clamp(edge + 1.0, 0.0, 1.0));
}
`;
