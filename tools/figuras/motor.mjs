// Motor: traza el cuerpo y el equipo por rayos (WebGL2) a un búfer con normal, profundidad y músculo, y lo pinta en el estilo pedido.
import { GLSL_CUERPO, GRUPOS } from './cuerpo.mjs';
import { armar, V } from './pose.mjs';
const N = 56;   // piezas de equipo

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p; gl_Position=vec4(p,0.0,1.0); }`;
const GEOM = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; layout(location=0) out vec4 g0; layout(location=1) out vec4 g1; layout(location=2) out vec4 g2;
uniform vec4 uTorso[2]; uniform vec3 uCam,uX,uY,uZ; uniform float uAlto; uniform vec3 uLuz;
uniform int uN; uniform vec4 eA[${N}],eB[${N}],eC[${N}],eD[${N}];
${GLSL_CUERPO}
float pieza(int i,vec3 p){
  vec4 A=eA[i],B=eB[i],C=eC[i]; int t=int(A.w+0.5);
  if(t==0) return cono(p,A.xyz,B.xyz,B.w,C.x);
  if(t==1){ vec3 d=B.xyz-A.xyz; float l=length(d); d/=l; vec3 q=p-A.xyz; float y=dot(q,d); vec2 w=vec2(length(q-d*y)-B.w+C.x,abs(y-l*0.5)-l*0.5+C.x); return min(max(w.x,w.y),0.0)+length(max(w,0.0))-C.x; }
  if(t==2){ vec3 y=eD[i].xyz,x=B.xyz,z=cross(x,y),q=p-A.xyz; return caja(vec3(dot(q,x),dot(q,y),dot(q,z)),C.xyz,B.w); }
  vec3 q=p-A.xyz; float y=dot(q,B.xyz); return length(vec2(length(q-B.xyz*y)-B.w,y))-C.x;
}
float equipo(vec3 p,out int cual){ float d=1e3; cual=-1; for(int i=0;i<uN;i++){ float e=pieza(i,p); if(e<d){ d=e; cual=i; } } return d; }
uniform float uR; uniform sampler2D tG;
vec3 K(int i){ return 0.5773*(2.0*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.0); }
/* Un solo bucle por fases, para que el cuerpo se incluya una vez: 0 pasada gruesa · 1 avanzar el rayo · 2 normal · 3 oclusión · 4 sombra · 5 sombra en el piso */
void main(){
  vec3 o=uCam+uX*uv.x*uAlto+uY*uv.y*uAlto,d=uZ,p=o,q=o,n=vec3(0.0); const float e=0.0012;   // cámara ortográfica: sin deformar las proporciones
  int fase=uR>0.0?0:1,i=0,kk=-1; float t=0.0,ao=0.0,so=1.0,s=1.0,r=0.0,u=0.02,piso=0.0,res=-1.0,de=1e3; bool toco=false;
  if(fase==1){ t=texelFetch(tG,ivec2(gl_FragCoord.xy)/8,0).x; if(t<0.0){ i=999; t=0.0; } q=o+d*t; }
  for(int paso=0;paso<240;paso++){
    int k; float eq=equipo(q,k),h=min(cuerpo(q),eq);
    if(fase==0){ if(h<uR){ res=max(t-0.03,0.0); break; } t+=max((h-uR)*0.85,0.012); if(t>7.0||++i>90) break; q=o+d*t; }
    else if(fase==1){
      if(i<900&&h<0.0006){ toco=true; de=eq>h+1e-5?1e3:eq; kk=k; p=q; fase=2; i=0; q=p+K(0)*e; }
      else { t+=h*0.82; i++; if(t>7.0||i>110){ if(d.y>-0.01) break; q=o-d*(o.y/d.y); if(length(q.xz)>1.6) break; fase=5; gLejos=0.24; } else q=o+d*t; } }
    else if(fase==2){ n+=K(i)*h; i++; if(i<4) q=p+K(i)*e; else { n=normalize(n); fase=3; i=1; r=0.0141; q=p+n*r; } }
    else if(fase==3){ ao+=(r-min(h,q.y+0.02))*s; s*=0.62; i++; if(i<=5){ r=0.0081*float(i*i)+0.006; q=p+n*r; } else { fase=4; i=0; q=p+n*0.004+uLuz*u; } }
    else if(fase==4){ so=min(so,9.0*h/u); if(so<0.02||u>1.4||++i>26) break; u+=clamp(h,0.012,0.12); q=p+n*0.004+uLuz*u; }
    else { piso=exp(-max(h,0.0)*15.0); break; }
  }
  if(uR>0.0){ g0=vec4(res); return; }
  if(!toco){ g0=vec4(0.0,0.0,0.0,9.0); g1=vec4(-1.0,piso,1.0,1.0); g2=vec4(0.0); return; }
  ao=clamp(1.0-ao*5.0,0.0,1.0); so=clamp(so,0.0,1.0); float m,bajo=0.0; bool esEq=de<900.0;
  if(esEq) m=100.0+eC[kk].w+float(kk)*0.001; else { m=tela(p); if(m<0.0||(m>20.5&&m<21.5)){ float g=musculo(p,m<0.0?0.020:0.060); if(m<0.0) m=g; else if(g>9.5&&g<13.5) bajo=g; } }   // bajo el short también, para que el músculo que trabaja se vea a través
  g0=vec4(n,t); g1=vec4(m,esEq?0.0:clamp((gSeg-gMin)/0.006,0.0,1.0),ao,so); g2=esEq?vec4(p,0.0):bajo>0.0?vec4(0.0,0.0,0.0,bajo):gFib;
}`;
const PINTA = `#version 300 es
precision highp float;
in vec2 uv; out vec4 col; uniform sampler2D t0,t1,t2; uniform vec2 uPx; uniform vec3 uX,uY,uZ,uLuz; uniform int uEstilo; uniform float uAct[${GRUPOS.length}]; uniform float uTema; uniform float uEsc;
vec3 verde=vec3(0.235,0.812,0.557);
float act(float m){ int i=int(m+0.5); return m>0.5&&m<${(GRUPOS.length - 0.5).toFixed(1)}?uAct[i]:0.0; }
vec4 G(vec2 q){ return texture(t0,q); }
/* Contorno por saltos de profundidad y pliegues por cambio de normal. */
uniform float uM;   // metros por punto
float salto(vec4 c,vec4 v,vec2 o){ if(c.w>8.0||v.w>8.0) return c.w>8.0&&v.w>8.0?0.0:1.0; float pc=-dot(c.xyz,uX*o.x+uY*o.y)/min(dot(c.xyz,uZ),-0.02),pv=-dot(v.xyz,uX*o.x+uY*o.y)/min(dot(v.xyz,uZ),-0.02),d=v.w-c.w; return min(abs(d),min(abs(d-pc),abs(d-pv))); }   // descuenta lo que la superficie ya se aleja, para no marcar lo que se ve de canto
vec2 borde(vec2 q,float w){ vec4 c=G(q); float s=0.0,pl=0.0; for(int i=0;i<8;i++){ float a=float(i)*0.7854; vec2 u=vec2(cos(a),sin(a))*w,o=u*uPx; vec4 v=G(q+o); s=max(s,smoothstep(0.018,0.036,salto(c,v,u*uM))); if(v.w<8.0&&c.w<8.0) pl=max(pl,smoothstep(0.30,0.85,1.0-dot(v.xyz,c.xyz))); } return vec2(s,pl); }
float frontera(vec2 q,float w){ float m=texture(t1,q).x,f=0.0; for(int i=0;i<8;i++){ float a=float(i)*0.7854; float v=texture(t1,q+vec2(cos(a),sin(a))*uPx*w).x; if(v>=-0.5&&m>=-0.5&&abs(floor(v+0.5)-floor(m+0.5))>0.5) f+=0.125; } return f; }
void main(){
  vec2 q=uv*0.5+0.5; vec4 a=G(q),b=texture(t1,q),f=texture(t2,q); float m=b.x,ao=b.z,so=b.w; bool nada=a.w>8.0;
  vec3 n=a.xyz; vec3 v=-uZ; float w=uEsc;
  vec2 bo=borde(q,1.5*w); float dif=max(dot(n,uLuz),0.0),ndv=max(dot(n,v),0.0),aro=pow(1.0-ndv,2.6); vec3 r=reflect(-uLuz,n);
  bool eq=m>=99.0,short_=m>20.5&&m<21.5; float me=floor(m-100.0+0.0005); float ac=act(short_?f.w:m); float bl=ac>0.0?smoothstep(0.0,0.6,b.y):0.0;
  if(uEstilo==0){        // escultura: volumen con luz de estudio (cálculo en lineal)
    if(nada){ col=vec4(0.0,0.0,0.0,b.y*0.42); return; }
    vec3 c=vec3(0.285,0.29,0.302); float br=0.10,pu=14.0;
    if(m>19.5&&m<20.5) c=vec3(0.022); if(short_) c=vec3(0.022,0.0225,0.025); if(m>21.5&&m<22.5) c=vec3(0.050); if(m>22.5&&m<23.5) c=vec3(0.62);
    if(ac>0.0){ vec3 g=vec3(0.022,0.420,0.150); c=ac>=2.0?mix(c,g,(ac-2.0)*bl):ac>0.75?mix(c,g*(short_?0.60:1.0),bl):mix(c,mix(c,g*1.15,0.55)*(short_?0.42:1.0),bl); }
    if(eq){ br=0.40; pu=48.0; c=me<0.5?vec3(0.42,0.43,0.45):me<1.5?vec3(0.026,0.0265,0.029):me<2.5?vec3(0.040,0.041,0.045):me<3.5?vec3(0.12,0.122,0.13):vec3(0.20); if(me>0.5&&me<2.5) br=0.07; }
    float cl=clamp((dot(n,uLuz)+0.12)/1.12,0.0,1.0); vec3 lr=normalize(uX*0.85+uY*0.10+v*0.15),lc=normalize(uX*0.75+uY*0.55-v*0.55);
    float luz=2.55*cl*mix(0.10,1.0,so)+mix(0.10,0.46,n.y*0.5+0.5)*mix(0.22,1.0,ao)+0.26*max(dot(n,lr),0.0)*mix(0.3,1.0,ao);
    if(m>0.5&&m<19.0) luz*=mix(0.66,1.0,smoothstep(0.0,1.0,b.y));   // el surco entre un músculo y otro
    vec3 s=c*luz*mix(0.34,1.0,ao); s+=br*pow(max(dot(r,v),0.0),pu)*so*1.4; s+=(aro*0.16+0.34*pow(max(dot(n,lc),0.0),2.0)*pow(1.0-ndv,1.3))*mix(vec3(1.0),c/max(max(c.r,c.g),c.b),0.55)*mix(0.35,1.0,ao);
    s=(s*(2.51*s+0.03))/(s*(2.43*s+0.59)+0.14); col=vec4(pow(clamp(s,0.0,1.0),vec3(0.4545)),1.0); return;
  }
  if(uEstilo==1){        // tinta: tres tonos planos y contorno firme
    float con=0.0; if(nada){ for(int i=0;i<12;i++){ float g=float(i)*0.5236; if(G(q+vec2(cos(g),sin(g))*uPx*2.6*w).w<8.0) con+=1.0/12.0; } con=smoothstep(0.02,0.40,con); con*=con; col=vec4(vec3(0.02),max(con,smoothstep(0.50,0.56,b.y)*0.22)); return; }
    float l=dif*mix(0.2,1.0,so)*mix(0.55,1.0,ao)+0.10*n.y; float to=smoothstep(0.19,0.23,l)*0.5+smoothstep(0.52,0.56,l)*0.5;
    vec3 c=mix(vec3(0.50,0.51,0.53),vec3(0.97),to);
    if(m>19.5&&m<20.5) c=mix(vec3(0.07),vec3(0.24),to); if(short_) c=mix(vec3(0.14),vec3(0.28),to); if(m>21.5&&m<22.5) c=mix(vec3(0.22),vec3(0.46),to);
    if(ac>0.0){ vec3 g=mix(vec3(0.06,0.48,0.31),vec3(0.36,0.90,0.63),to); c=mix(c,ac>=2.0?mix(c,g,ac-2.0):ac>0.75?g:mix(c,g,0.5),smoothstep(0.0,0.35,b.y)); }
    if(eq) c=me<0.5?mix(vec3(0.45),vec3(0.86),to):me<1.5?mix(vec3(0.17),vec3(0.34),to):me<2.5?mix(vec3(0.22),vec3(0.40),to):mix(vec3(0.33),vec3(0.55),to);
    float li=max(bo.x,max(bo.y*0.85,eq?0.0:frontera(q,1.1*w)*0.9)); if(eq&&me>3.5){ col=vec4(vec3(0.66),1.0); return; }   // el cable va claro y sin contorno por dentro: si no, sobre negro desaparece
    c=mix(c,vec3(0.03),clamp(li,0.0,1.0)*0.92); col=vec4(c,1.0); return;
  }
  if(uEstilo==3||uEstilo==4){   // para máscaras de un solo color: 3 línea, 4 silueta con los cortes calados
    float fr=(eq||nada)?0.0:frontera(q,1.1*w)*step(0.5,m); vec2 bg=borde(q,1.7*w);
    if(uEstilo==3){ float li=max(smoothstep(0.15,0.8,bg.x),max(bo.y*(eq?0.5:0.7),fr*0.62)); col=vec4(vec3(1.0),clamp(li,0.0,1.0)); return; }
    if(nada){ col=vec4(0.0); return; }
    float tono=eq?(me<0.5?0.80:me<1.5?1.0:me<2.5?0.34:0.26):short_?0.42:(m>19.5&&m<20.5)?0.42:(m>21.5&&m<22.5)?0.55:1.0;
    float corte=max(borde(q,1.5*w).x*0.0+smoothstep(0.2,0.9,bo.x)*(texture(t0,q).w<8.0?1.0:0.0),max(bo.y*(eq?0.55:0.75),fr*0.70)); float orilla=0.0; for(int i=0;i<8;i++){ float g=float(i)*0.7854; if(G(q+vec2(cos(g),sin(g))*uPx*1.5*w).w>8.0) orilla=1.0; }
    col=vec4(vec3(1.0),tono*(1.0-(orilla>0.5?0.0:clamp(corte,0.0,1.0)*0.9))); return;
  }
  // fibras: lámina de anatomía; cada músculo con sus estrías
  if(nada){ float con=0.0; for(int i=0;i<12;i++){ float g=float(i)*0.5236; if(G(q+vec2(cos(g),sin(g))*uPx*1.8*w).w<8.0) con+=1.0/12.0; } con=smoothstep(0.02,0.45,con); col=vec4(vec3(0.93),con); return; }
  float l=0.20+0.85*dif*mix(0.4,1.0,so)+0.25*aro; l*=mix(0.45,1.0,ao); vec3 c=vec3(0.30,0.305,0.32)*(0.55+l);
  bool mu=m>0.5&&m<${(GRUPOS.length - 0.5).toFixed(1)};
  if(mu){ float an=atan(f.y,f.x),co=0.5+0.5*cos(an*17.0+sin(f.z*7.0)*0.8); float es=smoothstep(0.35,0.95,co)*smoothstep(0.0,0.10,f.z)*smoothstep(1.0,0.90,f.z);
    vec3 cl=ac>0.0?mix(vec3(0.05,0.34,0.22),vec3(0.42,0.96,0.69),l):vec3(0.62)*(0.35+l*0.9); if(ac>0.0&&ac<0.75) cl=mix(vec3(0.42)*(0.35+l),cl,0.55);
    c=mix(cl*0.62,cl*1.18,es); }
  if(m>19.5&&m<20.5) c=vec3(0.10)+0.16*l; if(short_){ c=vec3(0.13)+0.13*l; if(ac>0.0) c=mix(c,mix(vec3(0.05,0.34,0.22),vec3(0.42,0.96,0.69),l)*0.85,(ac>0.75?0.85:0.45)*bl); } if(m>21.5&&m<23.5) c=vec3(0.26)+0.30*l;
  if(eq) c=(me<0.5?vec3(0.55):me<1.5?vec3(0.22):me<2.5?vec3(0.28):vec3(0.40))*(0.45+l);
  float li=max(bo.x,max(bo.y*0.6,mu||m<0.5?frontera(q,1.0*w):0.0)); c=mix(c,mu&&ac>0.0?vec3(0.02,0.16,0.10):vec3(0.05),clamp(li,0.0,1.0)*0.8); col=vec4(clamp(c,0.0,1.0),1.0);
}`;

