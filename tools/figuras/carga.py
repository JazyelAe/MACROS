# Pantalla de carga, paso 2: de los mapas de carga.mjs a curvas. Cada pieza es una lista de puntos en décimas de unidad (240 de ancho, x = 0 al centro).
# Uso: python tools/figuras/carga.py <carpeta-temporal>     Requiere numpy.
import json, sys
from pathlib import Path
import numpy as np
D=sys.argv[1].rstrip('/\\')+'/'; N=1440; E=240/N; SALIDA=Path(__file__).resolve().parents[2]/'js'/'ui'/'carga-trazo.js'
def mapa(n): return np.fromfile(D+n+'.bin',dtype=np.int16).reshape(N,N)[::-1]
def gauss(s):
    r=int(3*s+1); x=np.arange(-r,r+1); k=np.exp(-x*x/(2*s*s)); return k/k.sum()
def suaviza(m,s):
    k=gauss(s); m=np.apply_along_axis(lambda v:np.convolve(v,k,'same'),0,m); return np.apply_along_axis(lambda v:np.convolve(v,k,'same'),1,m)
def lazos(m,s=2.0):
    """Contornos (marching squares) de una máscara, como lazos cerrados en px."""
    ys,xs=np.nonzero(m)
    if not len(ys): return []
    y0,y1,x0,x1=ys.min()-12,ys.max()+13,xs.min()-12,xs.max()+13; y0,x0=max(y0,0),max(x0,0); a=suaviza(m[y0:y1,x0:x1].astype(float),s); seg={}
    H,W=a.shape; b=a>0.5; c=b[:-1,:-1]*1+b[:-1,1:]*2+b[1:,1:]*4+b[1:,:-1]*8
    ip=lambda p,q:(0.5-p)/(q-p) if p!=q else 0.5
    for i,j in zip(*np.nonzero((c>0)&(c<15))):
        A,B,C,F=a[i,j],a[i,j+1],a[i+1,j+1],a[i+1,j]; up=('h',i,j); de=('v',i,j+1); ab=('h',i+1,j); iz=('v',i,j)
        P={up:(j+ip(A,B),i),de:(j+1,i+ip(B,C)),ab:(j+ip(F,C),i+1),iz:(j,i+ip(A,F))}
        T={1:[(iz,up)],2:[(up,de)],3:[(iz,de)],4:[(de,ab)],5:[(iz,up),(de,ab)],6:[(up,ab)],7:[(iz,ab)],8:[(ab,iz)],9:[(ab,up)],10:[(up,de),(ab,iz)],11:[(ab,de)],12:[(de,iz)],13:[(de,up)],14:[(up,iz)]}[int(c[i,j])]
        for u,v in T: seg[u]=(v,P[u])
    out=[]
    while seg:
        k0=next(iter(seg)); k=k0; l=[]
        while k in seg: v,p=seg.pop(k); l.append(p); k=v
        if len(l)>8: out.append(np.array(l)+[x0,y0])
    return out
def area(l): x,y=l[:,0],l[:,1]; return 0.5*np.sum(x*np.roll(y,-1)-np.roll(x,-1)*y)
def remuestrea(l,n):
    d=np.hypot(*(np.roll(l,-1,0)-l).T); s=np.r_[0,np.cumsum(d)]; q=np.linspace(0,s[-1],n,endpoint=False); L=np.vstack([l,l[:1]]); return np.c_[np.interp(q,s,L[:,0]),np.interp(q,s,L[:,1])]
def alisa(l,s):
    l=remuestrea(l,max(24,int(np.hypot(*(np.roll(l,-1,0)-l).T).sum()))); k=gauss(s); r=len(k)//2; k=k[:]; W=np.vstack([l[-r:],l,l[:r]]); return np.c_[np.convolve(W[:,0],k,'valid'),np.convolve(W[:,1],k,'valid')]
def unidades(l): return np.c_[(l[:,0]-N/2+0.5)*E,(l[:,1]-N/2+0.5)*E]
def piezas(m,etq,minimo=120,s=2.0,al=3.0,lado=None):
    r=[]
    for l in lazos(np.isin(m,etq),s):
        if abs(area(l))<minimo: continue
        if lado=='izq' and l[:,0].mean()>N/2-6: continue
        r.append(alisa(l,al))
    return sorted(r,key=lambda l:-abs(area(l)))

