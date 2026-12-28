// De la figura por distancias a mallas de triángulos que se pueden mover en vivo. Solo el lado derecho (x ≥ 0): el otro es su espejo.
import { CUERPO_ESTUDIO } from './estudio.mjs';
import { NT, NB, GRUPOS } from '../figuras/cuerpo.mjs';
import { armar, V } from '../figuras/pose.mjs';
import { postura, equipo, LUCES } from './escena.mjs';
const NE = 72;
let G = CUERPO_ESTUDIO;
const cambia = (a, b) => { if (!G.includes(a)) throw new Error('No está: ' + a.slice(0, 90)); G = G.replace(a, b); };
cambia('dPelo(k)+(uRopa>0.5?0.0:0.006)', 'dPelo(k)+(uRopa>0.5?0.0:9.0)');
cambia('d=min(d,dVenda(q));', 'if(uRopa>0.5) d=min(d,dVenda(q));');
cambia('    vec3 z=aH(j+5,p); float bz=length(z-vec3(0.0,-0.03,0.05))-0.18;\n    d=bz<0.04+gLejos?smin(d,dPie(z),0.010):min(d,bz+0.02);', '    if(uRopa>0.5){ vec3 z=aH(j+5,p); float bz=length(z-vec3(0.0,-0.03,0.05))-0.18;\n    d=bz<0.04+gLejos?smin(d,dPie(z),0.010):min(d,bz+0.02); }');
// Pelo con mechones que salen del remolino; nada de casco. Oreja con su hueco. Tenis con boca, talón y empeine.
cambia('float dPelo(vec3 q){ q.x=abs(q.x);', `float az_(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ru_(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(az_(i),az_(i+vec3(1,0,0)),f.x),mix(az_(i+vec3(0,1,0)),az_(i+vec3(1,1,0)),f.x),f.y),mix(mix(az_(i+vec3(0,0,1)),az_(i+vec3(1,0,1)),f.x),mix(az_(i+vec3(0,1,1)),az_(i+vec3(1,1,1)),f.x),f.y),f.z); }
float mechon(vec3 q){ vec2 e=q.xz-vec2(0.013,-0.052); float r=length(e),a=atan(e.x,e.y)+r*3.4+(ru_(q*14.0+4.0)-0.5)*0.35; vec3 c=vec3(cos(a),sin(a),0.0); float s=(q.z-0.017)/0.012,ax=abs(q.x),li=mix(-0.040,0.078,smoothstep(-0.080,0.050,q.z))-0.034*exp(-s*s)*smoothstep(0.030,0.060,ax),b=smoothstep(0.0,0.034,q.y-li);
  float g=ru_(c*7.0+vec3(3.0,1.0,r*26.0)),m=ru_(c*17.0+vec3(7.0,5.0,r*44.0+q.y*20.0)),u=ru_(c*33.0+vec3(1.0,8.0,r*70.0+q.y*30.0)); return b*(0.0036+0.0100*(g-0.40)*smoothstep(0.004,0.030,r)+0.0050*(m-0.5)+0.0022*(u-0.5)); }
float dPelo(vec3 q){ q.x=abs(q.x);`);
cambia('d=smin(d,elip(q,vec3(0.076,-0.010,-0.008),vec3(0.008,0.029,0.018)),0.006);', `{ vec3 o=q-vec3(0.071,-0.008,-0.012); o.xz=vec2(0.88*o.x+0.47*o.z,-0.47*o.x+0.88*o.z); o.xy=vec2(0.97*o.x-0.22*o.y,0.22*o.x+0.97*o.y); d=smin(d,elip(o,vec3(0.0065,0.0,0.002),vec3(0.0072,0.0290,0.0170)),0.006); d=smax(d,-elip(o,vec3(0.0135,0.001,0.006),vec3(0.0062,0.0195,0.0095)),0.004); }`);
cambia('d=smin(d,cono(q,vec3(0.0,-0.004,-0.004),vec3(0.0,-0.040,0.070),0.040,0.030),0.040);', 'd=smin(d,cono(q,vec3(0.0,-0.004,0.008),vec3(0.0,-0.043,0.076),0.0315,0.0285),0.032);');
cambia('d=smin(d,cono(q,vec3(0.0,0.014,-0.008),vec3(0.0,-0.034,-0.030),0.041,0.040),0.026);', 'd=smin(d,cono(q,vec3(0.0,-0.002,-0.020),vec3(0.0,-0.046,-0.030),0.0300,0.0360),0.022); d=smax(d,q.y-0.013-0.45*max(-q.z-0.028,0.0)-0.35*max(q.z-0.012,0.0),0.006);');
const PARTE = `uniform int uPieza;
/* 0 piel · 1 pelo · 2 short · 3 muñequera · 4 tenis · 5 suela · 9 todo */
float parte(vec3 p){
  if(uPieza==1){ vec3 q=aH(3,p); float d=dPelo(q); return abs(d)<0.035?d-mechon(q):d; }
  if(uPieza==2){ vec3 v=aH(2,p),u=aH(7,p); return min(smax(cadera_(p,v,v.x>0.0?0:${NT})-0.012,v.y-0.070+0.02*v.z,0.008),smax(dMuslo(u)-0.013-0.010*smoothstep(-0.02,-0.20,u.y),-(u.y+0.232),0.006)); }
  if(uPieza==3) return dVenda(aH(5,p));
  if(uPieza==4) return dPie(aH(9,p));
  if(uPieza==5) return dSuela(aH(9,p));
  if(uPieza==6) return caja(p-vec3(0.0,0.392,-0.21),vec3(0.150,0.036,0.575),0.028);
  if(uPieza==7){ float d=cono(p,vec3(0.0,0.336,-0.64),vec3(0.0,0.336,0.24),0.026,0.026); for(int i=0;i<2;i++){ float z=i==0?-0.60:0.20; d=min(d,min(cono(p,vec3(0.0,0.336,z),vec3(0.0,0.034,z),0.026,0.026),cono(p,vec3(-0.24,0.028,z),vec3(0.24,0.028,z),0.026,0.026))); } return d; }
  return cuerpo(p); }`;
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.0,1.0); }`;
const CAB = `#version 300 es
precision highp float; precision highp int; uniform vec4 uTorso[2];
${G}
${PARTE}
uniform sampler2D tP,tN; uniform int uAncho,uModo; uniform vec3 uO; uniform float uH_,uE; uniform ivec3 uD; uniform int uDesde;
vec3 K(int i){ return 0.5773*(2.0*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.0); }`;
/* modo 0: distancia en una rejilla · 1: normal y distancia en puntos */
const MIDE = `${CAB}
out vec4 col;
void main(){ ivec2 f=ivec2(gl_FragCoord.xy); int n=f.y*uAncho+f.x+uDesde; vec3 p;
  if(uModo==0){ int x=n%uD.x,y=(n/uD.x)%uD.y,z=n/(uD.x*uD.y); if(z>=uD.z){ col=vec4(1.0); return; } p=uO+vec3(x,y,z)*uH_; } else p=texelFetch(tP,f,0).xyz;
  vec3 g=vec3(0.0); float d=0.0; int m=uModo==0?1:5; for(int i=0;i<m;i++){ float h=parte(i==m-1?p:p+K(i)*uE); if(i==m-1) d=h; else g+=K(i)*h; }
  col=uModo==0?vec4(d):vec4(normalize(g+1e-9),d); }`;
/* distancia a cada hueso, para saber qué mueve a cada punto */
const HUESO = `${CAB}
layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c;
void main(){ vec3 p=texelFetch(tP,ivec2(gl_FragCoord.xy),0).xyz; a=vec4(dTorax(aH(0,p)),dCintura(aH(1,p)),dPelvis(aH(2,p)),dCabeza(aH(3,p))); b=vec4(dBrazo(aH(4,p),p,${2 * NT}),dAntebrazo(aH(5,p)),dMano(aH(6,p),0.0),dMuslo(aH(7,p))); c=vec4(dPierna(aH(8,p)),dPie(aH(9,p)),0.0,0.0); }`;
/* músculo de cada punto y qué tan lejos está del vecino */
const MUSC = `${CAB}
out vec4 col; void main(){ vec3 p=texelFetch(tP,ivec2(gl_FragCoord.xy),0).xyz; float g=musculo(p,0.020); col=vec4(g,clamp((gSeg-gMin)/0.013,0.0,1.0),0.0,0.0); }`;
const HORNO = `${CAB}
uniform int uN; uniform vec4 eA[${NE}],eB[${NE}],eC[${NE}],eD[${NE}]; uniform vec3 uL[3]; out vec4 col;
float pieza(int i,vec3 p){ vec4 A=eA[i],B=eB[i],C=eC[i]; int t=int(A.w+0.5); if(t==0) return cono(p,A.xyz,B.xyz,B.w,C.x);
  if(t==1){ vec3 d=B.xyz-A.xyz; float l=length(d); d/=l; vec3 q=p-A.xyz; float y=dot(q,d); vec2 w=vec2(length(q-d*y)-B.w+C.x,abs(y-l*0.5)-l*0.5+C.x); return min(max(w.x,w.y),0.0)+length(max(w,0.0))-C.x; }
  if(t==2){ vec3 y=eD[i].xyz,x=B.xyz,z=cross(x,y),q=p-A.xyz; return caja(vec3(dot(q,x),dot(q,y),dot(q,z)),C.xyz,B.w); } vec3 q=p-A.xyz; float y=dot(q,B.xyz); return length(vec2(length(q-B.xyz*y)-B.w,y))-C.x; }