let gl, prog = {}, bufs, lienzo, uni = {};
function compila(tipo, fuente) { const s = gl.createShader(tipo); gl.shaderSource(s, fuente); gl.compileShader(s); return s; }
function programa(v, f) { const p = gl.createProgram(), a = compila(gl.VERTEX_SHADER, v), b = compila(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p) || 'sin detalle').slice(0, 1500)); return p; }
const lugar = (p, n) => ((uni[p] ??= new Map()).has(n) ? uni[p].get(n) : (uni[p].set(n, gl.getUniformLocation(prog[p], n)), uni[p].get(n)));
export function preparar(lado = 800) {
  lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = lado; gl = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('sin búfer flotante');
  const t0 = performance.now(); prog.geom = programa(VERT, GEOM); prog.pinta = programa(VERT, PINTA);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const tex = [0, 1, 2].map((i) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, lado, lado); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; });
  gl.drawBuffers([0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i)); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('búfer incompleto');
  const lg = Math.ceil(lado / 8), tg = gl.createTexture(), fg = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tg); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, lg, lg); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fg); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tg, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
  bufs = { fb, tex, lado, lg, tg, fg }; return Math.round(performance.now() - t0);
}
export const TIPOS = { capsula: 0, cilindro: 1, caja: 2, aro: 3 };
/** cam = { az, el } en grados (0 = de frente a la figura, 90 = desde su derecha), mira: punto, alto: media altura de la vista en metros. */
export function trazar(o, equipo, cam, soloGruesa = false) {
  const r = armar(o), { lado } = bufs, a = cam.az * Math.PI / 180, e = (cam.el ?? 0) * Math.PI / 180;
  const Z = [-Math.sin(a) * Math.cos(e), -Math.sin(e), -Math.cos(a) * Math.cos(e)], X = V.norma(V.cruz(Z, [0, 1, 0])), Y = V.cruz(X, Z), C = V.suma(cam.mira, Z, -3.4);
  gl.useProgram(prog.geom);
  const u = (n) => lugar('geom', n); gl.uniformMatrix4fv(u('uH[0]'), false, new Float32Array(r.matrices)); gl.uniform4fv(u('uTorso[0]'), r.torso.flatMap((p) => [...p, 0])); gl.uniform4fv(u('uMa[0]'), r.ma); gl.uniform4fv(u('uMb[0]'), r.mb); gl.uniform4fv(u('uMn[0]'), r.mn); const ab = Array.isArray(o.abre) ? o.abre : [o.abre ?? 0, o.abre ?? 0]; gl.uniform1fv(u('uAbre[0]'), ab.map(Number)); gl.uniform1f(u('uRopa'), o.ropa ?? 1); gl.uniform1i(u('uParte'), o.parte ?? 0);
  gl.uniform3fv(u('uCam'), C); gl.uniform3fv(u('uX'), X); gl.uniform3fv(u('uY'), Y); gl.uniform3fv(u('uZ'), Z); gl.uniform1f(u('uAlto'), cam.alto);
  const luz = V.norma(V.suma(V.suma(V.por(X, cam.luz ?? -0.55), Y, 0.75), Z, -0.62)); gl.uniform3fv(u('uLuz'), luz);
  const ps = (typeof equipo === 'function' ? equipo(r) : equipo) || []; if (ps.length > N) console.warn('demasiadas piezas', ps.length); const A = [], B = [], K = [], D = [];
  for (const p of ps.slice(0, N)) { A.push(...p.a, TIPOS[p.t]); B.push(...(p.b || [0, 0, 0]), p.r ?? 0); K.push(...(p.c || [p.r2 ?? p.r ?? 0, 0, 0]), p.m ?? 0); D.push(...(p.d || [0, 1, 0]), 0); }
  gl.uniform1i(u('uN'), Math.min(ps.length, N)); if (ps.length) { gl.uniform4fv(u('eA[0]'), A); gl.uniform4fv(u('eB[0]'), B); gl.uniform4fv(u('eC[0]'), K); gl.uniform4fv(u('eD[0]'), D); }
  gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u('tG'), 0);
  gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, bufs.fg); gl.viewport(0, 0, bufs.lg, bufs.lg); gl.uniform1f(u('uR'), (cam.alto * 2 / bufs.lg) * 0.75); gl.drawArrays(gl.TRIANGLES, 0, 3); r.vista = { X, Y, Z, luz, paso: cam.alto * 2 / lado }; if (soloGruesa) return r;
  gl.bindTexture(gl.TEXTURE_2D, bufs.tg); gl.bindFramebuffer(gl.FRAMEBUFFER, bufs.fb); gl.viewport(0, 0, lado, lado); gl.uniform1f(u('uR'), 0); gl.drawArrays(gl.TRIANGLES, 0, 3); return r;
}
/** Pinta lo ya trazado. activos: { grupo: 1 principal, 0.5 ayuda }. */
export function pintar(r, estilo, activos, esc = 2) {
  gl.useProgram(prog.pinta); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, bufs.lado, bufs.lado); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const u = (n) => lugar('pinta', n);
  bufs.tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u('t' + i), i); });
  gl.uniform2f(u('uPx'), 1 / bufs.lado, 1 / bufs.lado); for (const k of ['X', 'Y', 'Z']) gl.uniform3fv(u('u' + k), r.vista[k]); gl.uniform3fv(u('uLuz'), r.vista.luz); gl.uniform1i(u('uEstilo'), estilo); gl.uniform1f(u('uM'), r.vista.paso); gl.uniform1f(u('uEsc'), esc); gl.uniform1fv(u('uAct[0]'), GRUPOS.map((g) => activos[g] ?? 0));
  gl.drawArrays(gl.TRIANGLES, 0, 3); return lienzo;
}
/** Encuadre: mira todas las posiciones y ajusta la cámara para que todo quepa con un margen. */
export function encuadrar(m, ks = [0, 0.5, 1], margen = 1.05) {
  let cam = { ...m.cam, alto: 2.3, mira: [0, 1.15, 0] }; const L2 = bufs.lg, px = new Float32Array(L2 * L2 * 4), poses = ks.map((k) => [m.p(k), k]);
  for (const holgura of [1.10, margen]) {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9, vista;
    for (const [o, k] of poses) { const r = trazar(o, (x) => m.e(x, k), cam, true); vista = r.vista; gl.bindFramebuffer(gl.FRAMEBUFFER, bufs.fg); gl.readPixels(0, 0, L2, L2, gl.RGBA, gl.FLOAT, px); for (let j = 0; j < L2; j++) for (let i = 0; i < L2; i++) if (px[(j * L2 + i) * 4] >= 0) { const x = (i + 0.5) / L2 * 2 - 1, y = (j + 0.5) / L2 * 2 - 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    cam = { ...cam, mira: V.suma(V.suma(cam.mira, vista.X, (x0 + x1) / 2 * cam.alto), vista.Y, (y0 + y1) / 2 * cam.alto), alto: Math.max(x1 - x0, y1 - y0) / 2 * cam.alto * holgura };
  }
  return cam;
}
/** Material de cada punto (−1 = nada): para trazar contornos. */
export function materiales() { const { lado, fb } = bufs, px = new Float32Array(lado * lado * 4), m = new Int16Array(lado * lado); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, lado, lado, gl.RGBA, gl.FLOAT, px); gl.readBuffer(gl.COLOR_ATTACHMENT0); for (let i = 0; i < m.length; i++) m[i] = px[i * 4] < -0.5 ? -1 : Math.floor(px[i * 4] + 0.0005); return m; }
export { V, GRUPOS };