f=mapa('fijo'); J=json.load(open(D+'puntos.json')); K=len(J['pts'])
ent=lambda l:[int(round(v*10)) for p in l for v in p]
def reducir(l,paso): n=max(8,int(round(np.hypot(*(np.roll(l,-1,0)-l).T).sum()/paso))); return remuestrea(l,n)
fijo=[]
def pon(tono,etq,lado,paso=3.4,minimo=60,s=2.0,al=3.0,filtro=None):
    for l in piezas(f,etq,minimo,s,al,lado):
        u=unidades(l)
        if filtro and not filtro(u): continue
        fijo.append([tono,1 if lado else 0,ent(reducir(u,paso))])
pon(55,[22],'izq'); pon(100,[23],'izq'); pon(100,[14],'izq',4.2); pon(100,[15],'izq',4.2); pon(100,[11],'izq',3.6); pon(100,[12],'izq',3.6)
pon(100,[0],'izq',2.4,60,1.6,2,lambda u:u[:,0].mean()<-40)
pon(42,[21],'izq',3.8); pon(100,[1],'izq',3.0); pon(100,[4,6,2,10],'izq',4,400); pon(100,[3],None,3.4)
pon(100,[0],'izq',1.8,60,1.6,2,lambda u:-20<u[:,0].mean()<-6); pon(100,[0],None,1.9,60,1.5,1.6,lambda u:abs(u[:,0].mean())<3); pon(42,[20],None,4.2)
# brazos
G=[('hombro',[4,3,1,2],'h','c',3.4),('triceps',[6],'h','c',3.2),('biceps',[5],'h','c',3.2),('antebrazo',[7],'c','g',3.6),('mano',[0],'c','g',2.5)]
U=lambda p:np.array([p[0]*120,-p[1]*120]); brazo=[]
for nombre,etq,A,B,paso in G:
    cuadros=[]; ant=None; n=None
    for i in range(K):
        l=unidades(piezas(mapa(f'brazo{i}'),etq,60,1.7 if nombre=='mano' else 2.2,1.6 if nombre=='mano' else 3.5,'izq')[0]); a,b=U(J['pts'][i][A]),U(J['pts'][i][B])
        if l[:,0].mean()*a[0]<0: a=a*[-1,1]; b=b*[-1,1]
        e=(b-a)/np.hypot(*(b-a)); R=np.array([[e[0],e[1]],[-e[1],e[0]]]); n=n or max(10,int(round(np.hypot(*(np.roll(l,-1,0)-l).T).sum()/paso)))
        fino=remuestrea(l,n*8); loc=(fino-a)@R.T
        if ant is None: j=int(np.argmin(loc[:,0])); 
        else: j=min(range(n*8),key=lambda s:np.sum((np.roll(loc,-s,0)[::8]-ant)**2))
        q=np.roll(fino,-j,0)[::8]; ant=np.roll(loc,-j,0)[::8]; cuadros.append(ent(q))
    brazo.append(cuadros); print(nombre,n,'puntos')
esc=lambda o:json.dumps(o,separators=(',',':'))
agarre=[round(-p['g'][1]*120,1) for p in J['pts']]; print('agarre x',round(J['pts'][0]['g'][0]*120,1),round(J['pts'][-1]['g'][0]*120,1),'y',agarre)
t='// Trazo de la pantalla de carga: el press de banca de frente, en curvas, sacado de la figura en 3D de los ejercicios. Se genera, no se edita a mano.\n// Puntos en décimas de unidad (240 de ancho, x = 0 al centro). FIJO: [tono %, 1 = lado que se repite en espejo, puntos]. BRAZO: por pieza, sus puntos en 9 momentos.\n'
t+='export const FIJO = [\n  '+',\n  '.join(esc(x) for x in fijo)+'\n];\nexport const BRAZO = [\n  '+',\n  '.join('[\n    '+',\n    '.join(esc(c) for c in q)+'\n  ]' for q in brazo)+'\n];\n'
SALIDA.write_text(t,encoding='utf-8',newline='\n'); print(len(t),'bytes,',len(fijo),'piezas fijas')
