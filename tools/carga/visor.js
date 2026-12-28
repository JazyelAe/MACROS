// La figura de la pantalla de carga, en 3D y en vivo. Un solo archivo de datos (figura.bin) y WebGL2.
const COMUN = `
float az(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ru(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(az(i),az(i+vec3(1,0,0)),f.x),mix(az(i+vec3(0,1,0)),az(i+vec3(1,1,0)),f.x),f.y),mix(mix(az(i+vec3(0,0,1)),az(i+vec3(1,0,1)),f.x),mix(az(i+vec3(0,1,1)),az(i+vec3(1,1,1)),f.x),f.y),f.z); }
/* ruido con su pendiente exacta: el relieve sale liso, sin cuadritos */
vec4 rg(vec3 x){ vec3 i=floor(x),w=fract(x),u=w*w*(3.0-2.0*w),du=6.0*w*(1.0-w); float a=az(i),b=az(i+vec3(1,0,0)),c=az(i+vec3(0,1,0)),d=az(i+vec3(1,1,0)),e=az(i+vec3(0,0,1)),f=az(i+vec3(1,0,1)),g=az(i+vec3(0,1,1)),h=az(i+vec3(1,1,1)); float k0=a,k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h; return vec4(k0+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y)); }`;
const VCUERPO = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 a0; layout(location=1) in vec2 n0; layout(location=2) in vec4 l0;
layout(location=3) in vec3 a1; layout(location=4) in vec2 n1; layout(location=5) in vec4 l1;
layout(location=6) in vec3 a2; layout(location=7) in vec2 n2; layout(location=8) in vec4 l2;
layout(location=9) in vec3 a3; layout(location=10) in vec2 n3; layout(location=11) in vec4 l3;
layout(location=12) in vec4 aF; layout(location=13) in vec3 aR;
uniform mat4 uVP; uniform vec3 uLo,uCab; uniform float uEs,uLado,uKl,uKm,uSeg,uPo,uResp,uEmp,uTie,uT; uniform vec2 uNod;
out vec3 vP,vN,vR; out vec4 vL; out vec3 vF; flat out int vM;
vec3 oc(vec2 e){ vec3 n=vec3(e,1.0-abs(e.x)-abs(e.y)); if(n.z<0.0) n.xy=(1.0-abs(n.yx))*vec2(n.x<0.0?-1.0:1.0,n.y<0.0?-1.0:1.0); return normalize(n); }
void main(){
  vec3 R=aR*uEs+uLo; float k=mix(uKm,uKl,smoothstep(0.0,0.17,R.x)),u=k*(uPo-1.0)-uSeg;
  float w0=u*(-0.5+u*(1.0-0.5*u)),w1=1.0+u*u*(-2.5+1.5*u),w2=u*(0.5+u*(2.0-1.5*u)),w3=u*u*(-0.5+0.5*u);
  vec3 p=(a0*w0+a1*w1+a2*w2+a3*w3)*uEs+uLo,n=normalize(oc(n0)*w0+oc(n1)*w1+oc(n2)*w2+oc(n3)*w3); vM=int(aF.x*255.0+0.5);
  if(vM<=2){
    float pe=smoothstep(-0.46,-0.36,R.z)*smoothstep(0.10,-0.06,R.z)*smoothstep(0.54,0.60,R.y)*smoothstep(0.24,0.12,R.x);      // pecho y abdomen: respiración
    p+=n*0.0075*uResp*pe; p.y+=0.0025*uResp*pe;
    float ca=smoothstep(-0.43,-0.53,R.z); vec3 c=p-uCab; float s=sin(uNod.x*ca),co=cos(uNod.x*ca); c.yz=vec2(co*c.y-s*c.z,s*c.y+co*c.z); n.yz=vec2(co*n.y-s*n.z,s*n.y+co*n.z); c.x+=uNod.y*ca*uLado; p=c+uCab;   // cabeza
    float pi=smoothstep(0.10,0.26,R.z)*smoothstep(0.10,0.34,R.y)*smoothstep(0.0,0.14,R.x); p.x+=0.0050*uEmp*pi; p.y+=0.0022*uEmp*pi;                       // empuje de piernas
    if(vM==0) p+=n*uTie*0.00055*(sin(uT*59.0+R.x*46.0*uLado+R.z*30.0)+0.6*sin(uT*83.0-R.x*61.0))*smoothstep(0.05,0.14,R.x)*smoothstep(0.02,-0.10,R.z);   // el músculo vibra
  }
  vP=vec3(p.x*uLado,p.yz); vN=vec3(n.x*uLado,n.yz); vR=R; vec4 L=clamp(l0*w0+l1*w1+l2*w2+l3*w3,0.0,1.0); vL=uLado>0.0?L:L.xywz; vF=aF.yzw; gl_Position=uVP*vec4(vP,1.0);
}`;
const VEQUIPO = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aM;
uniform mat4 uVP; uniform vec3 uC; uniform float uLado,uCaida,uAgarre; uniform vec2 uIncl; uniform float uGiro;
out vec3 vP,vN,vR; out vec4 vL; out vec3 vF; flat out int vM;
void main(){ float x=aP.x,y=uCaida*(uAgarre*uAgarre-x*x)/0.64,m=-2.0*uCaida*x/0.64+uIncl.x*uLado,c=1.0/sqrt(1.0+m*m),s=m*c; float g=uGiro,cg=cos(g),sg=sin(g); vec2 q=vec2(cg*aP.y-sg*aP.z,sg*aP.y+cg*aP.z),nq=vec2(cg*aN.y-sg*aN.z,sg*aN.y+cg*aN.z);
  vec3 p=vec3(x-s*q.x,y+uIncl.x*uLado*x+c*q.x,q.y+uIncl.y*uLado*x),n=vec3(c*aN.x-s*nq.x,s*aN.x+c*nq.x,nq.y); vP=vec3(p.x*uLado,p.yz)+uC; vN=vec3(n.x*uLado,n.yz); vR=aP; vL=vec4(1.0); vF=vec3(1.0,1.0,0.0); vM=int(aM+0.5); gl_Position=uVP*vec4(vP,1.0); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int; in vec3 vP,vN,vR; in vec4 vL; in vec3 vF; flat in int vM; out vec4 col;
uniform vec3 uOjo,uL[3]; uniform vec4 uMA[20],uMB[20],uMN[20]; uniform vec3 uMU[20]; uniform float uLado; uniform vec3 uVe[48]; uniform int uNV; uniform mat4 uMC; uniform sampler2D uTx; uniform float uLuz,uFz,uT,uAlto,uExp; uniform int uModo;
${COMUN}
const int GR[20]=int[20](1,1,1,2,2,2,2,3,3,4,4,4,5,5,6,6,7,8,9,10);
float huso(vec3 p,vec3 a,vec3 b,float r,float e,vec3 n,float s){ vec3 d=b-a,m=(a+b)*0.5; p+=n*dot(p-m,n)*(s-1.0); float t=clamp(dot(p-a,d)/dot(d,d),0.0,1.0),g=r*mix(e,1.0,sqrt(max(4.0*t*(1.0-t),0.0))); return (length(p-a-d*t)-g)/s; }
vec3 sale(vec3 p,vec3 a,vec3 b){ vec3 d=b-a; return normalize(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.0,1.0)+1e-6); }
float ggx(vec3 n,vec3 v,vec3 l,float r){ vec3 h=normalize(v+l); float a=r*r,a2=a*a,nh=max(dot(n,h),0.0),nv=max(dot(n,v),1e-3),nl=max(dot(n,l),0.0),d=nh*nh*(a2-1.0)+1.0,k=(r+1.0)*(r+1.0)/8.0; return a2/(3.1416*d*d)*(nv/(nv*(1.0-k)+k))*(nl/(nl*(1.0-k)+k))/(4.0*nv*max(nl,1e-3))*nl*mix(0.04,1.0,pow(1.0-max(dot(h,v),0.0),5.0))*25.0; }
float ac1(float s){ return clamp((s*(2.51*s+0.03))/(s*(2.43*s+0.59)+0.14),0.0,1.0); }
vec3 aces(vec3 s){ float M=max(max(s.r,s.g),max(s.b,1e-4)),t=ac1(M); vec3 c=s/M*t; return mix(c,vec3(t),0.10*smoothstep(0.75,1.0,t)); }
vec3 cuarto(vec3 r){ return vec3(1.7*smoothstep(0.62,0.93,r.y)*smoothstep(-0.75,0.10,r.z)+0.95*smoothstep(0.55,0.86,abs(r.x))*smoothstep(-0.35,0.35,r.z+0.25)+0.10*smoothstep(-0.4,0.9,r.y)+0.018); }
float foco(vec3 p){ vec2 d=(p.xz-vec2(0.0,-0.30))*vec2(0.80,p.z>-0.30?1.60:1.10); return mix(0.17,1.0,exp(-dot(d,d)*1.45))*smoothstep(0.02,0.55,p.y+0.22); }
/* qué tan adentro del pelo está un punto de la cabeza; negativo es piel */
float orillaPelo(vec3 q){ float s=(q.z-0.017)/0.012; return q.y-(mix(-0.040,0.078,smoothstep(-0.080,0.050,q.z))-0.034*exp(-s*s)*smoothstep(0.030,0.060,abs(q.x))); }
/* relieve: g es la pendiente de la altura en la figura en reposo; las derivadas de vR dicen cómo cae en la pantalla */
vec3 relieve(vec3 n,vec3 g,vec3 gp,vec3 P,float h){ vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,n),r2=cross(n,dx); float de=dot(dx,r1),hx=dot(g,dFdx(vR))+dot(gp,dFdx(P))+dFdx(h),hy=dot(g,dFdy(vR))+dot(gp,dFdy(P))+dFdy(h),li=0.75*length(dx),lj=0.75*length(dy); hx=clamp(hx,-li,li); hy=clamp(hy,-lj,lj); return normalize(abs(de)*n-sign(de)*(hx*r1+hy*r2)); }
void main(){
  vec3 n=normalize(vN),v=normalize(uOjo-vP); if(dot(n,v)<0.02) n=normalize(n+v*(0.02-dot(n,v))); float ao=vL.x,surco=vF.x,px=max(length(dFdx(vR)),length(dFdy(vR))); vec3 so=vL.yzw,g=vec3(0.0),gp=vec3(0.0),P=vec3(vP.x*uLado,vP.yz),S=vec3(vR.x*uLado,vR.yz),T=vec3(0.0); float he=0.0,hf=0.0; float fo=foco(vP),en=0.0,cr=0.0,h=0.0,haz_=1.0; bool piel=vM==0,pelo=vM==1,metal=vM==20,hule=vM==21,mol=false;
  #define RELIEVE(A,F) { vec4 q_=rg(S*(F)); g+=(A)*(F)*q_.yzw*vec3(uLado,1.0,1.0)*smoothstep(0.55,0.20,px*max((F).x,max((F).y,(F).z))); }
  vec3 al=vec3(0.170); float ru_=0.44,sp=0.62;
  if(piel){
    bool zona=vR.z<0.03&&vR.y>0.44&&(vR.y<0.86||vR.x<0.30);
    if(zona){ float m1=9.0,m2=9.0,ms=9.0; int id=0,i2=0,g1=0; for(int i=0;i<20;i++){ float d=huso(P,uMA[i].xyz,uMB[i].xyz,uMA[i].w,uMB[i].w,uMN[i].xyz,uMN[i].w); if(d<m1){ if(GR[i]!=g1){ m2=m1; i2=id; ms=9.0; } else ms=m1; m1=d; id=i; g1=GR[i]; } else if(GR[i]!=g1){ if(d<m2){ m2=d; i2=i; } } else if(d<ms) ms=d; }
      if(m1<0.022){ float se=clamp((m2-m1)/0.0075,0.0,1.0),sep=smoothstep(0.0,0.0042,ms-m1); vec3 a=uMA[id].xyz,e=uMB[id].xyz-a; float l=length(e); e/=l; vec3 q=P-a; float t=dot(q,e)/l,te=g1==4?smoothstep(0.03,0.25,t)*smoothstep(1.02,0.93,t):g1==6?smoothstep(-0.05,0.05,t)*smoothstep(1.0,0.86,t):smoothstep(-0.02,0.07,t),jun=g1>6||GR[i2]>6?0.45:1.0; int iq=g1==4?id:GR[i2]==4?i2:-1; if(iq>=0){ vec3 dq=uMB[iq].xyz-uMA[iq].xyz; float tq=dot(P-uMA[iq].xyz,dq)/dot(dq,dq); jun*=mix(0.10,1.0,smoothstep(0.02,0.30,tq)*smoothstep(1.0,0.78,tq)); } jun*=smoothstep(0.020,0.007,m1); surco=min(surco,mix(1.0,se,mix(0.62,0.92,uFz)*jun)); surco=min(surco,mix(0.84,1.0,sep)); if(se<1.0) gp+=2.0*0.0022*jun*(1.0-se)/0.0075*(sale(P,uMA[i2].xyz,uMB[i2].xyz)-sale(P,uMA[id].xyz,uMB[id].xyz)); q-=e*dot(q,e); vec3 u=uMU[id]; u=normalize(u-e*dot(u,e)); vec3 w=cross(e,u); float cu=dot(q,u),cw=dot(q,w),R2=dot(q,q),an=atan(cw,cu);
        if(g1==1){ float sa=0.0,st=0.0,sw=0.0; for(int i=0;i<3;i++){ vec3 a2=uMA[i].xyz,e2=uMB[i].xyz-a2; float l2=length(e2); e2/=l2; vec3 q2=P-a2; float t2=dot(q2,e2)/l2,w2=exp(-(huso(P,uMA[i].xyz,uMB[i].xyz,uMA[i].w,uMB[i].w,uMN[i].xyz,uMN[i].w)-m1)/0.0050); q2-=e2*dot(q2,e2); vec3 u2=normalize(uMU[i]-e2*dot(uMU[i],e2)); float n2=atan(dot(q2,cross(e2,u2)),dot(q2,u2)); if(n2>1.5708) n2-=6.2832; sa+=w2*(n2+float(i)*1.5); st+=w2*t2; sw+=w2; } an=sa/sw; t=st/sw; id=0; }   /* las tres partes del pecho comparten sus fibras: pasan de una a otra sin cortarse */ bool act=g1==1||g1==4||g1==6; vec3 ga=(cu*w-cw*u)/max(R2,1e-5);
        float nf=g1==1?42.0:g1==4?38.0:g1==6?33.0:g1>6?18.0:26.0,fi=float(id),on=an*nf+sin(t*6.0+an*2.0+fi)*0.9+(ru(vec3(an*7.0,t*3.2,fi*3.7))-0.5)*2.4,ce=smoothstep(0.02,0.18,t)*smoothstep(0.99,0.80,t)*mix(0.35,1.0,sep),nit=smoothstep(0.62,0.26,px*nf/(6.2832*sqrt(R2)))*(g1==1&&GR[i2]==4?smoothstep(0.004,0.024,m2-m1):1.0),am=(0.00012+0.00050*(act?uFz:0.35*uFz))*ce*smoothstep(0.004,0.02,sqrt(R2))*se*nit; gp+=am*cos(on)*nf*ga; haz_=ru(vec3(an*5.0+fi*2.0,t*1.7,fi)); gp+=0.0011*ce*se*(act?uFz:0.3)*cos(an*7.0+t*3.0)*7.0*ga;
        if(act){ float hilo=floor(on/6.2832+0.5),hi=ru(vec3(hilo*1.7+fi*9.0,t*2.4-uT*1.3,fi*3.1)),pu=0.5+0.5*sin(uT*4.6+hilo*2.3-t*8.0); float pr=uLuz*0.74; en=smoothstep(pr+0.03,pr-0.09,vF.y)*step(0.02,uLuz)*smoothstep(0.0,0.35,se)*te; float gr=mix(0.42,0.74,hi); cr=smoothstep(gr,0.99,0.5+0.5*sin(on))*ce*smoothstep(0.05,0.7,se)*mix(0.16,1.0,smoothstep(0.20,0.78,hi))*mix(0.55,1.15,haz_)*mix(0.80,1.12,pu*uFz); cr=mix(0.30*ce*se*mix(0.6,1.1,haz_),cr,nit); } al*=mix(1.16,1.0,te); } }
    if(vR.x>0.26){ float dv=1.0; vec3 vd=vec3(0.0); for(int i=0;i<uNV;i++){ vec3 a=uVe[i*2],e=uVe[i*2+1]-a,q=vR-a-e*clamp(dot(vR-a,e)/dot(e,e),0.0,1.0); float d=dot(q,q); if(d<dv){ dv=d; vd=q; } } g-=2.0*0.0019/0.0000120*exp(-dv/0.0000120)*mix(0.5,1.0,uFz)*vd; }
    RELIEVE(0.00026,vec3(95.0)); RELIEVE(0.00017,vec3(210.0)); al*=mix(0.44,1.0,smoothstep(0.0,0.9,surco)); al*=mix(0.92,1.06,ru(S*60.0)); al=mix(al,vec3(0.004,0.070,0.032),en*0.90); ru_=mix(0.50,0.37,smoothstep(0.30,0.80,ru(S*vec3(30.0,24.0,27.0))));
    if(vR.z<-0.45&&vR.x<0.115&&vR.y>0.55){ vec3 q=(uMC*vec4(S,1.0)).xyz; float pe=smoothstep(-0.011,0.012,orillaPelo(q)+(ru(S*210.0)-0.5)*0.014+(ru(S*80.0)-0.5)*0.009); al=mix(al,vec3(0.020),pe*0.94); ru_=mix(ru_,0.72,pe); sp=mix(sp,0.10,pe); vec3 w=vec3(abs(q.x),q.yz)-vec3(0.012,0.0235,0.086),e=vec3(0.037,0.0,-0.016); al*=mix(0.42,1.0,smoothstep(0.0030,0.0092,length(w-e*clamp(dot(w,e)/dot(e,e),0.0,1.0))+(ru(S*vec3(150.0,420.0,420.0))-0.5)*0.0055)); }
    if(vR.x>0.13&&vR.z>0.13&&vR.y>0.30){ float m=smoothstep(-0.0012,0.0012,(vF.y-0.5)*0.2); al=mix(al,vec3(0.020),m); ru_=mix(ru_,0.78,m); sp=mix(sp,0.14,m); }
    if(vR.z>0.20&&vR.y<0.175){ float m=smoothstep(0.1620,0.1590,vR.y); al=mix(al,vec3(0.25),m); ru_=mix(ru_,0.9,m); sp=mix(sp,0.04,m); h+=0.0012*m; }
  } else if(pelo){ vec3 q=(uMC*vec4(S,1.0)).xyz; float pe=smoothstep(-0.011,0.012,orillaPelo(q)+(ru(S*210.0)-0.5)*0.014+(ru(S*80.0)-0.5)*0.009); if(pe<0.30) discard; vec2 e=q.xz-vec2(0.013,-0.052); float r=length(e),a=atan(e.x,e.y)+r*3.4+(ru(q*14.0+4.0)-0.5)*0.35; vec3 c=vec3(cos(a),sin(a),0.0); float fn=clamp(uAlto*0.024,15.0,60.0),fm=fn*0.42,rr=max(r,0.004); he=mix(0.5,ru(c*fm+vec3(2.0,6.0,r*46.0+q.y*20.0)),smoothstep(0.62,0.30,px*fm/rr)); hf=mix(0.5,ru(c*fn+vec3(5.0,3.0,r*80.0+q.y*34.0)),smoothstep(0.62,0.30,px*fn/rr));
    vec3 d=vec3(e.x,0.0,e.y)/max(r,1e-3),nl=mat3(uMC)*n; T=normalize((d-nl*dot(d,nl)+vec3((he-0.5)*0.5,0.0,(hf-0.5)*0.5))*mat3(uMC)); h=0.0011*he+0.0009*hf; al=mix(vec3(0.160),vec3(0.010+0.022*he+0.030*hf*hf),pe*0.97); ru_=0.8; sp=0.0; }
  else if(vM==2){ RELIEVE(0.0100,vec3(17.0,8.0,13.0)); RELIEVE(0.0040,vec3(40.0,17.0,29.0)); al=vec3(0.020); ru_=0.78; sp=0.14; }
  else if(vM==3){ h=0.0010*sin(vR.y*420.0); al=vec3(0.020); ru_=0.8; sp=0.12; }
  else if(vM==4){ float su=smoothstep(0.0285,0.0262,vR.y); RELIEVE(0.00045*(1.0-su),vec3(190.0)); al=mix(vec3(0.040),vec3(0.36),su); ru_=mix(0.66,0.5,su); sp=mix(0.26,0.42,su); }
  else if(vM==6){ RELIEVE(0.0022,vec3(13.0,20.0,13.0)); RELIEVE(0.00022,vec3(240.0)); al=vec3(0.018); ru_=0.45; sp=0.44; float c=min(abs(vR.x-0.126),abs(vR.z+0.758)+step(0.126,vR.x)); h-=0.0016*exp(-c*c/0.0000050)*step(0.36,vR.y)*step(vR.x,0.128)*step(-0.760,vR.z); }
  else if(vM==7){ al=vec3(0.040); ru_=0.42; sp=0.9; }
  else if(hule){ RELIEVE(0.00010,vec3(260.0)); al=vec3(0.011); ru_=0.46; sp=0.56; float rr=length(vR.yz); if(vR.x<0.5665&&rr>0.158&&rr<0.201){ float tx=textureLod(uTx,vec2(atan(vR.z*uLado,vR.y)*0.31831,(0.201-rr)/0.043),log2(max(px*1812.0,1.0))).r; h+=0.0010*tx; al=mix(al,vec3(0.21),tx); } so.yz*=mix(1.0,0.34,smoothstep(0.5,0.9,abs(n.x))); ao=mix(1.0,0.72,smoothstep(0.5,0.9,abs(n.x))*smoothstep(0.20,0.06,length(vR.yz))); }
  if(metal){ float x=vR.x; mol=x<0.522&&!(x<0.186||(x>0.304&&x<0.316)); }
  n=relieve(n,g,gp,P,h); float ndv=max(dot(n,v),0.0); vec3 s=vec3(0.0); float w=piel?0.18:0.0; float I[3]=float[3](3.5,2.1,2.1);
  for(int i=0;i<3;i++){ float nl=dot(n,uL[i]),di=clamp((nl+w)/(1.0+w),0.0,1.0),z=I[i]*(i==0?fo:mix(0.50,1.0,fo)); s+=al*di*so[i]*z*0.74; float e=ggx(n,v,uL[i],ru_)*0.75+(piel?ggx(n,v,uL[i],0.24)*0.13:0.0); if(pelo){ float th=dot(T,normalize(v+uL[i])),b=max(1.0-th*th,0.0); e=(pow(b,16.0)*0.060+pow(b,4.0)*0.045)*smoothstep(-0.25,0.60,nl)*(0.30+1.5*hf*hf); s+=e*so[i]*z*0.26; } s+=sp*e*so[i]*z*0.20*(1.0-0.6*en); }
  s+=al*(0.022+0.075*(n.y*0.5+0.5)+(piel?0.19:0.10)*ndv)*ao*fo; float fr=pow(1.0-ndv,4.5); s+=0.040*fr*ao*fo*(1.0-en);
  if(metal){ vec3 R=reflect(-v,n); s=cuarto(R); if(mol){ vec3 b=normalize(cross(n,vec3(1.0,0.0,0.0))); s=s*0.274; for(int i=1;i<3;i++){ float q=float(i)*0.32,w=i==1?0.226:0.137; s+=(cuarto(normalize(R+b*q))+cuarto(normalize(R-b*q)))*w; } s*=0.74; } s*=mix(vec3(0.62),vec3(1.0),fr)*0.85; } else if(vM==7) s+=cuarto(reflect(-v,n))*0.08*ao;
  s*=mix(0.26,1.0,ao); float br=cr*en*(0.62+0.66*uFz)*mix(0.40,1.0,ao)*mix(0.30,1.0,ndv);
  float pie=smoothstep(0.005,0.120,gl_FragCoord.y/uAlto);
  if(uModo==1){ col=vec4(vec3(0.24,1.0,0.65)*br*pie,1.0); return; }
  s+=vec3(0.035,0.95,0.38)*br*1.05+vec3(0.45,1.0,0.75)*pow(br,3.0)*0.40; s+=vec3(0.07)*cr*(1.0-en)*fo*0.30*ao;
  s=aces(s*uExp); col=vec4(pow(s,vec3(0.4545))*pie,pie);
}`;
const VPLANO = `#version 300 es
in vec2 p; out vec2 q; void main(){ q=p*0.5+0.5; gl_Position=vec4(p,0.0,1.0); }`;
const BORRA = `#version 300 es
precision mediump float; in vec2 q; out vec4 col; uniform sampler2D t; uniform vec2 d; uniform float uG;
void main(){ vec3 c=texture(t,q).rgb*0.196; c+=(texture(t,q+d*1.41).rgb+texture(t,q-d*1.41).rgb)*0.175; c+=(texture(t,q+d*3.29).rgb+texture(t,q-d*3.29).rgb)*0.122; c+=(texture(t,q+d*5.18).rgb+texture(t,q-d*5.18).rgb)*0.065; c+=(texture(t,q+d*7.06).rgb+texture(t,q-d*7.06).rgb)*0.026; c*=uG; col=vec4(c,max(c.r,max(c.g,c.b))); }`;

const norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mez = (a, b, k) => a + (b - a) * k, suave = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const LUCES = [[0, 1, 0.20], [0.95, 0.30, 0.62], [-0.95, 0.30, 0.62]].map(norma);
function camara(ojo, mira, tan, asp) { const f = norma(mira.map((x, i) => x - ojo[i])), s = norma(cruz(f, [0, 1, 0])), u = cruz(s, f), n = 0.8, l = 7, a = 1 / (tan * asp), b = 1 / tan, c = -(l + n) / (l - n), d = -2 * l * n / (l - n); const V = [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -punto(s, ojo), -punto(u, ojo), punto(f, ojo), 1], M = new Float32Array(16); for (let i = 0; i < 4; i++) { const [x, y, z, w] = V.slice(i * 4, i * 4 + 4); M.set([a * x, b * y, c * z + d * w, -z], i * 4); } return M; }

/** Piezas torneadas: perfil [x, r] y material. Solo el lado derecho. */
function torno() {
  const P = [], N = [], T = [], M = [], S = 56;
  const gira = (perfil, m) => { for (let i = 0; i < perfil.length - 1; i++) { const [x0, r0] = perfil[i], [x1, r1] = perfil[i + 1]; if (Math.hypot(x1 - x0, r1 - r0) < 1e-6) continue; const l = Math.hypot(x1 - x0, r1 - r0), nx = -(r1 - r0) / l, nr = (x1 - x0) / l, b = P.length / 3; for (let j = 0; j <= S; j++) { const a = j / S * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); for (const [x, r] of [[x0, r0], [x1, r1]]) { P.push(x, r * c, r * s); N.push(nx, nr * c, nr * s); M.push(m); } if (j < S) T.push(b + j * 2, b + j * 2 + 1, b + j * 2 + 2, b + j * 2 + 1, b + j * 2 + 3, b + j * 2 + 2); } } };
  const bisel = (x, r, d, s) => [[x, r - d], [x + s * d * 0.3, r - d * 0.3], [x + s * d, r]];
  gira([[0, 0.0145], [0.176, 0.0145], [0.176, 0.0158], [0.184, 0.0158], [0.184, 0.0145], [0.306, 0.0145], [0.306, 0.0158], [0.314, 0.0158], [0.314, 0.0145], [0.536, 0.0145]], 20);
  gira([[0.536, 0.0145], [0.536, 0.036], [0.540, 0.040], [0.556, 0.040], [0.560, 0.036], [0.560, 0.025], [0.797, 0.025], [0.800, 0.022], [0.800, 0.0]], 20);
  gira([[0.5605, 0.026], [0.5605, 0.050], [0.5625, 0.052], [0.567, 0.052]], 20);
  const cara = (x, s) => [[x, 0.050], [x, 0.066], [x + s * 0.004, 0.069], [x + s * 0.0058, 0.074], [x + s * 0.004, 0.079], [x, 0.082], [x, 0.145], [x + s * 0.0030, 0.1475], [x + s * 0.0040, 0.150], [x + s * 0.0030, 0.1525], [x, 0.155], [x, 0.203], [x + s * 0.005, 0.207], [x + s * 0.0072, 0.213], [x + s * 0.005, 0.219]];
  gira([...cara(0.566, -1), [0.566, 0.2225], [0.5705, 0.225], [0.6075, 0.225], [0.612, 0.2215], [0.612, 0.150]], 21);
  gira([[0.616, 0.120], [0.616, 0.1755], [0.6205, 0.180], [0.6575, 0.180], [0.662, 0.1755], [0.662, 0.040]], 21);
  gira([[0.664, 0.025], [0.664, 0.033], [0.667, 0.036], [0.689, 0.036], [0.692, 0.033], [0.692, 0.025]], 20);
  return { p: new Float32Array(P), n: new Float32Array(N), m: new Float32Array(M), t: new Uint16Array(T) };
}