void main(){ ivec2 f=ivec2(gl_FragCoord.xy); vec3 p=texelFetch(tP,f,0).xyz,n=texelFetch(tN,f,0).xyz,q; float ao=0.0,s=1.0,r=0.012,u=0.02; vec3 so=vec3(1.0); int fase=0,i=1; q=p+n*r;
  for(int paso=0;paso<130;paso++){ float h=cuerpo(q); for(int j=0;j<uN;j++) h=min(h,pieza(j,q));
    if(fase==0){ ao+=(r-min(h,q.y+0.02))*s; s*=0.66; i++; if(i<=6){ r=0.0070*float(i*i)+0.005; q=p+n*r; } else { fase=1; i=0; q=p+n*0.009+uL[0]*u; } }
    else { vec3 L=fase==1?uL[0]:fase==2?uL[1]:uL[2]; float x=(fase==1?6.0:8.0)*h/u,y=1.0; if(fase==1){ so.x=min(so.x,x); y=so.x; } else if(fase==2){ so.y=min(so.y,x); y=so.y; } else { so.z=min(so.z,x); y=so.z; } i++; if(y<0.02||u>1.4||i>34){ fase++; i=0; u=0.02; if(fase==4) break; q=p+n*0.009+(fase==2?uL[1]:uL[2])*u; } else { u+=clamp(h,0.012,0.12); q=p+n*0.009+L*u; } } }
  col=vec4(clamp(1.0-ao*4.2,0.0,1.0),clamp(so,0.0,1.0)); }`;
let gl, P = {}, vb;
const W = 2048;
function programa(n, f) { const s = (t, c) => { const x = gl.createShader(t); gl.shaderSource(x, c); gl.compileShader(x); return x; }, p = gl.createProgram(), b = s(gl.FRAGMENT_SHADER, f); gl.attachShader(p, s(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(n + ': ' + (gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p) || '¿?').slice(0, 1500)); P[n] = { p, u: new Map() }; }
const u = (n, x) => { const q = P[n]; if (!q.u.has(x)) q.u.set(x, gl.getUniformLocation(q.p, x)); return q.u.get(x); };
export function abrir() {
  gl = document.createElement('canvas').getContext('webgl2'); if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('sin flotante');
  programa('mide', MIDE); programa('hueso', HUESO); programa('horno', HORNO); programa('musc', MUSC); vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}
const tex = (w, h, datos = null) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, datos); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
function lienzo(w, h, n = 1) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const t = Array.from({ length: n }, (_, i) => { const x = tex(w, h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); return x; }); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.bindTexture(gl.TEXTURE_2D, null); return { f, t, w, h, quita() { t.forEach((x) => gl.deleteTexture(x)); gl.deleteFramebuffer(f); } }; }
function pose(n, r, ropa, pieza) { gl.useProgram(P[n].p); gl.uniformMatrix4fv(u(n, 'uH[0]'), false, new Float32Array(r.matrices)); gl.uniform4fv(u(n, 'uTorso[0]'), r.torso.flatMap((p) => [...p, 0])); gl.uniform4fv(u(n, 'uMa[0]'), r.ma); gl.uniform4fv(u(n, 'uMb[0]'), r.mb); gl.uniform4fv(u(n, 'uMn[0]'), r.mn); gl.uniform1fv(u(n, 'uAbre[0]'), [0, 0]); gl.uniform1f(u(n, 'uRopa'), ropa); gl.uniform1i(u(n, 'uParte'), 0); gl.uniform1i(u(n, 'uPieza'), pieza); }
/** Distancias en una rejilla. */
export function rejilla(r, pieza, o, h, d) {
  const total = d[0] * d[1] * d[2], sal = new Float32Array(total), L = lienzo(W, W), px = new Float32Array(W * W * 4); pose('mide', r, pieza === 0 ? 0 : 1, pieza); gl.uniform1i(u('mide', 'uAncho'), W); gl.uniform1i(u('mide', 'uModo'), 0); gl.uniform3fv(u('mide', 'uO'), o); gl.uniform1f(u('mide', 'uH_'), h); gl.uniform3iv(u('mide', 'uD'), d); gl.viewport(0, 0, W, W);
  for (let i = 0; i < total; i += W * W) { gl.uniform1i(u('mide', 'uDesde'), i); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, W, W, gl.RGBA, gl.FLOAT, px); const n = Math.min(W * W, total - i); for (let k = 0; k < n; k++) sal[i + k] = px[k * 4]; }
  L.quita(); return sal;
}
const enTex = (p) => { const n = p.length / 3, w = Math.min(1024, n), h = Math.ceil(n / w), a = new Float32Array(w * h * 4); for (let i = 0; i < n; i++) { a[i * 4] = p[i * 3]; a[i * 4 + 1] = p[i * 3 + 1]; a[i * 4 + 2] = p[i * 3 + 2]; } return { t: tex(w, h, a), w, h, n }; };
/** → Float32Array [nx, ny, nz, d] por punto. */
export function normales(p, r, pieza, e = 0.0015) { const T = enTex(p), L = lienzo(T.w, T.h), px = new Float32Array(T.w * T.h * 4); pose('mide', r, pieza === 0 ? 0 : 1, pieza); gl.uniform1i(u('mide', 'uAncho'), T.w); gl.uniform1i(u('mide', 'uModo'), 1); gl.uniform1i(u('mide', 'uDesde'), 0); gl.uniform1f(u('mide', 'uE'), e); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(u('mide', 'tP'), 0); gl.viewport(0, 0, T.w, T.h); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.FLOAT, px); L.quita(); gl.deleteTexture(T.t); return px; }
export function musculos(p, r) { const T = enTex(p), L = lienzo(T.w, T.h), px = new Float32Array(T.w * T.h * 4); pose('musc', r, 0, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(u('musc', 'tP'), 0); gl.viewport(0, 0, T.w, T.h); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.FLOAT, px); L.quita(); gl.deleteTexture(T.t); return px; }
export function huesos(p, r) { const T = enTex(p), L = lienzo(T.w, T.h, 3), sal = new Float32Array(T.n * 10); pose('hueso', r, 0, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(u('hueso', 'tP'), 0); gl.viewport(0, 0, T.w, T.h); gl.drawArrays(gl.TRIANGLES, 0, 3); const px = new Float32Array(T.w * T.h * 4); for (let k = 0; k < 3; k++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.FLOAT, px); for (let i = 0; i < T.n; i++) for (let j = 0; j < 4 && k * 4 + j < 10; j++) sal[i * 10 + k * 4 + j] = px[i * 4 + j]; } gl.readBuffer(gl.COLOR_ATTACHMENT0); L.quita(); gl.deleteTexture(T.t); return sal; }
const TIPOS = { capsula: 0, cilindro: 1, caja: 2, aro: 3 };
/** Oclusión y sombra de cada luz, por punto, con todo el cuerpo y el equipo. */
export function hornear(p, nn, k) {
  const r = armar(postura(k)), T = enTex(p), N3 = new Float32Array(p.length); for (let i = 0; i < p.length / 3; i++) for (let j = 0; j < 3; j++) N3[i * 3 + j] = nn[i * 4 + j]; const Tn = enTex(N3), L = lienzo(T.w, T.h), px = new Float32Array(T.w * T.h * 4); pose('horno', r, 1, 9);
  const A = [], B = [], C = [], D = [], ps = equipo(k)(r); for (const q of ps) { A.push(...q.a, TIPOS[q.t]); B.push(...(q.b || [0, 0, 0]), q.r ?? 0); C.push(...(q.c || [q.r2 ?? q.r ?? 0, 0, 0]), q.m ?? 0); D.push(...(q.d || [0, 1, 0]), 0); } gl.uniform1i(u('horno', 'uN'), ps.length); gl.uniform4fv(u('horno', 'eA[0]'), A); gl.uniform4fv(u('horno', 'eB[0]'), B); gl.uniform4fv(u('horno', 'eC[0]'), C); gl.uniform4fv(u('horno', 'eD[0]'), D); gl.uniform3fv(u('horno', 'uL[0]'), LUCES.flatMap(V.norma));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(u('horno', 'tP'), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, Tn.t); gl.uniform1i(u('horno', 'tN'), 1); gl.viewport(0, 0, T.w, T.h); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.FLOAT, px); L.quita(); gl.deleteTexture(T.t); gl.deleteTexture(Tn.t); gl.activeTexture(gl.TEXTURE0); return px.slice(0, T.n * 4);
}
/** Redes de superficie: un vértice por celda que cruza la superficie. → { p: Float32Array, t: Uint32Array } */
export function redes(v, d, o, h) {
  const [nx, ny, nz] = d, id = new Int32Array(nx * ny * nz).fill(-1), p = [], t = [], I = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let m = 0; const q = []; for (let c = 0; c < 8; c++) { const w = v[I(x + (c & 1), y + ((c >> 1) & 1), z + (c >> 2))]; q.push(w); if (w < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { if (a & e) continue; const b = a | e, va = q[a], vb = q[b]; if ((va < 0) === (vb < 0)) continue; const s = va / (va - vb); sx += (a & 1) + (e === 1 ? s : 0); sy += ((a >> 1) & 1) + (e === 2 ? s : 0); sz += (a >> 2) + (e === 4 ? s : 0); n++; }
    id[I(x, y, z)] = p.length / 3; p.push(o[0] + (x + sx / n) * h, o[1] + (y + sy / n) * h, o[2] + (z + sz / n) * h);
  }
  const cara = (a, b, c, e, inv) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (inv) t.push(a, c, b, a, e, c); else t.push(a, b, c, a, c, e); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const w = v[I(x, y, z)] < 0;
    if (w !== v[I(x + 1, y, z)] < 0) cara(id[I(x, y - 1, z - 1)], id[I(x, y, z - 1)], id[I(x, y, z)], id[I(x, y - 1, z)], !w);
    if (x > 0 && w !== v[I(x, y + 1, z)] < 0) cara(id[I(x - 1, y, z - 1)], id[I(x - 1, y, z)], id[I(x, y, z)], id[I(x, y, z - 1)], !w);
    if (x > 0 && w !== v[I(x, y, z + 1)] < 0) cara(id[I(x - 1, y - 1, z)], id[I(x, y - 1, z)], id[I(x, y, z)], id[I(x - 1, y, z)], !w);
  }
  return { p: new Float32Array(p), t: new Uint32Array(t) };
}
export { armar, V, GRUPOS, NT, NB };
