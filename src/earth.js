// Satellite view: a sphere in WebGL2. A 4096 px base image, with sharp tiles on top where you look (24 x 12, four per file).
export const Earth = (cv) => {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const FS = `#version 300 es
precision highp float;precision highp sampler2D;out vec4 o;uniform vec2 c;uniform float R;uniform vec4 rot;uniform vec3 sun,sky;uniform float dim,det;uniform sampler2D base,night,tile;uniform int ids[16];
const float PI=3.14159265;
void main(){vec2 p=(gl_FragCoord.xy-c)/R;float r2=dot(p,p),r=sqrt(r2),aa=1.2/R;
 vec3 halo=mix(vec3(.62,.82,1.),sky,.25);float h=exp(-max(r-1.,0.)*26.)*.75;vec3 bg=mix(sky,halo,h);
 if(r>1.+aa){o=vec4(bg,1);return;}
 vec3 v=vec3(p,sqrt(max(0.,1.-r2)));
 // rot = sin/cos latitude, sin/cos longitude
 float y=v.y*rot.y+v.z*rot.x,z=-v.y*rot.x+v.z*rot.y,x=v.x;vec3 w=vec3(z*rot.w-x*rot.z,z*rot.z+x*rot.w,y);
 vec2 uv=vec2(atan(w.y,w.x)/(2.*PI)+.5,.5-asin(clamp(w.z,-1.,1.))/PI),dx=dFdx(uv),dy=dFdy(uv);dx.x-=round(dx.x);dy.x-=round(dy.x);
 vec3 day=textureGrad(base,uv,dx,dy).rgb;
 if(det>.0){vec2 t=uv*vec2(24.,12.);ivec2 i=ivec2(floor(t));i.x=(i.x+24)%24;ivec2 s=i%4;if(ids[s.x+s.y*4]==i.x+i.y*24){vec2 f=clamp(fract(t),.0006,.9994);vec3 d=textureGrad(tile,(vec2(s)+f)/4.,dx*6.,dy*3.).rgb;day=mix(day,d,det);}}
 day=pow(day,vec3(.92))*1.08;
 float e=dot(w,sun),n=smoothstep(.12,-.2,e),g=exp(-pow((e-.03)*7.,2.));
 vec3 lit=day*mix(vec3(1),vec3(1.16,.86,.68),g*.8);float L=dot(day,vec3(.3,.59,.11));
 vec3 dark=mix(vec3(L),day,.35)*vec3(.24,.32,.56)*dim;float l=textureGrad(night,uv,dx,dy).r;dark+=vec3(1.,.76,.42)*l*.95;
 vec3 col=mix(lit,dark,n)*mix(.55,1.,pow(v.z,.32));float rim=pow(1.-v.z,3.4);col=mix(col,vec3(.55,.78,1.)*mix(1.,.45,n),rim*.55);
 o=vec4(mix(col,bg,smoothstep(1.-aa,1.+aa,r)),1);}`;
  const sh = (t, s) => {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x));
    return x;
  };
  const pr = gl.createProgram();
  gl.attachShader(
    pr,
    sh(
      gl.VERTEX_SHADER,
      '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}',
    ),
  );
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  gl.useProgram(pr);
  const u = (n) => gl.getUniformLocation(pr, n),
    U = Object.fromEntries('c R rot sun sky dim det base night tile ids'.split(' ').map((n) => [n, u(n)]));
  const tex = (n, f) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + n);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const a = gl.getExtension('EXT_texture_filter_anisotropic');
    a && gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  };
  tex(0);
  tex(1);
  tex(2);
  gl.activeTexture(gl.TEXTURE2);
  gl.texStorage2D(gl.TEXTURE_2D, 6, gl.RGBA8, 4096, 4096);
  gl.uniform1i(U.base, 0);
  gl.uniform1i(U.night, 1);
  gl.uniform1i(U.tile, 2);
  const pic = async (s) => createImageBitmap(await (await fetch(s)).blob());
  let have = null,
    ready = false,
    det = 0,
    ids = new Int32Array(16).fill(-1),
    busy = new Set();
  const E = { ready: false, onload: () => {} };
  E.load = async () => {
    const [b, n, t] = await Promise.all([
      pic('earth/base.jpg'),
      pic('earth/night.jpg'),
      fetch('earth/tiles.json').then((r) => r.json()),
    ]);
    [
      [0, b],
      [1, n],
    ].forEach(([i, m]) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m);
      gl.generateMipmap(gl.TEXTURE_2D);
      m.close();
    });
    have = new Set(t);
    E.ready = true;
    E.onload();
  };
  const blocks = new Map();
  let want = new Map();
  const fetchTile = async (x, y, k) => {
    busy.add(k);
    try {
      const n = (x >> 1) + '-' + (y >> 1);
      if (!blocks.has(n)) {
        blocks.set(n, pic(`earth/b${n}.jpg`));
        if (blocks.size > 8) {
          const o = blocks.keys().next().value;
          blocks
            .get(o)
            .then((b) => b.close())
            .catch(() => {});
          blocks.delete(o);
        }
      }
      const m = await createImageBitmap(await blocks.get(n), (x % 2) * 1024, (y % 2) * 1024, 1024, 1024);
      if (want.get(((k % 24) % 4) + (((k / 24) | 0) % 4) * 4) === k) {
        const s = (x % 4) + (y % 4) * 4;
        gl.activeTexture(gl.TEXTURE2);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, (x % 4) * 1024, (y % 4) * 1024, gl.RGBA, gl.UNSIGNED_BYTE, m);
        gl.generateMipmap(gl.TEXTURE_2D);
        ids[s] = k;
        E.onload();
      }
      m.close();
    } catch {
      blocks.delete((x >> 1) + '-' + (y >> 1));
    }
    busy.delete(k);
  };
  E.draw = ({ w, h, dpr, cx, cy, R, lon, lat, sun, sky, dim, moving }) => {
    if ((cv.width !== w * dpr) | 0 || (cv.height !== h * dpr) | 0) {
      cv.width = w * dpr;
      cv.height = h * dpr;
    }
    gl.viewport(0, 0, cv.width, cv.height);
    const D = Math.PI / 180,
      pd = R * dpr * D;
    det = Math.max(0, Math.min(1, (pd - 13) / 8));
    if (det > 0 && have) {
      const rx = Math.min(28, w / 2 / (R * D) / Math.max(0.25, Math.cos(lat * D)) + 3),
        ry = Math.min(28, h / 2 / (R * D) + 3);
      want = new Map();
      const x0 = Math.floor((lon - rx + 180) / 15),
        x1 = Math.min(x0 + 3, Math.floor((lon + rx + 180) / 15)),
        y0 = Math.max(0, Math.floor((90 - lat - ry) / 15)),
        y1 = Math.min(11, y0 + 3, Math.floor((90 - lat + ry) / 15));
      for (let y = y0; y <= y1; y++)
        for (let a = x0; a <= x1; a++) {
          const x = (a + 48) % 24,
            k = x + y * 24;
          want.set((x % 4) + (y % 4) * 4, k);
          if (!moving && ids[(x % 4) + (y % 4) * 4] !== k && !busy.has(k) && have.has((x >> 1) + '-' + (y >> 1)))
            fetchTile(x, y, k);
        }
    }
    gl.uniform2f(U.c, cx * dpr, (h - cy) * dpr);
    gl.uniform1f(U.R, R * dpr);
    gl.uniform4f(U.rot, Math.sin(lat * D), Math.cos(lat * D), Math.sin(lon * D), Math.cos(lon * D));
    const a = sun[0] * D,
      b = sun[1] * D;
    gl.uniform3f(U.sun, Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b));
    gl.uniform3f(U.sky, ...sky.map((v) => v / 255));
    gl.uniform1f(U.dim, dim);
    gl.uniform1f(U.det, det);
    gl.uniform1iv(U.ids, ids);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return E;
};
