// Satellite view: a sphere in WebGL2, always in daylight. One picture of the whole earth, and two layers of tiles
// where you look: 15 degrees wide for a continent, 5 degrees for a trip.
const TILE = 1024;
const LAYERS = [
  { name: 'm', across: 24, side: 4, from: 13, to: 21 },
  { name: 'f', across: 72, side: 6, from: 68, to: 96 },
];
const FADE = 260;

const SHADER = `#version 300 es
precision highp float;precision highp sampler2D;precision highp sampler2DArray;
out vec4 o;
uniform vec2 c;uniform float R;uniform vec4 rot;
uniform sampler2D base;uniform sampler2DArray m,f;
uniform int mIds[16],fIds[36];uniform float mSeen[16],fSeen[36];uniform vec2 det;
const float PI=3.14159265;
vec3 part(sampler2DArray t,vec2 at,int layer,vec2 dx,vec2 dy){
 return textureGrad(t,vec3(clamp(fract(at),.0005,.9995),float(layer)),dx,dy).rgb;}
void main(){
 vec2 p=(gl_FragCoord.xy-c)/R;float r2=dot(p,p),r=sqrt(r2),aa=1.2/R;
 if(r>1.+aa){o=vec4(0);return;}
 vec3 v=vec3(p,sqrt(max(0.,1.-r2)));
 // rot = sin/cos latitude, sin/cos longitude
 float y=v.y*rot.y+v.z*rot.x,z=-v.y*rot.x+v.z*rot.y,x=v.x;vec3 w=vec3(z*rot.w-x*rot.z,z*rot.z+x*rot.w,y);
 vec2 uv=vec2(atan(w.y,w.x)/(2.*PI)+.5,.5-asin(clamp(w.z,-1.,1.))/PI),dx=dFdx(uv),dy=dFdy(uv);dx.x-=round(dx.x);dy.x-=round(dy.x);
 vec3 day=textureGrad(base,uv,dx,dy).rgb;
 if(det.x>0.){vec2 g=vec2(24,12),t=uv*g;ivec2 i=ivec2(floor(t));i.x=(i.x+24)%24;int s=i.x%4+(i.y%4)*4;
  if(mIds[s]==i.x+i.y*24)day=mix(day,part(m,t,s,dx*g,dy*g),det.x*mSeen[s]);}
 if(det.y>0.){vec2 g=vec2(72,36),t=uv*g;ivec2 i=ivec2(floor(t));i.x=(i.x+72)%72;int s=i.x%6+(i.y%6)*6;
  if(fIds[s]==i.x+i.y*72)day=mix(day,part(f,t,s,dx*g,dy*g),det.y*fSeen[s]);}
 // Deep lakes are black in the picture. They get the blue of the sea.
 day=mix(vec3(.05,.14,.25),day,smoothstep(.03,.14,max(day.r,max(day.g,day.b))));
 // Brighter in the middle than in the picture itself, a little darker where the earth curves away.
 day=pow(day,vec3(.88))*1.1*mix(.62,1.,pow(v.z,.4));
 o=vec4(day,1.)*(1.-smoothstep(1.-aa,1.+aa,r));}`;

