// Estilo «Fibras» para cualquier postura, con la luz y los tonos del cuerpo de Progreso (tools/cuerpo/luz.py) llevados a 3D: una luz principal arriba a la
// izquierda, relleno y contraluz en la silueta; fibras en todos los músculos y el verde que se enciende con la repetición.
import { preludio } from './estudio.mjs';
const rampa = (n, l) => `vec3 ${n}(float x){ vec3 c=${v(l[0][1])}; ${l.slice(1).map(([a, h], i) => `c=mix(c,${v(h)},clamp((x-${f(l[i][0])})/${f(a - l[i][0])},0.0,1.0));`).join(' ')} return c; }`;
const f = (x) => Number(x).toFixed(4), v = (h) => `vec3(${[1, 3, 5].map((i) => f(parseInt(h.slice(i, i + 2), 16) / 255)).join(',')})`;
const GRIS = [[0, '#000000'], [0.12, '#141414'], [0.35, '#4c4c4c'], [0.62, '#9d9d9d'], [0.85, '#dadada'], [1, '#fbfbfb']], VERDE = [[0, '#00120b'], [0.12, '#04301f'], [0.35, '#0f7a50'], [0.60, '#3ccf8e'], [0.85, '#8df0c3'], [1, '#e2fff2']];
const GRIS_C = [[0, '#2c2c2c'], [0.2, '#5e5e5e'], [0.45, '#989898'], [0.70, '#cfcfcf'], [1, '#fafafa']], VERDE_C = [[0, '#032417'], [0.2, '#084c30'], [0.45, '#0f7a4c'], [0.70, '#2fa873'], [1, '#b9ecd4']];
export const FIBRAS = `${preludio}
${rampa('gris', GRIS)}
${rampa('verde', VERDE)}
${rampa('grisC', GRIS_C)}
${rampa('verdeC', VERDE_C)}
vec3 cuarto(vec3 r){ vec3 k=vec3(dot(r,uX),dot(r,uY),dot(r,uZ)); return vec3(1.0)*(1.10*smoothstep(0.55,0.95,k.y)+1.00*smoothstep(0.60,0.90,abs(k.x))*smoothstep(-0.55,0.25,k.z)+0.09*smoothstep(-0.5,0.9,k.y)+0.016); }
/* Fibras de ese punto: x, hebra de −0.5 a 0.5 · y, qué tan tendón es */
/** Metros a la línea que parte el abdomen en dos. */
float centro(vec4 f,float m){ return m>7.5&&m<8.5?(f.w<0.06?f.x:abs(0.024-0.008*clamp(f.z,0.0,1.0)-f.y)):1.0; }
vec2 fibra(vec4 f,float m){
  if(m>7.5&&m<8.5&&f.w<0.06){ float u=f.z*f.w*420.0,v=f.y*32.0; float y=0.40*ru(vec3(u*0.42,v*0.7,m*3.0))+0.38*ru(vec3(u,v*1.1,m*5.0))+0.22*ru(vec3(u*2.3,v*1.8,m))-0.5; return vec2(clamp(y*1.7,-0.5,0.5),0.0); }   // recto abdominal: los cuadros van de lado, sus fibras de arriba abajo
  float R=length(f.xy); vec2 c=f.xy/max(R,1e-4); float z=f.z,A=m<1.5?17.0:m<4.5?14.0:m<8.5?12.0:13.0;
  float haz=ru(vec3(c*A*0.42+sin(z*5.0+m)*0.12,z*1.6+m*7.0)),h1=ru(vec3(c*A,z*2.6+m*3.0)),h2=ru(vec3(c*A*2.3+3.0,z*4.0+m*5.0));
  float x=0.34*haz+0.42*h1+0.24*h2-0.5; return vec2(clamp(x*1.75,-0.5,0.5),smoothstep(0.70,0.98,abs(z*2.0-1.0)+0.16*(h1-0.5)));
}
float alto2(vec2 q){
  vec4 b=texture(t1,q),f=texture(t2,q); float m=b.x;
  if(m>0.5&&m<17.5){ vec2 h=fibra(f,m); float c=centro(f,m)/0.0042; return uRel*0.00062*(1.0-0.60*h.y)*h.x*smoothstep(0.0,0.6,b.y)-0.0016*exp(-c*c); }
  return alto(q); }
vec3 normal2(vec2 q,vec4 a){ vec3 p=mundo(q),px=mundo(q+vec2(uPx.x,0.0)),py=mundo(q+vec2(0.0,uPx.y)); float h=alto2(q),hx=alto2(q+vec2(uPx.x,0.0)),hy=alto2(q+vec2(0.0,uPx.y)); vec4 vx=G(q+vec2(uPx.x,0.0)),vy=G(q+vec2(0.0,uPx.y));
  if(abs(vx.w-a.w)>0.02||abs(vy.w-a.w)>0.02) return a.xyz; vec3 dx=px-p,dy=py-p,n=a.xyz,r1=cross(dy,n),r2=cross(n,dx); float de=dot(dx,r1); vec3 g=sign(de)*(clamp(hx-h,-0.0012,0.0012)*r1+clamp(hy-h,-0.0012,0.0012)*r2); return normalize(abs(de)*n-g); }
float dif(vec3 n,vec3 l,float e){ return clamp((dot(n,normalize(l))+e)/(1.0+e),0.0,1.0); }
float esp(vec3 n,vec3 l,float k){ return pow(max(dot(n,normalize(l+vec3(0.0,0.0,length(l)))),0.0),k); }
float marco_(vec2 q){ vec2 d=min(q,1.0-q); return smoothstep(0.0,0.035,min(d.x,d.y)); }
void main(){
  vec2 q=uv*0.5+0.5; vec4 a=G(q),b=texture(t1,q),f=texture(t2,q),g=texture(t3,q); float m=b.x,ao=b.z;
  if(a.w>50.0){ col=vec4(0.0); return; }
  vec3 vd=normalize(uZ+uX*uv.x*uTan*uAsp+uY*uv.y*uTan),nw=normal2(q,a),n=vec3(dot(nw,uX),dot(nw,uY),-dot(nw,uZ)),n0=vec3(dot(a.xyz,uX),dot(a.xyz,uY),-dot(a.xyz,uZ)); float me=m-100.0,sh=b.w,nv=max(-dot(a.xyz,vd),0.0); bool eq=m>=99.0,mus=m>0.5&&m<17.5; float ac=uLado!=0.0&&g.w*uLado<0.0?0.0:act(m);   // a un brazo o una pierna, solo el lado que trabaja
  float alb=0.80,en=0.0,x=0.0,te=0.0,brillo=1.0,surco=1.0;
  if(mus){ vec2 h=fibra(f,m); x=h.x; te=h.y; surco=mix(0.30,1.0,smoothstep(0.0,1.0,b.y))*mix(0.34,1.0,smoothstep(0.0006,0.0040,centro(f,m))); alb=mix(0.70,0.86,te);
    if(ac>0.0){ bool cuadro=m>7.5&&m<8.5&&f.w<0.06; float s_=(cuadro?0.55*abs((f.z*f.w+0.030)/(f.w+0.060)*2.0-1.0):abs(f.z-0.5)*2.0)+0.30*x,pr=uVal[0]*1.42-0.16; en=smoothstep(pr+0.06,pr-0.22,s_)*mix(0.35,1.0,smoothstep(0.0,0.5,b.y))*mix(0.62,1.0,smoothstep(0.4,1.0,ac)); } }
  else if(m<0.5) alb=0.80; else if(m<20.5){ alb=mix(0.10,0.05,smoothstep(-0.03,0.055,f.y)); brillo=0.35; } else if(m<21.5){ alb=0.13; brillo=0.25; } else if(m<22.5){ alb=0.30; brillo=0.6; } else if(m<23.5) alb=0.50; else if(m<24.5){ alb=0.13; brillo=0.3; }
  if(eq){ if(me<0.5) alb=0.30; else if(me<1.5){ alb=0.30; brillo=2.2; } else if(me<2.5){ alb=0.27; brillo=1.4; } else if(me<3.5){ alb=0.40; brillo=2.0; } else { alb=0.45; brillo=1.0; } }
  if(uClaro>0.5){   // sobre blanco: más relleno, sin contraluz ni luz propia
    vec3 K=vec3(-0.45,0.70,0.62); float a1=mus?mix(0.86,1.10,te):m<0.5?0.97:m<20.5?0.15:m<21.5?0.2:m<22.5?0.42:m<23.5?0.74:0.2; if(eq) a1=me<0.5?0.75:me<1.5?0.34:me<2.5?0.32:me<3.5?0.46:0.6;
    float luz=0.62*dif(n,K,0.2)*(0.5+0.5*sh)+0.36*dif(n,vec3(0.6,0.15,0.75),0.2)+0.10; luz*=(0.40+0.60*ao)*(0.55+0.45*max(n0.z,0.0))*mix(0.45,1.0,surco); float bri=0.10*esp(n,K,18.0)*sh*ao*(eq?1.6:1.0);
    float L=clamp(a1*(1.0+0.80*x*(1.0-0.5*te))*luz+bri,0.0,1.0),Lv=clamp(mix(0.86,1.0,te)*(1.0+1.5*x*(1.0-0.5*te))*luz*1.05+bri*0.8,0.0,1.0); if(uEstilo==9){ col=vec4(0.0); return; }
    vec3 s=mix(grisC(L),verdeC(Lv),en*(1.0-0.80*te)); if(eq&&me<0.5) s=vec3(0.34+0.60*clamp(dot(cuarto(reflect(vd,nw)),vec3(0.333)),0.0,1.0))*mix(0.55,1.0,ao); else if(eq||(m>17.5&&m<22.6)) s=mix(s,vec3(L*0.62+0.05),0.75);
    col=vec4(clamp(s,0.0,1.0),marco_(q)); return; }
  vec3 K=vec3(-0.38,0.78,0.52); float luz=0.92*pow(dif(n,K,0.12),1.25)*(0.26+0.74*sh)+0.13*dif(n,vec3(0.7,0.0,0.7),0.12)+0.03; luz*=0.20+0.80*ao; if(m<0.5) luz=luz*0.80+0.17*n0.z*n0.z*ao+0.05*ao;
  float contra=clamp(abs(n0.x)*1.15+0.30*n0.y,0.0,1.2)*pow(clamp((1.0-nv)*1.35,0.0,1.0),2.2)*mix(0.35,1.0,max(g.x,g.y)); luz+=0.62*contra*(0.30+0.70*ao);
  float bri=(0.13*esp(n,K,16.0)+0.05*esp(n,K,4.0))*(0.30+0.70*sh)*ao*brillo; luz*=surco;
  float L=clamp(alb*(1.0+0.95*x*(1.0-0.5*te))*luz+bri*surco,0.0,1.0),Lv=clamp(mix(0.80,0.96,te)*(1.0+1.95*x*(1.0-0.5*te))*luz*1.06+bri*0.8*surco,0.0,1.0);
  vec3 s=mix(gris(L),verde(Lv),en*(1.0-0.80*te));
  if(eq&&me<0.5) s=vec3(pow(clamp(dot(cuarto(reflect(vd,nw)),vec3(0.333))*0.62*mix(0.35,1.0,ao)*mix(0.5,1.0,sh)+0.02,0.0,1.0),0.4545)); else if(eq) s+=(me>2.5?0.16:me<1.5?0.085:0.035)*cuarto(reflect(vd,nw))*mix(0.4,1.0,ao);
  float lu=en*(1.0-0.9*te)*smoothstep(0.02,0.40,x)*mix(0.35,1.0,ao)*mix(0.40,1.0,nv)*surco;
  s+=vec3(0.06,0.72,0.40)*lu*0.42*uVal[1]; if(uEstilo==9){ col=vec4(0.24,1.0,0.65,clamp(lu,0.0,1.0)); return; }
  col=vec4(clamp(s,0.0,1.0),marco_(q)); }`.replace('uniform float uVal[8];', 'uniform float uVal[8]; uniform float uRel,uClaro,uLado;');
/** Las tres luces que proyectan sombra, respecto a la cámara (x derecha, y arriba, z hacia el fondo). */
export const LUCES = [[-0.38, 0.78, -0.52], [0.98, 0.34, 0.66], [-0.98, 0.34, 0.66]];
