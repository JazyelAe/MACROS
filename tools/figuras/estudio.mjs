// Motor de estudio para la pantalla de carga: el mismo cuerpo, con perspectiva, tres luces con sombra, fibras, venas, muñequeras y tela.
import { GLSL_CUERPO, GRUPOS } from './cuerpo.mjs';
import { armar, V } from './pose.mjs';
const N = 72;
let G = GLSL_CUERPO;
const cambia = (a, b) => { if (!G.includes(a)) throw new Error('No está: ' + a.slice(0, 80)); G = G.replace(a, b); };
// Pelo corto con la frente despejada
cambia('float linea=mix(-0.054,0.066,smoothstep(-0.082,0.056,q.z))-0.040*exp(-s*s)*smoothstep(0.030,0.060,q.x);', 'float linea=mix(-0.040,0.078,smoothstep(-0.080,0.050,q.z))-0.034*exp(-s*s)*smoothstep(0.030,0.060,q.x);');
cambia('vec3(0.0795,0.0985,0.0970))', 'vec3(0.0775,0.0965,0.0955))');
// Antebrazo: supinador largo, tendones y venas; muñequera
cambia('    return d; }\n/* Mano:', `    d=smin(d,huso(q,vec3(0.020,0.006,0.006),vec3(0.014,-0.160,0.010),0.027,0.55,vec3(0.0),1.0),0.012);
    d=smin(d,cono(q,vec3(-0.010,-0.150,0.018),vec3(-0.004,-0.235,0.017),0.006,0.0045),0.008);
    d=smin(d,cono(q,vec3(0.006,-0.150,0.018),vec3(0.005,-0.235,0.017),0.006,0.0045),0.008);
    d=smin(d,cono(q,vec3(0.030,-0.030,0.020),vec3(0.012,-0.120,0.030),0.0030,0.0026),0.0045);
    d=smin(d,cono(q,vec3(0.012,-0.120,0.030),vec3(0.019,-0.190,0.018),0.0026,0.0022),0.0045);
    d=smin(d,cono(q,vec3(0.034,-0.050,-0.012),vec3(0.028,-0.170,-0.010),0.0030,0.0022),0.0045);
    d=min(d,dVenda(q));
    return d; }
/* Mano:`);
cambia('float dAntebrazo(vec3 q){', `float dVenda(vec3 q){ float t=clamp(-q.y/0.262,0.0,1.0),g=length(q.xz-vec2(0.001,0.0))-mix(0.035,0.0235,t)-0.0070; g+=0.0011*sin(q.y*560.0); return smax(g,abs(q.y+0.212)-0.027,0.004); }
float dAntebrazo(vec3 q){`);
// Nudillos y tendones de la mano
cambia('      d=smin(d,cono(q,vec3(-0.036,-0.030,0.004),vec3(-0.010,-0.050,0.042),0.0145,0.0105),0.008);', `      d=smin(d,length(q-vec3(x,-0.079,-0.014))-0.0098,0.007); d=smin(d,cono(q,vec3(x*0.45,-0.022,-0.020),vec3(x,-0.076,-0.024),0.0030,0.0036),0.006);
      d=smin(d,cono(q,vec3(-0.036,-0.030,0.004),vec3(-0.010,-0.050,0.042),0.0145,0.0105),0.008);`);