export const Earth = (canvas) => {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  };
  compile(
    gl.VERTEX_SHADER,
    '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}',
  );
  compile(gl.FRAGMENT_SHADER, SHADER);
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = (name) => gl.getUniformLocation(program, name);
  const U = Object.fromEntries(['c', 'R', 'rot', 'det', 'mIds', 'fIds', 'mSeen', 'fSeen'].map((n) => [n, at(n)]));
  ['base', 'm', 'f'].forEach((n, i) => gl.uniform1i(at(n), i));
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const texture = (unit, kind) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(kind, gl.createTexture());
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (sharp) gl.texParameterf(kind, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  texture(0, gl.TEXTURE_2D);
  const layers = LAYERS.map((l, i) => {
    const slots = l.side * l.side;
    return { ...l, unit: i + 1, slots, ids: new Int32Array(slots).fill(-1), born: new Float64Array(slots), busy: new Set() };
  });
  const picture = async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw Error(path);
    return createImageBitmap(await response.blob());
  };

  const earth = { ready: false, onload: () => {} };
  let tiles = null;
  earth.load = async () => {
    const [whole, list] = await Promise.all([picture('sat/base.webp'), fetch('sat/tiles.json').then((r) => r.json())]);
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, whole);
    gl.generateMipmap(gl.TEXTURE_2D);
    whole.close();
    tiles = new Set(list);
    earth.ready = true;
    earth.onload();
  };

  /** Smaller copies of one tile, so that the others need not be touched. */
  const upload = (slot, image) => {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    let source = image;
    for (let level = 0, size = TILE; level < 5; level++, size /= 2) {
      if (level) {
        const small = Object.assign(document.createElement('canvas'), { width: size, height: size });
        const pen = small.getContext('2d');
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(source, 0, 0, size, size);
        source = small;
      }
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, slot, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, source);
    }
  };
  const fetchTile = async (layer, slot, x, y, id) => {
    layer.busy.add(id);
    try {
      const image = await picture(`sat/${layer.name}${x}-${y}.webp`);
      if (layer.want.get(slot) === id) {
        gl.activeTexture(gl.TEXTURE0 + layer.unit);
        upload(slot, image);
        layer.ids[slot] = id;
        layer.born[slot] = performance.now();
        earth.onload();
      }
      image.close();
    } catch {
      // Without a connection the coarser picture stays.
      layer.failed = performance.now();
    }
    layer.busy.delete(id);
  };
  /** Finds the tiles in view, nearest first, and asks for those that are missing. */
  const look = (layer, { lon, lat, rx, ry, moving }) => {
    const { across, side, name } = layer;
    const down = across / 2;
    const size = 360 / across;
    const middle = [(lon + 180) / size, (90 - lat) / size];
    const span = (centre, reach) => {
      let [a, b] = [Math.floor(centre - reach / size), Math.floor(centre + reach / size)];
      if (b - a >= side) [a, b] = [Math.round(centre - side / 2), Math.round(centre - side / 2) + side - 1];
      return Array.from({ length: b - a + 1 }, (_, i) => a + i);
    };
    layer.want = new Map();
    const found = [];
    for (const y of span(middle[1], ry)) {
      if (y < 0 || y >= down) continue;
      for (const col of span(middle[0], rx)) {
        const x = (col + across * 2) % across;
        if (!tiles.has(`${name}${x}-${y}`)) continue;
        const slot = (x % side) + (y % side) * side;
        const id = x + y * across;
        layer.want.set(slot, id);
        found.push({ x, y, slot, id, far: Math.hypot(col + 0.5 - middle[0], y + 0.5 - middle[1]) });
      }
    }
    if (moving || performance.now() - (layer.failed ?? -1e5) < 4000) return;
    if (!layer.made) {
      gl.activeTexture(gl.TEXTURE0 + layer.unit);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 5, gl.RGBA8, TILE, TILE, layer.slots);
      layer.made = true;
    }
    for (const { x, y, slot, id } of found.sort((a, b) => a.far - b.far))
      if (layer.ids[slot] !== id && !layer.busy.has(id) && layer.busy.size < 8) fetchTile(layer, slot, x, y, id);
  };
  for (const { unit } of layers) texture(unit, gl.TEXTURE_2D_ARRAY);

  earth.draw = ({ w, h, dpr, cx, cy, R, lon, lat, moving }) => {
    const [width, height] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    gl.viewport(0, 0, width, height);
    const rad = Math.PI / 180;
    const perDegree = R * dpr * rad; // pixels on the screen
    const strength = layers.map((l) => Math.max(0, Math.min(1, (perDegree - l.from) / (l.to - l.from))));
    const now = performance.now();
    let growing = false;
    layers.forEach((layer, i) => {
      if (strength[i] && tiles) {
        const ry = Math.min(80, Math.max(cy, h - cy) / (R * rad) + 1);
        const rx = Math.min(90, Math.max(cx, w - cx) / (R * rad) / Math.max(0.2, Math.cos(lat * rad)) + 1);
        look(layer, { lon, lat, rx, ry, moving });
      }
      const seen = Float32Array.from(layer.born, (t) => Math.min(1, (now - t) / FADE));
      growing ||= seen.some((s, k) => layer.ids[k] >= 0 && s < 1);
      gl.uniform1iv(U[layer.name + 'Ids'], layer.ids);
      gl.uniform1fv(U[layer.name + 'Seen'], seen);
    });
    gl.uniform2f(U.c, cx * dpr, (h - cy) * dpr);
    gl.uniform1f(U.R, R * dpr);
    gl.uniform4f(U.rot, Math.sin(lat * rad), Math.cos(lat * rad), Math.sin(lon * rad), Math.cos(lon * rad));
    gl.uniform2f(U.det, ...strength);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (growing) requestAnimationFrame(() => earth.onload());
  };
  return earth;
};