export async function crearVisor(cv, datos) {
  const t0 = performance.now(), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('Sin WebGL2');
  const dv = new DataView(datos), nc = dv.getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(datos, 4, nc))); let o = 4 + nc; const { v: nv, t: nt, poses: PO, ref: REF } = cab;
  const bufer = (d, tipo = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(tipo, b); gl.bufferData(tipo, d, gl.STATIC_DRAW); return b; };
  gl.bindVertexArray(null); const vp = []; for (let j = 0; j < PO; j++) { vp.push(bufer(new Uint8Array(datos, o, nv * 12))); o += nv * 12; } const vf = bufer(new Uint8Array(datos, o, nv * 4)); o += nv * 4;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, c] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s); gl.attachShader(p, s); p.s = s; } gl.linkProgram(p); return p; };
  const pc = prog(VCUERPO, FRAG), pe = prog(VEQUIPO, FRAG), pb = prog(VPLANO, BORRA); for (const p of [pc, pe, pb]) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((gl.getShaderInfoLog(p.s) || gl.getProgramInfoLog(p) || '¿?').slice(0, 1200));
  const lug = new Map(), U = (p, n) => { const k = lug.get(p) || lug.set(p, new Map()).get(p); if (!k.has(n)) k.set(n, gl.getUniformLocation(p, n)); return k.get(n); };
  // Cuerpo: cuatro posturas vecinas a la vez. Todo normalizado: el iPhone lo lee directo, sin convertirlo.
  const vaoC = gl.createVertexArray(); gl.bindVertexArray(vaoC); const vi = bufer(new Uint16Array(datos.slice(o, o + nt * 6)), gl.ELEMENT_ARRAY_BUFFER); for (let i = 0; i < 14; i++) gl.enableVertexAttribArray(i); gl.bindBuffer(gl.ARRAY_BUFFER, vf); gl.vertexAttribPointer(12, 4, gl.UNSIGNED_BYTE, true, 4, 0); gl.bindBuffer(gl.ARRAY_BUFFER, vp[REF]); gl.vertexAttribPointer(13, 3, gl.UNSIGNED_SHORT, true, 12, 0);
  const tramo = (s) => { for (let q = 0; q < 4; q++) { gl.bindBuffer(gl.ARRAY_BUFFER, vp[Math.max(0, Math.min(PO - 1, s - 1 + q))]); gl.vertexAttribPointer(q * 3, 3, gl.UNSIGNED_SHORT, true, 12, 0); gl.vertexAttribPointer(q * 3 + 1, 2, gl.BYTE, true, 12, 6); gl.vertexAttribPointer(q * 3 + 2, 4, gl.UNSIGNED_BYTE, true, 12, 8); } };
  const eq = torno(), vaoE = gl.createVertexArray(); gl.bindVertexArray(vaoE); bufer(eq.p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); bufer(eq.n); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); bufer(eq.m); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0); bufer(eq.t, gl.ELEMENT_ARRAY_BUFFER);
  /* letras en relieve de los discos */
  const letra = document.createElement('canvas'), lg = letra.getContext('2d'); letra.width = 1024; letra.height = 80; lg.fillRect(0, 0, 1024, 80); lg.fillStyle = '#fff'; lg.textBaseline = 'middle'; lg.textAlign = 'center'; lg.font = '900 60px Arial, sans-serif'; lg.fillText('MACROS', 256, 43); lg.fillText('20 KG', 768, 43); const tl = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tl); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, letra); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.bindTexture(gl.TEXTURE_2D, null);
  const vaoP = gl.createVertexArray(); gl.bindVertexArray(vaoP); bufer(new Float32Array([-1, -1, 3, -1, -1, 3])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  let fb = null; const brillo = (w, h) => { if (fb?.w === w && fb.h === h) return fb; const haz = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; }; const a = haz(), z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); return (fb = { w, h, a, b: haz(), c: haz() }); };
  /* músculos en su lugar de ahora: se interpolan igual que la piel */
  const nm = cab.mus[0].a.length / 4, MA = new Float32Array(nm * 4), MB = new Float32Array(nm * 4), MN = new Float32Array(nm * 4), MU = new Float32Array(nm * 3);
  const musculos = (k) => { const x = Math.max(0, Math.min(1, k)) * (PO - 1), s = Math.min(PO - 2, Math.floor(x)), u = x - s, w = [u * (-0.5 + u * (1 - 0.5 * u)), 1 + u * u * (-2.5 + 1.5 * u), u * (0.5 + u * (2 - 1.5 * u)), u * u * (-0.5 + 0.5 * u)], q = [-1, 0, 1, 2].map((d) => cab.mus[Math.max(0, Math.min(PO - 1, s + d))]); for (const [d, c] of [[MA, 'a'], [MB, 'b'], [MN, 'n'], [MU, 'u']]) for (let i = 0; i < d.length; i++) d[i] = w[0] * q[0][c][i] + w[1] * q[1][c][i] + w[2] * q[2][c][i] + w[3] * q[3][c][i]; };
  const palma = (k) => { const x = Math.max(0, Math.min(1, k)) * (PO - 1), s = Math.min(PO - 2, Math.floor(x)), u = x - s, g = (i) => cab.palma[Math.max(0, Math.min(PO - 1, i))], w = [u * (-0.5 + u * (1 - 0.5 * u)), 1 + u * u * (-2.5 + 1.5 * u), u * (0.5 + u * (2 - 1.5 * u)), u * u * (-0.5 + 0.5 * u)]; return [0, 1, 2].map((a) => w.reduce((r, q, i) => r + q * g(s - 1 + i)[a], 0)); };
  const escena = (e, VP, ojo, alto, modo) => {
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const comun = (p) => { gl.useProgram(p); gl.uniformMatrix4fv(U(p, 'uVP'), false, VP); gl.uniform3fv(U(p, 'uOjo'), ojo); gl.uniform3fv(U(p, 'uL[0]'), LUCES.flat()); gl.uniform1f(U(p, 'uLuz'), e.luz); gl.uniform1f(U(p, 'uFz'), e.fz); gl.uniform1f(U(p, 'uT'), e.t); gl.uniform1f(U(p, 'uAlto'), alto); gl.uniform1f(U(p, 'uExp'), e.exp ?? 1.18); gl.uniform1i(U(p, 'uModo'), modo); gl.uniformMatrix4fv(U(p, 'uMC'), false, cab.mc); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tl); gl.uniform1i(U(p, 'uTx'), 1); gl.activeTexture(gl.TEXTURE0); };
    comun(pc); gl.uniform3fv(U(pc, 'uVe[0]'), cab.venas); gl.uniform1i(U(pc, 'uNV'), cab.venas.length / 6); gl.uniform3fv(U(pc, 'uLo'), cab.lo); gl.uniform1f(U(pc, 'uEs'), cab.es * 65535); gl.uniform1f(U(pc, 'uPo'), PO); gl.uniform3f(U(pc, 'uCab'), 0, cab.cabeza[1] - 0.03, cab.cabeza[2] + 0.12); gl.uniform1f(U(pc, 'uResp'), e.resp); gl.uniform1f(U(pc, 'uEmp'), e.emp); gl.uniform1f(U(pc, 'uTie'), e.tiembla); gl.uniform2f(U(pc, 'uNod'), e.nod, e.nodx ?? 0); gl.uniform1f(U(pc, 'uKm'), (e.kd + e.ki) / 2);
    gl.bindVertexArray(vaoC); for (const [l, k] of [[1, e.kd], [-1, e.ki]]) { const s = Math.max(0, Math.min(PO - 2, Math.floor(k * (PO - 1)))); tramo(s); musculos(k); gl.uniform4fv(U(pc, 'uMA[0]'), MA); gl.uniform4fv(U(pc, 'uMB[0]'), MB); gl.uniform4fv(U(pc, 'uMN[0]'), MN); gl.uniform3fv(U(pc, 'uMU[0]'), MU); gl.uniform1f(U(pc, 'uLado'), l); gl.uniform1f(U(pc, 'uKl'), k); gl.uniform1f(U(pc, 'uSeg'), s); gl.drawElements(gl.TRIANGLES, nt * 3 - cab.pelo, gl.UNSIGNED_SHORT, 0); }
    { const k = (e.kd + e.ki) / 2, s = Math.max(0, Math.min(PO - 2, Math.floor(k * (PO - 1)))); tramo(s); gl.uniform1f(U(pc, 'uLado'), 1); gl.uniform1f(U(pc, 'uKl'), k); gl.uniform1f(U(pc, 'uSeg'), s); gl.drawElements(gl.TRIANGLES, cab.pelo, gl.UNSIGNED_SHORT, (nt * 3 - cab.pelo) * 2); }
    const D = palma(e.kd), I = palma(e.ki), an = D[0] + I[0]; comun(pe); gl.uniform3f(U(pe, 'uC'), 0, (D[1] + I[1]) / 2, (D[2] + I[2]) / 2); gl.uniform2f(U(pe, 'uIncl'), (D[1] - I[1]) / an, (D[2] - I[2]) / an); gl.uniform1f(U(pe, 'uCaida'), e.caida); gl.uniform1f(U(pe, 'uAgarre'), 0.405); gl.uniform1f(U(pe, 'uGiro'), e.giro ?? 0); gl.bindVertexArray(vaoE); for (const l of [1, -1]) { gl.uniform1f(U(pe, 'uLado'), l); gl.drawElements(gl.TRIANGLES, eq.t.length, gl.UNSIGNED_SHORT, 0); }
  };
  const pasa = (p, de, a, dx, dy, g) => { gl.bindFramebuffer(gl.FRAMEBUFFER, a); gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, de); gl.uniform1i(U(p, 't'), 0); gl.uniform2f(U(p, 'd'), dx, dy); gl.uniform1f(U(p, 'uG'), g); gl.bindVertexArray(vaoP); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  return {
    gl, cab, ms: Math.round(performance.now() - t0),
    pintar(e) {
      const W = cv.width, Hh = cv.height, km = (e.kd + e.ki) / 2, s = suave(km), cam = e.cam || [0, 0, 0], gi = e.gira || [0, 0], my = mez(0.745, 0.790, s) + cam[1] * 0.4 + (e.sube || 0), dy = mez(1.60, 1.44, s) + cam[1] - my, dz = mez(-3.10, -2.98, s) + cam[2] + 0.10, ra = Math.hypot(dy, dz), el = Math.atan2(dy, -dz) + gi[1], ojo = [cam[0] + ra * Math.cos(el) * Math.sin(gi[0]), my + ra * Math.sin(el), -0.10 - ra * Math.cos(el) * Math.cos(gi[0])], VP = camara(ojo, [cam[0] * 0.3, my, -0.10], e.tan ?? 0.270, W / Hh);
      if (e.luz > 0.01 && e.brillo !== false) { const f = brillo(Math.max(8, W >> 2), Math.max(8, Hh >> 2)); gl.bindFramebuffer(gl.FRAMEBUFFER, f.a.f); gl.viewport(0, 0, f.w, f.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); escena(e, VP, ojo, f.h, 1); gl.disable(gl.DEPTH_TEST); pasa(pb, f.a.t, f.b.f, 1 / f.w, 0, 1); pasa(pb, f.b.t, f.c.f, 0, 1 / f.h, 1); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); escena(e, VP, ojo, Hh, 0);
      if (e.luz > 0.01 && e.brillo !== false) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); pasa(pb, fb.c.t, null, 1.6 / fb.w, 1.6 / fb.h, 1.0); gl.disable(gl.BLEND); }
      gl.bindVertexArray(null);
    }
  };
}