// Codo: hueso más chico y tapado, para que no haga pico
cambia('d=smin(d,length(q-vec3(0.0,0.004,-0.020))-0.024,0.014);', 'd=smin(d,length(q-vec3(0.0,-0.004,-0.012))-0.026,0.022);');
cambia('    vec3 m=aH(j+2,p); if(length(m-vec3(0.0,-0.07,0.0))<0.12&&dMano(m,uAbre[s])<0.004) return 0.0; }', '    vec3 b=aH(j+1,p); if(abs(b.y+0.212)<0.031&&length(b.xz)<0.06&&dVenda(b)<0.0018) return 24.0;\n    vec3 m=aH(j+2,p); if(length(m-vec3(0.0,-0.07,0.0))<0.12&&dMano(m,uAbre[s])<0.004) return 0.0; }');

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p; gl_Position=vec4(p,0.0,1.0); }`;
const GEOM = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; layout(location=0) out vec4 g0; layout(location=1) out vec4 g1; layout(location=2) out vec4 g2; layout(location=3) out vec4 g3;
uniform vec4 uTorso[2]; uniform vec3 uCam,uX,uY,uZ; uniform float uTan,uAsp; uniform vec3 uL[3];
uniform int uN; uniform vec4 eA[${N}],eB[${N}],eC[${N}],eD[${N}];
${G}
float pieza(int i,vec3 p){
  vec4 A=eA[i],B=eB[i],C=eC[i]; int t=int(A.w+0.5);
  if(t==0) return cono(p,A.xyz,B.xyz,B.w,C.x);
  if(t==1){ vec3 d=B.xyz-A.xyz; float l=length(d); d/=l; vec3 q=p-A.xyz; float y=dot(q,d); vec2 w=vec2(length(q-d*y)-B.w+C.x,abs(y-l*0.5)-l*0.5+C.x); return min(max(w.x,w.y),0.0)+length(max(w,0.0))-C.x; }
  if(t==2){ vec3 y=eD[i].xyz,x=B.xyz,z=cross(x,y),q=p-A.xyz; return caja(vec3(dot(q,x),dot(q,y),dot(q,z)),C.xyz,B.w); }
  vec3 q=p-A.xyz; float y=dot(q,B.xyz); return length(vec2(length(q-B.xyz*y)-B.w,y))-C.x;
}
float equipo(vec3 p,out int cual){ float d=1e3; cual=-1; for(int i=0;i<uN;i++){ float e=pieza(i,p); if(e<d){ d=e; cual=i; } } return d; }
uniform float uR,uChico; uniform sampler2D tG;
vec3 K(int i){ return 0.5773*(2.0*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.0); }
/* 0 pasada gruesa · 1 avanzar · 2 normal · 3 oclusión · 4-6 sombra de cada luz · 7 piso */
void main(){
  vec3 o=uCam,d=normalize(uZ+uX*uv.x*uTan*uAsp+uY*uv.y*uTan),p=o,q=o,n=vec3(0.0); const float e=0.0009;
  int fase=uR>0.0?0:1,i=0,kk=-1; float t=0.0,ao=0.0,s=1.0,r=0.0,u=0.02,piso=0.0,res=-1.0,de=1e3; vec3 so=vec3(1.0); bool toco=false;
  if(fase==1){ t=texelFetch(tG,ivec2(gl_FragCoord.xy*uChico)/8,0).x; if(t<0.0){ i=999; t=0.0; } q=o+d*t; } else { t=0.6; q=o+d*t; }
  for(int paso=0;paso<330;paso++){
    int k; float eq=equipo(q,k),h=min(cuerpo(q),eq);
    if(fase==0){ float R=uR*t; if(h<R){ res=max(t-0.04,0.0); break; } t+=max((h-R)*0.85,0.012); if(t>9.5||++i>110) break; q=o+d*t; }
    else if(fase==1){
      if(i<900&&h<0.0004){ toco=true; de=eq>h+1e-5?1e3:eq; kk=k; p=q; fase=2; i=0; q=p+K(0)*e; }
      else { t+=h*0.80; i++; if(t>9.5||i>130){ if(d.y>-0.01) break; q=o-d*(o.y/d.y); if(length(q-vec3(0.0,0.0,-0.2))>2.4) break; p=q; fase=7; i=0; gLejos=0.30; q=p+uL[0]*0.02; u=0.02; } else q=o+d*t; } }
    else if(fase==2){ n+=K(i)*h; i++; if(i<4) q=p+K(i)*e; else { n=normalize(n); fase=3; i=1; r=0.012; q=p+n*r; } }
    else if(fase==3){ ao+=(r-min(h,q.y+0.02))*s; s*=0.66; i++; if(i<=6){ r=0.0070*float(i*i)+0.005; q=p+n*r; } else { fase=4; i=0; u=0.018; q=p+n*0.007+uL[0]*u; } }
    else if(fase<7){ int l=fase-4; float bl=l==0?7.0:10.0; so[l]=min(so[l],bl*h/u); if(so[l]<0.02||u>1.5||++i>30){ fase++; i=0; u=0.018; if(fase==7) break; q=p+n*0.007+uL[fase-4]*u; } else { u+=clamp(h,0.012,0.12); q=p+n*0.007+uL[l]*u; } }
    else { so.x=min(so.x,5.0*h/u); if(so.x<0.02||u>1.6||++i>40) break; u+=clamp(h,0.015,0.12); q=p+uL[0]*u; }
  }
  if(uR>0.0){ g0=vec4(res); return; }
  if(!toco){ g0=vec4(0.0,1.0,0.0,99.0); g1=vec4(-1.0,0.0,1.0,fase==7?clamp(so.x,0.0,1.0):1.0); g2=vec4(p,fase==7?1.0:0.0); g3=vec4(0.0); return; }
  ao=clamp(1.0-ao*4.2,0.0,1.0); so=clamp(so,0.0,1.0); float m; vec4 f=vec4(0.0); bool esEq=de<900.0; float cos_=0.0;
  if(esEq){ m=100.0+eC[kk].w; vec4 A=eA[kk],B=eB[kk]; f=vec4(p-A.xyz,float(kk)); }
  else { m=tela(p); if(m<0.0||(m>20.5&&m<21.5)){ float g=musculo(p,m<0.0?0.020:0.050); f=gFib; if(m<0.0) m=g; cos_=clamp((gSeg-gMin)/0.0055,0.0,1.0); if(abs(floor(gId+0.5)-floor(gOtro+0.5))<0.5) cos_=mix(0.22,1.0,cos_); if(m>20.5) f=vec4(aH(2,p),0.0); } else if(m>19.5&&m<20.5) f=vec4(aH(3,p),0.0); else if(m<0.5) f=vec4(aH(3,p),length(aH(3,p))<0.16?1.0:0.0); }
  g0=vec4(n,t); g1=vec4(m,cos_,ao,so.x); g2=f; g3=vec4(so.y,so.z,gId,gLado);
}`;
const RUIDO = `
float az(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ru(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(az(i),az(i+vec3(1,0,0)),f.x),mix(az(i+vec3(0,1,0)),az(i+vec3(1,1,0)),f.x),f.y),mix(mix(az(i+vec3(0,0,1)),az(i+vec3(1,0,1)),f.x),mix(az(i+vec3(0,1,1)),az(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
export const preludio = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 col; uniform sampler2D t0,t1,t2,t3; uniform vec2 uPx; uniform vec3 uCam,uX,uY,uZ; uniform float uTan,uAsp; uniform vec3 uL[3]; uniform float uAct[${GRUPOS.length}]; uniform float uK,uFz,uEsc; uniform vec3 uCad[6]; uniform int uEstilo; uniform float uVal[8];
${RUIDO}
float act(float m){ int i=int(m+0.5); return m>0.5&&m<${(GRUPOS.length - 0.5).toFixed(1)}?uAct[i]:0.0; }
vec4 G(vec2 q){ return texture(t0,q); }
vec3 mundo(vec2 q){ vec2 w=q*2.0-1.0; return uCam+normalize(uZ+uX*w.x*uTan*uAsp+uY*w.y*uTan)*G(q).w; }
/* Relieve fino: fibras, pelo, tela y moleteado, como altura en metros */
float alto(vec2 q){
  vec4 b=texture(t1,q),f=texture(t2,q); float m=b.x;
  if(m>0.5&&m<16.5){ float an=atan(f.y,f.x),ce=smoothstep(0.02,0.22,f.z)*smoothstep(0.98,0.78,f.z),R=length(f.xy); float ac=act(m); float nf=m<1.5?34.0:m<4.5?26.0:20.0; float w=an*nf+sin(f.z*9.0+an*3.0)*0.9+ru(vec3(an*6.0,f.z*5.0,m))*2.2; return (0.00008+0.00042*ac*uFz)*sin(w)*ce*smoothstep(0.004,0.02,R)*b.y+0.00022*ru(vec3(f.xy*160.0,f.z*24.0)); }
  if(m>19.5&&m<20.5){ vec3 c=f.xyz; return 0.00075*ru(c*vec3(420.0,300.0,300.0))+0.0010*ru(c*vec3(150.0,120.0,110.0)); }
  if(m>20.5&&m<21.5){ vec3 c=f.xyz; return 0.0060*ru(vec3(c.x*16.0+c.z*9.0,c.y*7.0,c.z*10.0))+0.0030*ru(vec3(c.x*36.0,c.y*13.0+c.x*20.0,c.z*24.0)); }
  if(m>99.5&&m<100.5){ vec3 c=f.xyz; float R=length(c.yz); if(R>0.0175) return 0.0; vec3 w=mundo(q); float x=abs(w.x),an=atan(c.y,c.z); if(x<0.185||(x>0.30&&x<0.32)||x>0.52) return 0.0; return 0.00035*(sin(w.x*900.0+an*9.0)*sin(w.x*900.0-an*9.0)); }
  if(m>101.5&&m<102.5){ return 0.0004*ru(f.xyz*330.0); }
  return 0.0; }
vec3 normal(vec2 q,vec4 a){ vec3 p=mundo(q),px=mundo(q+vec2(uPx.x,0.0)),py=mundo(q+vec2(0.0,uPx.y)); float h=alto(q),hx=alto(q+vec2(uPx.x,0.0)),hy=alto(q+vec2(0.0,uPx.y)); vec4 vx=G(q+vec2(uPx.x,0.0)),vy=G(q+vec2(0.0,uPx.y)); if(abs(vx.w-a.w)>0.02||abs(vy.w-a.w)>0.02) return a.xyz; vec3 dx=px-p,dy=py-p,n=a.xyz,r1=cross(dy,n),r2=cross(n,dx); float de=dot(dx,r1); vec3 g=sign(de)*(clamp(hx-h,-0.0012,0.0012)*r1+clamp(hy-h,-0.0012,0.0012)*r2); return normalize(abs(de)*n-g); }
float ggx(vec3 n,vec3 v,vec3 l,float r){ vec3 h=normalize(v+l); float a=r*r,a2=a*a,nh=max(dot(n,h),0.0),nv=max(dot(n,v),1e-3),nl=max(dot(n,l),0.0),d=nh*nh*(a2-1.0)+1.0,k=(r+1.0)*(r+1.0)/8.0; return a2/(3.1416*d*d)*(nv/(nv*(1.0-k)+k))*(nl/(nl*(1.0-k)+k))/(4.0*nv*max(nl,1e-3))*nl*mix(0.04,1.0,pow(1.0-max(dot(h,v),0.0),5.0))*25.0; }
float ac1(float s){ return clamp((s*(2.51*s+0.03))/(s*(2.43*s+0.59)+0.14),0.0,1.0); }
/* Curva de película sobre el canal mayor: el verde no se lava a menta con la luz fuerte */
vec3 aces(vec3 s){ float M=max(max(s.r,s.g),max(s.b,1e-4)),t=ac1(M); vec3 c=s/M*t; return mix(c,vec3(t),0.10*smoothstep(0.75,1.0,t)); }
float salto(vec4 c,vec4 v,vec2 o,vec3 vd){ if(c.w>50.0||v.w>50.0) return c.w>50.0&&v.w>50.0?0.0:1.0; float m=c.w*uTan*2.0*uPx.y,pc=-dot(c.xyz,uX*o.x+uY*o.y)*m/min(dot(c.xyz,vd),-0.03),pv=-dot(v.xyz,uX*o.x+uY*o.y)*m/min(dot(v.xyz,vd),-0.03),d=v.w-c.w; return min(abs(d),min(abs(d-pc),abs(d-pv))); }
/* x contorno, y pliegue, z orilla con el fondo */
vec3 borde(vec2 q,float w,vec3 vd){ vec4 c=G(q); vec3 s=vec3(0.0); for(int i=0;i<12;i++){ float a=float(i)*0.5236; vec2 o=vec2(cos(a),sin(a))*w; vec4 v=G(q+o*uPx); s.x=max(s.x,smoothstep(0.016,0.034,salto(c,v,o,vd))); if(v.w<50.0&&c.w<50.0) s.y=max(s.y,smoothstep(0.24,0.80,1.0-dot(v.xyz,c.xyz))); if((v.w>50.0)!=(c.w>50.0)) s.z+=1.0/12.0; } return s; }
float frontera(vec2 q,float w){ vec4 c=texture(t1,q); float m=c.x,f=0.0; if(m>98.0||m<0.5) return 0.0; for(int i=0;i<8;i++){ float a=float(i)*0.7854; float v=texture(t1,q+vec2(cos(a),sin(a))*uPx*w).x; if(v>=-0.5&&v<98.0&&abs(floor(v+0.5)-floor(m+0.5))>0.5) f+=0.125; } return f; }
`;
let gl, prog = {}, bufs, lienzo, uni = {};
const compila = (t, f) => { const s = gl.createShader(t); gl.shaderSource(s, f); gl.compileShader(s); return s; };
export function programa(nombre, f) { const p = gl.createProgram(), a = compila(gl.VERTEX_SHADER, VERT), b = compila(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(nombre + ': ' + (gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p) || 'sin detalle').slice(0, 1800)); prog[nombre] = p; uni[nombre] = new Map(); return p; }
const U = (p) => (n) => { const m = uni[p]; if (!m.has(n)) m.set(n, gl.getUniformLocation(prog[p], n)); return m.get(n); };
export function preparar(W, H) {
  lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H; gl = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('sin búfer flotante');
  const t = performance.now(); programa('geom', GEOM);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h, f, at, fb) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + at, gl.TEXTURE_2D, x, 0); return x; };
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const ts = [gl.RGBA32F, gl.RGBA32F, gl.RGBA32F, gl.RGBA16F].map((f, i) => tex(W, H, f, i)); gl.drawBuffers([0, 1, 2, 3].map((i) => gl.COLOR_ATTACHMENT0 + i)); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('búfer incompleto');
  const w8 = Math.ceil(W / 8), h8 = Math.ceil(H / 8), fg = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fg); const tg = tex(w8, h8, gl.RGBA32F, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
  bufs = { fb, ts, W, H, w8, h8, fg, tg }; return Math.round(performance.now() - t);
}
const TIPOS = { capsula: 0, cilindro: 1, caja: 2, aro: 3 };
/** cam: { ojo, mira, tan } en metros. luces: tres direcciones en el mundo. */
export function trazar(o, equipo, cam, luces, op = {}) {
  const r = armar(o), { W, H } = bufs, Z = V.norma(V.resta(cam.mira, cam.ojo)), X = V.norma(V.cruz(Z, [0, 1, 0])), Y = V.cruz(X, Z), u = U('geom'); gl.useProgram(prog.geom);
  gl.uniformMatrix4fv(u('uH[0]'), false, new Float32Array(r.matrices)); gl.uniform4fv(u('uTorso[0]'), r.torso.flatMap((p) => [...p, 0])); gl.uniform4fv(u('uMa[0]'), r.ma); gl.uniform4fv(u('uMb[0]'), r.mb); gl.uniform4fv(u('uMn[0]'), r.mn); gl.uniform1fv(u('uAbre[0]'), [0, 1].map((i) => (Array.isArray(o.abre) ? o.abre[i] : o.abre) ? 1 : 0)); gl.uniform1f(u('uRopa'), op.ropa ?? 1); gl.uniform1f(u('uChico'), op.chico ?? 1); gl.uniform1i(u('uParte'), 0);
  gl.uniform3fv(u('uCam'), cam.ojo); gl.uniform3fv(u('uX'), X); gl.uniform3fv(u('uY'), Y); gl.uniform3fv(u('uZ'), Z); gl.uniform1f(u('uTan'), cam.tan); gl.uniform1f(u('uAsp'), W / H); gl.uniform3fv(u('uL[0]'), luces.flatMap(V.norma));
  const ps = equipo(r), A = [], B = [], K = [], D = []; if (ps.length > N) console.warn('demasiadas piezas', ps.length);
  for (const p of ps.slice(0, N)) { A.push(...p.a, TIPOS[p.t]); B.push(...(p.b || [0, 0, 0]), p.r ?? 0); K.push(...(p.c || [p.r2 ?? p.r ?? 0, 0, 0]), p.m ?? 0); D.push(...(p.d || [0, 1, 0]), 0); }
  gl.uniform1i(u('uN'), Math.min(ps.length, N)); gl.uniform4fv(u('eA[0]'), A); gl.uniform4fv(u('eB[0]'), B); gl.uniform4fv(u('eC[0]'), K); gl.uniform4fv(u('eD[0]'), D);
  gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u('tG'), 0); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, bufs.fg); gl.viewport(0, 0, bufs.w8, bufs.h8); gl.uniform1f(u('uR'), cam.tan * 2 / bufs.h8 * 0.80); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindTexture(gl.TEXTURE_2D, bufs.tg); gl.bindFramebuffer(gl.FRAMEBUFFER, bufs.fb); gl.viewport(0, 0, W, H); gl.uniform1f(u('uR'), 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  r.vista = { X, Y, Z, ojo: cam.ojo, tan: cam.tan, luces }; return r;
}
/** Traza en W/n × H/n, para medir. */
export function trazarChico(o, equipo, cam, luces, op, n) {
  const { W, H, w8, h8 } = bufs, vp = gl.viewport.bind(gl); gl.viewport = (x, y, a, b) => vp(x, y, ...(a === w8 && b === h8 ? [w8, h8] : [Math.round(W / n), Math.round(H / n)])); try { return trazar(o, equipo, cam, luces, { ...op, chico: n }); } finally { gl.viewport = vp; }
}
export const contexto = () => gl, elPrograma = (n) => prog[n];
/** Lee la textura i de lo último que se trazó, w × w. */
export function leer(i, w, a) { gl.bindFramebuffer(gl.FRAMEBUFFER, bufs.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, w, w, gl.RGBA, gl.FLOAT, a); }
/** Qué ocupa la figura (y lo que carga) en la foto, en −1…1: { figura, todo } = [x0, y0, x1, y1]. Traza en chico. */
export function medir(o, equipo, cam, luces, op = {}) {
  const { W, H, fb, w8, h8 } = bufs, n = 4, w = Math.round(W / n), h = Math.round(H / n), vp = gl.viewport.bind(gl); let paso = 0;
  gl.viewport = (x, y, a, b) => vp(x, y, ...(a === w8 && b === h8 ? [w8, h8] : [w, h])); try { trazar(o, equipo, cam, luces, { ...op, chico: n }); } finally { gl.viewport = vp; }
  const px = new Float32Array(w * h * 4), mt = new Float32Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, px); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, mt);
  const f = [9, 9, -9, -9], c = [9, 9, -9, -9], mete = (q, x, y) => { q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], y); q[2] = Math.max(q[2], x); q[3] = Math.max(q[3], y); };
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] < 50) { const x = ((i % w) + 0.5) / w * 2 - 1, y = ((i / w | 0) + 0.5) / h * 2 - 1, m = mt[i * 4]; mete(c, x, y); if (m < 99 || (m < 101.5 && !op.fijo)) mete(f, x, y); }
  return { figura: f, todo: c };
}
export function pintar(nombre, r, activos, { k = 0, fz = 0, esc = 2, estilo = 0, val = [], rel = 1, claro = false, lado = 0 } = {}) {
  const u = U(nombre), v = r.vista; gl.useProgram(prog[nombre]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, bufs.W, bufs.H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  bufs.ts.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u('t' + i), i); });
  gl.uniform2f(u('uPx'), 1 / bufs.W, 1 / bufs.H); gl.uniform3fv(u('uCam'), v.ojo); gl.uniform3fv(u('uX'), v.X); gl.uniform3fv(u('uY'), v.Y); gl.uniform3fv(u('uZ'), v.Z); gl.uniform1f(u('uTan'), v.tan); gl.uniform1f(u('uAsp'), bufs.W / bufs.H); gl.uniform3fv(u('uL[0]'), v.luces.flatMap(V.norma)); gl.uniform1fv(u('uAct[0]'), GRUPOS.map((g) => activos[g] ?? 0)); gl.uniform1f(u('uK'), k); gl.uniform1f(u('uFz'), fz); gl.uniform1f(u('uRel'), rel); gl.uniform1f(u('uClaro'), claro ? 1 : 0); gl.uniform1f(u('uLado'), lado); gl.uniform1f(u('uEsc'), esc); gl.uniform1i(u('uEstilo'), estilo); gl.uniform3fv(u('uCad[0]'), [r.torax.o, r.hombros[0], r.codos[0], r.munecas[0], r.palma[0], [0.80, r.palma[0][1], r.palma[0][2]]].flat()); gl.uniform1fv(u('uVal[0]'), Array.from({ length: 8 }, (_, i) => val[i] ?? 0));
  gl.drawArrays(gl.TRIANGLES, 0, 3); return lienzo;
}
export const fin = () => gl.finish();
export { V, GRUPOS };
export const CUERPO_ESTUDIO = G;
