var Ts=Object.defineProperty;var As=(v,t,n)=>t in v?Ts(v,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):v[t]=n;var f=(v,t,n)=>As(v,typeof t!="symbol"?t+"":t,n);import{c as An,o as Ls,p as Es,q as Ds}from"./mat-CrpzGUsU.js";const $n=6,Nt=32,Vn=16;function es(v,t,n){const e=Math.tan(t),s=Math.tan(n);let a=0,o=0,i=0;switch(v){case 0:a=1,o=e,i=s;break;case 1:a=-e,o=1,i=s;break;case 2:a=-1,o=-e,i=s;break;case 3:a=e,o=-1,i=s;break;case 4:a=-s,o=e,i=1;break;default:a=s,o=e,i=-1;break}const r=1/Math.hypot(a,o,i);return[a*r,o*r,i*r]}function Fs(v,t,n,e){const s=Math.abs(v),a=Math.abs(t),o=Math.abs(n);let i=0,r=0,h=0;s>=a&&s>=o?v>=0?(i=0,r=t/v,h=n/v):(i=2,r=t/v,h=-n/v):a>=s&&a>=o?t>=0?(i=1,r=-v/t,h=n/t):(i=3,r=-v/t,h=-n/t):n>=0?(i=4,r=t/n,h=-v/n):(i=5,r=-t/n,h=-v/n);const c=Math.atan(r),p=Math.atan(h),x=(c/(Math.PI*.25)*.5+.5)*e,d=(p/(Math.PI*.25)*.5+.5)*e,g=Math.max(0,Math.min(e-1,Math.floor(x))),y=Math.max(0,Math.min(e-1,Math.floor(d)));return{face:i,fi:x,fj:d,i:g,j:y}}function ns(v,t,n,e){const{face:s,i:a,j:o}=Fs(v,t,n,e);return(s*e+o)*e+a}function is(v,t,n){const e=t[1]*n[2]-t[2]*n[1],s=t[2]*n[0]-t[0]*n[2],a=t[0]*n[1]-t[1]*n[0],o=v[0]*e+v[1]*s+v[2]*a,i=v[0]*t[0]+v[1]*t[1]+v[2]*t[2],r=t[0]*n[0]+t[1]*n[1]+t[2]*n[2],h=n[0]*v[0]+n[1]*v[1]+n[2]*v[2];return 2*Math.atan2(o,1+i+r+h)}function un(v,t,n,e){const s=(t/e*2-1)*(Math.PI*.25),a=(n/e*2-1)*(Math.PI*.25);return es(v,s,a)}function zs(v,t,n,e){const s=((t+.5)/e*2-1)*(Math.PI*.25),a=((n+.5)/e*2-1)*(Math.PI*.25);return es(v,s,a)}function os(v,t){const n=$n*v*v,e=new Float32Array(n*Nt),s=new Float32Array(n*4*Vn),a=new Uint32Array(n*4),o=new Uint8Array(n*4),i=new Float32Array(n),r=new Float32Array(n),h=new Float32Array(n),c=new Float64Array(n*3),p=t*t;for(let l=0;l<$n;l++)for(let m=0;m<v;m++)for(let C=0;C<v;C++){const P=(l*v+m)*v+C,b=zs(l,C,m,v);c[P*3+0]=b[0],c[P*3+1]=b[1],c[P*3+2]=b[2];const w=un(l,C,m,v),S=un(l,C+1,m,v),M=un(l,C+1,m+1,v),q=un(l,C,m+1,v),O=(is(w,S,M)+is(w,M,q))*p;h[P]=O;const L=Math.max(-1,Math.min(1,b[2])),T=Math.asin(L),k=Math.atan2(b[1],b[0]);i[P]=T,r[P]=k;const I=Math.hypot(b[0],b[1]);let G,$,V;I>1e-8?(G=-b[1]/I,$=b[0]/I,V=0):(G=0,$=1,V=0);const it=b[1]*V-b[2]*$,Y=b[2]*G-b[0]*V,H=b[0]*$-b[1]*G,F=1/Math.hypot(it,Y,H),E=P*Nt;e[E+0]=b[0],e[E+1]=b[1],e[E+2]=b[2],e[E+3]=O,e[E+4]=G,e[E+5]=$,e[E+6]=V,e[E+7]=L,e[E+8]=it*F,e[E+9]=Y*F,e[E+10]=H*F,e[E+11]=1/O,e[E+12]=0,e[E+13]=0,e[E+14]=.07,e[E+15]=5e-4}const x=[1,-1,0,0],d=[0,0,1,-1];let g=1/0;for(let l=0;l<$n;l++)for(let m=0;m<v;m++)for(let C=0;C<v;C++){const P=(l*v+m)*v+C,b=c[P*3+0],w=c[P*3+1],S=c[P*3+2],M=un(l,C,m,v),q=un(l,C+1,m,v),N=un(l,C+1,m+1,v),O=un(l,C,m+1,v),L=[[q,N],[O,M],[N,O],[M,q]],T=P*Nt,k=e[T+4],I=e[T+5],G=e[T+6],$=e[T+8],V=e[T+9],it=e[T+10];let Y=0,H=0,F=0;const E=new Float64Array(4),tt=new Float64Array(4),st=new Float64Array(4);for(let A=0;A<4;A++){const[K,J]=L[A];let Z=K[0]+J[0],X=K[1]+J[1],rt=K[2]+J[2];const yt=1/Math.hypot(Z,X,rt);Z*=yt,X*=yt,rt*=yt;const Tt=Math.max(-1,Math.min(1,K[0]*J[0]+K[1]*J[1]+K[2]*J[2])),Mt=t*Math.acos(Tt),ft=J[0]-K[0],vt=J[1]-K[1],xt=J[2]-K[2];let ut=vt*rt-xt*X,Pt=xt*Z-ft*rt,Ct=ft*X-vt*Z;const At=1/Math.hypot(ut,Pt,Ct);ut*=At,Pt*=At,Ct*=At;const St=C+x[A],Dt=m+d[A];let lt;if(St>=0&&St<v&&Dt>=0&&Dt<v)lt=(l*v+Dt)*v+St;else{const Be=.35*Math.PI*.5/v,le=Z+ut*Be,qe=X+Pt*Be,de=rt+Ct*Be,Se=1/Math.hypot(le,qe,de);lt=ns(le*Se,qe*Se,de*Se,v)}if(lt===P)throw new Error(`Cubed-sphere topology error: self-neighbor at f=${l}, i=${C}, j=${m}, dir=${A}`);a[P*4+A]=lt;const Wt=c[lt*3+0],Ot=c[lt*3+1],_=c[lt*3+2];if(ut*(Wt-b)+Pt*(Ot-w)+Ct*(_-S)<=0)throw new Error(`Cubed-sphere outward normal inverted at cell ${P} dir ${A}`);const W=Math.max(-1,Math.min(1,b*Wt+w*Ot+S*_)),U=t*Math.acos(W);U<g&&(g=U);const B=Wt-b,ct=Ot-w,pt=_-S,mt=B*Z+ct*X+pt*rt;let kt=B-mt*Z,Bt=ct-mt*X,Ft=pt-mt*rt;const Ht=1/Math.hypot(kt,Bt,Ft);kt*=Ht,Bt*=Ht,Ft*=Ht;const wt=kt*ut+Bt*Pt+Ft*Ct,bt=Math.max(-1,Math.min(1,b*Z+w*X+S*rt)),te=t*Math.acos(bt);let $t=Z-bt*b,Kt=X-bt*w,Rt=rt-bt*S;const _t=te/Math.max(1e-12,Math.hypot($t,Kt,Rt));$t*=_t,Kt*=_t,Rt*=_t;const et=(P*4+A)*Vn;s[et+0]=ut,s[et+1]=Pt,s[et+2]=Ct,s[et+3]=Mt,s[et+4]=Z,s[et+5]=X,s[et+6]=rt,s[et+7]=U,s[et+8]=kt,s[et+9]=Bt,s[et+10]=Ft,s[et+11]=lt,s[et+12]=$t,s[et+13]=Kt,s[et+14]=Rt,s[et+15]=wt;let Lt=Wt-W*b,Ut=Ot-W*w,ee=_-W*S;const ke=U/Math.max(1e-12,Math.hypot(Lt,Ut,ee));Lt*=ke,Ut*=ke,ee*=ke;const ae=Lt*k+Ut*I+ee*G,re=Lt*$+Ut*V+ee*it,fe=1/(U*U);E[A]=ae,tt[A]=re,st[A]=fe,Y+=fe*ae*ae,H+=fe*ae*re,F+=fe*re*re,e[T+16+A*4+3]=Mt/U}const z=1/(Y*F-H*H),at=F*z,dt=-H*z,ht=Y*z;for(let A=0;A<4;A++){const K=st[A],J=(at*E[A]+dt*tt[A])*K,Z=(dt*E[A]+ht*tt[A])*K,X=J*k+Z*$,rt=J*I+Z*V,yt=J*G+Z*it;e[T+16+A*4+0]=X,e[T+16+A*4+1]=rt,e[T+16+A*4+2]=yt}}for(let l=0;l<n;l++)for(let m=0;m<4;m++){const C=a[l*4+m];let P=-1;for(let b=0;b<4;b++)if(a[C*4+b]===l){P=b;break}if(P<0)throw new Error(`Cubed-sphere reciprocity failed between cell ${l} (dir ${m}) and ${C}`);o[l*4+m]=P}const y=Math.sqrt(4*Math.PI*p/n);return{N:v,numCells:n,radiusM:t,meanDxM:y,minDxM:g,cellGeom:e,edgeGeom:s,neighborIdx:a,neighborRevDir:o,latRad:i,lonRad:r,areaM2:h}}const R=12,qn=3,hn=5,yn=6,Rs=8,Gs=R-1,Yt=287.05,En=461.5,rs=Yt/En,Ge=1004.5,We=Yt/Ge,pe=2501e3,Xt=9.80665,Kn=5670374e-14,Qt=1e5,Zn=101325,Ln=288,qs=1025,Is=3990,je=new Float32Array([.02,.075,.145,.215,.26,.265,.235,.18,.125,.075,.035,.01,0]),Re=new Float32Array([0,0,.005,.03,.095,.205,.355,.515,.66,.785,.885,.955,1]),Yn=[{id:"ocean95",label:"Ocean World (95%)",summary:"Vast sailing oceans with spread mini-continents & scattered island chains",fields:{oceanFraction:.95,maxMountainM:3600,numPlates:14,continentCount:5,continentSpread:.78,coastRoughness:.62,islandDensity:.6,islandArcStrength:.55,islandScale:1}},{id:"earthlike",label:"Earth-Like (68%)",summary:"Well-distributed continents across both hemispheres plus volcanic archipelagos",fields:{oceanFraction:.68,maxMountainM:3800,numPlates:15,continentCount:6,continentSpread:.78,coastRoughness:.66,islandDensity:.55,islandArcStrength:.55,islandScale:1}},{id:"archipelago",label:"Archipelago (82%)",summary:"Fractured islands, long hotspot chains, and active subduction arcs",fields:{oceanFraction:.82,maxMountainM:3200,numPlates:16,continentCount:6,continentSpread:.86,coastRoughness:.78,islandDensity:.92,islandArcStrength:.85,islandScale:.95}},{id:"balanced",label:"Even Continents (60%)",summary:"Maximally balanced continental distribution spanning all ocean basins",fields:{oceanFraction:.6,maxMountainM:3600,numPlates:16,continentCount:6,continentSpread:.96,coastRoughness:.58,islandDensity:.45,islandArcStrength:.45,islandScale:1.05}},{id:"pangaea",label:"Supercontinent (66%)",summary:"Clustered Pangaea landmass facing a wide Panthalassa ocean",fields:{oceanFraction:.66,maxMountainM:4400,numPlates:10,continentCount:4,continentSpread:.05,coastRoughness:.62,islandDensity:.35,islandArcStrength:.45,islandScale:.95}},{id:"aquaplanet",label:"100% Aquaplanet",summary:"Pure deep-ocean benchmark world with zero land or coastlines",fields:{oceanFraction:1,maxMountainM:3600,numPlates:12,continentCount:5,continentSpread:.78,coastRoughness:.6,islandDensity:0,islandArcStrength:0,islandScale:1}}];function Xn(v){const t=28*(v/365.25);return Math.max(3.5,Math.min(60,t))}function ls(v=1337){return{seed:v,radiusM:6371e3,dayLengthSec:86400,yearDays:90,axialTiltDeg:23.4,solarConstant:1361,oceanMixedLayerM:Xn(90),autoScaleOceanDepth:!0,oceanFraction:.95,maxMountainM:3600,numPlates:14,continentCount:5,continentSpread:.78,coastRoughness:.62,islandDensity:.6,islandArcStrength:.55,islandScale:1,diurnalCycle:!0,initialDayOfYear:0}}function gs(v){let t=v>>>0||1;return()=>{t|=0,t=t+1831565813|0;let n=Math.imul(t^t>>>15,1|t);return n=n+Math.imul(n^n>>>7,61|n)^n,((n^n>>>14)>>>0)/4294967296}}function xs(v,t=6371e3){const s=.62*(Math.PI*.5/v*t*Math.SQRT1_2)/(Math.SQRT2*430);return Math.max(20,Math.floor(s/5)*5)}function Xe(v,t){const n=t.yearDays*t.dayLengthSec,e=t.initialDayOfYear*t.dayLengthSec,s=v+e,a=2*Math.PI*s/n,o=t.axialTiltDeg*Math.PI/180,i=Math.sin(o)*Math.sin(a),r=Math.asin(Math.max(-.999,Math.min(.999,i))),h=Math.cos(r),c=(v%t.dayLengthSec+t.dayLengthSec)%t.dayLengthSec/t.dayLengthSec,p=-2*Math.PI*c,x=h*Math.cos(p),d=h*Math.sin(p),g=i,y=(s/t.dayLengthSec%t.yearDays+t.yearDays)%t.yearDays,l=c*24;return{sunX:x,sunY:d,sunZ:g,declRad:r,dayOfYear:y,hourOfDay:l}}const Gt=8,gt=4,Ce=16,Pn=24;function Us(v){const t=Math.max(-80,Math.min(60,v-273.15));return 611.2*Math.exp(17.67*t/(t+243.5))}function Jt(v,t){const n=Math.min(.5*t,Us(v));return rs*n/Math.max(1,t-(1-rs)*n)}function cs(v,t,n,e){const s=v*Math.pow(Math.max(1e-6,e/n),We),a=Jt(s,e);if(t<=a)return[s,t];const o=Jt(v,n);let i=n,r=v;if(t<o&&o>a*1.0001){const x=Math.max(1e-6,Math.log(o/Math.max(1e-8,a))),d=Math.max(0,Math.min(1,Math.log(o/Math.max(1e-8,t))/x));i=n*Math.pow(Math.max(1e-6,e/n),d),r=v*Math.pow(Math.max(1e-6,i/n),We)}let h=r,c=i;const p=Math.log(Math.max(1e-6,e/c))*.5;for(let x=0;x<2;x++){const d=c*Math.exp(.5*p),g=Jt(h,c),y=(Yt*h+pe*g)/(Ge+pe*pe*g/(En*h*h)),l=Math.max(170,h+.5*p*y),m=Jt(l,d),C=(Yt*l+pe*m)/(Ge+pe*pe*m/(En*l*l));h=Math.max(170,h+p*C),c*=Math.exp(p)}return[h,Jt(h,e)]}function Mn(v,t){const n=je[t]*Qt+Re[t]*v,e=je[t+1]*Qt+Re[t+1]*v,s=Math.max(10,e-n),a=Math.log(e/Math.max(1,n)),o=Math.max(1e-4,Math.min(.99,1-n/s*a)),i=e*Math.exp(-o);return{pTop:n,pBot:e,dp:s,alpha:o,pMid:i}}function In(v,t,n,e){if(n>1e-12){const s=Math.max(0,v),a=n,o=s*s+2*s*a+e,i=s*s+2*a*a+s*a+e;return Math.max(0,Math.min(1,o/i))}if(n<-1e-12){const s=Math.max(0,-t),a=-n,o=s*s+2*s*a+e,i=s*s+2*a*a+s*a+e;return Math.max(0,Math.min(1,o/i))}return 1}function Vs(v,t,n){return n>1e-12?Math.min(1,Math.max(0,v/n)):n<-1e-12?Math.min(1,Math.max(0,t/n)):1}class ds{constructor(t,n,e={}){f(this,"grid");f(this,"params");f(this,"dtDyn");f(this,"physicsInterval");f(this,"enablePhysics");f(this,"enableHyperdiff");f(this,"nu4");f(this,"simTimeSec",0);f(this,"stepCount",0);f(this,"state3dSlots");f(this,"surf2dSlots");f(this,"grad3d");f(this,"diag2d");f(this,"prevPs");f(this,"prevPsTimeSec",0);f(this,"oceanTempScratch");f(this,"oceanMixDepth");this.grid=t,this.params={...n},this.dtDyn=e.dtDyn??xs(t.N,n.radiusM),this.physicsInterval=Math.max(1,e.physicsInterval??3),this.enablePhysics=e.enablePhysics??!0,this.enableHyperdiff=e.enableHyperdiff??!0;const s=e.hyperdiffTauSec??36e3,a=Math.pow(t.meanDxM,4),o=.18*Math.pow(t.minDxM,4)/(64*this.dtDyn);this.nu4=Math.min(o,a/(64*s));const i=t.numCells*R*Gt,r=t.numCells*gt;this.state3dSlots=[new Float32Array(i),new Float32Array(i),new Float32Array(i),new Float32Array(i)],this.surf2dSlots=[new Float32Array(r),new Float32Array(r),new Float32Array(r)],this.grad3d=new Float32Array(t.numCells*R*Pn),this.diag2d=new Float32Array(t.numCells*Ce),this.prevPs=new Float32Array(t.numCells),this.oceanTempScratch=new Float32Array(t.numCells),this.oceanMixDepth=new Float32Array(t.numCells),this.initRealisticClimate()}get state3d(){return this.state3dSlots[0]}get surf2d(){return this.surf2dSlots[0]}initIsothermalRest(t=Ln){const{numCells:n,cellGeom:e}=this.grid,s=this.state3dSlots[0],a=this.surf2dSlots[0];s.fill(0),a.fill(0),this.diag2d.fill(0),this.oceanMixDepth.fill(this.params.oceanMixedLayerM),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;for(let o=0;o<n;o++){const i=e[o*Nt+12],r=Zn*Math.exp(-Xt*i/(Yt*t));a[o*gt+0]=r,a[o*gt+1]=t,a[o*gt+2]=.05,a[o*gt+3]=0,this.prevPs[o]=r;for(let h=0;h<R;h++){const{pMid:c}=Mn(r,h),p=t*Math.pow(Qt/c,We),x=(o*R+h)*Gt;s[x+0]=0,s[x+1]=0,s[x+2]=0,s[x+3]=p,s[x+4]=0}}this.computeHydrostatic(0),this.updateDiagnostics()}initBaroclinicWaveTest(t=1){const{numCells:n,cellGeom:e,latRad:s,lonRad:a}=this.grid,o=this.state3dSlots[0],i=this.surf2dSlots[0];o.fill(0),i.fill(0),this.diag2d.fill(0),this.oceanMixDepth.fill(this.params.oceanMixedLayerM),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;const r=35,h=288,c=.005,p=48e4,x=.252,d=.2,g=2*Math.PI/this.params.dayLengthSec,y=this.params.radiusM,l=Math.PI/9,m=2*Math.PI/9,P=Math.cos((1-x)*(Math.PI*.5)),b=r*Math.pow(P,1.5);for(let w=0;w<n;w++){const S=w*Nt,M=e[S+4],q=e[S+5],N=e[S+6],O=s[w],L=a[w],T=Math.sin(O),k=Math.cos(O),I=Math.sin(2*O),G=(-2*Math.pow(T,6)*(k*k+1/3)+10/63)*b,$=(8/5*Math.pow(k,3)*(T*T+2/3)-Math.PI/4)*y*g,V=b*(G+$),it=Qt*Math.exp(V/(Yt*h));i[w*gt+0]=it,i[w*gt+1]=h,i[w*gt+2]=.05,i[w*gt+3]=0,this.prevPs[w]=it;const Y=Math.max(-1,Math.min(1,Math.sin(m)*T+Math.cos(m)*k*Math.cos(L-l))),H=Math.acos(Y),F=t*Math.exp(-Math.pow(H/.1,2));for(let E=0;E<R;E++){const{pMid:tt}=Mn(it,E),st=tt/Qt,D=(st-x)*(Math.PI*.5),z=Math.cos(D),at=Math.sin(D),dt=r*Math.pow(z,1.5)*I*I+F;let ht=h*Math.pow(st,Yt*c/Xt);st<d&&(ht+=p*Math.pow(d-st,5));const A=(-2*Math.pow(T,6)*(k*k+1/3)+10/63)*2*r*Math.pow(z,1.5),K=(8/5*Math.pow(k,3)*(T*T+2/3)-Math.PI/4)*y*g,J=ht+.75*(st*Math.PI*r/Yt)*at*Math.sqrt(Math.max(0,z))*(A+K),Z=Math.max(180,J)*Math.pow(Qt/tt,We),X=(w*R+E)*Gt;o[X+0]=dt*M,o[X+1]=dt*q,o[X+2]=dt*N,o[X+3]=Z,o[X+4]=0}}this.computeHydrostatic(0),this.updateDiagnostics()}initRealisticClimate(){const{numCells:t,cellGeom:n,latRad:e,lonRad:s}=this.grid,a=this.state3dSlots[0],o=this.surf2dSlots[0];a.fill(0),o.fill(0),this.diag2d.fill(0),this.oceanMixDepth.fill(this.params.oceanMixedLayerM),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;const r=Xe(0,this.params).declRad*.45;for(let h=0;h<t;h++){const c=h*Nt,p=n[c+4],x=n[c+5],d=n[c+6],g=n[c+12],y=n[c+13],l=e[h],m=s[h],C=l-r,P=Math.cos(Math.max(-Math.PI*.5,Math.min(Math.PI*.5,C))),b=254+48.5*Math.pow(Math.max(0,P),1.45),w=Math.max(232,b-.0062*g),S=Math.abs(l),M=950*Math.exp(-Math.pow((S-.54)/.22,2)),q=-1400*Math.exp(-Math.pow((S-1.05)/.24,2)),N=-550*Math.exp(-Math.pow((l-r)/.2,2)),O=M+q+N,L=Math.exp(-Math.pow((S-.78)/.26,2)),T=L*(320*Math.sin(4*m+1.5*l)+240*Math.cos(6*m-2*l)+180*Math.sin(5*m+.7)),k=Zn+O+T,I=Math.max(230,w+.0031*g),G=k*Math.exp(-Xt*g/(Yt*I));o[h*gt+0]=G,o[h*gt+1]=w;const $=1-.65*Math.exp(-Math.pow((S-.44)/.22,2));o[h*gt+2]=y>.5?.07*$:.15,o[h*gt+3]=0,this.prevPs[h]=G;const V=Math.sin(2*l),it=Math.exp(-Math.pow((S-.28)/.2,2)),Y=Math.exp(-Math.pow((S-.82)/.22,2));for(let H=0;H<R;H++){const{pMid:F}=Mn(G,H),E=F/G,tt=Math.max(0,-7800*Math.log(Math.max(.02,E))),st=202+16*Math.sin(l)*Math.sin(l),D=Math.max(st,w-.0065*tt),z=D*Math.pow(Qt/F,We),dt=(E>.25?.76*Math.pow(E,1.4)*(.65+.35*(1-y)):.05)*Jt(D,F),A=36*Math.exp(-Math.pow((E-.24)/.26,2))*V*V,K=(-7*it+7.5*Y)*Math.pow(E,1.2),J=3.5*L*Math.sin(4*m+1)*(1-.4*E),Z=A+K+J,X=(h*R+H)*Gt;a[X+0]=Z*p,a[X+1]=Z*x,a[X+2]=Z*d,a[X+3]=z,a[X+4]=dt}}this.computeHydrostatic(0),this.updateDiagnostics()}step(){const t=this.dtDyn;if(this.computeHydrostatic(0),this.computeGradients(0),this.computeFluxAndStage(0,0,1,0,t),this.computeHydrostatic(1),this.computeGradients(1),this.computeFluxAndStage(0,1,2,1,t),this.computeHydrostatic(2),this.computeGradients(2),this.computeFluxAndStage(0,2,0,2,t),this.enableHyperdiff&&this.applyHyperdiffusion(t),this.stepCount++,this.simTimeSec+=t,this.enablePhysics&&this.stepCount%this.physicsInterval===0?this.stepColumnPhysics(t*this.physicsInterval):this.enablePhysics||(this.computeHydrostatic(0),this.updateDiagnostics()),this.simTimeSec-this.prevPsTimeSec>=3600){const n=this.surf2dSlots[0],e=(this.simTimeSec-this.prevPsTimeSec)/3600;for(let s=0;s<this.grid.numCells;s++){const a=n[s*gt+0];this.diag2d[s*Ce+15]=(a-this.prevPs[s])/e,this.prevPs[s]=a}this.prevPsTimeSec=this.simTimeSec}}stepMany(t){for(let n=0;n<t;n++)this.step()}computeHydrostatic(t){const{numCells:n,cellGeom:e}=this.grid,s=this.state3dSlots[t],a=this.surf2dSlots[t];for(let o=0;o<n;o++){const i=a[o*gt+0],r=e[o*Nt+12];let h=Xt*r+Yt*Ln*Math.log(i/Qt);for(let c=R-1;c>=0;c--){const p=(o*R+c)*Gt,x=s[p+3],d=Math.max(0,s[p+4]),{pTop:g,pBot:y,alpha:l,pMid:m}=Mn(i,c),P=x*Math.pow(m/Qt,We)*(1+.608*d)-Ln,b=h+l*Yt*P;s[p+5]=b,h+=Yt*P*Math.log(y/Math.max(1,g))}}}computeGradients(t){const{numCells:n,cellGeom:e,edgeGeom:s,neighborIdx:a}=this.grid,o=this.state3dSlots[t],i=this.surf2dSlots[t],r=this.grad3d;for(let h=0;h<n;h++){const c=h*Nt,p=e[c+0],x=e[c+1],d=e[c+2],g=i[h*gt+0],y=a[h*4+0],l=a[h*4+1],m=a[h*4+2],C=a[h*4+3];for(let P=0;P<R;P++){const b=(h*R+P)*Gt,w=o[b+0],S=o[b+1],M=o[b+2],q=o[b+3],N=o[b+4],O=o[b+5],L=je[P],T=Re[P],k=je[P+1],I=Re[P+1],G=L*Qt+T*g,$=k*Qt+I*g,V=Math.max(10,$-G),it=Math.max(1e-4,Math.min(.99,1-G/V*Math.log($/Math.max(1,G)))),Y=$*Math.exp(-it),H=Math.log(Y),E=q*Math.pow(Y/Qt,We)*(1+.608*Math.max(0,N))-Ln;let tt=0,st=0,D=0,z=0,at=0,dt=0,ht=0,A=0,K=0,J=0,Z=0,X=0,rt=0,yt=0,Tt=0,Mt=0,ft=0,vt=0,xt=0,ut=0,Pt=0,Ct=0,At=0,St=0,Dt=0,lt=0,Wt=0,Ot=0,_=0,Q=0,W=0;for(let bt=0;bt<4;bt++){const te=bt===0?y:bt===1?l:bt===2?m:C,$t=i[te*gt+0],Kt=c+16+bt*4,Rt=e[Kt+0],_t=e[Kt+1],et=e[Kt+2],Lt=(te*R+P)*Gt,Ut=te*Nt,ee=e[Ut+0],ke=e[Ut+1],ae=e[Ut+2],re=L*Qt+T*$t,fe=k*Qt+I*$t,Be=Math.max(10,fe-re),le=Math.max(1e-4,Math.min(.99,1-re/Be*Math.log(fe/Math.max(1,re)))),qe=fe*Math.exp(-le),de=o[Lt+5]-O,Se=Math.log(qe)-H,ce=o[Lt+3]-q,ne=o[Lt+4]-N,$e=o[Lt+0],Te=o[Lt+1],Je=o[Lt+2],Ie=1+ee*p+ke*x+ae*d,Ue=Ie>1e-12?($e*p+Te*x+Je*d)/Ie:0,me=$e-Ue*(ee+p)-w,Ae=Te-Ue*(ke+x)-S,ve=Je-Ue*(ae+d)-M;tt+=Rt*de,st+=_t*de,D+=et*de,z+=Rt*Se,at+=_t*Se,dt+=et*Se,ht+=Rt*ce,A+=_t*ce,K+=et*ce,J+=Rt*ne,Z+=_t*ne,X+=et*ne,rt+=Rt*me,yt+=_t*me,Tt+=et*me,Mt+=Rt*Ae,ft+=_t*Ae,vt+=et*Ae,xt+=Rt*ve,ut+=_t*ve,Pt+=et*ve,ce>Ct&&(Ct=ce),ce<At&&(At=ce),ne>St&&(St=ne),ne<Dt&&(Dt=ne),me>lt&&(lt=me),me<Wt&&(Wt=me),Ae>Ot&&(Ot=Ae),Ae<_&&(_=Ae),ve>Q&&(Q=ve),ve<W&&(W=ve)}let U=1,B=1,ct=1,pt=1,mt=1;for(let bt=0;bt<4;bt++){const te=(h*4+bt)*Vn,$t=s[te+12],Kt=s[te+13],Rt=s[te+14],_t=ht*$t+A*Kt+K*Rt,et=J*$t+Z*Kt+X*Rt,Lt=rt*$t+yt*Kt+Tt*Rt,Ut=Mt*$t+ft*Kt+vt*Rt,ee=xt*$t+ut*Kt+Pt*Rt;U=Math.min(U,In(Ct,At,_t,.25)),B=Math.min(B,Vs(St,Dt,et)),ct=Math.min(ct,In(lt,Wt,Lt,.25)),pt=Math.min(pt,In(Ot,_,Ut,.25)),mt=Math.min(mt,In(Q,W,ee,.25))}let kt=-(tt+Yt*E*z),Bt=-(st+Yt*E*at),Ft=-(D+Yt*E*dt);const Ht=kt*p+Bt*x+Ft*d;kt-=Ht*p,Bt-=Ht*x,Ft-=Ht*d;const wt=(h*R+P)*Pn;r[wt+0]=kt,r[wt+1]=Bt,r[wt+2]=Ft,r[wt+3]=E,r[wt+4]=ht*U,r[wt+5]=A*U,r[wt+6]=K*U,r[wt+7]=Y,r[wt+8]=J*B,r[wt+9]=Z*B,r[wt+10]=X*B,r[wt+11]=V,r[wt+12]=rt*ct,r[wt+13]=yt*ct,r[wt+14]=Tt*ct,r[wt+15]=0,r[wt+16]=Mt*pt,r[wt+17]=ft*pt,r[wt+18]=vt*pt,r[wt+19]=0,r[wt+20]=xt*mt,r[wt+21]=ut*mt,r[wt+22]=Pt*mt,r[wt+23]=0}}}computeFluxAndStage(t,n,e,s,a){const{numCells:o,cellGeom:i,edgeGeom:r,neighborIdx:h}=this.grid,c=this.state3dSlots[t],p=this.state3dSlots[n],x=this.state3dSlots[e],d=this.surf2dSlots[t],g=this.surf2dSlots[n],y=this.surf2dSlots[e],l=this.grad3d,m=2*Math.PI/this.params.dayLengthSec,C=.28*a,P=1/(2.5*86400),b=new Float64Array(R),w=new Float64Array(R),S=new Float64Array(R),M=new Float64Array(R),q=new Float64Array(R),N=new Float64Array(R),O=new Float64Array(R+1);for(let L=0;L<o;L++){const T=L*Nt,k=i[T+0],I=i[T+1],G=i[T+2],$=i[T+11],V=d[L*gt+0],it=g[L*gt+0];let Y=0;for(let D=0;D<R;D++){const z=(L*R+D)*Gt,at=(L*R+D)*Pn,dt=p[z+0],ht=p[z+1],A=p[z+2],K=p[z+3],J=p[z+4],Z=p[z+5],X=l[at+0],rt=l[at+1],yt=l[at+2],Tt=l[at+3],Mt=l[at+7],ft=l[at+11],vt=Math.log(Mt);let xt=0,ut=0,Pt=0,Ct=0,At=0,St=0;for(let Dt=0;Dt<4;Dt++){const lt=(L*4+Dt)*Vn,Wt=r[lt+0],Ot=r[lt+1],_=r[lt+2],Q=r[lt+3],W=r[lt+4],U=r[lt+5],B=r[lt+6],ct=r[lt+7],pt=r[lt+8],mt=r[lt+9],kt=r[lt+10],Bt=h[L*4+Dt],Ft=r[lt+12],Ht=r[lt+13],wt=r[lt+14],bt=r[lt+15],te=Bt*Nt,$t=i[te+0],Kt=i[te+1],Rt=i[te+2],_t=(Bt*R+D)*Gt,et=(Bt*R+D)*Pn,Lt=p[_t+0],Ut=p[_t+1],ee=p[_t+2],ke=p[_t+5],ae=l[et+3],re=l[et+7],fe=l[et+11],Be=1+k*W+I*U+G*B,le=Be>1e-12?1/Be:0,qe=(dt*W+ht*U+A*B)*le,de=dt-qe*(k+W),Se=ht-qe*(I+U),ce=A-qe*(G+B),ne=(X*W+rt*U+yt*B)*le,$e=X-ne*(k+W),Te=rt-ne*(I+U),Je=yt-ne*(G+B),Ie=1+$t*W+Kt*U+Rt*B,Ue=Ie>1e-12?1/Ie:0,me=(Lt*W+Ut*U+ee*B)*Ue,Ae=Lt-me*($t+W),ve=Ut-me*(Kt+U),on=ee-me*(Rt+B),Ke=l[et+0],tn=l[et+1],fn=l[et+2],mn=(Ke*W+tn*U+fn*B)*Ue,Cn=Ke-mn*($t+W),ge=tn-mn*(Kt+U),we=fn-mn*(Rt+B),xe=.5*((de+Ae)*Wt+(Se+ve)*Ot+(ce+on)*_),be=-(ke-Z)/ct-Yt*.5*(Tt+ae)*((Math.log(re)-vt)/ct),rn=.5*(($e+Cn)*pt+(Te+ge)*mt+(Je+we)*kt),Ve=xe+C*(be-rn)*bt,Le=.5*(ft+fe)*Ve*Q;let _e,se,Ee,ye,He;if(Ve>=0){_e=K+l[at+4]*Ft+l[at+5]*Ht+l[at+6]*wt,se=J+l[at+8]*Ft+l[at+9]*Ht+l[at+10]*wt;const De=dt+l[at+12]*Ft+l[at+13]*Ht+l[at+14]*wt,nn=ht+l[at+16]*Ft+l[at+17]*Ht+l[at+18]*wt,Fe=A+l[at+20]*Ft+l[at+21]*Ht+l[at+22]*wt,Pe=(De*W+nn*U+Fe*B)*le;Ee=De-Pe*(k+W),ye=nn-Pe*(I+U),He=Fe-Pe*(G+B)}else{const De=Math.max(-1,Math.min(1,$t*W+Kt*U+Rt*B)),nn=this.grid.radiusM*Math.acos(De);let Fe=W-De*$t,Pe=U-De*Kt,Ye=B-De*Rt;const Dn=Math.sqrt(Fe*Fe+Pe*Pe+Ye*Ye),bn=Dn>1e-12?nn/Dn:0;Fe*=bn,Pe*=bn,Ye*=bn,_e=p[_t+3]+l[et+4]*Fe+l[et+5]*Pe+l[et+6]*Ye,se=p[_t+4]+l[et+8]*Fe+l[et+9]*Pe+l[et+10]*Ye;const Fn=Lt+l[et+12]*Fe+l[et+13]*Pe+l[et+14]*Ye,Bn=Ut+l[et+16]*Fe+l[et+17]*Pe+l[et+18]*Ye,zn=ee+l[et+20]*Fe+l[et+21]*Pe+l[et+22]*Ye,Tn=(Fn*W+Bn*U+zn*B)*Ue;Ee=Fn-Tn*($t+W),ye=Bn-Tn*(Kt+U),He=zn-Tn*(Rt+B)}const en=(Ee*k+ye*I+He*G)*le,gn=Ee-en*(W+k),xn=ye-en*(U+I),kn=He-en*(B+G);xt+=Le,ut+=Le*_e,Pt+=Le*Math.max(0,se),Ct+=Le*gn,At+=Le*xn,St+=Le*kn}b[D]=xt*$,w[D]=ut*$,S[D]=Pt*$,M[D]=Ct*$,q[D]=At*$,N[D]=St*$,Y+=b[D]}const H=-Y;O[0]=0,O[R]=0;let F=0;for(let D=0;D<R-1;D++)F+=b[D],O[D+1]=-Re[D+1]*H-F;const E=it+a*H;let tt;s===0?tt=E:s===1?tt=.75*V+.25*E:tt=1/3*V+2/3*E,tt=Math.max(4e4,Math.min(115e3,tt));const st=L*gt;y[st+0]=tt,y[st+1]=d[st+1],y[st+2]=d[st+2],y[st+3]=d[st+3];for(let D=0;D<R;D++){const z=(L*R+D)*Gt,at=(L*R+D)*Pn,dt=(je[D+1]-je[D])*Qt+(Re[D+1]-Re[D])*V,ht=l[at+11],A=(je[D+1]-je[D])*Qt+(Re[D+1]-Re[D])*tt,K=p[z+0],J=p[z+1],Z=p[z+2],X=p[z+3],rt=p[z+4];let yt=0,Tt=0,Mt=0,ft=0,vt=0;const xt=O[D];if(D>0){const bt=xt>=0?(L*R+(D-1))*Gt:z;yt-=xt*p[bt+3],Tt-=xt*p[bt+4],Mt-=xt*p[bt+0],ft-=xt*p[bt+1],vt-=xt*p[bt+2]}const ut=O[D+1];if(D<R-1){const bt=ut>=0?z:(L*R+(D+1))*Gt;yt+=ut*p[bt+3],Tt+=ut*p[bt+4],Mt+=ut*p[bt+0],ft+=ut*p[bt+1],vt+=ut*p[bt+2]}let Pt=l[at+0]+2*m*J,Ct=l[at+1]-2*m*K,At=l[at+2];D===0&&(Pt-=P*K,Ct-=P*J,At-=P*Z);const St=ht*K+a*(-M[D]-Mt+ht*Pt),Dt=ht*J+a*(-q[D]-ft+ht*Ct),lt=ht*Z+a*(-N[D]-vt+ht*At),Wt=ht*X+a*(-w[D]-yt),Ot=ht*rt+a*(-S[D]-Tt);let _,Q,W,U,B;s===0?(_=St,Q=Dt,W=lt,U=Wt,B=Ot):s===1?(_=.75*(dt*c[z+0])+.25*St,Q=.75*(dt*c[z+1])+.25*Dt,W=.75*(dt*c[z+2])+.25*lt,U=.75*(dt*c[z+3])+.25*Wt,B=.75*(dt*c[z+4])+.25*Ot):(_=1/3*(dt*c[z+0])+2/3*St,Q=1/3*(dt*c[z+1])+2/3*Dt,W=1/3*(dt*c[z+2])+2/3*lt,U=1/3*(dt*c[z+3])+2/3*Wt,B=1/3*(dt*c[z+4])+2/3*Ot);const ct=1/Math.max(10,A);let pt=_*ct,mt=Q*ct,kt=W*ct;const Bt=pt*k+mt*I+kt*G;pt-=Bt*k,mt-=Bt*I,kt-=Bt*G;const Ft=Math.hypot(pt,mt,kt);if(Ft>140){const bt=140/Ft;pt*=bt,mt*=bt,kt*=bt}const Ht=.5*(Re[D]+Re[D+1]),wt=.5*(xt+ut)+Ht*H;x[z+0]=pt,x[z+1]=mt,x[z+2]=kt,x[z+3]=Math.max(160,Math.min(750,U*ct)),x[z+4]=Math.max(0,Math.min(.06,B*ct)),x[z+5]=p[z+5],x[z+6]=wt,x[z+7]=c[z+7]}}}applyHyperdiffusion(t){const{numCells:n,cellGeom:e,neighborIdx:s}=this.grid,a=this.state3dSlots[0],o=this.surf2dSlots[0],i=this.state3dSlots[3],r=t*this.nu4;if(!(r<=0)){for(let h=0;h<n;h++){const c=o[h*gt+0];for(let p=0;p<R;p++){const x=(h*R+p)*Gt,d=je[p]*Qt+Re[p]*c,g=je[p+1]*Qt+Re[p+1]*c,y=Math.max(10,g-d),l=Math.max(1e-4,Math.min(.99,1-d/y*Math.log(g/Math.max(1,d)))),m=g*Math.exp(-l),C=Ln*Math.pow(Qt/m,We);i[x+5]=a[x+3]-C}}for(let h=0;h<n;h++){const c=h*Nt,p=e[c+0],x=e[c+1],d=e[c+2],g=e[c+11];for(let y=0;y<R;y++){const l=(h*R+y)*Gt,m=a[l+0],C=a[l+1],P=a[l+2],b=i[l+5],w=a[l+4];let S=0,M=0,q=0,N=0,O=0;for(let L=0;L<4;L++){const T=s[h*4+L],k=e[c+16+L*4+3],I=T*Nt,G=e[I+0],$=e[I+1],V=e[I+2],it=(T*R+y)*Gt,Y=a[it+0],H=a[it+1],F=a[it+2],E=1+G*p+$*x+V*d,tt=E>1e-12?(Y*p+H*x+F*d)/E:0,st=Y-tt*(G+p),D=H-tt*($+x),z=F-tt*(V+d);S+=k*(st-m),M+=k*(D-C),q+=k*(z-P),N+=k*(i[it+5]-b),O+=k*(a[it+4]-w)}i[l+0]=S*g,i[l+1]=M*g,i[l+2]=q*g,i[l+3]=N*g,i[l+4]=O*g}}for(let h=0;h<n;h++){const c=h*Nt,p=e[c+0],x=e[c+1],d=e[c+2],g=e[c+11];for(let y=0;y<R;y++){const l=(h*R+y)*Gt,m=i[l+0],C=i[l+1],P=i[l+2],b=i[l+3],w=i[l+4];let S=0,M=0,q=0,N=0,O=0;for(let G=0;G<4;G++){const $=s[h*4+G],V=e[c+16+G*4+3],it=$*Nt,Y=e[it+0],H=e[it+1],F=e[it+2],E=($*R+y)*Gt,tt=i[E+0],st=i[E+1],D=i[E+2],z=1+Y*p+H*x+F*d,at=z>1e-12?(tt*p+st*x+D*d)/z:0,dt=tt-at*(Y+p),ht=st-at*(H+x),A=D-at*(F+d);S+=V*(dt-m),M+=V*(ht-C),q+=V*(A-P),N+=V*(i[E+3]-b),O+=V*(i[E+4]-w)}let L=a[l+0]-r*(S*g),T=a[l+1]-r*(M*g),k=a[l+2]-r*(q*g);const I=L*p+T*x+k*d;L-=I*p,T-=I*x,k-=I*d,a[l+0]=L,a[l+1]=T,a[l+2]=k,a[l+3]=Math.max(160,Math.min(750,a[l+3]-r*(N*g))),a[l+4]=Math.max(0,a[l+4]-.5*r*(O*g))}}}}stepColumnPhysics(t){const{numCells:n,cellGeom:e,neighborIdx:s}=this.grid,a=this.state3dSlots[0],o=this.surf2dSlots[0],i=this.diag2d,r=Xe(this.simTimeSec,this.params),h=Math.sin(r.declRad),c=Math.cos(r.declRad),p=this.params.oceanMixedLayerM,x=Math.max(p,42),d=75e4,g=150,l=45e3*(365.25/Math.max(20,this.params.yearDays)),m=.15*this.grid.minDxM*this.grid.minDxM/Math.max(1,t),C=Math.min(l,m);for(let z=0;z<n;z++){const at=z*Nt;if(e[at+13]>.5){this.oceanTempScratch[z]=0;continue}const ht=o[z*gt+1],A=e[at+11];let K=0;for(let J=0;J<4;J++){const Z=s[z*4+J];if(e[Z*Nt+13]<=.5){const X=e[at+16+J*4+3];K+=X*(o[Z*gt+1]-ht)}}this.oceanTempScratch[z]=C*K*A}const P=new Float64Array(R+1),b=new Float64Array(R),w=new Float64Array(R),S=new Float64Array(R),M=new Float64Array(R),q=new Float64Array(R),N=new Float64Array(R),O=new Float64Array(R),L=new Float64Array(R),T=new Float64Array(R),k=new Float64Array(R),I=new Float64Array(R),G=new Float64Array(R),$=new Float64Array(R+1),V=new Float64Array(R+1),it=new Float64Array(R),Y=new Float64Array(R),H=new Float64Array(R),F=new Float64Array(R),E=new Float64Array(R),tt=new Float64Array(R),st=new Float64Array(R-1),D=new Float64Array(R);for(let z=0;z<n;z++){const at=z*Nt,dt=e[at+0],ht=e[at+1],A=e[at+2],K=e[at+7],J=Math.sqrt(Math.max(1e-8,1-K*K)),Z=e[at+12],X=e[at+13],rt=e[at+14],yt=e[at+15],Tt=z*gt,Mt=o[Tt+0];let ft=o[Tt+1],vt=o[Tt+2];for(let u=0;u<R;u++){const j=(z*R+u)*Gt,ot=Mn(Mt,u);P[u]=ot.pTop,b[u]=ot.pMid,w[u]=ot.dp,L[u]=Math.pow(Math.max(1e-6,ot.pMid/Qt),We),q[u]=a[j+0],N[u]=a[j+1],O[u]=a[j+2],S[u]=Math.max(160,Math.min(360,a[j+3]*L[u])),M[u]=Math.max(0,a[j+4]),I[u]=Math.max(0,Math.min(1,a[j+7]))}P[R]=Mt;let xt=0;for(let u=R-1;u>=0;u--){const j=S[u]*(1+.608*M[u]),ot=Yt*j/Xt*Math.log(P[u+1]/Math.max(1,P[u]));T[u]=xt+.5*ot,xt+=ot}for(let u=0;u<R;u++){let j=0;if(u>=2){const ot=Jt(S[u],b[u]),nt=M[u]/Math.max(1e-6,ot),Et=a[(z*R+u)*Gt+6];let qt=.7;u>=5&&u<=8?qt=.76:u>=9&&u<=10?qt=.82:u===11&&(qt=.94);const It=Math.max(0,Math.min(1,(nt-qt)/(1-qt))),Vt=It*Math.sqrt(It);if(u<=4){const Zt=Math.max(0,Math.min(1,(-Et+.015)/.045)),ie=.28+.72*(Zt*Zt*(3-2*Zt));j=Math.min(1,Vt*ie),j=Math.max(j,.6*I[u])}else{const Zt=Math.max(0,Math.min(1,(-Et+.035)/.095)),zt=Zt*Zt*(3-2*Zt),ie=u>=9?.07:.03,ze=ie+(1-ie)*zt;j=Math.min(1,Vt*ze)}}k[u]=j}let ut=Math.max(k[2],k[3],k[4]),Pt=Math.max(k[5],k[6],k[7],k[8]),Ct=Math.max(k[9],k[10],k[11]),At=1-(1-Ct)*(1-Pt)*(1-ut),St;if(this.params.diurnalCycle)St=Math.max(0,dt*r.sunX+ht*r.sunY+A*r.sunZ);else{const u=-(K/J)*(h/Math.max(1e-6,c)),j=Math.max(-1,Math.min(1,u)),ot=Math.acos(j);St=Math.max(0,(ot*K*h+J*c*Math.sin(ot))/Math.PI)}const Dt=this.params.solarConstant*St;let lt=rt;if(X<.5&&ft<271.5){const u=Math.max(0,Math.min(1,(271.5-ft)/4.5));lt=rt+u*(.5-rt)}else if(X>=.5&&ft<271){const u=Math.max(0,Math.min(1,(271-ft)/6));lt=Math.max(lt,rt+u*(.55-rt))}const Ot=.08+.37*(1-(1-.9*Ct)*(1-.78*Pt)*(1-.52*ut)),_=Dt*(1-Ot);let Q=_;for(let u=0;u<R;u++){const j=P[u+1]/Mt,ot=_*Math.exp(-.22*j*j),nt=Xt/(Ge*w[u])*(Q-ot);S[u]+=t*nt,Q=ot}const W=(1-lt)*Q;for(let u=0;u<R;u++){const j=b[u]/Mt,ot=w[u]/Mt,nt=(.76+1*j*j*j)*ot,qt=.072*(M[u]*w[u]/Xt)*(.55+1.45*j),It=u>=2&&u<=10?1.25*k[u]:0;G[u]=Math.max(0,Math.min(6,nt+qt+It))}$[0]=0;for(let u=0;u<R;u++){const j=Math.exp(-G[u]),ot=S[u]*S[u],nt=Kn*ot*ot;$[u+1]=$[u]*j+nt*(1-j)}const U=ft*ft;V[R]=Kn*U*U;for(let u=R-1;u>=0;u--){const j=Math.exp(-G[u]),ot=S[u]*S[u],nt=Kn*ot*ot;V[u]=V[u+1]*j+nt*(1-j)}for(let u=0;u<R;u++){const j=V[u+1]-V[u]+($[u]-$[u+1]);S[u]=Math.max(160,Math.min(360,S[u]+t*(Xt/(Ge*w[u]))*j))}const B=Gs,ct=Math.max(35,T[B]),pt=Math.hypot(q[B],N[B],O[B]),mt=Math.hypot(pt,1.5),kt=X<.5?Math.max(12e-5,Math.min(.0016,12e-5+24e-7*pt*pt)):yt,Bt=Math.log(ct/kt),Ft=.4/Bt*(.4/Bt),Ht=Math.pow(Math.max(1e-6,Mt/Qt),We),wt=S[B]/L[B],bt=ft/Ht,te=Jt(ft,Mt),$t=wt*(1+.608*M[B]),Kt=bt*(1+.608*te),Rt=Xt*ct/Math.max(200,$t)*(($t-Kt)/(mt*mt));let _t,et;if(Rt<0){const u=-Rt;_t=Math.min(1.55,1+3.2*u/(1+3*Math.sqrt(u))),et=Math.min(2.1,1+4.8*u/(1+3*Math.sqrt(u)))}else{const u=1+5*Rt,j=Math.max(.15,1/(u*u));_t=j,et=j}const Lt=Ft*_t;let Ut;if(X>=.5){const u=Bt+2.302585,j=.4/u*(.4/u);Ut=Math.min(.025,j*et)}else{const u=Math.max(0,Math.min(1,(pt-12)/14)),ot=1.12+.22*(u*u*(3-2*u));Ut=Math.min(.025,ot*Ft*et)}const ee=Mt/(Yt*Math.max(200,S[B]*(1+.608*M[B]))),ke=X<.5?1:Math.max(.05,Math.min(1,vt/(.45*g))),ae=w[B]/Xt,re=ee*Lt*mt/ae,fe=ee*Ut*mt/ae,Be=ee*Ut*ke*mt/ae;for(let u=0;u<B;u++){const j=Math.max(80,T[u]-T[u+1]),ot=.5*(T[u]+T[u+1]),nt=q[u]-q[u+1],Et=N[u]-N[u+1],qt=O[u]-O[u+1],It=(nt*nt+Et*Et+qt*qt)/(j*j),Vt=S[u]/L[u]*(1+.608*M[u]),Zt=S[u+1]/L[u+1]*(1+.608*M[u+1]),ie=Xt/Math.max(200,.5*(Vt+Zt))*(Vt-Zt)/j/Math.max(1e-6,It),ze=150*Math.exp(-ot/2e3),sn=.4*ot/(1+.4*ot/Math.max(5,ze));let Oe;ie<0?Oe=Math.min(4,1-12*ie):Oe=ie<.25?Math.pow(1-4*ie,2):0;const ln=.06+.24*Math.exp(-ot/1800),an=Math.min(120,sn*sn*Math.sqrt(It+1e-6)*Oe+ln),cn=P[u+1]/(Yt*Math.max(200,.5*(S[u]+S[u+1])));st[u]=cn*an/j}const le=(u,j,ot)=>{for(let nt=0;nt<R;nt++){const Et=w[nt]/Xt,qt=nt>0?t*st[nt-1]/Et:0,It=nt<B?t*st[nt]/Et:0,Vt=nt===B?t*j:0;H[nt]=-qt,F[nt]=1+qt+It+Vt,E[nt]=-It,tt[nt]=u[nt]+Vt*ot}for(let nt=1;nt<R;nt++){const Et=H[nt]/F[nt-1];F[nt]-=Et*E[nt-1],tt[nt]-=Et*tt[nt-1]}u[B]=tt[B]/F[B];for(let nt=B-1;nt>=0;nt--)u[nt]=(tt[nt]-E[nt]*u[nt+1])/F[nt]};le(q,re,0),le(N,re,0),le(O,re,0);for(let u=0;u<R;u++){const j=q[u]*dt+N[u]*ht+O[u]*A;q[u]-=j*dt,N[u]-=j*ht,O[u]-=j*A}for(let u=0;u<R;u++)D[u]=S[u]/L[u];le(D,fe,bt);for(let u=0;u<R;u++)S[u]=Math.max(160,Math.min(360,D[u]*L[u]));const qe=Ge*ae*fe*(bt-D[B])*Ht;le(M,Be,te);for(let u=0;u<R;u++)M[u]=Math.max(0,M[u]);const de=ae*Be*(te-M[B]),Se=pe*de;let ce=0;for(let u=0;u<R;u++){let j=Jt(S[u],b[u]);if(M[u]>j)for(let ot=0;ot<2&&(j=Jt(S[u],b[u]),!(M[u]<=j));ot++){const nt=pe*j/(En*S[u]*S[u]),Et=(M[u]-j)/(1+pe/Ge*nt);M[u]-=Et,S[u]+=pe/Ge*Et,ce+=Et*w[u]/(Xt*t)}}let ne=S[B],$e=M[B],Te=0,Je=0,Ie=!1;for(let u=B-1;u>=1;u--){const[j,ot]=cs(ne,$e,b[u+1],b[u]);ne=j,$e=ot;const nt=ne*(1+.608*$e),Et=S[u]*(1+.608*M[u]),qt=Math.log(P[u+1]/Math.max(1,P[u])),It=Yt*(nt-Et)*qt;It>0?(Te+=It,Ie=!0):Ie||(Je+=-It)}const Ue=Ie?Je:0,me=a[(z*R+hn)*Gt+6],Ae=a[(z*R+yn)*Gt+6],ve=.5*(me+Ae),on=M[hn]/Math.max(1e-6,Jt(S[hn],b[hn])),Ke=M[yn]/Math.max(1e-6,Jt(S[yn],b[yn])),tn=.5*(on+Ke),fn=Math.max(0,Math.min(1,(tn-.58)/.28)),mn=Math.max(0,Math.min(1,(-ve-.005)/.075)),Cn=18e-5-7e-5*fn*mn;it[B]=S[B],Y[B]=M[B];let ge=0,we=0,xe=!1,be=B;for(let u=B-1;u>=1;u--){const[j,ot]=cs(it[u+1],Y[u+1],b[u+1],b[u]),nt=Math.max(80,T[u]-T[u+1]),Et=1-Math.exp(-Cn*nt);let qt=(1-Et)*j+Et*S[u],It=(1-Et)*ot+Et*M[u];const Vt=Jt(qt,b[u]);if(It>Vt){const sn=pe*Vt/(En*qt*qt),Oe=(It-Vt)/(1+pe/Ge*sn);It-=Oe,qt+=pe/Ge*Oe}it[u]=qt,Y[u]=It;const Zt=qt*(1+.608*It),zt=S[u]*(1+.608*M[u]),ie=Math.log(P[u+1]/Math.max(1,P[u])),ze=Yt*(Zt-zt)*ie;if(ze>0)ge+=ze,xe=!0,be=u;else if(!xe)we+=-ze;else if(ze<-15)break}const rn=xe?we:9999;let Ve=0,vn=!1;if(ge>35&&be<=5&&rn<110){const u=Math.exp(-rn/45),j=Math.max(0,Math.min(1,(-ve-.01)/.11)),ot=j*j*(3-2*j),nt=10800-6300*ot,Et=(1-Math.exp(-t/nt))*u;let qt=0,It=0,Vt=0;for(let oe=be;oe<B;oe++){const dn=w[oe]/Xt,Qe=oe<=4?.78:oe<=8?.8:.83,Rn=(Qe+(.92-Qe)*ot)*Jt(S[oe],b[oe]),Gn=pe*(M[oe]-Rn)*dn;Gn>=0?qt+=Gn:It+=-Gn;const On=Math.max(0,it[oe]-S[oe]),Hn=1+.65*Math.max(0,1-b[oe]/Mt),Nn=On*Hn+(oe<=7?.15:.05);Vt+=Ge*dn*Nn}const Zt=w[B]/Xt,ie=(.84+.08*ot)*Jt(S[B],b[B]),ze=Math.max(0,M[B]-ie),sn=.6,Oe=sn*pe*ze*Zt,ln=qt+Oe,an=It>1e-6?Math.min(1,.4*ln/It):0,cn=ln-an*It;if(cn>0&&Vt>0){const oe=cn/Vt,dn=Math.min(oe,1.8),Qe=Et*(dn/oe);for(let ue=be;ue<B;ue++){const Rn=ue<=4?.78:ue<=8?.8:.83,On=(Rn+(.92-Rn)*ot)*Jt(S[ue],b[ue]),Hn=Math.max(0,it[ue]-S[ue]),Nn=1+.65*Math.max(0,1-b[ue]/Mt),ks=Hn*Nn+(ue<=7?.15:.05);S[ue]=Math.max(160,Math.min(360,S[ue]+Et*dn*ks));const Wn=On-M[ue],Bs=Wn<=0?Qe*Wn:Qe*an*Wn;M[ue]=Math.max(0,M[ue]+Bs)}M[B]=Math.max(0,M[B]-sn*Qe*ze),Ve=Qe*cn/(pe*t),vn=!0}}if(!vn&&xe&&be<B){const u=Math.max(be,Rs),j=.78,ot=.45*(1-Math.exp(-t/10800));let nt=0,Et=0,qt=0,It=0;for(let Vt=u;Vt<=B;Vt++){const Zt=w[Vt]/Xt,zt=j*Jt(it[Vt],b[Vt]);nt+=Ge*(it[Vt]-S[Vt])*Zt,Et+=Ge*Zt,It+=(zt-M[Vt])*Zt,qt+=Zt}if(nt>0&&Et>0){const Vt=It/Math.max(1,qt),Zt=-nt/Et;for(let zt=u;zt<=B;zt++){const ie=j*Jt(it[zt],b[zt])-Vt;S[zt]+=ot*(it[zt]+Zt-S[zt]),M[zt]=Math.max(0,M[zt]+ot*(ie-M[zt]))}if(u>1){const zt=u-1,ie=M[u]/Math.max(1e-6,Jt(S[u],b[u])),ze=M[zt]/Math.max(1e-6,Jt(S[zt],b[zt]));if(ie>.78&&ze<.72){const sn=Math.max(0,Math.min(1,(ie-.78)/.22)),Oe=w[zt]/Xt,ln=w[u]/Xt,an=.1*sn*ot*Math.min(Oe,ln),cn=S[zt]/L[zt],oe=S[u]/L[u],dn=cn-oe,Qe=M[zt]-M[u];S[zt]=Math.max(160,Math.min(360,(cn-an/Oe*dn)*L[zt])),S[u]=Math.max(160,Math.min(360,(oe+an/ln*dn)*L[u])),M[zt]=Math.max(0,M[zt]-an/Oe*Qe),M[u]=Math.max(0,M[u]+an/ln*Qe)}}}}const Le=Math.max(0,ce+Ve),_e=W+$[R]-V[R]-qe-Se;let se=d;if(X<.5){const u=Math.max(0,Math.min(1,(pt-9.5)/10.5)),j=u*u*(3-2*u),ot=p+(x-p)*j;let nt=this.oceanMixDepth[z];nt<1&&(nt=p);const Et=ot>=nt?28800:129600;nt=nt+(1-Math.exp(-t/Et))*(ot-nt),nt=Math.max(p,Math.min(x,nt)),this.oceanMixDepth[z]=nt,se=qs*Is*nt}const Ee=_e/se+(X<.5?this.oceanTempScratch[z]:0);ft=Math.max(225,Math.min(335,ft+t*Ee)),X>=.5?vt=Math.max(0,Math.min(g,vt+t*(Le-de))):vt=g;const ye=Ve+(Te>250?ce:0),He=Math.max(0,Math.min(.95,(ye*86400-1.5)/22));if((vn||Te>250&&ce>0)&&He>0){const u=vn?be:Math.min(be,3),j=Math.min(5,u+2);for(let ot=u;ot<=9;ot++)if(ot>=2){const nt=ot<=j?1:.65;k[ot]=Math.max(k[ot],He*nt)}}ut=Math.max(k[2],k[3],k[4]),Pt=Math.max(k[5],k[6],k[7],k[8]),Ct=Math.max(k[9],k[10],k[11]),At=1-(1-Ct)*(1-Pt)*(1-ut),o[Tt+1]=ft,o[Tt+2]=vt,o[Tt+3]=Le;for(let u=0;u<R;u++){const j=(z*R+u)*Gt;a[j+0]=q[u],a[j+1]=N[u],a[j+2]=O[u],a[j+3]=Math.max(160,Math.min(750,S[u]/L[u])),a[j+4]=Math.max(0,Math.min(.06,M[u])),a[j+7]=k[u]}const en=Math.max(.42,Math.min(.9,Math.log(10/kt)/Math.log(ct/kt))),gn=q[B]*en,xn=N[B]*en,kn=O[B]*en,De=.65*S[B]+.35*ft,nn=Math.max(255,De+.00325*Z),Fe=Mt*Math.exp(Xt*Z/(Yt*nn)),Pe=q[qn]-q[B],Ye=N[qn]-N[B],Dn=O[qn]-O[B],bn=Math.hypot(Pe,Ye,Dn),Fn=Math.hypot(q[hn],N[hn],O[hn]),Bn=a[(z*R+yn)*Gt+6],zn=Le*86400,Tn=Math.min(1.4,Math.max(0,(Te-180)/1600)),Ss=Math.exp(-Ue/120),ws=Math.min(1.5,.1+Math.max(0,-Bn)/.09+ye*86400/22),Ps=.78+.018*Math.min(35,bn),as=Math.max(0,Math.min(1,Tn*Ss*ws*Ps)),Cs=as*Math.min(20,.34*Math.sqrt(2*Math.max(0,Te))),Me=z*Ce;i[Me+0]=gn,i[Me+1]=xn,i[Me+2]=kn,i[Me+3]=Fe,i[Me+4]=Te,i[Me+5]=Ue,i[Me+6]=as,i[Me+7]=zn,i[Me+8]=At,i[Me+9]=bn,i[Me+10]=Fn,i[Me+11]=Bn,i[Me+12]=De,i[Me+13]=Dt,i[Me+14]=Cs}}updateDiagnostics(){const{numCells:t,cellGeom:n}=this.grid,e=this.state3dSlots[0],s=this.surf2dSlots[0],a=this.diag2d,o=Xe(this.simTimeSec,this.params),i=R-1;for(let r=0;r<t;r++){const h=r*Nt,c=n[h+0],p=n[h+1],x=n[h+2],d=n[h+12],g=n[h+13],y=s[r*gt+0],l=s[r*gt+1],m=(r*R+i)*Gt,C=(r*R+hn)*Gt,P=(r*R+qn)*Gt,b=(r*R+yn)*Gt,w=g<.5?.8:.62,S=e[m+0],M=e[m+1],q=e[m+2],{pMid:N}=Mn(y,i),L=.65*(e[m+3]*Math.pow(N/Qt,We))+.35*l,T=y*Math.exp(Xt*d/(Yt*Math.max(220,L+.00325*d))),k=Math.max(0,c*o.sunX+p*o.sunY+x*o.sunZ),I=r*Ce;a[I+0]=S*w,a[I+1]=M*w,a[I+2]=q*w,a[I+3]=T,a[I+9]=Math.hypot(e[P+0]-S,e[P+1]-M,e[P+2]-q),a[I+10]=Math.hypot(e[C+0],e[C+1],e[C+2]),a[I+11]=e[b+6],a[I+12]=L,a[I+13]=this.params.solarConstant*k}}computeSummary(){return bs(this.grid,this.surf2dSlots[0],this.diag2d,this.simTimeSec,this.params)}}function bs(v,t,n,e,s){const{numCells:a,cellGeom:o,latRad:i,areaM2:r}=v,h=Xe(e,s);let c=0,p=0,x=1/0,d=-1/0,g=0,y=1/0,l=-1/0,m=0,C=1/0,P=-1/0,b=0,w=0,S=0,M=!1,q=0,N=0,O=0,L=0,T=0,k=0;for(let I=0;I<a;I++){const G=r[I],$=t[I*gt+0],V=I*Ce,it=n[V+0],Y=n[V+1],H=n[V+2],F=n[V+3],E=n[V+4],tt=n[V+7],st=n[V+12];if(!Number.isFinite($)||!Number.isFinite(it)||!Number.isFinite(F)){M=!0;continue}c+=$*G/Xt,p+=G,F<x&&(x=F),F>d&&(d=F);const D=Math.hypot(it,Y,H);D>g&&(g=D),E>S&&(S=E),w+=st*G;const z=I*Nt,at=it*o[z+4]+Y*o[z+5]+H*o[z+6],dt=i[I]*180/Math.PI,ht=Math.abs(dt);if(ht<=30?(F<y&&(y=F),F>l&&(l=F),D>m&&(m=D)):(F<C&&(C=F),F>P&&(P=F),D>b&&(b=D)),ht<=28){const A=tt*tt*G;q+=dt*A,N+=A}ht>=6&&ht<=26?(O+=at*G,L+=G):ht>=36&&ht<=58&&(T+=at*G,k+=G)}return{simTimeSec:e,dayOfYear:h.dayOfYear,hourOfDay:h.hourOfDay,declDeg:h.declRad*180/Math.PI,totalMassKg:c,minMslpHpa:x/100,maxMslpHpa:d/100,maxWind10Kt:g*1.943844,tropicsMinMslpHpa:(Number.isFinite(y)?y:x)/100,tropicsMaxMslpHpa:(Number.isFinite(l)?l:d)/100,tropicsMaxWind10Kt:m*1.943844,highLatMinMslpHpa:(Number.isFinite(C)?C:x)/100,highLatMaxMslpHpa:(Number.isFinite(P)?P:d)/100,highLatMaxWind10Kt:b*1.943844,meanTemp2mC:w/Math.max(1,p)-273.15,maxCape:S,itczLatDeg:N>1e-6?q/N:0,meanTradeU10Ms:L>0?O/L:0,meanMidLatU10Ms:k>0?T/k:0,hasNonFinite:M}}const _s=`// WindSim Global NWP 3D Globe Visualizer & GPU Wind Streamlines (WGSL)
// Zero-copy reads from NWP compute buffers (cellGeom, surfPool, diag2d, statePool).
// Strictly <= 5 storage buffers per stage (<= 8 WebGPU limit).

struct GlobeUniforms {
  viewProj: mat4x4<f32>,
  eyePos: vec4<f32>,        // xyz = camera eye, w = planet radius (render units = 1.0)
  sunDir: vec4<f32>,        // xyz = subsolar unit vec, w = declRad
  probeDir: vec4<f32>,      // xyz = clicked probe unit vec, w = probeActive (0 or 1)
  flags: vec4<u32>,         // x = N (grid res), y = vizMode (0..4), z = bitmask, w = windLevel (0=10m, 1..12=k=12-lvl)
  animParams: vec4<f32>,    // x = dtFrame, y = timeSec, z = axialTiltRad, w = windRampScale (52 / maxKt)
};

// Bitmask flags.z:
//   bit 0 (1u):  showClouds
//   bit 1 (2u):  showIsobars
//   bit 2 (4u):  showDayNight
//   bit 3 (8u):  showGraticule
//   bit 4 (16u): showPrecip (precipitation radar overlay in Composite mode)
//   bit 6 (64u): isPreviewMode (landmass preview before atmosphere is built)

@group(0) @binding(0) var<uniform> gu: GlobeUniforms;
@group(0) @binding(1) var<storage, read> cellGeom: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> visualElev: array<f32>;
@group(0) @binding(3) var<storage, read> surfPool: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read> diag2d: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read> statePool: array<vec4<f32>>;

// Inverse cubed-sphere projection: unit dir -> (face, fi, fj) in [0, N]
struct FaceSample {
  face: u32,
  fi: f32,
  fj: f32,
};

fn unitDirToFace(d: vec3<f32>, nF: f32) -> FaceSample {
  let ax = abs(d.x);
  let ay = abs(d.y);
  let az = abs(d.z);
  var face: u32 = 0u;
  var uCoord: f32 = 0.0;
  var vCoord: f32 = 0.0;

  if (ax >= ay && ax >= az) {
    if (d.x >= 0.0) {
      face = 0u; uCoord = d.y / d.x; vCoord = d.z / d.x;
    } else {
      face = 2u; uCoord = d.y / d.x; vCoord = -d.z / d.x;
    }
  } else if (ay >= ax && ay >= az) {
    if (d.y >= 0.0) {
      face = 1u; uCoord = -d.x / d.y; vCoord = d.z / d.y;
    } else {
      face = 3u; uCoord = -d.x / d.y; vCoord = -d.z / d.y;
    }
  } else {
    if (d.z >= 0.0) {
      face = 4u; uCoord = d.y / d.z; vCoord = -d.x / d.z;
    } else {
      face = 5u; uCoord = -d.y / d.z; vCoord = -d.x / d.z;
    }
  }

  let alpha = atan(uCoord);
  let beta = atan(vCoord);
  let fi = ((alpha / 0.78539816) * 0.5 + 0.5) * nF;
  let fj = ((beta / 0.78539816) * 0.5 + 0.5) * nF;
  return FaceSample(face, fi, fj);
}

struct BilinearCells {
  c00: u32,
  c10: u32,
  c01: u32,
  c11: u32,
  wx: f32,
  wy: f32,
};

fn faceAlphaBetaToDir(face: u32, alpha: f32, beta: f32) -> vec3<f32> {
  let u = tan(alpha);
  let v = tan(beta);
  var p = vec3<f32>(1.0, u, v);
  if (face == 1u) {
    p = vec3<f32>(-u, 1.0, v);
  } else if (face == 2u) {
    p = vec3<f32>(-1.0, -u, v);
  } else if (face == 3u) {
    p = vec3<f32>(u, -1.0, v);
  } else if (face == 4u) {
    p = vec3<f32>(-v, u, 1.0);
  } else if (face == 5u) {
    p = vec3<f32>(v, u, -1.0);
  }
  return normalize(p);
}

fn resolveFaceTap(face: u32, ix: i32, jy: i32, nU: u32) -> u32 {
  let nI = i32(nU);
  if (ix >= 0 && ix < nI && jy >= 0 && jy < nI) {
    return face * nU * nU + u32(jy) * nU + u32(ix);
  }
  // Exact cross-face lookup for seamless C0 bilinear filtering across all 12 cube edges & 8 corners
  let nF = f32(nU);
  let alpha = (((f32(ix) + 0.5) / nF) * 2.0 - 1.0) * 0.78539816;
  let beta = (((f32(jy) + 0.5) / nF) * 2.0 - 1.0) * 0.78539816;
  let dir = faceAlphaBetaToDir(face, alpha, beta);
  let nb = unitDirToFace(dir, nF);
  let ni = clamp(i32(floor(nb.fi)), 0, nI - 1);
  let nj = clamp(i32(floor(nb.fj)), 0, nI - 1);
  return nb.face * nU * nU + u32(nj) * nU + u32(ni);
}

fn lookupBilinear(d: vec3<f32>, nU: u32) -> BilinearCells {
  let nF = f32(nU);
  let fs = unitDirToFace(d, nF);
  let sx = fs.fi - 0.5;
  let sy = fs.fj - 0.5;
  let i0 = i32(floor(sx));
  let j0 = i32(floor(sy));
  let i1 = i0 + 1;
  let j1 = j0 + 1;
  let wx = clamp(sx - f32(i0), 0.0, 1.0);
  let wy = clamp(sy - f32(j0), 0.0, 1.0);

  let c00 = resolveFaceTap(fs.face, i0, j0, nU);
  let c10 = resolveFaceTap(fs.face, i1, j0, nU);
  let c01 = resolveFaceTap(fs.face, i0, j1, nU);
  let c11 = resolveFaceTap(fs.face, i1, j1, nU);
  return BilinearCells(c00, c10, c01, c11, wx, wy);
}

fn bilerpF32(v00: f32, v10: f32, v01: f32, v11: f32, wx: f32, wy: f32) -> f32 {
  let a = mix(v00, v10, wx);
  let b = mix(v01, v11, wx);
  return mix(a, b, wy);
}

fn bilerpVec4(v00: vec4<f32>, v10: vec4<f32>, v01: vec4<f32>, v11: vec4<f32>, wx: f32, wy: f32) -> vec4<f32> {
  let a = mix(v00, v10, wx);
  let b = mix(v01, v11, wx);
  return mix(a, b, wy);
}

// =========================================================================
// Color Ramps
// =========================================================================
fn windColor(kt: f32) -> vec3<f32> {
  let t = clamp(kt / 52.0, 0.0, 1.0);
  let c0 = vec3<f32>(0.05, 0.11, 0.24); // calm 0 kt
  let c1 = vec3<f32>(0.07, 0.42, 0.62); // 10 kt
  let c2 = vec3<f32>(0.15, 0.72, 0.56); // 20 kt trades
  let c3 = vec3<f32>(0.92, 0.78, 0.18); // 32 kt strong
  let c4 = vec3<f32>(0.95, 0.30, 0.14); // 42 kt gale
  let c5 = vec3<f32>(0.88, 0.18, 0.76); // 52+ kt storm
  if (t < 0.20) { return mix(c0, c1, t / 0.20); }
  if (t < 0.42) { return mix(c1, c2, (t - 0.20) / 0.22); }
  if (t < 0.65) { return mix(c2, c3, (t - 0.42) / 0.23); }
  if (t < 0.84) { return mix(c3, c4, (t - 0.65) / 0.19); }
  return mix(c4, c5, (t - 0.84) / 0.16);
}

fn pressureColor(hpa: f32) -> vec3<f32> {
  // Diverging thermal-pressure scale:
  //   968 hPa (vivid red warm low) -> 1013 hPa (dark slate neutral) -> 1040 hPa (silver/frost-white cold high)
  let t = clamp((hpa - 968.0) / 72.0, 0.0, 1.0);
  let cDeepLow = vec3<f32>(1.00, 0.30, 0.20); //  968 hPa (deep cyclone low)
  let cLow     = vec3<f32>(0.80, 0.17, 0.16); //  986 hPa (strong low)
  let cTro     = vec3<f32>(0.48, 0.18, 0.19); // 1002 hPa (trough)
  let cMid     = vec3<f32>(0.17, 0.20, 0.25); // 1013 hPa (neutral sea level)
  let cRidge   = vec3<f32>(0.50, 0.58, 0.65); // 1022 hPa (cool silver ridge)
  let cHi      = vec3<f32>(0.77, 0.84, 0.89); // 1031 hPa (frost silver high)
  let cMax     = vec3<f32>(0.94, 0.97, 1.00); // 1040+ hPa (glacial white cold high)
  if (t < 0.250) { return mix(cDeepLow, cLow, t / 0.250); }
  if (t < 0.472) { return mix(cLow, cTro, (t - 0.250) / 0.222); }
  if (t < 0.625) { return mix(cTro, cMid, (t - 0.472) / 0.153); }
  if (t < 0.750) { return mix(cMid, cRidge, (t - 0.625) / 0.125); }
  if (t < 0.875) { return mix(cRidge, cHi, (t - 0.750) / 0.125); }
  return mix(cHi, cMax, (t - 0.875) / 0.125);
}

fn tempColor(tC: f32) -> vec3<f32> {
  let t = clamp((tC + 25.0) / 65.0, 0.0, 1.0);
  let c0 = vec3<f32>(0.16, 0.14, 0.58); // -25 C
  let c1 = vec3<f32>(0.18, 0.56, 0.90); // -8 C
  let c2 = vec3<f32>(0.76, 0.90, 0.96); // 0 C
  let c3 = vec3<f32>(0.20, 0.70, 0.40); // +14 C
  let c4 = vec3<f32>(0.96, 0.72, 0.16); // +26 C
  let c5 = vec3<f32>(0.86, 0.16, 0.14); // +40 C
  if (t < 0.24) { return mix(c0, c1, t / 0.24); }
  if (t < 0.40) { return mix(c1, c2, (t - 0.24) / 0.16); }
  if (t < 0.62) { return mix(c2, c3, (t - 0.40) / 0.22); }
  if (t < 0.82) { return mix(c3, c4, (t - 0.62) / 0.20); }
  return mix(c4, c5, (t - 0.82) / 0.18);
}

fn capeColor(cape: f32) -> vec3<f32> {
  // Perceptually monotonic thermal/Inferno-inspired scale (0 -> 4000+ J/kg)
  // Avoids clipping at 2200 J/kg and keeps luminance increasing cleanly with CAPE.
  let t = clamp(cape / 4000.0, 0.0, 1.0);
  let c0 = vec3<f32>(0.08, 0.11, 0.17); //    0 J/kg (stable)
  let c1 = vec3<f32>(0.13, 0.14, 0.38); //  200 J/kg (weak)
  let c2 = vec3<f32>(0.44, 0.13, 0.46); //  600 J/kg (marginal)
  let c3 = vec3<f32>(0.78, 0.20, 0.23); // 1200 J/kg (moderate)
  let c4 = vec3<f32>(0.96, 0.46, 0.10); // 2000 J/kg (strong)
  let c5 = vec3<f32>(1.00, 0.78, 0.18); // 3000 J/kg (very strong)
  let c6 = vec3<f32>(1.00, 0.96, 0.78); // 4000+ J/kg (extreme)
  if (t < 0.05) { return mix(c0, c1, t / 0.05); }
  if (t < 0.15) { return mix(c1, c2, (t - 0.05) / 0.10); }
  if (t < 0.30) { return mix(c2, c3, (t - 0.15) / 0.15); }
  if (t < 0.50) { return mix(c3, c4, (t - 0.30) / 0.20); }
  if (t < 0.75) { return mix(c4, c5, (t - 0.50) / 0.25); }
  return mix(c5, c6, (t - 0.75) / 0.25);
}

fn precipColor(mmDay: f32) -> vec3<f32> {
  let t = clamp(log(1.0 + mmDay) / log(46.0), 0.0, 1.0);
  let c0 = vec3<f32>(0.05, 0.10, 0.18);
  let c1 = vec3<f32>(0.08, 0.48, 0.78);
  let c2 = vec3<f32>(0.16, 0.82, 0.50);
  let c3 = vec3<f32>(0.96, 0.84, 0.16);
  let c4 = vec3<f32>(0.94, 0.20, 0.24);
  if (t < 0.25) { return mix(c0, c1, t / 0.25); }
  if (t < 0.52) { return mix(c1, c2, (t - 0.25) / 0.27); }
  if (t < 0.78) { return mix(c2, c3, (t - 0.52) / 0.26); }
  return mix(c3, c4, (t - 0.78) / 0.22);
}

// =========================================================================
// Planet Surface Vertex & Fragment Shaders
// =========================================================================
struct PlanetVSOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) rHat: vec3<f32>,
};

@vertex
fn vsPlanet(@location(0) pos: vec3<f32>) -> PlanetVSOut {
  var out: PlanetVSOut;
  let rHat = normalize(pos);
  // Subtle visual terrain relief on continents
  let bc = lookupBilinear(rHat, gu.flags.x);
  let elev = bilerpF32(
    visualElev[bc.c00], visualElev[bc.c10], visualElev[bc.c01], visualElev[bc.c11],
    bc.wx, bc.wy,
  );
  let disp = 1.0 + max(0.0, elev) * 0.0000045;
  out.clipPos = gu.viewProj * vec4<f32>(rHat * disp, 1.0);
  out.rHat = rHat;
  return out;
}

@fragment
fn fsPlanet(in: PlanetVSOut) -> @location(0) vec4<f32> {
  let rHat = normalize(in.rHat);
  let nU = gu.flags.x;
  let vizMode = gu.flags.y;
  let mask = gu.flags.z;
  let showClouds = (mask & 1u) != 0u;
  let showIsobars = (mask & 2u) != 0u;
  let showDayNight = (mask & 4u) != 0u;
  let showGraticule = (mask & 8u) != 0u;
  let showPrecip = (mask & 16u) != 0u;
  let isPreview = (mask & 64u) != 0u;
  let windLevel = gu.flags.w;
  let windRampScale = gu.animParams.w;

  let bc = lookupBilinear(rHat, nU);
  let elev = bilerpF32(
    visualElev[bc.c00], visualElev[bc.c10], visualElev[bc.c01], visualElev[bc.c11],
    bc.wx, bc.wy,
  );
  let s2 = bilerpVec4(
    surfPool[bc.c00], surfPool[bc.c10], surfPool[bc.c01], surfPool[bc.c11],
    bc.wx, bc.wy,
  );
  let d0 = bilerpVec4(
    diag2d[bc.c00 * 4u + 0u], diag2d[bc.c10 * 4u + 0u],
    diag2d[bc.c01 * 4u + 0u], diag2d[bc.c11 * 4u + 0u],
    bc.wx, bc.wy,
  );
  let d1 = bilerpVec4(
    diag2d[bc.c00 * 4u + 1u], diag2d[bc.c10 * 4u + 1u],
    diag2d[bc.c01 * 4u + 1u], diag2d[bc.c11 * 4u + 1u],
    bc.wx, bc.wy,
  );
  let d2 = bilerpVec4(
    diag2d[bc.c00 * 4u + 2u], diag2d[bc.c10 * 4u + 2u],
    diag2d[bc.c01 * 4u + 2u], diag2d[bc.c11 * 4u + 2u],
    bc.wx, bc.wy,
  );

  let wind10Kt = length(d0.xyz) * 1.943844;
  let mslpHpa = d0.w * 0.01;
  let cape = d1.x;
  let stormIdx = d1.z;
  let precipMmDay = d1.w;
  let cloudFrac = d2.x;
  let tSfcC = s2.y - 273.15;
  let soilWet = clamp(s2.z / 120.0, 0.0, 1.0);

  let isLand = smoothstep(-20.0, 28.0, elev);
  let absLat = abs(asin(clamp(rHat.z, -1.0, 1.0)));

  // High-contrast deep cobalt ocean + coastal shelf bathymetry
  let depthT = clamp(-elev / 4200.0, 0.0, 1.0);
  var oceanCol = mix(vec3<f32>(0.05, 0.27, 0.56), vec3<f32>(0.015, 0.095, 0.29), depthT);
  let shelf = smoothstep(-950.0, -15.0, elev) * (1.0 - isLand);
  oceanCol = mix(oceanCol, vec3<f32>(0.09, 0.44, 0.66), shelf * 0.52);
  // Polar sea ice
  let iceMix = smoothstep(271.5, 267.5, s2.y) * (1.0 - isLand);
  oceanCol = mix(oceanCol, vec3<f32>(0.84, 0.91, 0.97), iceMix * 0.90);

  // Vivid high-contrast land biomes driven live by NWP soil moisture, temperature & relief
  let lushCol = vec3<f32>(0.24, 0.50, 0.22);
  let desertCol = vec3<f32>(0.78, 0.66, 0.44);
  let alpineCol = vec3<f32>(0.56, 0.50, 0.44);
  let snowCol = vec3<f32>(0.95, 0.97, 1.0);
  var landCol = mix(desertCol, lushCol, smoothstep(0.14, 0.70, soilWet));
  landCol = mix(landCol, alpineCol, smoothstep(1050.0, 2550.0, elev));
  let snowMix = clamp(smoothstep(271.5, 264.5, s2.y) + smoothstep(2750.0, 3450.0, elev) * 0.85, 0.0, 1.0);
  landCol = mix(landCol, snowCol, snowMix);
  // Subtle topographic relief hillshading on continents
  let reliefShade = clamp(1.0 + (dpdx(elev) - dpdy(elev)) * 0.00045, 0.80, 1.22);
  landCol = landCol * reliefShade;

  let naturalCol = mix(oceanCol, landCol, isLand);

  // Select overlay color
  var baseCol = naturalCol;
  if (vizMode == 1u) {
    // Wind Speed at selected altitude level (0 = 10 m surface, 1..12 = model layer k = 12 - windLevel)
    var windKt = wind10Kt;
    if (windLevel > 0u && !isPreview) {
      let k = min(11u, 12u - windLevel);
      let v00 = statePool[(bc.c00 * 12u + k) * 2u].xyz;
      let v10 = statePool[(bc.c10 * 12u + k) * 2u].xyz;
      let v01 = statePool[(bc.c01 * 12u + k) * 2u].xyz;
      let v11 = statePool[(bc.c11 * 12u + k) * 2u].xyz;
      let vLvl = mix(mix(v00, v10, bc.wx), mix(v01, v11, bc.wx), bc.wy);
      windKt = length(vLvl) * 1.943844;
    }
    let wc = windColor(windKt * windRampScale);
    baseCol = mix(wc * 0.94, mix(landCol, wc, 0.62) * 1.08, isLand);
  } else if (vizMode == 2u) {
    // MSLP & Pressure Systems (subtle terrain relief tint on land without washing out red lows / silver highs)
    let pc = pressureColor(mslpHpa);
    let landPc = pc * (0.90 + 0.12 * reliefShade);
    baseCol = mix(pc * 0.94, mix(landCol * 0.85, landPc, 0.82), isLand);
  } else if (vizMode == 3u) {
    // CAPE & Thunderstorms — continuous CAPE shading (0..4000+ J/kg) + subtle 1000 J/kg contours.
    // Active storm contours (stormIdx) are rendered cleanly after lighting so they never
    // desaturate the CAPE ramp into grey or darken at night.
    let luma = dot(naturalCol, vec3<f32>(0.299, 0.587, 0.114));
    let mapBase = mix(vec3<f32>(luma), naturalCol, 0.38) * mix(0.42, 0.56, isLand);
    let cc = capeColor(cape);
    let capeAlpha = smoothstep(40.0, 280.0, cape) * 0.92;
    baseCol = mix(mapBase, cc, capeAlpha);

    // Subtle quantitative 1000 J/kg CAPE iso-contours (1000, 2000, 3000, 4000+ J/kg)
    let scaledCape = cape / 1000.0;
    let distCape = abs(fract(scaledCape + 0.5) - 0.5);
    let fwCape = max(0.002, fwidth(scaledCape));
    let capeLine = (1.0 - smoothstep(fwCape * 0.55, fwCape * 1.45, distCape)) * smoothstep(820.0, 960.0, cape);
    baseCol = mix(baseCol, vec3<f32>(0.05, 0.03, 0.09), capeLine * 0.34);
  } else if (vizMode == 4u) {
    // Surface Temperature (SST & Land Diurnal Wave)
    baseCol = mix(tempColor(tSfcC) * 0.94, tempColor(tSfcC) * 1.06, isLand);
  }

  // Crisp coastline delineation (both in Composite and on data overlays)
  let fwElev = max(14.0, fwidth(elev));
  let coastLine = 1.0 - smoothstep(0.0, fwElev * 1.45, abs(elev));
  let coastHalo = 1.0 - smoothstep(fwElev * 1.1, fwElev * 2.8, abs(elev));
  if (vizMode == 0u) {
    baseCol = mix(baseCol, vec3<f32>(0.90, 0.86, 0.72), coastLine * 0.45);
  } else {
    baseCol = mix(baseCol, vec3<f32>(0.02, 0.04, 0.08), coastHalo * 0.55);
    baseCol = mix(baseCol, vec3<f32>(0.98, 0.99, 1.0), coastLine * 0.85);
  }

  // Day/night solar lighting & subtle twilight terminator
  let sunDot = dot(rHat, gu.sunDir.xyz);
  let viewDir = normalize(gu.eyePos.xyz - rHat);
  if (showDayNight) {
    let dayFactor = smoothstep(-0.14, 0.22, sunDot);
    // Keep water vs. land clearly readable even on the night hemisphere
    let nightAmbient = mix(0.28, 0.42, isLand);
    let shade = mix(nightAmbient, 1.10, dayFactor);
    baseCol = baseCol * shade;
    // Warm twilight glow right along terminator
    let twilight = exp(-pow((sunDot + 0.02) / 0.09, 2.0));
    baseCol = baseCol + vec3<f32>(0.14, 0.06, 0.03) * twilight * (1.0 - 0.5 * isLand);
    // Ocean specular glint on sunlit water in Composite mode
    if (vizMode == 0u && isLand < 0.5 && sunDot > 0.0) {
      let halfV = normalize(gu.sunDir.xyz + viewDir);
      let spec = pow(max(0.0, dot(rHat, halfV)), 42.0) * (1.0 - iceMix) * (1.0 - cloudFrac * 0.8);
      baseCol = baseCol + vec3<f32>(0.55, 0.62, 0.72) * spec * 0.45;
    }
  } else {
    // Gentle camera headlight shading so 3D sphere depth reads cleanly
    let headLight = 0.72 + 0.34 * max(0.0, dot(rHat, viewDir));
    baseCol = baseCol * headLight;
  }

  // Cloud layer — perceptually graded from faint translucent wisps (10-35% partly cloudy)
  // through broken decks (40-70% mostly cloudy) to dense bright storm overcast (75-100%).
  if (showClouds && (vizMode == 0u || vizMode == 1u)) {
    let cNorm = clamp((cloudFrac - 0.03) / 0.97, 0.0, 1.0);
    let cCurve = 0.50 * cNorm + 0.50 * cNorm * cNorm;
    let thickBoost = smoothstep(1.0, 18.0, precipMmDay);

    let cloudShade = select(0.95, mix(0.30, 1.00, smoothstep(-0.15, 0.28, sunDot)), showDayNight);
    // Thin partly-cloudy veils read as cool translucent sky-mist; thick overcast & rain shields read bright white
    let thinCol = vec3<f32>(0.78, 0.88, 0.98);
    let thickCol = vec3<f32>(0.98, 0.99, 1.00);
    let cTint = mix(thinCol, thickCol, clamp(cNorm * 0.78 + thickBoost * 0.35, 0.0, 1.0));
    let cCol = cTint * cloudShade;

    let alphaFull = clamp(cCurve * 0.85 + thickBoost * cNorm * 0.10, 0.0, 0.94);
    let alpha = select(alphaFull * 0.46, alphaFull, vizMode == 0u);
    baseCol = mix(baseCol, cCol, alpha);
  }

  // Active thunderstorm boundaries in CAPE & Storms mode (strictly physical stormIdx, no synthetic wave)
  if (vizMode == 3u) {
    let fwS = max(0.006, fwidth(stormIdx));

    // Tier 1: Active Thunderstorm Zone (stormIdx >= 35%) — electric cyan contour + subtle inward rim
    let px35 = (stormIdx - 0.35) / fwS;
    let casing35 = smoothstep(-2.6, -1.0, px35) * (1.0 - smoothstep(-0.2, 0.7, px35));
    let line35 = 1.0 - smoothstep(0.45, 1.35, abs(px35));
    let rim35 = smoothstep(0.0, 0.8, px35) * (1.0 - smoothstep(0.8, 5.2, px35));
    baseCol = mix(baseCol, vec3<f32>(0.02, 0.05, 0.10), casing35 * 0.55);
    baseCol = mix(baseCol, vec3<f32>(0.08, 0.84, 0.98), rim35 * 0.22);
    baseCol = mix(baseCol, vec3<f32>(0.10, 0.88, 1.00), line35 * 0.92);

    // Tier 2: Severe Thunderstorm Core (stormIdx >= 65%) — bold bright cyan contour + dark halo
    let px65 = (stormIdx - 0.65) / fwS;
    let casing65 = 1.0 - smoothstep(1.0, 2.5, abs(px65));
    let line65 = 1.0 - smoothstep(0.55, 1.45, abs(px65));
    let rim65 = smoothstep(0.0, 0.9, px65) * (1.0 - smoothstep(0.9, 4.2, px65));
    baseCol = mix(baseCol, vec3<f32>(0.02, 0.06, 0.12), casing65 * 0.62);
    baseCol = mix(baseCol, vec3<f32>(0.42, 0.98, 1.00), rim65 * 0.26);
    baseCol = mix(baseCol, vec3<f32>(0.50, 0.99, 1.00), line65 * 0.96);
  }

  // Radar-style Precipitation overlay in Composite mode (Blue -> Green -> Yellow -> Red rain rates)
  if (showPrecip && vizMode == 0u && precipMmDay > 0.35) {
    let pc = precipColor(precipMmDay);
    let pAlpha = smoothstep(0.35, 4.5, precipMmDay) * 0.80;
    baseCol = mix(baseCol, pc, pAlpha);
  }

  // Screen-space anti-aliased 4 hPa MSLP isobar contours
  if (showIsobars || vizMode == 2u) {
    let spacing = 4.0;
    let scaled = mslpHpa / spacing;
    let distLine = abs(fract(scaled + 0.5) - 0.5);
    let fwP = max(0.002, fwidth(scaled));
    let lineMask = 1.0 - smoothstep(fwP * 0.55, fwP * 1.45, distLine);
    // Highlight 1000 hPa and 1012 hPa slightly brighter
    let isMajor = 1.0 - smoothstep(0.0, 0.15, abs(fract(mslpHpa / 12.0 + 0.5) - 0.5));
    let isoAlpha = select(0.38, 0.80, vizMode == 2u) * (0.75 + 0.25 * isMajor);
    let lightIso = select(vec3<f32>(0.90, 0.95, 1.0), vec3<f32>(1.0, 0.98, 0.82), isMajor > 0.5);
    var isoCol = lightIso;
    if (vizMode == 2u) {
      // Switch to crisp dark charcoal-navy ink over bright silver/white high-pressure ridges (>= 1020 hPa)
      // Midpoint at 1018 hPa sits cleanly between the 1016 and 1020 hPa contour lines.
      let darkIso = select(vec3<f32>(0.10, 0.15, 0.24), vec3<f32>(0.03, 0.06, 0.12), isMajor > 0.5);
      isoCol = mix(lightIso, darkIso, smoothstep(1017.0, 1019.0, mslpHpa));
    }
    baseCol = mix(baseCol, isoCol, lineMask * isoAlpha);
  }

  // Latitude / Longitude graticule + Equator + Tropics (+-axial tilt)
  if (showGraticule) {
    let latDeg = asin(clamp(rHat.z, -1.0, 1.0)) * 57.29578;
    let lonDeg = atan2(rHat.y, rHat.x) * 57.29578;
    let tiltDeg = gu.animParams.z * 57.29578;

    let fwLat = max(0.08, fwidth(latDeg));
    let fwLon = max(0.08, fwidth(lonDeg));

    // Equator (gold-tinted crisp line)
    let eqLine = 1.0 - smoothstep(fwLat * 0.6, fwLat * 1.6, abs(latDeg));
    baseCol = mix(baseCol, vec3<f32>(1.0, 0.82, 0.35), eqLine * 0.55);

    // Tropics (+-axialTiltDeg, dashed amber)
    let dash = step(0.45, fract(lonDeg / 10.0));
    let tropLine = (1.0 - smoothstep(fwLat * 0.5, fwLat * 1.4, abs(abs(latDeg) - tiltDeg))) * dash;
    baseCol = mix(baseCol, vec3<f32>(1.0, 0.62, 0.28), tropLine * 0.48);

    // 30 deg / 60 deg parallels & 30 deg meridians
    let latGrid = 1.0 - smoothstep(fwLat * 0.5, fwLat * 1.3, abs(fract(latDeg / 30.0 + 0.5) - 0.5) * 30.0);
    let lonGrid = 1.0 - smoothstep(fwLon * 0.5, fwLon * 1.3, abs(fract(lonDeg / 30.0 + 0.5) - 0.5) * 30.0);
    let poleFade = smoothstep(82.0, 68.0, abs(latDeg));
    let gridAlpha = max(latGrid, lonGrid * poleFade) * 0.22;
    baseCol = mix(baseCol, vec3<f32>(0.75, 0.86, 0.96), gridAlpha);
  }

  // Subsolar point golden ring marker (tracks season & 24h rotation; hidden in landmass preview)
  if (!isPreview) {
    let sunAng = acos(clamp(sunDot, -1.0, 1.0));
    let sunRing = exp(-pow((sunAng - 0.028) / 0.006, 2.0)) + 0.6 * exp(-pow(sunAng / 0.011, 2.0));
    baseCol = mix(baseCol, vec3<f32>(1.0, 0.90, 0.35), clamp(sunRing * 0.85, 0.0, 0.9));
  }

  // Clicked Weather Probe cyan target ring
  if (gu.probeDir.w > 0.5) {
    let pAng = acos(clamp(dot(rHat, normalize(gu.probeDir.xyz)), -1.0, 1.0));
    let pRing = exp(-pow((pAng - 0.026) / 0.005, 2.0)) + exp(-pow(pAng / 0.009, 2.0));
    baseCol = mix(baseCol, vec3<f32>(0.22, 0.96, 1.0), clamp(pRing * 0.95, 0.0, 0.98));
  }

  // Atmospheric Rayleigh limb Fresnel halo
  let fresnel = pow(1.0 - max(0.0, dot(rHat, viewDir)), 3.5);
  let atmoCol = vec3<f32>(0.30, 0.62, 1.0);
  let atmoDay = select(1.0, smoothstep(-0.35, 0.45, sunDot) * 0.85 + 0.15, showDayNight);
  baseCol = baseCol + atmoCol * fresnel * 0.48 * atmoDay;

  // Suppress unused variable warning for absLat if optimized out
  let _keep = absLat * 0.0;
  return vec4<f32>(baseCol + vec3<f32>(_keep), 1.0);
}

// =========================================================================
// Wind Streamline Line-List Render Shaders (read-only storage in vertex stage!)
// Renders 4 curved tangent segments (5 trail points) per wind particle.
// =========================================================================
const STREAM_SEGS: u32 = 4u;
const STREAM_PTS: u32 = 5u;

@group(1) @binding(0) var<storage, read> particleCurr: array<vec4<f32>>;
@group(1) @binding(1) var<storage, read> particleTrail: array<vec4<f32>>;

struct StreamVSOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) color: vec4<f32>,
};

@vertex
fn vsWindStream(@builtin(vertex_index) vIdx: u32) -> StreamVSOut {
  let vertsPerParticle = STREAM_SEGS * 2u;
  let pIdx = vIdx / vertsPerParticle;
  let rem = vIdx - pIdx * vertsPerParticle;
  let seg = rem / 2u;
  let isFront = (rem & 1u) == 1u;
  let ptIdx = seg + select(1u, 0u, isFront);

  let curr = particleCurr[pIdx];
  let pt = particleTrail[pIdx * STREAM_PTS + ptIdx];
  let dir = pt.xyz;
  let age = curr.w;
  let speedKt = pt.w;

  // Lift streamlines slightly above planet relief
  let worldPos = normalize(dir) * 1.012;
  let lifeFade = sin(clamp(age, 0.0, 1.0) * 3.14159265);
  let speedFade = smoothstep(0.5, 4.5, speedKt);
  let fracHead = 1.0 - f32(ptIdx) / f32(STREAM_SEGS);
  let tailFade = 0.08 + 0.92 * fracHead * fracHead;

  // Crisp luminous streamline colors (white-cyan trades -> bright gold/magenta gales & jet cores)
  let scaledKt = speedKt * gu.animParams.w;
  var col = mix(vec3<f32>(0.76, 0.94, 1.0), vec3<f32>(1.0, 0.96, 0.52), smoothstep(12.0, 26.0, scaledKt));
  col = mix(col, vec3<f32>(1.0, 0.38, 0.78), smoothstep(26.0, 42.0, scaledKt));

  var out: StreamVSOut;
  out.clipPos = gu.viewProj * vec4<f32>(worldPos, 1.0);
  out.color = vec4<f32>(col, lifeFade * speedFade * tailFade * 0.95);
  return out;
}

@fragment
fn fsWindStream(in: StreamVSOut) -> @location(0) vec4<f32> {
  if (in.color.a < 0.02) {
    discard;
  }
  return in.color;
}
`,Os=`// GPU Compute Advection for Curved Multi-Segment Spherical Wind Streamlines (WGSL)
// Reads live 10 m wind (diag2d) or any of the 12 vertical model levels (statePool slot 0, k=0..11) zero-copy.
// Computes 4 smoothly curved tangent segments (5 trail points) per particle.
// Strictly 4 storage buffers (<= 8 WebGPU limit).

const TRAIL_PTS: u32 = 5u;

struct ParticleUniforms {
  gridN: u32,
  numParticles: u32,
  windLevel: u32,  // 0 = 10 m surface (diag2d); 1..12 = simulation level k = 12 - windLevel (statePool)
  frameIndex: u32,
  dtFrame: f32,
  timeSec: f32,
  windScale: f32,
  trailScale: f32,
};

@group(0) @binding(0) var<uniform> pu: ParticleUniforms;
@group(0) @binding(1) var<storage, read> diag2d: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> statePool: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> particleCurr: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> particleTrail: array<vec4<f32>>;

// Full-avalanche PCG-RXS-M-XS-32 hash (avoids linear high-bit correlation stripes)
fn pcgHash(v: u32) -> u32 {
  let state = v * 747796405u + 2891336453u;
  let shift = (state >> 28u) + 4u;
  let word = ((state >> shift) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

fn u32ToUnitFloat(v: u32) -> f32 {
  return f32(v >> 8u) * (1.0 / 16777216.0);
}

struct BilinearCells {
  c00: u32,
  c10: u32,
  c01: u32,
  c11: u32,
  wx: f32,
  wy: f32,
};

struct FaceSample {
  face: u32,
  fi: f32,
  fj: f32,
};

fn unitDirToFace(d: vec3<f32>, nF: f32) -> FaceSample {
  let ax = abs(d.x);
  let ay = abs(d.y);
  let az = abs(d.z);
  var face: u32 = 0u;
  var uCoord: f32 = 0.0;
  var vCoord: f32 = 0.0;

  if (ax >= ay && ax >= az) {
    if (d.x >= 0.0) {
      face = 0u; uCoord = d.y / d.x; vCoord = d.z / d.x;
    } else {
      face = 2u; uCoord = d.y / d.x; vCoord = -d.z / d.x;
    }
  } else if (ay >= ax && ay >= az) {
    if (d.y >= 0.0) {
      face = 1u; uCoord = -d.x / d.y; vCoord = d.z / d.y;
    } else {
      face = 3u; uCoord = -d.x / d.y; vCoord = -d.z / d.y;
    }
  } else {
    if (d.z >= 0.0) {
      face = 4u; uCoord = d.y / d.z; vCoord = -d.x / d.z;
    } else {
      face = 5u; uCoord = -d.y / d.z; vCoord = -d.x / d.z;
    }
  }

  let fi = ((atan(uCoord) / 0.78539816) * 0.5 + 0.5) * nF;
  let fj = ((atan(vCoord) / 0.78539816) * 0.5 + 0.5) * nF;
  return FaceSample(face, fi, fj);
}

fn faceAlphaBetaToDir(face: u32, alpha: f32, beta: f32) -> vec3<f32> {
  let u = tan(alpha);
  let v = tan(beta);
  var p = vec3<f32>(1.0, u, v);
  if (face == 1u) { p = vec3<f32>(-u, 1.0, v); }
  else if (face == 2u) { p = vec3<f32>(-1.0, -u, v); }
  else if (face == 3u) { p = vec3<f32>(u, -1.0, v); }
  else if (face == 4u) { p = vec3<f32>(-v, u, 1.0); }
  else if (face == 5u) { p = vec3<f32>(v, u, -1.0); }
  return normalize(p);
}

fn resolveFaceTap(face: u32, ix: i32, jy: i32, nU: u32) -> u32 {
  let nI = i32(nU);
  if (ix >= 0 && ix < nI && jy >= 0 && jy < nI) {
    return face * nU * nU + u32(jy) * nU + u32(ix);
  }
  let nF = f32(nU);
  let alpha = (((f32(ix) + 0.5) / nF) * 2.0 - 1.0) * 0.78539816;
  let beta = (((f32(jy) + 0.5) / nF) * 2.0 - 1.0) * 0.78539816;
  let nb = unitDirToFace(faceAlphaBetaToDir(face, alpha, beta), nF);
  let ni = clamp(i32(floor(nb.fi)), 0, nI - 1);
  let nj = clamp(i32(floor(nb.fj)), 0, nI - 1);
  return nb.face * nU * nU + u32(nj) * nU + u32(ni);
}

fn lookupBilinear(d: vec3<f32>, nU: u32) -> BilinearCells {
  let nF = f32(nU);
  let fs = unitDirToFace(d, nF);
  let sx = fs.fi - 0.5;
  let sy = fs.fj - 0.5;
  let i0 = i32(floor(sx));
  let j0 = i32(floor(sy));
  let wx = clamp(sx - f32(i0), 0.0, 1.0);
  let wy = clamp(sy - f32(j0), 0.0, 1.0);
  return BilinearCells(
    resolveFaceTap(fs.face, i0, j0, nU),
    resolveFaceTap(fs.face, i0 + 1, j0, nU),
    resolveFaceTap(fs.face, i0, j0 + 1, nU),
    resolveFaceTap(fs.face, i0 + 1, j0 + 1, nU),
    wx,
    wy,
  );
}

fn sampleWindTangent(pos: vec3<f32>) -> vec3<f32> {
  let bc = lookupBilinear(pos, pu.gridN);
  var w: vec3<f32>;
  if (pu.windLevel > 0u) {
    let k = min(11u, 12u - pu.windLevel);
    let v00 = statePool[(bc.c00 * 12u + k) * 2u].xyz;
    let v10 = statePool[(bc.c10 * 12u + k) * 2u].xyz;
    let v01 = statePool[(bc.c01 * 12u + k) * 2u].xyz;
    let v11 = statePool[(bc.c11 * 12u + k) * 2u].xyz;
    w = mix(mix(v00, v10, bc.wx), mix(v01, v11, bc.wx), bc.wy);
  } else {
    let v00 = diag2d[bc.c00 * 4u].xyz;
    let v10 = diag2d[bc.c10 * 4u].xyz;
    let v01 = diag2d[bc.c01 * 4u].xyz;
    let v11 = diag2d[bc.c11 * 4u].xyz;
    w = mix(mix(v00, v10, bc.wx), mix(v01, v11, bc.wx), bc.wy);
  }
  return w - dot(w, pos) * pos;
}

@compute @workgroup_size(64)
fn stepWindParticles(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  if (idx >= pu.numParticles) {
    return;
  }

  let dtFrame = min(0.05, pu.dtFrame);
  let baseT = idx * TRAIL_PTS;
  var p = particleCurr[idx];
  var pos = p.xyz;
  var age = p.w + dtFrame * 0.34;

  if (age >= 1.0 || length(pos) < 0.5) {
    let h0 = pcgHash(idx ^ pcgHash(pu.frameIndex * 747796405u + 1u));
    let h1 = pcgHash(h0);
    let h2 = pcgHash(h1);
    let h3 = pcgHash(h2);
    let z = u32ToUnitFloat(h1) * 2.0 - 1.0;
    let phi = u32ToUnitFloat(h2) * 6.2831853;
    let r = sqrt(max(0.0, 1.0 - z * z));
    pos = vec3<f32>(r * cos(phi), r * sin(phi), z);
    age = u32ToUnitFloat(h3) * 0.20;
    particleCurr[idx] = vec4<f32>(pos, age);
    for (var s: u32 = 0u; s < TRAIL_PTS; s = s + 1u) {
      particleTrail[baseT + s] = vec4<f32>(pos, 0.0);
    }
    return;
  }
  pos = normalize(pos);

  var wCur = sampleWindTangent(pos);
  let nextPos = normalize(pos + wCur * (dtFrame * pu.windScale));
  let ageGrow = smoothstep(0.0, 0.14, age);
  let subTrail = pu.trailScale * 0.25 * ageGrow;

  var cur = nextPos;
  particleTrail[baseT] = vec4<f32>(cur, length(wCur) * 1.943844);
  for (var s: u32 = 1u; s < TRAIL_PTS; s = s + 1u) {
    cur = normalize(cur - wCur * subTrail);
    if (s < TRAIL_PTS - 1u) {
      wCur = sampleWindTangent(cur);
    }
    particleTrail[baseT + s] = vec4<f32>(cur, length(wCur) * 1.943844);
  }

  particleCurr[idx] = vec4<f32>(nextPos, age);
}
`,Ze=[{level:0,modelK:null,label:"10 m Surface",shortLabel:"10 m",maxKt:52,advectScale:.0045,trailBase:.0023},{level:1,modelK:11,label:"L11 · ~995 hPa (PBL)",shortLabel:"995 hPa",maxKt:52,advectScale:.0045,trailBase:.0023},{level:2,modelK:10,label:"L10 · ~955 hPa (0.5 km)",shortLabel:"955 hPa",maxKt:55,advectScale:.0042,trailBase:.0021},{level:3,modelK:9,label:"L9 · ~901 hPa (1.0 km)",shortLabel:"901 hPa",maxKt:58,advectScale:.0039,trailBase:.002},{level:4,modelK:8,label:"L8 · ~832 hPa (Trade Inv)",shortLabel:"832 hPa",maxKt:62,advectScale:.0036,trailBase:.0018},{level:5,modelK:7,label:"L7 · ~748 hPa (2.5 km)",shortLabel:"748 hPa",maxKt:66,advectScale:.0033,trailBase:.0016},{level:6,modelK:6,label:"L6 · ~648 hPa (3.6 km)",shortLabel:"648 hPa",maxKt:72,advectScale:.0029,trailBase:.0014},{level:7,modelK:5,label:"L5 · ~533 hPa (500 Jet)",shortLabel:"533 hPa",maxKt:78,advectScale:.0024,trailBase:.0012},{level:8,modelK:4,label:"L4 · ~414 hPa (7.0 km)",shortLabel:"414 hPa",maxKt:86,advectScale:.002,trailBase:.001},{level:9,modelK:3,label:"L3 · ~299 hPa (Upper Jet)",shortLabel:"299 hPa",maxKt:94,advectScale:.0017,trailBase:9e-4},{level:10,modelK:2,label:"L2 · ~196 hPa (Outflow)",shortLabel:"196 hPa",maxKt:96,advectScale:.0017,trailBase:9e-4},{level:11,modelK:1,label:"L1 · ~110 hPa (Tropopause)",shortLabel:"110 hPa",maxKt:88,advectScale:.002,trailBase:.001},{level:12,modelK:0,label:"L0 · ~45 hPa (Stratosphere)",shortLabel:"45 hPa",maxKt:80,advectScale:.0023,trailBase:.0011}],Jn=2e4,pn=16e4,Hs=9e4,Ns=1.8,ts=4,Un=ts+1,Ws=56;async function us(v,t,n){const e=v.createShaderModule({code:t,label:n}),a=(await e.getCompilationInfo()).messages.filter(o=>o.type==="error");if(a.length>0)throw new Error(`WGSL error in ${n}:
`+a.map(o=>`${n}:${o.lineNum}:${o.linePos} ${o.message}`).join(`
`));return e}function $s(v){const t=(v+1)*(v+1),n=new Float32Array(6*t*3),e=new Uint32Array(6*v*v*6);let s=0,a=0;for(let o=0;o<6;o++){const i=o*t;for(let r=0;r<=v;r++){const h=(r/v*2-1)*(Math.PI*.25);for(let c=0;c<=v;c++){const p=(c/v*2-1)*(Math.PI*.25),[x,d,g]=es(o,p,h);n[s++]=x,n[s++]=d,n[s++]=g}}for(let r=0;r<v;r++)for(let h=0;h<v;h++){const c=i+r*(v+1)+h,p=c+1,x=c+(v+1),d=x+1;e[a++]=c,e[a++]=p,e[a++]=d,e[a++]=c,e[a++]=d,e[a++]=x}}return{vertices:n,indices:e}}class Ks{constructor(t){f(this,"yaw",.55);f(this,"pitch",.34);f(this,"distance",3.05);f(this,"dragging",!1);f(this,"movedPx",0);f(this,"lastX",0);f(this,"lastY",0);f(this,"onPickCallback",null);f(this,"onDown",t=>{this.dragging=!0,this.movedPx=0,this.lastX=t.clientX,this.lastY=t.clientY,this.canvas.setPointerCapture(t.pointerId)});f(this,"onMove",t=>{if(!this.dragging)return;const n=t.clientX-this.lastX,e=t.clientY-this.lastY;this.movedPx+=Math.hypot(n,e),this.lastX=t.clientX,this.lastY=t.clientY;const s=.0055*Math.max(.35,(this.distance-.9)/2.2);this.yaw-=n*s,this.pitch=Math.max(-1.52,Math.min(1.52,this.pitch+e*s))});f(this,"onUp",t=>{this.dragging&&(this.dragging=!1,this.movedPx<5&&this.onPickCallback&&this.onPickCallback(t.clientX,t.clientY))});f(this,"onWheel",t=>{t.preventDefault();const n=Math.exp(t.deltaY*.0011);this.distance=Math.max(1.32,Math.min(6.2,this.distance*n))});this.canvas=t,t.addEventListener("pointerdown",this.onDown),window.addEventListener("pointermove",this.onMove),window.addEventListener("pointerup",this.onUp),t.addEventListener("wheel",this.onWheel,{passive:!1}),t.addEventListener("contextmenu",n=>n.preventDefault())}setOnPick(t){this.onPickCallback=t}getEye(){const t=Math.cos(this.pitch);return An(this.distance*t*Math.cos(this.yaw),this.distance*t*Math.sin(this.yaw),this.distance*Math.sin(this.pitch))}getViewProj(t){const n=this.getEye(),e=Ls(n,An(0,0,0),An(0,0,1)),s=Es(42*Math.PI/180,t,.05,50);return{viewProj:Ds(s,e),eye:n,view:e,proj:s}}pickUnitSphere(t,n){const e=this.canvas.getBoundingClientRect();if(e.width<=0||e.height<=0)return null;const s=(t-e.left)/e.width*2-1,a=1-(n-e.top)/e.height*2,o=e.width/e.height,i=this.getEye(),r=1/Math.hypot(i.x,i.y,i.z),h=An(-i.x*r,-i.y*r,-i.z*r);let c=h.y,p=-h.x,x=0;const d=Math.hypot(c,p,x)||1;c/=d,p/=d,x/=d;const g=p*h.z-x*h.y,y=x*h.x-c*h.z,l=c*h.y-p*h.x,m=Math.tan(42*Math.PI/360);let C=h.x+s*o*m*c+a*m*g,P=h.y+s*o*m*p+a*m*y,b=h.z+s*o*m*x+a*m*l;const w=Math.hypot(C,P,b);C/=w,P/=w,b/=w;const S=i.x*C+i.y*P+i.z*b,M=i.x*i.x+i.y*i.y+i.z*i.z-1,q=S*S-M;if(q<0)return null;const N=-S-Math.sqrt(q);if(N<=0)return null;const O=i.x+N*C,L=i.y+N*P,T=i.z+N*b,k=Math.hypot(O,L,T)||1;return An(O/k,L/k,T/k)}}class ss{constructor(t,n,e,s,a,o,i){f(this,"device");f(this,"context");f(this,"format");f(this,"camera");f(this,"hasTimestampQuery");f(this,"adapterDesc");f(this,"globeUniformBuf");f(this,"particleUniformBuf");f(this,"sphereVertBuf");f(this,"sphereIdxBuf");f(this,"sphereIdxCount");f(this,"particleCurrBuf");f(this,"particleTrailBuf");f(this,"visualElevBuf",null);f(this,"visualElevCells",0);f(this,"previewCellGeomBuf",null);f(this,"previewSurfBuf",null);f(this,"previewDiagBuf",null);f(this,"previewCells",0);f(this,"isPreviewMode",!0);f(this,"planetPipeline");f(this,"streamPipeline");f(this,"particleComputePipeline");f(this,"renderBgl0");f(this,"renderBgl1");f(this,"particleCompBgl");f(this,"renderBg0",null);f(this,"renderBg1",null);f(this,"particleCompBg",null);f(this,"boundGridN",64);f(this,"msaaTexture",null);f(this,"depthTexture",null);f(this,"texW",0);f(this,"texH",0);f(this,"animTimeSec",0);f(this,"frameCounter",0);this.device=n,this.context=e,this.format=s,this.camera=new Ks(t),this.hasTimestampQuery=n.features.has("timestamp-query"),this.adapterDesc=i,this.globeUniformBuf=n.createBuffer({label:"globe-uniforms",size:160,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.particleUniformBuf=n.createBuffer({label:"particle-uniforms",size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});const r=$s(Ws);this.sphereIdxCount=r.indices.length,this.sphereVertBuf=n.createBuffer({label:"sphere-verts",size:r.vertices.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),n.queue.writeBuffer(this.sphereVertBuf,0,r.vertices.buffer),this.sphereIdxBuf=n.createBuffer({label:"sphere-indices",size:r.indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}),n.queue.writeBuffer(this.sphereIdxBuf,0,r.indices.buffer),this.particleCurrBuf=n.createBuffer({label:"wind-particles-curr",size:pn*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.particleTrailBuf=n.createBuffer({label:"wind-particles-trail",size:pn*Un*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.resetParticles(),this.renderBgl0=n.createBindGroupLayout({label:"globe-render-bgl0",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:5,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]}),this.renderBgl1=n.createBindGroupLayout({label:"globe-stream-bgl1",entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),this.particleCompBgl=n.createBindGroupLayout({label:"globe-particle-comp-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.planetPipeline=n.createRenderPipeline({label:"globe-planet-pipeline",layout:n.createPipelineLayout({bindGroupLayouts:[this.renderBgl0]}),vertex:{module:a,entryPoint:"vsPlanet",buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]}]},fragment:{module:a,entryPoint:"fsPlanet",targets:[{format:s}]},primitive:{topology:"triangle-list",cullMode:"back"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:4}}),this.streamPipeline=n.createRenderPipeline({label:"globe-stream-pipeline",layout:n.createPipelineLayout({bindGroupLayouts:[this.renderBgl0,this.renderBgl1]}),vertex:{module:a,entryPoint:"vsWindStream"},fragment:{module:a,entryPoint:"fsWindStream",targets:[{format:s,blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"line-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less"},multisample:{count:4}}),this.particleComputePipeline=n.createComputePipeline({label:"globe-particle-compute",layout:n.createPipelineLayout({bindGroupLayouts:[this.particleCompBgl]}),compute:{module:o,entryPoint:"stepWindParticles"}})}static async create(t){if(!navigator.gpu)throw new Error("WebGPU is not available in this browser.");const n=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!n)throw new Error("Failed to acquire a WebGPU adapter.");const e=[];n.features.has("timestamp-query")&&e.push("timestamp-query");const s=await n.requestDevice({requiredFeatures:e});s.addEventListener("uncapturederror",x=>{var d;console.error("WebGPU uncaptured error:",((d=x.error)==null?void 0:d.message)??x)});const a=n.info,o=[a==null?void 0:a.vendor,a==null?void 0:a.architecture,a==null?void 0:a.description].filter(Boolean),i=o.length>0?o.join(" / "):"WebGPU Adapter",r=t.getContext("webgpu");if(!r)throw new Error("Failed to acquire WebGPU canvas context.");const h=navigator.gpu.getPreferredCanvasFormat();r.configure({device:s,format:h,alphaMode:"opaque"});const[c,p]=await Promise.all([us(s,_s,"globeShaders.wgsl"),us(s,Os,"globeParticles.wgsl")]);return new ss(t,s,r,h,c,p,i)}resetParticles(){const t=new Float32Array(pn*4),n=new Float32Array(pn*Un*4);for(let e=0;e<pn;e++){const s=Math.random()*2-1,a=Math.random()*Math.PI*2,o=Math.sqrt(Math.max(0,1-s*s)),i=o*Math.cos(a),r=o*Math.sin(a);t[e*4+0]=i,t[e*4+1]=r,t[e*4+2]=s,t[e*4+3]=Math.random();const h=e*Un*4;for(let c=0;c<Un;c++)n[h+c*4+0]=i,n[h+c*4+1]=r,n[h+c*4+2]=s,n[h+c*4+3]=0}this.device.queue.writeBuffer(this.particleCurrBuf,0,t.buffer),this.device.queue.writeBuffer(this.particleTrailBuf,0,n.buffer)}uploadVisualElev(t){var e;let n=!1;return(!this.visualElevBuf||this.visualElevCells!==t.length)&&((e=this.visualElevBuf)==null||e.destroy(),this.visualElevCells=t.length,this.visualElevBuf=this.device.createBuffer({label:"globe-visualElev",size:t.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),n=!0),this.device.queue.writeBuffer(this.visualElevBuf,0,t.buffer,t.byteOffset,t.byteLength),n}bindPreview(t,n){var r,h,c;const e=t.numCells,s=this.isPreviewMode;this.isPreviewMode=!0,this.boundGridN=t.N,this.particleCompBg=null,this.renderBg1=null;const a=this.uploadVisualElev(n.visualElevM);let o=!1;(!this.previewCellGeomBuf||this.previewCells!==e)&&((r=this.previewCellGeomBuf)==null||r.destroy(),(h=this.previewSurfBuf)==null||h.destroy(),(c=this.previewDiagBuf)==null||c.destroy(),this.previewCells=e,this.previewCellGeomBuf=this.device.createBuffer({label:"globe-preview-cellGeom",size:t.cellGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.previewSurfBuf=this.device.createBuffer({label:"globe-preview-surf",size:e*gt*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.previewDiagBuf=this.device.createBuffer({label:"globe-preview-diag",size:e*Ce*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.previewDiagBuf,0,new Float32Array(e*Ce).buffer),o=!0),this.device.queue.writeBuffer(this.previewCellGeomBuf,0,t.cellGeom.buffer,t.cellGeom.byteOffset,t.cellGeom.byteLength);const i=new Float32Array(e*gt);for(let p=0;p<e;p++){const x=t.latRad[p],d=Math.abs(x),g=Math.cos(x),y=Math.max(0,n.visualElevM[p]),l=254+48.5*Math.pow(Math.max(0,g),1.45),m=Math.max(232,l-.0062*y),C=1-.62*Math.exp(-Math.pow((d-.44)/.22,2)),P=p*gt;i[P+0]=Zn,i[P+1]=m,i[P+2]=n.landFrac[p]>=.5?92*C:150,i[P+3]=0}this.device.queue.writeBuffer(this.previewSurfBuf,0,i.buffer),(!this.renderBg0||!s||o||a)&&(this.renderBg0=this.device.createBindGroup({label:"globe-preview-bg0",layout:this.renderBgl0,entries:[{binding:0,resource:{buffer:this.globeUniformBuf}},{binding:1,resource:{buffer:this.previewCellGeomBuf}},{binding:2,resource:{buffer:this.visualElevBuf}},{binding:3,resource:{buffer:this.previewSurfBuf}},{binding:4,resource:{buffer:this.previewDiagBuf}},{binding:5,resource:{buffer:this.previewDiagBuf}}]}))}bindSolver(t,n){this.isPreviewMode=!1,this.boundGridN=t.grid.N,this.uploadVisualElev(n),this.resetParticles(),this.renderBg0=this.device.createBindGroup({label:"globe-render-bg0",layout:this.renderBgl0,entries:[{binding:0,resource:{buffer:this.globeUniformBuf}},{binding:1,resource:{buffer:t.cellGeomBuffer}},{binding:2,resource:{buffer:this.visualElevBuf}},{binding:3,resource:{buffer:t.surfPoolBuffer}},{binding:4,resource:{buffer:t.diag2dBuffer}},{binding:5,resource:{buffer:t.statePoolBuffer}}]}),this.renderBg1=this.device.createBindGroup({label:"globe-render-bg1",layout:this.renderBgl1,entries:[{binding:0,resource:{buffer:this.particleCurrBuf}},{binding:1,resource:{buffer:this.particleTrailBuf}}]}),this.particleCompBg=this.device.createBindGroup({label:"globe-particle-comp-bg",layout:this.particleCompBgl,entries:[{binding:0,resource:{buffer:this.particleUniformBuf}},{binding:1,resource:{buffer:t.diag2dBuffer}},{binding:2,resource:{buffer:t.statePoolBuffer}},{binding:3,resource:{buffer:this.particleCurrBuf}},{binding:4,resource:{buffer:this.particleTrailBuf}}]})}ensureTargets(t,n){var e,s;t===this.texW&&n===this.texH&&this.msaaTexture&&this.depthTexture||((e=this.msaaTexture)==null||e.destroy(),(s=this.depthTexture)==null||s.destroy(),this.texW=t,this.texH=n,this.msaaTexture=this.device.createTexture({label:"globe-msaa",size:[t,n],sampleCount:4,format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),this.depthTexture=this.device.createTexture({label:"globe-depth",size:[t,n],sampleCount:4,format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT}))}render(t,n,e,s,a,o){if(!this.renderBg0)return;const i=Math.min(2,window.devicePixelRatio||1),r=Math.max(1,Math.floor(t.clientWidth*i)),h=Math.max(1,Math.floor(t.clientHeight*i));(t.width!==r||t.height!==h)&&(t.width=r,t.height=h),this.ensureTargets(r,h),this.animTimeSec+=Math.min(.05,n),this.frameCounter=this.frameCounter+1>>>0;const c=r/h,{viewProj:p,eye:x}=this.camera.getViewProj(c),d=this.isPreviewMode,g=d?0:e.vizMode,y=!d&&g===1?Math.max(0,Math.min(Ze.length-1,Math.round(e.windLevel))):0,l=Ze[y],m=52/l.maxKt,C=Math.max(Jn,Math.min(pn,Math.round(e.streamlineCount))),P=Math.max(.4,Math.min(4.5,e.streamlineLength)),b=!d&&e.showStreamlines&&this.renderBg1!==null&&this.particleCompBg!==null;let w=0;d?(e.showGraticule&&(w|=8),w|=64):(e.showClouds&&(w|=1),e.showIsobars&&(w|=2),e.showDayNight&&(w|=4),e.showGraticule&&(w|=8),e.showPrecip&&(w|=16));const S=new ArrayBuffer(160),M=new Float32Array(S),q=new Uint32Array(S);if(M.set(p,0),M[16]=x.x,M[17]=x.y,M[18]=x.z,M[19]=1,M[20]=s.sunX,M[21]=s.sunY,M[22]=s.sunZ,M[23]=s.declRad,M[24]=o?o.x:0,M[25]=o?o.y:0,M[26]=o?o.z:1,M[27]=o?1:0,q[28]=this.boundGridN,q[29]=g,q[30]=w,q[31]=y,M[32]=n,M[33]=this.animTimeSec,M[34]=a,M[35]=m,this.device.queue.writeBuffer(this.globeUniformBuf,0,S),b){const T=new ArrayBuffer(32),k=new Uint32Array(T),I=new Float32Array(T);k[0]=this.boundGridN,k[1]=C,k[2]=y,k[3]=this.frameCounter,I[4]=n,I[5]=this.animTimeSec,I[6]=l.advectScale,I[7]=l.trailBase*P,this.device.queue.writeBuffer(this.particleUniformBuf,0,T)}const N=this.device.createCommandEncoder({label:"globe-frame"});if(b){const T=N.beginComputePass({label:"streamline-advect"});T.setPipeline(this.particleComputePipeline),T.setBindGroup(0,this.particleCompBg),T.dispatchWorkgroups(Math.ceil(C/64)),T.end()}const O=this.context.getCurrentTexture().createView(),L=N.beginRenderPass({label:"globe-render-pass",colorAttachments:[{view:this.msaaTexture.createView(),resolveTarget:O,clearValue:{r:.015,g:.025,b:.055,a:1},loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:this.depthTexture.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}});L.setPipeline(this.planetPipeline),L.setBindGroup(0,this.renderBg0),L.setVertexBuffer(0,this.sphereVertBuf),L.setIndexBuffer(this.sphereIdxBuf,"uint32"),L.drawIndexed(this.sphereIdxCount),b&&(L.setPipeline(this.streamPipeline),L.setBindGroup(0,this.renderBg0),L.setBindGroup(1,this.renderBg1),L.draw(C*ts*2)),L.end(),this.device.queue.submit([N.finish()])}async profileFrame(t,n,e,s,a,o=4){const i=Math.min(2,window.devicePixelRatio||1),r=Math.max(1,Math.floor(t.clientWidth*i)),h=Math.max(1,Math.floor(t.clientHeight*i));this.ensureTargets(r,h);const c=this.isPreviewMode,p=c?0:n.vizMode,x=!c&&p===1?Math.max(0,Math.min(Ze.length-1,Math.round(n.windLevel))):0,d=Ze[x],g=52/d.maxKt,y=Math.max(Jn,Math.min(pn,Math.round(n.streamlineCount))),l=Math.max(.4,Math.min(4.5,n.streamlineLength)),m=!c&&n.showStreamlines&&this.renderBg1!==null&&this.particleCompBg!==null;if(!this.renderBg0)return{usedTimestampQuery:this.hasTimestampQuery,particlesGpuMs:0,renderPassGpuMs:0,totalWallMs:0,canvasW:r,canvasH:h,streamlineCount:m?y:0};const C=r/h,{viewProj:P,eye:b}=this.camera.getViewProj(C);let w=0;c?(n.showGraticule&&(w|=8),w|=64):(n.showClouds&&(w|=1),n.showIsobars&&(w|=2),n.showDayNight&&(w|=4),n.showGraticule&&(w|=8),n.showPrecip&&(w|=16));const S=new ArrayBuffer(160),M=new Float32Array(S),q=new Uint32Array(S);if(M.set(P,0),M[16]=b.x,M[17]=b.y,M[18]=b.z,M[19]=1,M[20]=e.sunX,M[21]=e.sunY,M[22]=e.sunZ,M[23]=e.declRad,M[24]=a?a.x:0,M[25]=a?a.y:0,M[26]=a?a.z:1,M[27]=a?1:0,q[28]=this.boundGridN,q[29]=p,q[30]=w,q[31]=x,M[32]=.016,M[33]=this.animTimeSec,M[34]=s,M[35]=g,this.device.queue.writeBuffer(this.globeUniformBuf,0,S),m){const $=new ArrayBuffer(32),V=new Uint32Array($),it=new Float32Array($);V[0]=this.boundGridN,V[1]=y,V[2]=x,V[3]=this.frameCounter,it[4]=.016,it[5]=this.animTimeSec,it[6]=d.advectScale,it[7]=d.trailBase*l,this.device.queue.writeBuffer(this.particleUniformBuf,0,$)}const N=this.device.createTexture({label:"globe-profile-resolve",size:[r,h],format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),O=N.createView(),L=Math.max(1,o),T=L*4;let k=null,I=null,G=null;try{this.hasTimestampQuery&&(k=this.device.createQuerySet({label:"globe-profile-ts",type:"timestamp",count:T}),I=this.device.createBuffer({label:"globe-profile-ts-resolve",size:T*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),G=this.device.createBuffer({label:"globe-profile-ts-read",size:T*8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})),await this.device.queue.onSubmittedWorkDone();const $=performance.now(),V=this.device.createCommandEncoder({label:"globe-profile-frames"});for(let F=0;F<L;F++){const E=F*4;if(m){const D={label:"profile-streamline-advect"};k&&(D.timestampWrites={querySet:k,beginningOfPassWriteIndex:E,endOfPassWriteIndex:E+1});const z=V.beginComputePass(D);z.setPipeline(this.particleComputePipeline),z.setBindGroup(0,this.particleCompBg),z.dispatchWorkgroups(Math.ceil(y/64)),z.end()}const tt={label:"profile-globe-render-pass",colorAttachments:[{view:this.msaaTexture.createView(),resolveTarget:O,clearValue:{r:.015,g:.025,b:.055,a:1},loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:this.depthTexture.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}};k&&(tt.timestampWrites={querySet:k,beginningOfPassWriteIndex:E+2,endOfPassWriteIndex:E+3});const st=V.beginRenderPass(tt);st.setPipeline(this.planetPipeline),st.setBindGroup(0,this.renderBg0),st.setVertexBuffer(0,this.sphereVertBuf),st.setIndexBuffer(this.sphereIdxBuf,"uint32"),st.drawIndexed(this.sphereIdxCount),m&&(st.setPipeline(this.streamPipeline),st.setBindGroup(0,this.renderBg0),st.setBindGroup(1,this.renderBg1),st.draw(y*ts*2)),st.end()}k&&I&&G&&(V.resolveQuerySet(k,0,T,I,0),V.copyBufferToBuffer(I,0,G,0,T*8)),this.device.queue.submit([V.finish()]),await this.device.queue.onSubmittedWorkDone();const it=(performance.now()-$)/L;let Y=0,H=it;if(G){await G.mapAsync(GPUMapMode.READ);const F=new BigUint64Array(G.getMappedRange().slice(0));G.unmap();let E=0,tt=0;for(let st=0;st<L;st++){const D=st*4;m&&F[D+1]>=F[D]&&(E+=Number(F[D+1]-F[D])),F[D+3]>=F[D+2]&&(tt+=Number(F[D+3]-F[D+2]))}Y=E/(L*1e6),H=tt/(L*1e6)}return{usedTimestampQuery:this.hasTimestampQuery,particlesGpuMs:Y,renderPassGpuMs:H,totalWallMs:it,canvasW:r,canvasH:h,streamlineCount:m?y:0}}finally{N.destroy(),k==null||k.destroy(),I==null||I.destroy(),G==null||G.destroy()}}}const Ys=`// WindSim Global NWP Dynamical Core (WGSL Compute)
// 12-Level Hybrid Sigma-P Hydrostatic Primitive Equations on Equiangular Cubed Sphere
// Strictly 6 storage buffers (<= 8 WebGPU limit), zero WGSL reserved keywords.

const NUM_LEVELS: u32 = 12u;
const K_SFC: u32 = 11u;
const K_SHEAR_TOP: u32 = 3u;
const K_500: u32 = 5u;
const K_700: u32 = 6u;
const R_DRY: f32 = 287.05;
const CP_DRY: f32 = 1004.5;
const KAPPA: f32 = 0.28576406;
const GRAVITY: f32 = 9.80665;
const P_REF: f32 = 100000.0;
const T_REF: f32 = 288.0;

struct DynUniforms {
  numCells: u32,
  baseSlot: u32,
  inSlot: u32,
  outSlot: u32,
  stage: u32,
  pad0: u32,
  pad1: u32,
  pad2: u32,
  dt: f32,
  omegaRot: f32,
  radiusM: f32,
  nu4: f32,
  sunX: f32,
  sunY: f32,
  sunZ: f32,
  solarConst: f32,
};

@group(0) @binding(0) var<uniform> u: DynUniforms;
// cellGeom: 8 vec4 per cell
@group(0) @binding(1) var<storage, read> cellGeom: array<vec4<f32>>;
// edgeGeom: 16 vec4 per cell (4 edges x 4 vec4)
@group(0) @binding(2) var<storage, read> edgeGeom: array<vec4<f32>>;
// statePool: 4 slots x (numCells * 12 * 2) vec4
@group(0) @binding(3) var<storage, read_write> statePool: array<vec4<f32>>;
// surfPool: 4 slots x numCells vec4
@group(0) @binding(4) var<storage, read_write> surfPool: array<vec4<f32>>;
// gradBuf: numCells * 12 * 6 vec4
@group(0) @binding(5) var<storage, read_write> gradBuf: array<vec4<f32>>;
// diag2d: numCells * 4 vec4
@group(0) @binding(6) var<storage, read_write> diag2d: array<vec4<f32>>;

fn hybridA(k: u32) -> f32 {
  switch (k) {
    case 0u: { return 0.020; }
    case 1u: { return 0.075; }
    case 2u: { return 0.145; }
    case 3u: { return 0.215; }
    case 4u: { return 0.260; }
    case 5u: { return 0.265; }
    case 6u: { return 0.235; }
    case 7u: { return 0.180; }
    case 8u: { return 0.125; }
    case 9u: { return 0.075; }
    case 10u: { return 0.035; }
    case 11u: { return 0.010; }
    default: { return 0.000; }
  }
}

fn hybridB(k: u32) -> f32 {
  switch (k) {
    case 0u: { return 0.000; }
    case 1u: { return 0.000; }
    case 2u: { return 0.005; }
    case 3u: { return 0.030; }
    case 4u: { return 0.095; }
    case 5u: { return 0.205; }
    case 6u: { return 0.355; }
    case 7u: { return 0.515; }
    case 8u: { return 0.660; }
    case 9u: { return 0.785; }
    case 10u: { return 0.885; }
    case 11u: { return 0.955; }
    default: { return 1.000; }
  }
}

// Returns vec4(pTop, pBot, dp, pMid) and alpha in separate helper
fn levelPressures(ps: f32, k: u32) -> vec4<f32> {
  let pTop = hybridA(k) * P_REF + hybridB(k) * ps;
  let pBot = hybridA(k + 1u) * P_REF + hybridB(k + 1u) * ps;
  let dp = max(10.0, pBot - pTop);
  let lnRatio = log(pBot / max(1.0, pTop));
  let alpha = clamp(1.0 - (pTop / dp) * lnRatio, 1e-4, 0.99);
  let pMid = pBot * exp(-alpha);
  return vec4<f32>(pTop, pBot, dp, pMid);
}

fn levelAlpha(pTop: f32, pBot: f32, dp: f32) -> f32 {
  let lnRatio = log(pBot / max(1.0, pTop));
  return clamp(1.0 - (pTop / dp) * lnRatio, 1e-4, 0.99);
}

fn parallelTransport(v: vec3<f32>, rFrom: vec3<f32>, rTo: vec3<f32>) -> vec3<f32> {
  let denom = 1.0 + dot(rFrom, rTo);
  if (denom > 1e-12) {
    let fac = dot(v, rTo) / denom;
    return v - fac * (rFrom + rTo);
  }
  return v;
}

fn venkatLimiter(dMax: f32, dMin: f32, dFace: f32, epsSq: f32) -> f32 {
  if (dFace > 1e-12) {
    let a = max(0.0, dMax);
    let b = dFace;
    let num = a * a + 2.0 * a * b + epsSq;
    let den = a * a + 2.0 * b * b + a * b + epsSq;
    return clamp(num / den, 0.0, 1.0);
  }
  if (dFace < -1e-12) {
    let a = max(0.0, -dMin);
    let b = -dFace;
    let num = a * a + 2.0 * a * b + epsSq;
    let den = a * a + 2.0 * b * b + a * b + epsSq;
    return clamp(num / den, 0.0, 1.0);
  }
  return 1.0;
}

fn barthLimiter(dMax: f32, dMin: f32, dFace: f32) -> f32 {
  if (dFace > 1e-12) {
    return clamp(dMax / dFace, 0.0, 1.0);
  }
  if (dFace < -1e-12) {
    return clamp(dMin / dFace, 0.0, 1.0);
  }
  return 1.0;
}

fn state3dOffset(slot: u32, c: u32, k: u32) -> u32 {
  return (slot * u.numCells * NUM_LEVELS + c * NUM_LEVELS + k) * 2u;
}

fn surfOffset(slot: u32, c: u32) -> u32 {
  return slot * u.numCells + c;
}

// =========================================================================
// Pass A1: Simmons-Burridge hydrostatic integration with reference split
// =========================================================================
@compute @workgroup_size(64)
fn computeHydrostatic(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }
  let ps = surfPool[surfOffset(u.inSlot, c)].x;
  let elev = cellGeom[c * 8u + 3u].x;
  var phiBot = GRAVITY * elev + R_DRY * T_REF * log(ps / P_REF);

  for (var ki: i32 = 11; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    let sIdx = state3dOffset(u.inSlot, c, k);
    let vTh = statePool[sIdx];
    var qD = statePool[sIdx + 1u];

    let lp = levelPressures(ps, k);
    let pTop = lp.x;
    let pBot = lp.y;
    let dp = lp.z;
    let pMid = lp.w;
    let alpha = levelAlpha(pTop, pBot, dp);

    let tAir = vTh.w * pow(max(1e-6, pMid / P_REF), KAPPA);
    let tvPrime = tAir * (1.0 + 0.608 * max(0.0, qD.x)) - T_REF;
    let phiFull = phiBot + alpha * R_DRY * tvPrime;

    qD.y = phiFull;
    statePool[sIdx + 1u] = qD;
    phiBot = phiBot + R_DRY * tvPrime * log(pBot / max(1.0, pTop));
  }
}

// =========================================================================
// Pass A2: Exact 2nd-order WLS tangent gradients, PGF, and TVD limiters
// =========================================================================
@compute @workgroup_size(64)
fn computeGradients(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx3d = gid.x;
  let total3d = u.numCells * NUM_LEVELS;
  if (idx3d >= total3d) {
    return;
  }
  let c = idx3d / NUM_LEVELS;
  let k = idx3d % NUM_LEVELS;

  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let psC = surfPool[surfOffset(u.inSlot, c)].x;

  let sIdx = state3dOffset(u.inSlot, c, k);
  let vThC = statePool[sIdx];
  let qDC = statePool[sIdx + 1u];
  let vC = vThC.xyz;
  let thC = vThC.w;
  let qC = qDC.x;
  let phiC = qDC.y;

  let lpC = levelPressures(psC, k);
  let dpC = lpC.z;
  let pMidC = lpC.w;
  let lnPC = log(pMidC);
  let tC = thC * pow(max(1e-6, pMidC / P_REF), KAPPA);
  let tvPrime = tC * (1.0 + 0.608 * max(0.0, qC)) - T_REF;

  var gPhi = vec3<f32>(0.0);
  var gLnP = vec3<f32>(0.0);
  var gTh = vec3<f32>(0.0);
  var gQ = vec3<f32>(0.0);
  var gVx = vec3<f32>(0.0);
  var gVy = vec3<f32>(0.0);
  var gVz = vec3<f32>(0.0);

  var thMax: f32 = 0.0;
  var thMin: f32 = 0.0;
  var qMax: f32 = 0.0;
  var qMin: f32 = 0.0;
  var vxMax: f32 = 0.0;
  var vxMin: f32 = 0.0;
  var vyMax: f32 = 0.0;
  var vyMin: f32 = 0.0;
  var vzMax: f32 = 0.0;
  var vzMin: f32 = 0.0;

  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let nb = u32(edgeGeom[eBase + 2u].w + 0.5);
    let wVec = cellGeom[cBase + 4u + d].xyz;

    let nbSIdx = state3dOffset(u.inSlot, nb, k);
    let nbVTh = statePool[nbSIdx];
    let nbQD = statePool[nbSIdx + 1u];
    let rN = cellGeom[nb * 8u].xyz;
    let psN = surfPool[surfOffset(u.inSlot, nb)].x;
    let pMidN = levelPressures(psN, k).w;

    let dPhi = nbQD.y - phiC;
    let dLnP = log(pMidN) - lnPC;
    let dTh = nbVTh.w - thC;
    let dQ = nbQD.x - qC;
    let ptV = parallelTransport(nbVTh.xyz, rN, rC);
    let dV = ptV - vC;

    gPhi = gPhi + wVec * dPhi;
    gLnP = gLnP + wVec * dLnP;
    gTh = gTh + wVec * dTh;
    gQ = gQ + wVec * dQ;
    gVx = gVx + wVec * dV.x;
    gVy = gVy + wVec * dV.y;
    gVz = gVz + wVec * dV.z;

    thMax = max(thMax, dTh);
    thMin = min(thMin, dTh);
    qMax = max(qMax, dQ);
    qMin = min(qMin, dQ);
    vxMax = max(vxMax, dV.x);
    vxMin = min(vxMin, dV.x);
    vyMax = max(vyMax, dV.y);
    vyMin = min(vyMin, dV.y);
    vzMax = max(vzMax, dV.z);
    vzMin = min(vzMin, dV.z);
  }

  var psiTh: f32 = 1.0;
  var psiQ: f32 = 1.0;
  var psiVx: f32 = 1.0;
  var psiVy: f32 = 1.0;
  var psiVz: f32 = 1.0;

  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let drm = edgeGeom[eBase + 3u].xyz;

    psiTh = min(psiTh, venkatLimiter(thMax, thMin, dot(gTh, drm), 0.25));
    psiQ = min(psiQ, barthLimiter(qMax, qMin, dot(gQ, drm)));
    psiVx = min(psiVx, venkatLimiter(vxMax, vxMin, dot(gVx, drm), 0.25));
    psiVy = min(psiVy, venkatLimiter(vyMax, vyMin, dot(gVy, drm), 0.25));
    psiVz = min(psiVz, venkatLimiter(vzMax, vzMin, dot(gVz, drm), 0.25));
  }

  var pgf = -(gPhi + R_DRY * tvPrime * gLnP);
  pgf = pgf - dot(pgf, rC) * rC;

  let gBase = idx3d * 6u;
  gradBuf[gBase + 0u] = vec4<f32>(pgf, tvPrime);
  gradBuf[gBase + 1u] = vec4<f32>(gTh * psiTh, pMidC);
  gradBuf[gBase + 2u] = vec4<f32>(gQ * psiQ, dpC);
  gradBuf[gBase + 3u] = vec4<f32>(gVx * psiVx, 0.0);
  gradBuf[gBase + 4u] = vec4<f32>(gVy * psiVy, 0.0);
  gradBuf[gBase + 5u] = vec4<f32>(gVz * psiVz, 0.0);
}

// =========================================================================
// Pass B: Flux divergence, vertical advection, Coriolis, sponge & SSP-RK3
// Coalesced 2D workgroup (k = 0..11 contiguous along X, 8 columns along Y):
//  - Eliminates stride-12 uncoalesced statePool/gradBuf warp loads
//  - Eliminates 157-float per-thread local array register spilling
//  - Loads 2D edgeGeom/rN and computes upwind acos(dotNM) once per column
// =========================================================================
const FLUX_COLS_PER_WG: u32 = 8u;

var<workgroup> shEdge0: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shEdge1: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shEdge2: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shEdge3: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shRn: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shNrm: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shDivM: array<array<f32, 12>, 8>;
var<workgroup> shVThIn: array<array<vec4<f32>, 12>, 8>;
var<workgroup> shQIn: array<array<f32, 12>, 8>;

@compute @workgroup_size(12, 8, 1)
fn computeFluxAndStage(
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wgid: vec3<u32>,
) {
  let k = lid.x;
  let localCol = lid.y;
  let c = wgid.x * FLUX_COLS_PER_WG + localCol;
  let valid = c < u.numCells;

  var rC = vec3<f32>(0.0);
  var invArea: f32 = 0.0;
  var s2Base = vec4<f32>(0.0);
  var ps0: f32 = 0.0;
  var psIn: f32 = 0.0;

  var idx3d: u32 = 0u;
  var vC = vec3<f32>(0.0);
  var thC: f32 = 0.0;
  var qC: f32 = 0.0;
  var phiC: f32 = 0.0;

  // Phase 0: Cache 2D edge geometry (threads k=0..3) and 12-level inSlot column state
  if (valid) {
    let cBase = c * 8u;
    rC = cellGeom[cBase].xyz;
    invArea = cellGeom[cBase + 2u].w;

    s2Base = surfPool[surfOffset(u.baseSlot, c)];
    let s2In = surfPool[surfOffset(u.inSlot, c)];
    ps0 = s2Base.x;
    psIn = s2In.x;

    idx3d = c * NUM_LEVELS + k;
    let inSIdx = state3dOffset(u.inSlot, c, k);
    let vThC = statePool[inSIdx];
    let qDC = statePool[inSIdx + 1u];
    vC = vThC.xyz;
    thC = vThC.w;
    qC = qDC.x;
    phiC = qDC.y;
    shVThIn[localCol][k] = vThC;
    shQIn[localCol][k] = qC;

    if (k < 4u) {
      let eBase = (c * 4u + k) * 4u;
      let e0 = edgeGeom[eBase + 0u];
      let e1 = edgeGeom[eBase + 1u];
      let e2 = edgeGeom[eBase + 2u];
      let e3 = edgeGeom[eBase + 3u];
      shEdge0[localCol][k] = e0;
      shEdge1[localCol][k] = e1;
      shEdge2[localCol][k] = e2;
      shEdge3[localCol][k] = e3;

      let nb = u32(e2.w + 0.5);
      let rN = cellGeom[nb * 8u].xyz;
      shRn[localCol][k] = vec4<f32>(rN, 0.0);

      let mVec = e1.xyz;
      let dotNM = clamp(dot(rN, mVec), -1.0, 1.0);
      let distNM = u.radiusM * acos(dotNM);
      var nrm = mVec - dotNM * rN;
      let nrmLen = length(nrm);
      if (nrmLen > 1e-12) {
        nrm = nrm * (distNM / nrmLen);
      } else {
        nrm = vec3<f32>(0.0);
      }
      shNrm[localCol][k] = vec4<f32>(nrm, 0.0);
    }
  }

  workgroupBarrier();

  let dt = u.dt;
  let tauRC = 0.28 * dt;
  let spongeRate = 1.0 / (2.5 * 86400.0);

  var pgfC = vec3<f32>(0.0);
  var dpC: f32 = 0.0;
  var divTh_k: f32 = 0.0;
  var divQ_k: f32 = 0.0;
  var divV_k = vec3<f32>(0.0);

  // Phase 1: Horizontal flux divergence (coalesced across k = 0..11)
  if (valid) {
    let gBase = idx3d * 6u;
    let g0 = gradBuf[gBase + 0u];
    let g1 = gradBuf[gBase + 1u];
    let g2 = gradBuf[gBase + 2u];
    let g3 = gradBuf[gBase + 3u].xyz;
    let g4 = gradBuf[gBase + 4u].xyz;
    let g5 = gradBuf[gBase + 5u].xyz;

    pgfC = g0.xyz;
    let tvPC = g0.w;
    let gThC = g1.xyz;
    let pMidC = g1.w;
    let gQC = g2.xyz;
    dpC = g2.w;
    let lnPC = log(pMidC);

    var fM: f32 = 0.0;
    var fTh: f32 = 0.0;
    var fQ: f32 = 0.0;
    var fV = vec3<f32>(0.0);

    for (var d: u32 = 0u; d < 4u; d = d + 1u) {
      let e0 = shEdge0[localCol][d];
      let e1 = shEdge1[localCol][d];
      let e2 = shEdge2[localCol][d];
      let e3 = shEdge3[localCol][d];

      let nVec = e0.xyz;
      let edgeLen = e0.w;
      let mVec = e1.xyz;
      let distCenter = e1.w;
      let eDir = e2.xyz;
      let nb = u32(e2.w + 0.5);
      let drm = e3.xyz;
      let cosNO = e3.w;
      let rN = shRn[localCol][d].xyz;

      let nbIdx3d = nb * NUM_LEVELS + k;
      let nbSIdx = state3dOffset(u.inSlot, nb, k);
      let nbGBase = nbIdx3d * 6u;

      let nbVTh = statePool[nbSIdx];
      let nbQD = statePool[nbSIdx + 1u];
      let vN = nbVTh.xyz;
      let phiN = nbQD.y;

      let nbG0 = gradBuf[nbGBase + 0u];
      let nbG1 = gradBuf[nbGBase + 1u];
      let nbG2 = gradBuf[nbGBase + 2u];
      let pgfN = nbG0.xyz;
      let tvPN = nbG0.w;
      let pMidN = nbG1.w;
      let dpN = nbG2.w;

      let vCm = parallelTransport(vC, rC, mVec);
      let vNm = parallelTransport(vN, rN, mVec);
      let pCm = parallelTransport(pgfC, rC, mVec);
      let pNm = parallelTransport(pgfN, rN, mVec);

      let unBar = 0.5 * dot(vCm + vNm, nVec);
      let pgfFace = -(phiN - phiC) / distCenter - R_DRY * 0.5 * (tvPC + tvPN) * ((log(pMidN) - lnPC) / distCenter);
      let pgfAvg = 0.5 * dot(pCm + pNm, eDir);
      let un = unBar + tauRC * (pgfFace - pgfAvg) * cosNO;

      let dpFace = 0.5 * (dpC + dpN);
      let fluxM = dpFace * un * edgeLen;

      var thU: f32;
      var qU: f32;
      var vUm: vec3<f32>;

      if (un >= 0.0) {
        thU = thC + dot(gThC, drm);
        qU = qC + dot(gQC, drm);
        let rV = vec3<f32>(
          vC.x + dot(g3, drm),
          vC.y + dot(g4, drm),
          vC.z + dot(g5, drm),
        );
        vUm = parallelTransport(rV, rC, mVec);
      } else {
        let nrm = shNrm[localCol][d].xyz;
        let nbG3 = gradBuf[nbGBase + 3u].xyz;
        let nbG4 = gradBuf[nbGBase + 4u].xyz;
        let nbG5 = gradBuf[nbGBase + 5u].xyz;

        thU = nbVTh.w + dot(nbG1.xyz, nrm);
        qU = nbQD.x + dot(nbG2.xyz, nrm);
        let rV = vec3<f32>(
          vN.x + dot(nbG3, nrm),
          vN.y + dot(nbG4, nrm),
          vN.z + dot(nbG5, nrm),
        );
        vUm = parallelTransport(rV, rN, mVec);
      }

      let vUc = parallelTransport(vUm, mVec, rC);
      fM = fM + fluxM;
      fTh = fTh + fluxM * thU;
      fQ = fQ + fluxM * max(0.0, qU);
      fV = fV + fluxM * vUc;
    }

    shDivM[localCol][k] = fM * invArea;
    divTh_k = fTh * invArea;
    divQ_k = fQ * invArea;
    divV_k = fV * invArea;
  }

  workgroupBarrier();

  // Phase 2: Exact vertical continuity prefix sum, upwind vertical advection & SSP-RK3 update
  if (valid) {
    var sumDivM: f32 = 0.0;
    var cumTop: f32 = 0.0;
    var cumBot: f32 = 0.0;
    for (var j: u32 = 0u; j < NUM_LEVELS; j = j + 1u) {
      let dm = shDivM[localCol][j];
      sumDivM = sumDivM + dm;
      if (j < k) {
        cumTop = cumTop + dm;
      }
      if (j <= k) {
        cumBot = cumBot + dm;
      }
    }

    let dPsDt = -sumDivM;
    let mTop = select(0.0, -hybridB(k) * dPsDt - cumTop, k > 0u);
    let mBot = select(0.0, -hybridB(k + 1u) * dPsDt - cumBot, k < K_SFC);

    let psEuler = psIn + dt * dPsDt;
    var psNew: f32;
    if (u.stage == 0u) {
      psNew = psEuler;
    } else if (u.stage == 1u) {
      psNew = ps0 + 0.25 * (psEuler - ps0);
    } else {
      psNew = ps0 + (2.0 / 3.0) * (psEuler - ps0);
    }
    psNew = clamp(psNew, 40000.0, 115000.0);

    if (k == 0u) {
      surfPool[surfOffset(u.outSlot, c)] = vec4<f32>(psNew, s2Base.y, s2Base.z, s2Base.w);
    }

    let dA = hybridA(k + 1u) - hybridA(k);
    let dB = hybridB(k + 1u) - hybridB(k);
    let dp0 = dA * P_REF + dB * ps0;
    let dpIn = dpC;
    let dpNew = dA * P_REF + dB * psNew;

    var vFluxTh: f32 = 0.0;
    var vFluxQ: f32 = 0.0;
    var vFluxV = vec3<f32>(0.0);

    if (k > 0u) {
      let upK = select(k, k - 1u, mTop >= 0.0);
      let upVt = shVThIn[localCol][upK];
      vFluxTh = vFluxTh - mTop * upVt.w;
      vFluxQ = vFluxQ - mTop * shQIn[localCol][upK];
      vFluxV = vFluxV - mTop * upVt.xyz;
    }
    if (k < K_SFC) {
      let upK = select(k + 1u, k, mBot >= 0.0);
      let upVt = shVThIn[localCol][upK];
      vFluxTh = vFluxTh + mBot * upVt.w;
      vFluxQ = vFluxQ + mBot * shQIn[localCol][upK];
      vFluxV = vFluxV + mBot * upVt.xyz;
    }

    var acc = pgfC + vec3<f32>(2.0 * u.omegaRot * vC.y, -2.0 * u.omegaRot * vC.x, 0.0);
    if (k == 0u) {
      acc = acc - spongeRate * vC;
    }

    let eulMv = dpIn * vC + dt * (-divV_k - vFluxV + dpIn * acc);
    let eulMth = dpIn * thC + dt * (-divTh_k - vFluxTh);
    let eulMq = dpIn * qC + dt * (-divQ_k - vFluxQ);

    let baseSIdx = state3dOffset(u.baseSlot, c, k);
    let outSIdx = state3dOffset(u.outSlot, c, k);
    let baseVTh = statePool[baseSIdx];
    let baseQD = statePool[baseSIdx + 1u];

    let m0v = dp0 * baseVTh.xyz;
    let m0th = dp0 * baseVTh.w;
    let m0q = dp0 * baseQD.x;
    var newMv: vec3<f32>;
    var newMth: f32;
    var newMq: f32;
    if (u.stage == 0u) {
      newMv = eulMv;
      newMth = eulMth;
      newMq = eulMq;
    } else if (u.stage == 1u) {
      newMv = m0v + 0.25 * (eulMv - m0v);
      newMth = m0th + 0.25 * (eulMth - m0th);
      newMq = m0q + 0.25 * (eulMq - m0q);
    } else {
      newMv = m0v + (2.0 / 3.0) * (eulMv - m0v);
      newMth = m0th + (2.0 / 3.0) * (eulMth - m0th);
      newMq = m0q + (2.0 / 3.0) * (eulMq - m0q);
    }

    let invDp = 1.0 / max(10.0, dpNew);
    var vNew = newMv * invDp;
    vNew = vNew - dot(vNew, rC) * rC;
    let vMag = length(vNew);
    if (vMag > 140.0) {
      vNew = vNew * (140.0 / vMag);
    }

    let bMid = 0.5 * (hybridB(k) + hybridB(k + 1u));
    let omega = 0.5 * (mTop + mBot) + bMid * dPsDt;

    statePool[outSIdx] = vec4<f32>(vNew, clamp(newMth * invDp, 160.0, 750.0));
    statePool[outSIdx + 1u] = vec4<f32>(clamp(newMq * invDp, 0.0, 0.06), phiC, omega, baseQD.w);
  }
}

// =========================================================================
// Pass C1: Prepare terrain-referenced theta' in slot 3 (.y of vec1)
// =========================================================================
@compute @workgroup_size(64)
fn hyperdiffPrep(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx3d = gid.x;
  if (idx3d >= u.numCells * NUM_LEVELS) {
    return;
  }
  let c = idx3d / NUM_LEVELS;
  let k = idx3d % NUM_LEVELS;
  let ps = surfPool[surfOffset(0u, c)].x;
  let pMid = levelPressures(ps, k).w;
  let thRef = T_REF * pow(max(1e-6, P_REF / pMid), KAPPA);
  let sIdx0 = state3dOffset(0u, c, k);
  let sIdx3 = state3dOffset(3u, c, k);
  var qd3 = statePool[sIdx3 + 1u];
  qd3.y = statePool[sIdx0].w - thRef;
  statePool[sIdx3 + 1u] = qd3;
}

// =========================================================================
// Pass C2: Compute conservative spherical Laplacian into slot 3
// =========================================================================
@compute @workgroup_size(64)
fn hyperdiffLap(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx3d = gid.x;
  if (idx3d >= u.numCells * NUM_LEVELS) {
    return;
  }
  let c = idx3d / NUM_LEVELS;
  let k = idx3d % NUM_LEVELS;
  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let invArea = cellGeom[cBase + 2u].w;

  let sIdx0 = state3dOffset(0u, c, k);
  let sIdx3 = state3dOffset(3u, c, k);
  let vC = statePool[sIdx0].xyz;
  let qC = statePool[sIdx0 + 1u].x;
  let thPC = statePool[sIdx3 + 1u].y;

  var lV = vec3<f32>(0.0);
  var lTh: f32 = 0.0;
  var lQ: f32 = 0.0;

  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let nb = u32(edgeGeom[eBase + 2u].w + 0.5);
    let wLap = cellGeom[cBase + 4u + d].w;
    let rN = cellGeom[nb * 8u].xyz;
    let nb0 = state3dOffset(0u, nb, k);
    let nb3 = state3dOffset(3u, nb, k);

    let ptV = parallelTransport(statePool[nb0].xyz, rN, rC);
    lV = lV + wLap * (ptV - vC);
    lTh = lTh + wLap * (statePool[nb3 + 1u].y - thPC);
    lQ = lQ + wLap * (statePool[nb0 + 1u].x - qC);
  }

  statePool[sIdx3] = vec4<f32>(lV * invArea, lTh * invArea);
  var qd3 = statePool[sIdx3 + 1u];
  qd3.x = lQ * invArea;
  statePool[sIdx3 + 1u] = qd3;
}

// =========================================================================
// Pass C3: Apply biharmonic hyperdiffusion (-dt * nu4 * nabla^2(lap)) to slot 0
// =========================================================================
@compute @workgroup_size(64)
fn hyperdiffApply(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx3d = gid.x;
  if (idx3d >= u.numCells * NUM_LEVELS) {
    return;
  }
  let c = idx3d / NUM_LEVELS;
  let k = idx3d % NUM_LEVELS;
  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let invArea = cellGeom[cBase + 2u].w;

  let sIdx0 = state3dOffset(0u, c, k);
  let sIdx3 = state3dOffset(3u, c, k);
  let lapC = statePool[sIdx3];
  let lQC = statePool[sIdx3 + 1u].x;

  var bV = vec3<f32>(0.0);
  var bTh: f32 = 0.0;
  var bQ: f32 = 0.0;

  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let nb = u32(edgeGeom[eBase + 2u].w + 0.5);
    let wLap = cellGeom[cBase + 4u + d].w;
    let rN = cellGeom[nb * 8u].xyz;
    let nb3 = state3dOffset(3u, nb, k);
    let nbLap = statePool[nb3];
    let ptV = parallelTransport(nbLap.xyz, rN, rC);
    bV = bV + wLap * (ptV - lapC.xyz);
    bTh = bTh + wLap * (nbLap.w - lapC.w);
    bQ = bQ + wLap * (statePool[nb3 + 1u].x - lQC);
  }

  let coeff = u.dt * u.nu4;
  let curVTh = statePool[sIdx0];
  var curQD = statePool[sIdx0 + 1u];

  var vNew = curVTh.xyz - coeff * (bV * invArea);
  vNew = vNew - dot(vNew, rC) * rC;
  let thNew = clamp(curVTh.w - coeff * (bTh * invArea), 160.0, 750.0);
  let qNew = max(0.0, curQD.x - 0.5 * coeff * (bQ * invArea));

  statePool[sIdx0] = vec4<f32>(vNew, thNew);
  curQD.x = qNew;
  statePool[sIdx0 + 1u] = curQD;
}

// =========================================================================
// Lightweight Diagnostics Update (for dry runs / initial state)
// =========================================================================
@compute @workgroup_size(64)
fn updateDiagnostics(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }
  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let elev = cellGeom[cBase + 3u].x;
  let landFrac = cellGeom[cBase + 3u].y;
  let s2 = surfPool[surfOffset(0u, c)];
  let ps = s2.x;
  let tSfc = s2.y;

  let vSfc = statePool[state3dOffset(0u, c, K_SFC)].xyz;
  let thSfc = statePool[state3dOffset(0u, c, K_SFC)].w;
  let vMid = statePool[state3dOffset(0u, c, K_500)].xyz;
  let vUp = statePool[state3dOffset(0u, c, K_SHEAR_TOP)].xyz;
  let omega700 = statePool[state3dOffset(0u, c, K_700) + 1u].z;

  let r10 = select(0.80, 0.62, landFrac >= 0.5);
  let pMidSfc = levelPressures(ps, K_SFC).w;
  let tAirSfc = thSfc * pow(max(1e-6, pMidSfc / P_REF), KAPPA);
  let t2m = 0.65 * tAirSfc + 0.35 * tSfc;
  let mslp = ps * exp((GRAVITY * elev) / (R_DRY * max(255.0, t2m + 0.00325 * elev)));
  let cosZ = max(0.0, dot(rC, vec3<f32>(u.sunX, u.sunY, u.sunZ)));

  let dBase = c * 4u;
  diag2d[dBase + 0u] = vec4<f32>(vSfc * r10, mslp);
  var d2 = diag2d[dBase + 2u];
  d2.y = length(vUp - vSfc);
  d2.z = length(vMid);
  d2.w = omega700;
  diag2d[dBase + 2u] = d2;
  var d3 = diag2d[dBase + 3u];
  d3.x = t2m;
  d3.y = u.solarConst * cosZ;
  diag2d[dBase + 3u] = d3;
}
`,Qs=`// WindSim Global NWP Column Physics (WGSL Compute) — 12-Level Hybrid Sigma-P
// - Orbital + 24h rotating-sun (or diurnal-mean) insolation
// - Interactive 2-stream gray SW/LW radiation (layer-by-layer water vapor + high/mid/low clouds)
// - Realistic Charnock marine drag & WISHE-ready surface fluxes + 12-level implicit Thomas PBL
// - Large-scale saturation condensation + exact-LCL entraining-plume deep & shallow convection
//   (free-tropospheric deep heating, trade-inversion-capped shallow cumulus at k=8..11)
// - Native parcel CAPE, CIN, shear & subgrid thunderstorm / squall intensity
// - Slab ocean (with ocean-only horizontal heat diffusion) + land soil moisture bucket
// Strictly 5 storage buffers (<= 8 WebGPU limit).

const NUM_LEVELS: u32 = 12u;
const K_SFC: u32 = 11u;
const K_SHALLOW_TOP: u32 = 8u;
const K_700: u32 = 6u;
const K_500: u32 = 5u;
const K_SHEAR_TOP: u32 = 3u;

const R_DRY: f32 = 287.05;
const R_VAPOR: f32 = 461.5;
const EPS_VAPOR: f32 = 0.6219935;
const CP_DRY: f32 = 1004.5;
const KAPPA: f32 = 0.28576406;
const L_VAPOR: f32 = 2501000.0;
const GRAVITY: f32 = 9.80665;
const STEFAN_BOLTZMANN: f32 = 5.670374e-8;
const P_REF: f32 = 100000.0;
const RHO_WATER: f32 = 1025.0;
const CP_WATER: f32 = 3990.0;

struct PhysUniforms {
  numCells: u32,
  diurnalCycle: u32,
  pad0: u32,
  pad1: u32,
  dtPhys: f32,
  solarConst: f32,
  sunX: f32,
  sunY: f32,
  sunZ: f32,
  sinDecl: f32,
  cosDecl: f32,
  hOceanBase: f32,
  cLand: f32,
  kOceanDiff: f32,
  baroDtHr: f32,
  hOceanStorm: f32,
};

@group(0) @binding(0) var<uniform> u: PhysUniforms;
@group(0) @binding(1) var<storage, read> cellGeom: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> edgeGeom: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> statePool: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> surfPool: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read_write> diag2d: array<vec4<f32>>;

fn hybridA(k: u32) -> f32 {
  switch (k) {
    case 0u: { return 0.020; }
    case 1u: { return 0.075; }
    case 2u: { return 0.145; }
    case 3u: { return 0.215; }
    case 4u: { return 0.260; }
    case 5u: { return 0.265; }
    case 6u: { return 0.235; }
    case 7u: { return 0.180; }
    case 8u: { return 0.125; }
    case 9u: { return 0.075; }
    case 10u: { return 0.035; }
    case 11u: { return 0.010; }
    default: { return 0.000; }
  }
}

fn hybridB(k: u32) -> f32 {
  switch (k) {
    case 0u: { return 0.000; }
    case 1u: { return 0.000; }
    case 2u: { return 0.005; }
    case 3u: { return 0.030; }
    case 4u: { return 0.095; }
    case 5u: { return 0.205; }
    case 6u: { return 0.355; }
    case 7u: { return 0.515; }
    case 8u: { return 0.660; }
    case 9u: { return 0.785; }
    case 10u: { return 0.885; }
    case 11u: { return 0.955; }
    default: { return 1.000; }
  }
}

fn levelPressures(ps: f32, k: u32) -> vec4<f32> {
  let pTop = hybridA(k) * P_REF + hybridB(k) * ps;
  let pBot = hybridA(k + 1u) * P_REF + hybridB(k + 1u) * ps;
  let dp = max(10.0, pBot - pTop);
  let lnRatio = log(pBot / max(1.0, pTop));
  let alpha = clamp(1.0 - (pTop / dp) * lnRatio, 1e-4, 0.99);
  let pMid = pBot * exp(-alpha);
  return vec4<f32>(pTop, pBot, dp, pMid);
}

fn satVaporPressure(tK: f32) -> f32 {
  let tC = clamp(tK - 273.15, -80.0, 60.0);
  return 611.2 * exp((17.67 * tC) / (tC + 243.5));
}

fn satSpecHumidity(tK: f32, pPa: f32) -> f32 {
  let es = min(0.5 * pPa, satVaporPressure(tK));
  return (EPS_VAPOR * es) / max(1.0, pPa - (1.0 - EPS_VAPOR) * es);
}

// Exact-LCL dry-to-moist adiabatic parcel lifting step from pPrev -> pCur
fn liftParcelStep(tPrev: f32, qPrev: f32, pPrev: f32, pCur: f32) -> vec2<f32> {
  let tDry = tPrev * pow(max(1e-6, pCur / pPrev), KAPPA);
  let qsDry = satSpecHumidity(tDry, pCur);
  if (qPrev <= qsDry) {
    return vec2<f32>(tDry, qPrev);
  }

  let qsPrev = satSpecHumidity(tPrev, pPrev);
  var pStart = pPrev;
  var tStart = tPrev;
  if (qPrev < qsPrev && qsPrev > qsDry * 1.0001) {
    let den = max(1e-6, log(qsPrev / max(1e-8, qsDry)));
    let fDry = clamp(log(qsPrev / max(1e-8, qPrev)) / den, 0.0, 1.0);
    pStart = pPrev * pow(max(1e-6, pCur / pPrev), fDry);
    tStart = tPrev * pow(max(1e-6, pStart / pPrev), KAPPA);
  }

  var tp = tStart;
  var pp = pStart;
  let dLnP = log(max(1e-6, pCur / pp)) * 0.5;
  for (var sub: u32 = 0u; sub < 2u; sub = sub + 1u) {
    let pMidSub = pp * exp(0.5 * dLnP);
    let qs1 = satSpecHumidity(tp, pp);
    let slope1 = (R_DRY * tp + L_VAPOR * qs1) / (CP_DRY + (L_VAPOR * L_VAPOR * qs1) / (R_VAPOR * tp * tp));
    let tSub = max(170.0, tp + 0.5 * dLnP * slope1);
    let qs2 = satSpecHumidity(tSub, pMidSub);
    let slope2 = (R_DRY * tSub + L_VAPOR * qs2) / (CP_DRY + (L_VAPOR * L_VAPOR * qs2) / (R_VAPOR * tSub * tSub));
    tp = max(170.0, tp + dLnP * slope2);
    pp = pp * exp(dLnP);
  }
  return vec2<f32>(tp, satSpecHumidity(tp, pCur));
}

fn solveTridiag12(
  arr: ptr<function, array<f32, 12>>,
  dp: ptr<function, array<f32, 12>>,
  kDiff: ptr<function, array<f32, 11>>,
  dtPhys: f32,
  sfcRate: f32,
  sfcTarget: f32,
) {
  var triA: array<f32, 12>;
  var triB: array<f32, 12>;
  var triC: array<f32, 12>;
  var triD: array<f32, 12>;

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let mK = (*dp)[k] / GRAVITY;
    var upC: f32 = 0.0;
    if (k > 0u) {
      upC = (dtPhys * (*kDiff)[k - 1u]) / mK;
    }
    var dnC: f32 = 0.0;
    if (k < K_SFC) {
      dnC = (dtPhys * (*kDiff)[k]) / mK;
    }
    var sfcC: f32 = 0.0;
    if (k == K_SFC) {
      sfcC = dtPhys * sfcRate;
    }
    triA[k] = -upC;
    triB[k] = 1.0 + upC + dnC + sfcC;
    triC[k] = -dnC;
    triD[k] = (*arr)[k] + sfcC * sfcTarget;
  }

  for (var k: u32 = 1u; k < NUM_LEVELS; k = k + 1u) {
    let w = triA[k] / triB[k - 1u];
    triB[k] = triB[k] - w * triC[k - 1u];
    triD[k] = triD[k] - w * triD[k - 1u];
  }

  (*arr)[K_SFC] = triD[K_SFC] / triB[K_SFC];
  for (var ki: i32 = 10; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    (*arr)[k] = (triD[k] - triC[k] * (*arr)[k + 1u]) / triB[k];
  }
}

// =========================================================================
// Pass P1: Ocean-only horizontal heat diffusion tendency into surfPool slot 3 .x
// =========================================================================
@compute @workgroup_size(64)
fn computeOceanHeatDiff(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }
  let cBase = c * 8u;
  let landFrac = cellGeom[cBase + 3u].y;
  let scratchIdx = 3u * u.numCells + c;
  var sc = surfPool[scratchIdx];

  if (landFrac > 0.5) {
    sc.x = 0.0;
    surfPool[scratchIdx] = sc;
    return;
  }

  let tsC = surfPool[c].y;
  let invArea = cellGeom[cBase + 2u].w;
  var lapT: f32 = 0.0;
  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let nb = u32(edgeGeom[eBase + 2u].w + 0.5);
    if (cellGeom[nb * 8u + 3u].y <= 0.5) {
      let wLap = cellGeom[cBase + 4u + d].w;
      lapT = lapT + wLap * (surfPool[nb].y - tsC);
    }
  }
  sc.x = u.kOceanDiff * lapT * invArea;
  surfPool[scratchIdx] = sc;
}

// =========================================================================
// Pass P2: Full 12-Level Column Physics & Sailing / Tropical Storm Diagnostics
// =========================================================================
@compute @workgroup_size(64)
fn stepColumnPhysics(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }

  let dtPhys = u.dtPhys;
  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let sinLat = cellGeom[cBase + 1u].w;
  let cosLat = sqrt(max(1e-8, 1.0 - sinLat * sinLat));
  let sProps = cellGeom[cBase + 3u];
  let elev = sProps.x;
  let landFrac = sProps.y;
  let baseAlbedo = sProps.z;
  let baseZ0 = sProps.w;

  let s2 = surfPool[c];
  let ps = s2.x;
  var tSfc = s2.y;
  var wSoil = s2.z;
  let scratchIdx = 3u * u.numCells + c;
  var sc3 = surfPool[scratchIdx];
  let ocnDiffRate = sc3.x;
  let wMaxSoil: f32 = 150.0;

  var pEdge: array<f32, 13>;
  var pMid: array<f32, 12>;
  var dp: array<f32, 12>;
  var exner: array<f32, 12>;
  var tAir: array<f32, 12>;
  var qAir: array<f32, 12>;
  var vx: array<f32, 12>;
  var vy: array<f32, 12>;
  var vz: array<f32, 12>;
  var zMid: array<f32, 12>;
  var cloudLvl: array<f32, 12>;
  var prevCloud: array<f32, 12>;

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sIdx = (c * NUM_LEVELS + k) * 2u;
    let vt = statePool[sIdx];
    let qd = statePool[sIdx + 1u];

    let lp = levelPressures(ps, k);
    pEdge[k] = lp.x;
    dp[k] = lp.z;
    pMid[k] = lp.w;
    exner[k] = pow(max(1e-6, lp.w / P_REF), KAPPA);

    vx[k] = vt.x;
    vy[k] = vt.y;
    vz[k] = vt.z;
    tAir[k] = clamp(vt.w * exner[k], 160.0, 360.0);
    qAir[k] = max(0.0, qd.x);
    prevCloud[k] = clamp(qd.w, 0.0, 1.0);
  }
  pEdge[12u] = ps;

  // Hydrostatic layer heights AGL
  var zBot: f32 = 0.0;
  for (var ki: i32 = 11; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    let tv = tAir[k] * (1.0 + 0.608 * qAir[k]);
    let dz = ((R_DRY * tv) / GRAVITY) * log(pEdge[k + 1u] / max(1.0, pEdge[k]));
    zMid[k] = zBot + 0.5 * dz;
    zBot = zBot + dz;
  }

  // Diagnostic layer clouds (smooth subgrid RH curve + synoptic ascent/subsidence modulation
  // + decaying convective anvil memory)
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    var cf: f32 = 0.0;
    if (k >= 2u) {
      let qs = satSpecHumidity(tAir[k], pMid[k]);
      let rh = qAir[k] / max(1e-6, qs);
      let omegaK = statePool[(c * NUM_LEVELS + k) * 2u + 1u].z;

      var rhCrit: f32 = 0.70;
      if (k >= 5u && k <= 8u) {
        rhCrit = 0.76;
      } else if (k >= 9u && k <= 10u) {
        rhCrit = 0.82;
      } else if (k == 11u) {
        rhCrit = 0.94;
      }

      let rhCloud = clamp((rh - rhCrit) / (1.0 - rhCrit), 0.0, 1.0);
      let baseCf = rhCloud * sqrt(rhCloud);

      if (k <= 4u) {
        // Upper-tropospheric cirrus: gentler omega scaling + decaying deep convective anvil memory
        let liftH = clamp((-omegaK + 0.015) / 0.045, 0.0, 1.0);
        let sLiftH = liftH * liftH * (3.0 - 2.0 * liftH);
        let dynH = 0.28 + 0.72 * sLiftH;
        cf = min(1.0, baseCf * dynH);
        cf = max(cf, 0.60 * prevCloud[k]);
      } else {
        // Mid/low stratiform & shallow cumulus: smooth ascent/subsidence modulation so
        // subsiding highs clear cleanly (0-10%), fair-weather trades stay partly cloudy (15-45%),
        // and frontal ascent & convergence zones build smoothly to full overcast (80-100%).
        let liftM = clamp((-omegaK + 0.035) / 0.095, 0.0, 1.0);
        let sLiftM = liftM * liftM * (3.0 - 2.0 * liftM);
        let dynFloor = select(0.03, 0.07, k >= 9u);
        let dynM = dynFloor + (1.0 - dynFloor) * sLiftM;
        cf = min(1.0, baseCf * dynM);
      }
    }
    cloudLvl[k] = cf;
  }

  // 3-deck maximum-random cloud overlap (High: k=2..4, Mid: k=5..8, Low: k=9..11)
  var cloudHigh = max(cloudLvl[2u], max(cloudLvl[3u], cloudLvl[4u]));
  var cloudMid = max(max(cloudLvl[5u], cloudLvl[6u]), max(cloudLvl[7u], cloudLvl[8u]));
  var cloudLow = max(cloudLvl[9u], max(cloudLvl[10u], cloudLvl[11u]));
  var colCloud = 1.0 - (1.0 - cloudLow) * (1.0 - cloudMid) * (1.0 - cloudHigh);

  // 1. Insolation (24h rotating sun or diurnal-mean)
  var cosZ: f32 = 0.0;
  if (u.diurnalCycle != 0u) {
    cosZ = max(0.0, dot(rC, vec3<f32>(u.sunX, u.sunY, u.sunZ)));
  } else {
    let tanProd = -(sinLat / cosLat) * (u.sinDecl / max(1e-6, u.cosDecl));
    let cosH0 = clamp(tanProd, -1.0, 1.0);
    let h0 = acos(cosH0);
    cosZ = max(0.0, (h0 * sinLat * u.sinDecl + cosLat * u.cosDecl * sin(h0)) / 3.14159265);
  }
  let sToa = u.solarConst * cosZ;

  // Surface albedo with sea-ice & alpine/winter snow transition
  var albedoSfc = baseAlbedo;
  if (landFrac < 0.5 && tSfc < 271.5) {
    let iceFrac = clamp((271.5 - tSfc) / 4.5, 0.0, 1.0);
    albedoSfc = baseAlbedo + iceFrac * (0.50 - baseAlbedo);
  } else if (landFrac >= 0.5 && tSfc < 271.0) {
    let snowFrac = clamp((271.0 - tSfc) / 6.0, 0.0, 1.0);
    albedoSfc = max(albedoSfc, baseAlbedo + snowFrac * (0.55 - baseAlbedo));
  }

  // 2. Interactive 2-Stream Gray SW & Layer-by-Layer Water-Vapor + Cloud LW Radiation
  let cloudSwEff = 1.0 - (1.0 - 0.90 * cloudLow) * (1.0 - 0.78 * cloudMid) * (1.0 - 0.52 * cloudHigh);
  let atmReflect = 0.08 + 0.37 * cloudSwEff;
  let swTop = sToa * (1.0 - atmReflect);
  var swPrev = swTop;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sigBot = pEdge[k + 1u] / ps;
    let swBot = swTop * exp(-0.22 * sigBot * sigBot);
    tAir[k] = tAir[k] + dtPhys * (GRAVITY / (CP_DRY * dp[k])) * (swPrev - swBot);
    swPrev = swBot;
  }
  let swSfcAbs = (1.0 - albedoSfc) * swPrev;

  var dTauLayer: array<f32, 12>;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sigMid = pMid[k] / ps;
    let dSig = dp[k] / ps;
    let dTauDry = (0.76 + 1.00 * sigMid * sigMid * sigMid) * dSig;
    let wLayer = (qAir[k] * dp[k]) / GRAVITY;
    let dTauWv = 0.072 * wLayer * (0.55 + 1.45 * sigMid);
    var dTauCld: f32 = 0.0;
    if (k >= 2u && k <= 10u) {
      dTauCld = 1.25 * cloudLvl[k];
    }
    dTauLayer[k] = clamp(dTauDry + dTauWv + dTauCld, 0.0, 6.0);
  }

  var downLw: array<f32, 13>;
  var upLw: array<f32, 13>;
  downLw[0u] = 0.0;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let trans = exp(-dTauLayer[k]);
    let tk2 = tAir[k] * tAir[k];
    let bEmit = STEFAN_BOLTZMANN * tk2 * tk2;
    downLw[k + 1u] = downLw[k] * trans + bEmit * (1.0 - trans);
  }
  let ts2 = tSfc * tSfc;
  upLw[12u] = STEFAN_BOLTZMANN * ts2 * ts2;
  for (var ki: i32 = 11; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    let trans = exp(-dTauLayer[k]);
    let tk2 = tAir[k] * tAir[k];
    let bEmit = STEFAN_BOLTZMANN * tk2 * tk2;
    upLw[k] = upLw[k + 1u] * trans + bEmit * (1.0 - trans);
  }
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let netRad = (upLw[k + 1u] - upLw[k]) + (downLw[k] - downLw[k + 1u]);
    tAir[k] = clamp(tAir[k] + dtPhys * (GRAVITY / (CP_DRY * dp[k])) * netRad, 160.0, 360.0);
  }

  // 3. Realistic Charnock Marine Fluxes (WISHE-ready Ck/Cd) & 12-Level Implicit PBL
  let zSfc = max(35.0, zMid[K_SFC]);
  let vSfcMag = length(vec3<f32>(vx[K_SFC], vy[K_SFC], vz[K_SFC]));
  let vEff = sqrt(vSfcMag * vSfcMag + 1.5 * 1.5);

  var z0 = baseZ0;
  if (landFrac < 0.5) {
    // True Charnock ocean roughness with Powell/Donelan gale-force saturation cap
    z0 = clamp(0.00012 + 2.4e-6 * vSfcMag * vSfcMag, 0.00012, 0.0016);
  }
  let lnZ = log(zSfc / z0);
  let cdNeutral = (0.4 / lnZ) * (0.4 / lnZ);

  let exnerSfc = pow(max(1e-6, ps / P_REF), KAPPA);
  let thSfcAir = tAir[K_SFC] / exner[K_SFC];
  let thGround = tSfc / exnerSfc;
  let qSatSfc = satSpecHumidity(tSfc, ps);
  let thvAir = thSfcAir * (1.0 + 0.608 * qAir[K_SFC]);
  let thvGround = thGround * (1.0 + 0.608 * qSatSfc);
  let riBulk = ((GRAVITY * zSfc) / max(200.0, thvAir)) * ((thvAir - thvGround) / (vEff * vEff));

  var stabDrag: f32 = 1.0;
  var stabHeat: f32 = 1.0;
  if (riBulk < 0.0) {
    let absRi = -riBulk;
    stabDrag = min(1.55, 1.0 + (3.2 * absRi) / (1.0 + 3.0 * sqrt(absRi)));
    stabHeat = min(2.10, 1.0 + (4.8 * absRi) / (1.0 + 3.0 * sqrt(absRi)));
  } else {
    let dStab = 1.0 + 5.0 * riBulk;
    let sFac = max(0.15, 1.0 / (dStab * dStab));
    stabDrag = sFac;
    stabHeat = sFac;
  }

  let cDrag = cdNeutral * stabDrag;
  // Over land, aerodynamic roughness for heat/moisture is ~0.1 * z0m (Garratt 1992 / ECMWF);
  // over ocean, keep WISHE-ready Ck/Cd = 1.12 in trades rising smoothly to ~1.34 in gales/TCs
  // via sea-spray enthalpy transfer as momentum drag saturates.
  var cHeat: f32;
  if (landFrac >= 0.5) {
    let lnZh = lnZ + 2.302585;
    let cdHeatNeutral = (0.4 / lnZh) * (0.4 / lnZh);
    cHeat = min(0.025, cdHeatNeutral * stabHeat);
  } else {
    let spT = clamp((vSfcMag - 12.0) / 14.0, 0.0, 1.0);
    let sprayBoost = spT * spT * (3.0 - 2.0 * spT);
    let ckRatio = 1.12 + 0.22 * sprayBoost;
    cHeat = min(0.025, ckRatio * cdNeutral * stabHeat);
  }
  let rhoSfc = ps / (R_DRY * max(200.0, tAir[K_SFC] * (1.0 + 0.608 * qAir[K_SFC])));
  var evapBeta: f32 = 1.0;
  if (landFrac >= 0.5) {
    evapBeta = clamp(wSoil / (0.45 * wMaxSoil), 0.05, 1.0);
  }

  let massSfc = dp[K_SFC] / GRAVITY;
  let dragRate = (rhoSfc * cDrag * vEff) / massSfc;
  let heatRate = (rhoSfc * cHeat * vEff) / massSfc;
  let evapRate = (rhoSfc * cHeat * evapBeta * vEff) / massSfc;

  var kDiff: array<f32, 11>;
  for (var k: u32 = 0u; k < K_SFC; k = k + 1u) {
    let dz = max(80.0, zMid[k] - zMid[k + 1u]);
    let zInt = 0.5 * (zMid[k] + zMid[k + 1u]);
    let dv = vec3<f32>(vx[k] - vx[k + 1u], vy[k] - vy[k + 1u], vz[k] - vz[k + 1u]);
    let shearSq = dot(dv, dv) / (dz * dz);

    let thvUp = (tAir[k] / exner[k]) * (1.0 + 0.608 * qAir[k]);
    let thvDn = (tAir[k + 1u] / exner[k + 1u]) * (1.0 + 0.608 * qAir[k + 1u]);
    let nSq = ((GRAVITY / max(200.0, 0.5 * (thvUp + thvDn))) * (thvUp - thvDn)) / dz;
    let ri = nSq / max(1e-6, shearSq);

    let lMax = 150.0 * exp(-zInt / 2000.0);
    let lMix = (0.4 * zInt) / (1.0 + (0.4 * zInt) / max(5.0, lMax));
    var fRi: f32 = 0.0;
    if (ri < 0.0) {
      fRi = min(4.0, 1.0 - 12.0 * ri);
    } else if (ri < 0.25) {
      let tmp = 1.0 - 4.0 * ri;
      fRi = tmp * tmp;
    }
    let kzBg = 0.06 + 0.24 * exp(-zInt / 1800.0);
    let kz = min(120.0, lMix * lMix * sqrt(shearSq + 1e-6) * fRi + kzBg);
    let rhoInt = pEdge[k + 1u] / (R_DRY * max(200.0, 0.5 * (tAir[k] + tAir[k + 1u])));
    kDiff[k] = (rhoInt * kz) / dz;
  }

  solveTridiag12(&vx, &dp, &kDiff, dtPhys, dragRate, 0.0);
  solveTridiag12(&vy, &dp, &kDiff, dtPhys, dragRate, 0.0);
  solveTridiag12(&vz, &dp, &kDiff, dtPhys, dragRate, 0.0);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let vr = vx[k] * rC.x + vy[k] * rC.y + vz[k] * rC.z;
    vx[k] = vx[k] - vr * rC.x;
    vy[k] = vy[k] - vr * rC.y;
    vz[k] = vz[k] - vr * rC.z;
  }

  var thArr: array<f32, 12>;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    thArr[k] = tAir[k] / exner[k];
  }
  solveTridiag12(&thArr, &dp, &kDiff, dtPhys, heatRate, thGround);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    tAir[k] = clamp(thArr[k] * exner[k], 160.0, 360.0);
  }
  let shFlux = CP_DRY * massSfc * heatRate * (thGround - thArr[K_SFC]) * exnerSfc;

  solveTridiag12(&qAir, &dp, &kDiff, dtPhys, evapRate, qSatSfc);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    qAir[k] = max(0.0, qAir[k]);
  }
  let evapMassFlux = massSfc * evapRate * (qSatSfc - qAir[K_SFC]);
  let lhFlux = L_VAPOR * evapMassFlux;

  // 4. Large-Scale Grid Condensation (2-step Newton saturation adjustment)
  var precipLs: f32 = 0.0;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    var qs = satSpecHumidity(tAir[k], pMid[k]);
    if (qAir[k] > qs) {
      for (var it: u32 = 0u; it < 2u; it = it + 1u) {
        qs = satSpecHumidity(tAir[k], pMid[k]);
        if (qAir[k] > qs) {
          let dqsDT = (L_VAPOR * qs) / (R_VAPOR * tAir[k] * tAir[k]);
          let dq = (qAir[k] - qs) / (1.0 + (L_VAPOR / CP_DRY) * dqsDT);
          qAir[k] = qAir[k] - dq;
          tAir[k] = tAir[k] + (L_VAPOR / CP_DRY) * dq;
          precipLs = precipLs + (dq * dp[k]) / (GRAVITY * dtPhys);
        }
      }
    }
  }

  // 5a. Undiluted Exact-LCL Parcel Lift (Diagnostic CAPE / CIN)
  var tUndil = tAir[K_SFC];
  var qUndil = qAir[K_SFC];
  var cape: f32 = 0.0;
  var cinRaw: f32 = 0.0;
  var hasPosBuoy: bool = false;

  for (var ki: i32 = 10; ki >= 1; ki = ki - 1) {
    let k = u32(ki);
    let lifted = liftParcelStep(tUndil, qUndil, pMid[k + 1u], pMid[k]);
    tUndil = lifted.x;
    qUndil = lifted.y;

    let tvP = tUndil * (1.0 + 0.608 * qUndil);
    let tvE = tAir[k] * (1.0 + 0.608 * qAir[k]);
    let dLnLayer = log(pEdge[k + 1u] / max(1.0, pEdge[k]));
    let buoy = R_DRY * (tvP - tvE) * dLnLayer;

    if (buoy > 0.0) {
      cape = cape + buoy;
      hasPosBuoy = true;
    } else if (!hasPosBuoy) {
      cinRaw = cinRaw - buoy;
    }
  }
  let cin = select(0.0, cinRaw, hasPosBuoy);

  // 5b. Entraining Plume Lift (baseline 0.18 km^-1 keeps subtropics dry; mild
  //     mesoscale shielding down to 0.11 km^-1 inside humid ascending tropical vortices)
  let omega500 = statePool[(c * NUM_LEVELS + K_500) * 2u + 1u].z;
  let omega700Cur = statePool[(c * NUM_LEVELS + K_700) * 2u + 1u].z;
  let omegaMid = 0.5 * (omega500 + omega700Cur);
  let rh500 = qAir[K_500] / max(1e-6, satSpecHumidity(tAir[K_500], pMid[K_500]));
  let rh700 = qAir[K_700] / max(1e-6, satSpecHumidity(tAir[K_700], pMid[K_700]));
  let rhMid = 0.5 * (rh500 + rh700);
  let shHum = clamp((rhMid - 0.58) / 0.28, 0.0, 1.0);
  let shLift = clamp((-omegaMid - 0.005) / 0.075, 0.0, 1.0);
  let epsEnt: f32 = 0.18e-3 - 0.07e-3 * shHum * shLift;

  var tEnt: array<f32, 12>;
  var qEnt: array<f32, 12>;
  tEnt[K_SFC] = tAir[K_SFC];
  qEnt[K_SFC] = qAir[K_SFC];

  var capeEnt: f32 = 0.0;
  var cinEntRaw: f32 = 0.0;
  var hasEntPos: bool = false;
  var lnbEnt: u32 = K_SFC;

  for (var ki: i32 = 10; ki >= 1; ki = ki - 1) {
    let k = u32(ki);
    let lifted = liftParcelStep(tEnt[k + 1u], qEnt[k + 1u], pMid[k + 1u], pMid[k]);
    let dz = max(80.0, zMid[k] - zMid[k + 1u]);
    let lam = 1.0 - exp(-epsEnt * dz);
    var tMix = (1.0 - lam) * lifted.x + lam * tAir[k];
    var qMix = (1.0 - lam) * lifted.y + lam * qAir[k];
    let qsMix = satSpecHumidity(tMix, pMid[k]);
    if (qMix > qsMix) {
      let dqsDT = (L_VAPOR * qsMix) / (R_VAPOR * tMix * tMix);
      let dq = (qMix - qsMix) / (1.0 + (L_VAPOR / CP_DRY) * dqsDT);
      qMix = qMix - dq;
      tMix = tMix + (L_VAPOR / CP_DRY) * dq;
    }
    tEnt[k] = tMix;
    qEnt[k] = qMix;

    let tvP = tMix * (1.0 + 0.608 * qMix);
    let tvE = tAir[k] * (1.0 + 0.608 * qAir[k]);
    let dLnLayer = log(pEdge[k + 1u] / max(1.0, pEdge[k]));
    let buoy = R_DRY * (tvP - tvE) * dLnLayer;

    if (buoy > 0.0) {
      capeEnt = capeEnt + buoy;
      hasEntPos = true;
      lnbEnt = k;
    } else if (!hasEntPos) {
      cinEntRaw = cinEntRaw - buoy;
    } else if (buoy < -15.0) {
      // Stopped by trade-wind inversion or tropopause cap
      break;
    }
  }
  let cinEnt = select(9999.0, cinEntRaw, hasEntPos);

  // 5c. Deep Precipitating Convection with Detrainment Pre-Conditioning, Top-Heavy
  //     Warm-Core Heating & Scale-Aware Core Saturation Preservation vs. Shallow Cumulus
  var precipConv: f32 = 0.0;
  var didDeep: bool = false;

  if (capeEnt > 35.0 && lnbEnt <= 5u && cinEnt < 110.0) {
    let cinGate = exp(-cinEnt / 45.0);
    // Smooth ascent factor [0..1] across -omegaMid = 0.01 -> 0.12 Pa/s:
    //  - Ambient air: tau = 3.0 hr, rhTarget ~ 0.80, qTgtSfc = 0.84 (Earth-like T2m & CAPE cap)
    //  - Ascending vortex core: tau -> 75 min, rhTarget -> 0.92, qTgtSfc -> 0.92 (preserves high
    //    WISHE boundary-layer theta_e and near-saturated moist-adiabatic eyewall ascent!)
    let coreT = clamp((-omegaMid - 0.01) / 0.11, 0.0, 1.0);
    let coreFrac = coreT * coreT * (3.0 - 2.0 * coreT);
    let tauDeep = 10800.0 - 6300.0 * coreFrac;
    let alphaDeep = (1.0 - exp(-dtPhys / tauDeep)) * cinGate;

    var posQ: f32 = 0.0;
    var negQ: f32 = 0.0;
    var sumCpMw: f32 = 0.0;
    for (var k: u32 = lnbEnt; k < K_SFC; k = k + 1u) {
      let mK = dp[k] / GRAVITY;
      var rhAmb: f32 = 0.80;
      if (k <= 4u) {
        rhAmb = 0.78;
      } else if (k >= 9u) {
        rhAmb = 0.83;
      }
      let rhTarget = rhAmb + (0.92 - rhAmb) * coreFrac;
      let qTgt = rhTarget * satSpecHumidity(tAir[k], pMid[k]);
      let eDiff = L_VAPOR * (qAir[k] - qTgt) * mK;
      if (eDiff >= 0.0) {
        posQ = posQ + eDiff;
      } else {
        negQ = negQ - eDiff;
      }

      // Top-heavy buoyancy-weighted vertical heating (peaks in 250-450 hPa upper trop where
      // hydrostatic pressure falls and k=2 outflow gain maximum leverage per Joule)
      let dTBuoy = max(0.0, tEnt[k] - tAir[k]);
      let topBoost = 1.0 + 0.65 * max(0.0, 1.0 - pMid[k] / ps);
      let wk = dTBuoy * topBoost + select(0.05, 0.15, k <= 7u);
      sumCpMw = sumCpMw + CP_DRY * mK * wk;
    }

    // Export excess subcloud moisture upward into free-tropospheric latent heating without
    // heating k=11; inside ascending cores rhSfcTgt -> 0.92 preserves high eyewall theta_e
    let mSfcC = dp[K_SFC] / GRAVITY;
    let rhSfcTgt = 0.84 + 0.08 * coreFrac;
    let qTgtSfc = rhSfcTgt * satSpecHumidity(tAir[K_SFC], pMid[K_SFC]);
    let dqSfcEx = max(0.0, qAir[K_SFC] - qTgtSfc);
    let sfcExportFrac: f32 = 0.60;
    let dESfcRate = sfcExportFrac * L_VAPOR * dqSfcEx * mSfcC;
    let posQTot = posQ + dESfcRate;

    // Capped mid-level detrainment moistening: dry mid-tropospheric layers are moistened
    // using at most 40% of available excess moisture so developing tropical waves precipitate,
    // pre-condition the 300-400 km vortex envelope, and strictly conserve column MSE & water!
    var detrainScale: f32 = 0.0;
    if (negQ > 1e-6) {
      detrainScale = min(1.0, (0.40 * posQTot) / negQ);
    }
    let deltaQTot = posQTot - detrainScale * negQ;

    if (deltaQTot > 0.0 && sumCpMw > 0.0) {
      let rawScale = deltaQTot / sumCpMw;
      let effScale = min(rawScale, 1.8);
      let alphaQ = alphaDeep * (effScale / rawScale);
      for (var k: u32 = lnbEnt; k < K_SFC; k = k + 1u) {
        var rhAmb: f32 = 0.80;
        if (k <= 4u) {
          rhAmb = 0.78;
        } else if (k >= 9u) {
          rhAmb = 0.83;
        }
        let rhTarget = rhAmb + (0.92 - rhAmb) * coreFrac;
        let qTgt = rhTarget * satSpecHumidity(tAir[k], pMid[k]);
        let dTBuoy = max(0.0, tEnt[k] - tAir[k]);
        let topBoost = 1.0 + 0.65 * max(0.0, 1.0 - pMid[k] / ps);
        let wk = dTBuoy * topBoost + select(0.05, 0.15, k <= 7u);
        tAir[k] = clamp(tAir[k] + alphaDeep * effScale * wk, 160.0, 360.0);
        let dqK = qTgt - qAir[k];
        let qStep = select(alphaQ * detrainScale * dqK, alphaQ * dqK, dqK <= 0.0);
        qAir[k] = max(0.0, qAir[k] + qStep);
      }
      qAir[K_SFC] = max(0.0, qAir[K_SFC] - sfcExportFrac * alphaQ * dqSfcEx);
      precipConv = (alphaQ * deltaQTot) / (L_VAPOR * dtPhys);
      didDeep = true;
    }
  }

  if (!didDeep && hasEntPos && lnbEnt < K_SFC) {
    let kTopSh = max(lnbEnt, K_SHALLOW_TOP);
    let rhSh: f32 = 0.78;
    let alphaSh = 0.45 * (1.0 - exp(-dtPhys / 10800.0));

    var deltaH: f32 = 0.0;
    var sumCpM: f32 = 0.0;
    var sumM: f32 = 0.0;
    var sumQdiff: f32 = 0.0;
    for (var k: u32 = kTopSh; k <= K_SFC; k = k + 1u) {
      let mK = dp[k] / GRAVITY;
      let qTgt = rhSh * satSpecHumidity(tEnt[k], pMid[k]);
      deltaH = deltaH + CP_DRY * (tEnt[k] - tAir[k]) * mK;
      sumCpM = sumCpM + CP_DRY * mK;
      sumQdiff = sumQdiff + (qTgt - qAir[k]) * mK;
      sumM = sumM + mK;
    }
    if (deltaH > 0.0 && sumCpM > 0.0) {
      let shiftQ = sumQdiff / max(1.0, sumM);
      let shiftT = -deltaH / sumCpM;
      for (var k: u32 = kTopSh; k <= K_SFC; k = k + 1u) {
        let qTgt = rhSh * satSpecHumidity(tEnt[k], pMid[k]) - shiftQ;
        tAir[k] = tAir[k] + alphaSh * (tEnt[k] + shiftT - tAir[k]);
        qAir[k] = max(0.0, qAir[k] + alphaSh * (qTgt - qAir[k]));
      }
      // Cloud-top entrainment drying across trade inversion (kTopSh - 1 <-> kTopSh),
      // gated to humid cumulus tops (rhTop > 0.78) so dry continents stay cloud-free aloft
      if (kTopSh > 1u) {
        let kAbv = kTopSh - 1u;
        let rhTop = qAir[kTopSh] / max(1e-6, satSpecHumidity(tAir[kTopSh], pMid[kTopSh]));
        let rhAbv = qAir[kAbv] / max(1e-6, satSpecHumidity(tAir[kAbv], pMid[kAbv]));
        if (rhTop > 0.78 && rhAbv < 0.72) {
          let entGate = clamp((rhTop - 0.78) / 0.22, 0.0, 1.0);
          let mAbv = dp[kAbv] / GRAVITY;
          let mTop = dp[kTopSh] / GRAVITY;
          let dM = 0.10 * entGate * alphaSh * min(mAbv, mTop);
          let thAbv = tAir[kAbv] / exner[kAbv];
          let thTop = tAir[kTopSh] / exner[kTopSh];
          let dTh = thAbv - thTop;
          let dQ = qAir[kAbv] - qAir[kTopSh];
          tAir[kAbv] = clamp((thAbv - (dM / mAbv) * dTh) * exner[kAbv], 160.0, 360.0);
          tAir[kTopSh] = clamp((thTop + (dM / mTop) * dTh) * exner[kTopSh], 160.0, 360.0);
          qAir[kAbv] = max(0.0, qAir[kAbv] - (dM / mAbv) * dQ);
          qAir[kTopSh] = max(0.0, qAir[kTopSh] + (dM / mTop) * dQ);
        }
      }
    }
  }

  // 6. Prognostic Mixed-Layer Ocean / Land Surface Temperature & Soil Moisture Update
  let totalPrecip = max(0.0, precipLs + precipConv);
  let netSfcFlux = swSfcAbs + downLw[12u] - upLw[12u] - shFlux - lhFlux;
  var cSfc: f32 = u.cLand;
  if (landFrac < 0.5) {
    // Pure wind-stress mixed-layer deepening (Kraus-Turner, asymmetric 8h deepen / 36h shoal):
    // Keeps short-year seasonal depth in calm trades & light-wind ITCZ (exact seasonal ITCZ lag),
    // while deepening smoothly to ~42 m under spinning tropical storms & gales (vSfc > 9.5 m/s)
    // so storms do not rapidly chill their own warm pool, with zero diurnal bias.
    let wWindT = clamp((vSfcMag - 9.5) / 10.5, 0.0, 1.0);
    let wWind = wWindT * wWindT * (3.0 - 2.0 * wWindT);
    let hTarget = u.hOceanBase + (u.hOceanStorm - u.hOceanBase) * wWind;
    var hMix = sc3.z;
    if (hMix < 1.0) {
      hMix = u.hOceanBase;
    }
    let tauMix = select(129600.0, 28800.0, hTarget >= hMix);
    hMix = hMix + (1.0 - exp(-dtPhys / tauMix)) * (hTarget - hMix);
    hMix = clamp(hMix, u.hOceanBase, u.hOceanStorm);
    sc3.z = hMix;
    surfPool[scratchIdx] = sc3;
    cSfc = RHO_WATER * CP_WATER * hMix;
  }
  var dTsDt = netSfcFlux / cSfc;
  if (landFrac < 0.5) {
    dTsDt = dTsDt + ocnDiffRate;
  }
  tSfc = clamp(tSfc + dtPhys * dTsDt, 225.0, 335.0);

  if (landFrac >= 0.5) {
    wSoil = clamp(wSoil + dtPhys * (totalPrecip - evapMassFlux), 0.0, wMaxSoil);
  } else {
    wSoil = wMaxSoil;
  }

  // Update layer clouds with active deep convective tower / anvil cloud
  // (including resolved saturated convective eyewalls where cape > 250 J/kg)
  let tropPrecip = precipConv + select(0.0, precipLs, cape > 250.0);
  let convCloud = clamp((tropPrecip * 86400.0 - 1.5) / 22.0, 0.0, 0.95);
  if ((didDeep || (cape > 250.0 && precipLs > 0.0)) && convCloud > 0.0) {
    let kCloudTop = select(min(lnbEnt, 3u), lnbEnt, didDeep);
    let kAnvilBot = min(5u, kCloudTop + 2u);
    for (var k: u32 = kCloudTop; k <= 9u; k = k + 1u) {
      if (k >= 2u) {
        let wC = select(0.65, 1.0, k <= kAnvilBot);
        cloudLvl[k] = max(cloudLvl[k], convCloud * wC);
      }
    }
  }
  cloudHigh = max(cloudLvl[2u], max(cloudLvl[3u], cloudLvl[4u]));
  cloudMid = max(max(cloudLvl[5u], cloudLvl[6u]), max(cloudLvl[7u], cloudLvl[8u]));
  cloudLow = max(cloudLvl[9u], max(cloudLvl[10u], cloudLvl[11u]));
  colCloud = 1.0 - (1.0 - cloudLow) * (1.0 - cloudMid) * (1.0 - cloudHigh);

  surfPool[c] = vec4<f32>(ps, tSfc, wSoil, totalPrecip);

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sIdx = (c * NUM_LEVELS + k) * 2u;
    var qd = statePool[sIdx + 1u];
    statePool[sIdx] = vec4<f32>(vx[k], vy[k], vz[k], clamp(tAir[k] / exner[k], 160.0, 750.0));
    qd.x = clamp(qAir[k], 0.0, 0.06);
    qd.w = cloudLvl[k];
    statePool[sIdx + 1u] = qd;
  }

  // 7. Sailing & Subgrid Thunderstorm Diagnostics
  let r10 = clamp(log(10.0 / z0) / log(zSfc / z0), 0.42, 0.90);
  let v10 = vec3<f32>(vx[K_SFC], vy[K_SFC], vz[K_SFC]) * r10;

  let t2m = 0.65 * tAir[K_SFC] + 0.35 * tSfc;
  let tMeanCol = max(255.0, t2m + 0.00325 * elev);
  let mslp = ps * exp((GRAVITY * elev) / (R_DRY * tMeanCol));

  let deepShear = length(vec3<f32>(
    vx[K_SHEAR_TOP] - vx[K_SFC],
    vy[K_SHEAR_TOP] - vy[K_SFC],
    vz[K_SHEAR_TOP] - vz[K_SFC],
  ));
  let v500Mag = length(vec3<f32>(vx[K_500], vy[K_500], vz[K_500]));
  let omega700 = statePool[(c * NUM_LEVELS + K_700) * 2u + 1u].z;

  let precipMmDay = totalPrecip * 86400.0;
  let fCape = clamp((cape - 180.0) / 1600.0, 0.0, 1.4);
  let fCin = exp(-cin / 120.0);
  let fLift = clamp(0.10 + max(0.0, -omega700) / 0.09 + (tropPrecip * 86400.0) / 22.0, 0.0, 1.5);
  let fShear = 0.78 + 0.018 * min(35.0, deepShear);
  let stormIdx = clamp(fCape * fCin * fLift * fShear, 0.0, 1.0);
  let gustBoost = stormIdx * min(20.0, 0.34 * sqrt(2.0 * max(0.0, cape)));

  let dBase = c * 4u;
  diag2d[dBase + 0u] = vec4<f32>(v10, mslp);
  diag2d[dBase + 1u] = vec4<f32>(cape, cin, stormIdx, precipMmDay);
  diag2d[dBase + 2u] = vec4<f32>(colCloud, deepShear, v500Mag, omega700);
  var d3 = diag2d[dBase + 3u];
  d3.x = t2m;
  d3.y = sToa;
  d3.z = gustBoost;
  diag2d[dBase + 3u] = d3;
}

// =========================================================================
// Pass P3: Hourly Barometer Pressure Tendency Snapshot (Pa/hr)
// =========================================================================
@compute @workgroup_size(64)
fn snapshotBarometer(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }
  let ps = surfPool[c].x;
  let scratchIdx = 3u * u.numCells + c;
  var sc = surfPool[scratchIdx];
  let prevPs = sc.y;
  if (prevPs > 10000.0 && u.baroDtHr > 1e-4) {
    var d3 = diag2d[c * 4u + 3u];
    d3.w = (ps - prevPs) / u.baroDtHr;
    diag2d[c * 4u + 3u] = d3;
  }
  sc.y = ps;
  surfPool[scratchIdx] = sc;
}
`,hs=64,Ne=256,Sn=16;async function ps(v,t,n){const e=v.createShaderModule({code:t,label:n}),a=(await e.getCompilationInfo()).messages.filter(o=>o.type==="error");if(a.length>0){const o=a.map(i=>`${n}:${i.lineNum}:${i.linePos} ${i.message}`).join(`
`);throw new Error(`WGSL compilation error in ${n}:
${o}`)}return e}class _n{constructor(t,n,e,s,a,o){f(this,"device");f(this,"grid");f(this,"params");f(this,"dtDyn");f(this,"physicsInterval");f(this,"enablePhysics");f(this,"enableHyperdiff");f(this,"nu4");f(this,"simTimeSec",0);f(this,"stepCount",0);f(this,"prevBaroSec",0);f(this,"cellGeomBuffer");f(this,"edgeGeomBuffer");f(this,"statePoolBuffer");f(this,"surfPoolBuffer");f(this,"gradBuffer");f(this,"diag2dBuffer");f(this,"readSurfBuffer");f(this,"readDiagBuffer");f(this,"readState0Buffer");f(this,"dynStageUniforms");f(this,"physUniformRing");f(this,"pHydro");f(this,"pGrad");f(this,"pFlux");f(this,"pHdPrep");f(this,"pHdLap");f(this,"pHdApply");f(this,"pDiagOnly");f(this,"pOceanDiff");f(this,"pColPhys");f(this,"pBaroSnap");f(this,"dynBindGroups");f(this,"physBindGroup");f(this,"wgCols");f(this,"wgFluxCols");f(this,"wg3D");f(this,"stateSlotBytes");f(this,"surfSlotBytes");f(this,"diagBytes");f(this,"readbackQueue",Promise.resolve());f(this,"destroyed",!1);this.device=t,this.grid=n,this.params={...e},this.dtDyn=s.dtDyn??xs(n.N,e.radiusM),this.physicsInterval=Math.max(1,s.physicsInterval??3),this.enablePhysics=s.enablePhysics??!0,this.enableHyperdiff=s.enableHyperdiff??!0;const i=s.hyperdiffTauSec??36e3,r=Math.pow(n.meanDxM,4),h=.18*Math.pow(n.minDxM,4)/(64*this.dtDyn);this.nu4=Math.min(h,r/(64*i));const c=n.numCells,p=c*R;this.wgCols=Math.ceil(c/64),this.wgFluxCols=Math.ceil(c/8),this.wg3D=Math.ceil(p/64),this.stateSlotBytes=p*Gt*4,this.surfSlotBytes=c*gt*4,this.diagBytes=c*Ce*4,this.cellGeomBuffer=t.createBuffer({label:"nwp-cellGeom",size:n.cellGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),t.queue.writeBuffer(this.cellGeomBuffer,0,n.cellGeom.buffer,n.cellGeom.byteOffset,n.cellGeom.byteLength),this.edgeGeomBuffer=t.createBuffer({label:"nwp-edgeGeom",size:n.edgeGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),t.queue.writeBuffer(this.edgeGeomBuffer,0,n.edgeGeom.buffer,n.edgeGeom.byteOffset,n.edgeGeom.byteLength),this.statePoolBuffer=t.createBuffer({label:"nwp-statePool",size:this.stateSlotBytes*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.surfPoolBuffer=t.createBuffer({label:"nwp-surfPool",size:this.surfSlotBytes*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.gradBuffer=t.createBuffer({label:"nwp-grad3d",size:p*Pn*4,usage:GPUBufferUsage.STORAGE}),this.diag2dBuffer=t.createBuffer({label:"nwp-diag2d",size:this.diagBytes,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.readSurfBuffer=t.createBuffer({label:"nwp-readSurf",size:this.surfSlotBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.readDiagBuffer=t.createBuffer({label:"nwp-readDiag",size:this.diagBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.readState0Buffer=t.createBuffer({label:"nwp-readState0",size:this.stateSlotBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.dynStageUniforms=[0,1,2].map(l=>t.createBuffer({label:`nwp-dynU-stage${l}`,size:hs,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})),this.physUniformRing=t.createBuffer({label:"nwp-physU-ring",size:Sn*Ne,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});const x=t.createBindGroupLayout({label:"nwp-dyn-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),d=t.createPipelineLayout({bindGroupLayouts:[x]}),g=t.createBindGroupLayout({label:"nwp-phys-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform",hasDynamicOffset:!0}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),y=t.createPipelineLayout({bindGroupLayouts:[g]});this.pHydro=t.createComputePipeline({label:"nwp-hydro",layout:d,compute:{module:a,entryPoint:"computeHydrostatic"}}),this.pGrad=t.createComputePipeline({label:"nwp-grad",layout:d,compute:{module:a,entryPoint:"computeGradients"}}),this.pFlux=t.createComputePipeline({label:"nwp-flux",layout:d,compute:{module:a,entryPoint:"computeFluxAndStage"}}),this.pHdPrep=t.createComputePipeline({label:"nwp-hd-prep",layout:d,compute:{module:a,entryPoint:"hyperdiffPrep"}}),this.pHdLap=t.createComputePipeline({label:"nwp-hd-lap",layout:d,compute:{module:a,entryPoint:"hyperdiffLap"}}),this.pHdApply=t.createComputePipeline({label:"nwp-hd-apply",layout:d,compute:{module:a,entryPoint:"hyperdiffApply"}}),this.pDiagOnly=t.createComputePipeline({label:"nwp-diag-only",layout:d,compute:{module:a,entryPoint:"updateDiagnostics"}}),this.pOceanDiff=t.createComputePipeline({label:"nwp-ocean-diff",layout:y,compute:{module:o,entryPoint:"computeOceanHeatDiff"}}),this.pColPhys=t.createComputePipeline({label:"nwp-col-phys",layout:y,compute:{module:o,entryPoint:"stepColumnPhysics"}}),this.pBaroSnap=t.createComputePipeline({label:"nwp-baro-snap",layout:y,compute:{module:o,entryPoint:"snapshotBarometer"}}),this.dynBindGroups=this.dynStageUniforms.map((l,m)=>t.createBindGroup({label:`nwp-dyn-bg-${m}`,layout:x,entries:[{binding:0,resource:{buffer:l}},{binding:1,resource:{buffer:this.cellGeomBuffer}},{binding:2,resource:{buffer:this.edgeGeomBuffer}},{binding:3,resource:{buffer:this.statePoolBuffer}},{binding:4,resource:{buffer:this.surfPoolBuffer}},{binding:5,resource:{buffer:this.gradBuffer}},{binding:6,resource:{buffer:this.diag2dBuffer}}]})),this.physBindGroup=t.createBindGroup({label:"nwp-phys-bg",layout:g,entries:[{binding:0,resource:{buffer:this.physUniformRing,offset:0,size:64}},{binding:1,resource:{buffer:this.cellGeomBuffer}},{binding:2,resource:{buffer:this.edgeGeomBuffer}},{binding:3,resource:{buffer:this.statePoolBuffer}},{binding:4,resource:{buffer:this.surfPoolBuffer}},{binding:5,resource:{buffer:this.diag2dBuffer}}]}),this.uploadDynamicsUniforms()}static async create(t,n,e,s={}){const[a,o]=await Promise.all([ps(t,Ys,"nwpDynamics.wgsl"),ps(t,Qs,"nwpPhysics.wgsl")]);return new _n(t,n,e,s,a,o)}uploadGeometry(){this.device.queue.writeBuffer(this.cellGeomBuffer,0,this.grid.cellGeom.buffer,this.grid.cellGeom.byteOffset,this.grid.cellGeom.byteLength)}uploadFromCpu(t){this.simTimeSec=t.simTimeSec,this.stepCount=t.stepCount,this.prevBaroSec=t.simTimeSec,this.params={...t.params},this.uploadDynamicsUniforms(),this.device.queue.writeBuffer(this.statePoolBuffer,0,t.state3d.buffer,t.state3d.byteOffset,t.state3d.byteLength),this.device.queue.writeBuffer(this.surfPoolBuffer,0,t.surf2d.buffer,t.surf2d.byteOffset,t.surf2d.byteLength);const n=new Float32Array(this.grid.numCells*gt);for(let e=0;e<this.grid.numCells;e++)n[e*gt+1]=t.surf2d[e*gt+0],n[e*gt+2]=t.oceanMixDepth[e];this.device.queue.writeBuffer(this.surfPoolBuffer,this.surfSlotBytes*3,n.buffer,n.byteOffset,n.byteLength),this.device.queue.writeBuffer(this.diag2dBuffer,0,t.diag2d.buffer,t.diag2d.byteOffset,t.diag2d.byteLength)}updateParams(t){this.params={...t},this.uploadDynamicsUniforms()}uploadDynamicsUniforms(){const t=Xe(this.simTimeSec,this.params),n=2*Math.PI/this.params.dayLengthSec,e=[[0,0,1,0],[0,1,2,1],[0,2,0,2]];for(let s=0;s<3;s++){const[a,o,i,r]=e[s],h=new ArrayBuffer(hs),c=new Uint32Array(h),p=new Float32Array(h);c[0]=this.grid.numCells,c[1]=a,c[2]=o,c[3]=i,c[4]=r,c[5]=0,c[6]=0,c[7]=0,p[8]=this.dtDyn,p[9]=n,p[10]=this.params.radiusM,p[11]=this.nu4,p[12]=t.sunX,p[13]=t.sunY,p[14]=t.sunZ,p[15]=this.params.solarConstant,this.device.queue.writeBuffer(this.dynStageUniforms[s],0,h)}}writePhysUniform(t,n,e,s,a){const o=Xe(e,this.params),i=this.params.oceanMixedLayerM,r=Math.max(i,42),h=75e4,c=365.25/Math.max(20,this.params.yearDays),p=Math.min(45e3*c,.15*this.grid.minDxM*this.grid.minDxM/Math.max(1,s)),x=new Uint32Array(t,n,16),d=new Float32Array(t,n,16);x[0]=this.grid.numCells,x[1]=this.params.diurnalCycle?1:0,x[2]=0,x[3]=0,d[4]=s,d[5]=this.params.solarConstant,d[6]=o.sunX,d[7]=o.sunY,d[8]=o.sunZ,d[9]=Math.sin(o.declRad),d[10]=Math.cos(o.declRad),d[11]=i,d[12]=h,d[13]=p,d[14]=a,d[15]=r}stepMany(t){if(this.destroyed||t<=0)return;let n=t;const e=Sn*this.physicsInterval;for(;n>0;){const s=Math.min(n,e);this.submitBatch(s),n-=s}}submitBatch(t){const n=this.dtDyn,e=n*this.physicsInterval,s=new ArrayBuffer(Sn*Ne),a=[];let o=0,i=this.simTimeSec,r=this.stepCount,h=this.prevBaroSec;for(let c=0;c<t;c++){r++,i+=n;const p=this.enablePhysics&&r%this.physicsInterval===0,x=i-h>=3600,d=(p?1:0)+(x&&!p?1:0);if(o+d>Sn){this.executePlannedBatch(a,s,o),this.submitBatch(t-c);return}let g=-1,y=-1,l=0;x&&(l=(i-h)/3600,h=i),(p||x)&&(g=o++,y=g,this.writePhysUniform(s,g*Ne,i,e,l)),a.push({runPhysics:p,physSlot:g,runBaro:x,baroSlot:y})}this.simTimeSec=i,this.stepCount=r,this.prevBaroSec=h,this.executePlannedBatch(a,s,o)}executePlannedBatch(t,n,e){e>0&&this.device.queue.writeBuffer(this.physUniformRing,0,n,0,e*Ne);const s=this.device.createCommandEncoder({label:"nwp-batch"}),a=s.beginComputePass({label:"nwp-compute-pass"});for(let o=0;o<t.length;o++){const i=t[o];for(let r=0;r<3;r++)a.setBindGroup(0,this.dynBindGroups[r]),a.setPipeline(this.pHydro),a.dispatchWorkgroups(this.wgCols),a.setPipeline(this.pGrad),a.dispatchWorkgroups(this.wg3D),a.setPipeline(this.pFlux),a.dispatchWorkgroups(this.wgFluxCols);if(this.enableHyperdiff&&(a.setBindGroup(0,this.dynBindGroups[0]),a.setPipeline(this.pHdPrep),a.dispatchWorkgroups(this.wg3D),a.setPipeline(this.pHdLap),a.dispatchWorkgroups(this.wg3D),a.setPipeline(this.pHdApply),a.dispatchWorkgroups(this.wg3D)),i.runPhysics){const r=i.physSlot*Ne;a.setBindGroup(0,this.physBindGroup,[r]),a.setPipeline(this.pOceanDiff),a.dispatchWorkgroups(this.wgCols),a.setPipeline(this.pColPhys),a.dispatchWorkgroups(this.wgCols)}else!this.enablePhysics&&o===t.length-1&&(a.setBindGroup(0,this.dynBindGroups[0]),a.setPipeline(this.pHydro),a.dispatchWorkgroups(this.wgCols),a.setPipeline(this.pDiagOnly),a.dispatchWorkgroups(this.wgCols));if(i.runBaro){const r=i.baroSlot*Ne;a.setBindGroup(0,this.physBindGroup,[r]),a.setPipeline(this.pBaroSnap),a.dispatchWorkgroups(this.wgCols)}}a.end(),this.device.queue.submit([s.finish()])}readbackSurfaceAndDiag(){const t=()=>({surf2d:new Float32Array(this.grid.numCells*gt),diag2d:new Float32Array(this.grid.numCells*Ce)}),n=this.readbackQueue.then(async()=>{if(this.destroyed)return t();const e=this.device.createCommandEncoder({label:"nwp-readback-2d"});e.copyBufferToBuffer(this.surfPoolBuffer,0,this.readSurfBuffer,0,this.surfSlotBytes),e.copyBufferToBuffer(this.diag2dBuffer,0,this.readDiagBuffer,0,this.diagBytes),this.device.queue.submit([e.finish()]);try{await Promise.all([this.readSurfBuffer.mapAsync(GPUMapMode.READ),this.readDiagBuffer.mapAsync(GPUMapMode.READ)])}catch(o){if(this.destroyed)return t();throw o}if(this.destroyed)return t();const s=new Float32Array(this.readSurfBuffer.getMappedRange().slice(0)),a=new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));return this.readSurfBuffer.unmap(),this.readDiagBuffer.unmap(),{surf2d:s,diag2d:a}});return this.readbackQueue=n.catch(()=>{}),n}readbackFullState(){const t=()=>({state3d:new Float32Array(this.grid.numCells*R*Gt),surf2d:new Float32Array(this.grid.numCells*gt),diag2d:new Float32Array(this.grid.numCells*Ce)}),n=this.readbackQueue.then(async()=>{if(this.destroyed)return t();const e=this.device.createCommandEncoder({label:"nwp-readback-full"});e.copyBufferToBuffer(this.statePoolBuffer,0,this.readState0Buffer,0,this.stateSlotBytes),e.copyBufferToBuffer(this.surfPoolBuffer,0,this.readSurfBuffer,0,this.surfSlotBytes),e.copyBufferToBuffer(this.diag2dBuffer,0,this.readDiagBuffer,0,this.diagBytes),this.device.queue.submit([e.finish()]);try{await Promise.all([this.readState0Buffer.mapAsync(GPUMapMode.READ),this.readSurfBuffer.mapAsync(GPUMapMode.READ),this.readDiagBuffer.mapAsync(GPUMapMode.READ)])}catch(i){if(this.destroyed)return t();throw i}if(this.destroyed)return t();const s=new Float32Array(this.readState0Buffer.getMappedRange().slice(0)),a=new Float32Array(this.readSurfBuffer.getMappedRange().slice(0)),o=new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));return this.readState0Buffer.unmap(),this.readSurfBuffer.unmap(),this.readDiagBuffer.unmap(),{state3d:s,surf2d:a,diag2d:o}});return this.readbackQueue=n.catch(()=>{}),n}async profileSteps(t,n=6){const e=()=>({gridN:this.grid.N,numCells:this.grid.numCells,usedTimestampQuery:this.device.features.has("timestamp-query"),profiledSteps:0,singlePassBatchSteps:t,singlePassMsPerStep:0,singlePassMaxStepsPerSec:0,splitPassWallMsPerStep:0,sumKernelsMsPerStep:0,kernels:[]}),s=this.readbackQueue.then(async()=>{if(this.destroyed)return e();const a=this.device.features.has("timestamp-query"),o=Math.max(this.physicsInterval,Math.min(Sn*this.physicsInterval,t));await this.device.queue.onSubmittedWorkDone();const i=performance.now();this.stepMany(o),this.stepMany(o),await this.device.queue.onSubmittedWorkDone();const r=(performance.now()-i)/(2*o),h=r>0?1e3/r:0;if(this.destroyed)return e();const c=Math.max(this.physicsInterval,Math.min(12,n)),p=this.dtDyn,x=p*this.physicsInterval;if(!a){const N=this.enablePhysics,O=this.enableHyperdiff,L=async(Y,H,F)=>{this.enablePhysics=Y,this.enableHyperdiff=H,await this.device.queue.onSubmittedWorkDone();const E=performance.now();return this.stepMany(F),await this.device.queue.onSubmittedWorkDone(),(performance.now()-E)/F},T=await L(!1,!1,c),k=await L(!1,!0,c),I=await L(!0,!0,c);this.enablePhysics=N,this.enableHyperdiff=O;const G=Math.max(0,k-T),$=Math.max(0,I-k),V=Math.max(1e-6,T+G+$),it=[{name:"RK3 Dynamics (all)",calls:c*9,totalMs:T*c,msPerStep:T,msPerCall:T/9,pct:100*T/V},{name:"Hyperdiffusion (∇⁴)",calls:c*3,totalMs:G*c,msPerStep:G,msPerCall:G/3,pct:100*G/V},{name:"Column Physics + Ocn",calls:Math.max(1,Math.floor(c/this.physicsInterval))*2,totalMs:$*c,msPerStep:$,msPerCall:$*this.physicsInterval,pct:100*$/V}].sort((Y,H)=>H.msPerStep-Y.msPerStep);return{gridN:this.grid.N,numCells:this.grid.numCells,usedTimestampQuery:!1,profiledSteps:c,singlePassBatchSteps:o,singlePassMsPerStep:r,singlePassMaxStepsPerSec:h,splitPassWallMsPerStep:I,sumKernelsMsPerStep:V,kernels:it}}const d=new ArrayBuffer(Sn*Ne),g=[];let y=0,l=this.simTimeSec,m=this.stepCount,C=this.prevBaroSec;for(let N=0;N<c;N++){m++,l+=p;const O=this.enablePhysics&&m%this.physicsInterval===0,L=l-C>=3600;let T=-1,k=-1,I=0;L&&(I=(l-C)/3600,C=l),(O||L)&&(T=y++,k=T,this.writePhysUniform(d,T*Ne,l,x,I)),g.push({runPhysics:O,physSlot:T,runBaro:L,baroSlot:k})}this.simTimeSec=l,this.stepCount=m,this.prevBaroSec=C,y>0&&this.device.queue.writeBuffer(this.physUniformRing,0,d,0,y*Ne);let P=0;for(const N of g)P+=9,this.enableHyperdiff&&(P+=3),N.runPhysics&&(P+=2),N.runBaro&&(P+=1);const b=P*2,w=this.device.createQuerySet({label:"nwp-profile-ts",type:"timestamp",count:b}),S=this.device.createBuffer({label:"nwp-profile-ts-resolve",size:b*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),M=this.device.createBuffer({label:"nwp-profile-ts-read",size:b*8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),q=[];try{await this.device.queue.onSubmittedWorkDone();const N=performance.now(),O=this.device.createCommandEncoder({label:"nwp-profile-batch"});let L=0;const T=(H,F,E,tt,st)=>{const D=O.beginComputePass({label:`prof-${H}`,timestampWrites:{querySet:w,beginningOfPassWriteIndex:L,endOfPassWriteIndex:L+1}});L+=2,q.push(H),st?D.setBindGroup(0,F,st):D.setBindGroup(0,F),D.setPipeline(E),D.dispatchWorkgroups(tt),D.end()};for(let H=0;H<g.length;H++){const F=g[H];for(let E=0;E<3;E++){const tt=this.dynBindGroups[E];T("computeHydrostatic",tt,this.pHydro,this.wgCols),T("computeGradients",tt,this.pGrad,this.wg3D),T("computeFluxAndStage",tt,this.pFlux,this.wgFluxCols)}if(this.enableHyperdiff){const E=this.dynBindGroups[0];T("hyperdiffPrep",E,this.pHdPrep,this.wg3D),T("hyperdiffLap",E,this.pHdLap,this.wg3D),T("hyperdiffApply",E,this.pHdApply,this.wg3D)}if(F.runPhysics){const E=[F.physSlot*Ne];T("computeOceanHeatDiff",this.physBindGroup,this.pOceanDiff,this.wgCols,E),T("stepColumnPhysics",this.physBindGroup,this.pColPhys,this.wgCols,E)}if(F.runBaro){const E=[F.baroSlot*Ne];T("snapshotBarometer",this.physBindGroup,this.pBaroSnap,this.wgCols,E)}}O.resolveQuerySet(w,0,b,S,0),O.copyBufferToBuffer(S,0,M,0,b*8),this.device.queue.submit([O.finish()]),await this.device.queue.onSubmittedWorkDone();const k=(performance.now()-N)/c;if(this.destroyed)return e();await M.mapAsync(GPUMapMode.READ);const I=new BigUint64Array(M.getMappedRange().slice(0));M.unmap();const G=new Map;let $=0;for(let H=0;H<q.length;H++){const F=I[H*2],E=I[H*2+1],tt=E>=F?Number(E-F):0;$+=tt;const st=G.get(q[H])??{calls:0,ns:0};st.calls+=1,st.ns+=tt,G.set(q[H],st)}const V=$/1e6,it=V/c,Y=Array.from(G.entries()).map(([H,F])=>{const E=F.ns/1e6;return{name:H,calls:F.calls,totalMs:E,msPerStep:E/c,msPerCall:E/Math.max(1,F.calls),pct:V>0?100*E/V:0}}).sort((H,F)=>F.msPerStep-H.msPerStep);return{gridN:this.grid.N,numCells:this.grid.numCells,usedTimestampQuery:!0,profiledSteps:c,singlePassBatchSteps:o,singlePassMsPerStep:r,singlePassMaxStepsPerSec:h,splitPassWallMsPerStep:k,sumKernelsMsPerStep:it,kernels:Y}}finally{w.destroy(),S.destroy(),M.destroy()}});return this.readbackQueue=s.catch(()=>{}),s}destroy(){this.destroyed=!0,this.cellGeomBuffer.destroy(),this.edgeGeomBuffer.destroy(),this.statePoolBuffer.destroy(),this.surfPoolBuffer.destroy(),this.gradBuffer.destroy(),this.diag2dBuffer.destroy(),this.readSurfBuffer.destroy(),this.readDiagBuffer.destroy(),this.readState0Buffer.destroy(),this.physUniformRing.destroy();for(const t of this.dynStageUniforms)t.destroy()}}class he{constructor(t){f(this,"perm",new Uint8Array(512));const n=gs(t^2654435769),e=new Uint8Array(256);for(let s=0;s<256;s++)e[s]=s;for(let s=255;s>0;s--){const a=Math.floor(n()*(s+1)),o=e[s];e[s]=e[a],e[a]=o}for(let s=0;s<512;s++)this.perm[s]=e[s&255]}static fade(t){return t*t*t*(t*(t*6-15)+10)}static grad(t,n,e,s){const a=t&15,o=a<8?n:e,i=a<4?e:a===12||a===14?n:s;return((a&1)===0?o:-o)+((a&2)===0?i:-i)}sample(t,n,e){const s=Math.floor(t),a=Math.floor(n),o=Math.floor(e),i=s&255,r=a&255,h=o&255,c=t-s,p=n-a,x=e-o,d=he.fade(c),g=he.fade(p),y=he.fade(x),l=this.perm,m=l[i]+r,C=l[m]+h,P=l[m+1]+h,b=l[i+1]+r,w=l[b]+h,S=l[b+1]+h,M=he.grad(l[C],c,p,x),q=he.grad(l[w],c-1,p,x),N=he.grad(l[P],c,p-1,x),O=he.grad(l[S],c-1,p-1,x),L=he.grad(l[C+1],c,p,x-1),T=he.grad(l[w+1],c-1,p,x-1),k=he.grad(l[P+1],c,p-1,x-1),I=he.grad(l[S+1],c-1,p-1,x-1),G=M+d*(q-M),$=N+d*(O-N),V=L+d*(T-L),it=k+d*(I-k),Y=G+g*($-G),H=V+g*(it-V);return Y+y*(H-Y)}fbm(t,n,e,s,a=2.05,o=.5){let i=0,r=.5,h=1;for(let c=0;c<s;c++)i+=r*this.sample(t*h,n*h,e*h),h*=a,r*=o;return i}ridged(t,n,e,s){let a=0,o=.5,i=1;for(let r=0;r<s;r++){const h=1-Math.abs(this.sample(t*i,n*i,e*i));a+=o*h*h,i*=2.1,o*=.5}return a}}function jt(v,t,n){return v<t?t:v>n?n:v}function wn(v,t,n){if(v===t)return n<v?0:1;const e=jt((n-v)/(t-v),0,1);return e*e*(3-2*e)}function js(v){const t=v(),n=v()*Math.PI*2,e=v()*Math.PI*2,s=Math.sqrt(Math.max(0,1-t)),a=Math.sqrt(Math.max(0,t)),o=s*Math.sin(n),i=s*Math.cos(n),r=a*Math.sin(e),h=a*Math.cos(e),c=o*o,p=i*i,x=r*r,d=o*i,g=o*r,y=i*r,l=h*o,m=h*i,C=h*r;return new Float64Array([1-2*(p+x),2*(d-C),2*(g+m),2*(d+C),1-2*(c+x),2*(y-l),2*(g-m),2*(y+l),1-2*(c+p)])}function ys(v,t,n,e=0){const s=js(n),a=Math.PI*(3-Math.sqrt(5)),o=Math.sqrt(4*Math.PI/Math.max(1,v)),i=[];for(let r=0;r<v;r++){const h=1-2*(r+.5)/v,c=Math.sqrt(Math.max(0,1-h*h)),p=r*a,x=c*Math.cos(p),d=c*Math.sin(p),g=h;let y=s[0]*x+s[1]*d+s[2]*g,l=s[3]*x+s[4]*d+s[5]*g,m=s[6]*x+s[7]*d+s[8]*g;if(t>0){let C=n()*2-1,P=n()*2-1,b=n()*2-1;const w=C*y+P*l+b*m;C-=w*y,P-=w*l,b-=w*m;const S=Math.hypot(C,P,b)||1,M=t*o*Math.sqrt(n());y+=C/S*M,l+=P/S*M,m+=b/S*M;const q=1/(Math.hypot(y,l,m)||1);y*=q,l*=q,m*=q}i.push({x:y,y:l,z:m})}for(let r=0;r<e;r++){const h=new Float64Array(v),c=new Float64Array(v),p=new Float64Array(v);for(let d=0;d<v;d++){const g=i[d];for(let y=d+1;y<v;y++){const l=i[y],m=g.x-l.x,C=g.y-l.y,P=g.z-l.z,b=m*m+C*C+P*P+.08,w=1/(b*Math.sqrt(b));h[d]+=m*w,c[d]+=C*w,p[d]+=P*w,h[y]-=m*w,c[y]-=C*w,p[y]-=P*w}}const x=.045*o;for(let d=0;d<v;d++){const g=i[d],y=h[d]*g.x+c[d]*g.y+p[d]*g.z,l=h[d]-y*g.x,m=c[d]-y*g.y,C=p[d]-y*g.z,P=Math.hypot(l,m,C);if(P>1e-6){const b=Math.min(x,P*.012),w=g.x+l/P*b,S=g.y+m/P*b,M=g.z+C/P*b,q=1/(Math.hypot(w,S,M)||1);g.x=w*q,g.y=S*q,g.z=M*q}}}return i}function Zs(v,t,n,e){const s=v.length,a=16,o=[];for(let h=0;h<a;h++){const c=[],p=new Uint8Array(s),x=Math.floor(e()*s);c.push(x),p[x]=1;let d=v[x].x,g=v[x].y,y=v[x].z;for(let b=1;b<t;b++){const w=[],S=[];let M=-1/0;for(let T=0;T<s;T++){if(p[T])continue;const k=v[T];let I=-2;for(let H=0;H<c.length;H++){const F=v[c[H]],E=k.x*F.x+k.y*F.y+k.z*F.z;E>I&&(I=E)}const G=Math.sqrt(Math.max(0,2-2*jt(I,-1,1))),$=c.length+1,V=Math.hypot((d+k.x)/$,(g+k.y)/$,(y+k.z)/$),it=Math.abs((y+k.z)/$);let Y;if(n>=.5){const H=(n-.5)*2,F=G-.65*V-.2*it;Y=(1.6+8.4*H)*F}else Y=(.6+7.4*((.5-n)*2))*-G;w.push(T),S.push(Y),Y>M&&(M=Y)}let q=0;const N=new Float64Array(w.length);for(let T=0;T<w.length;T++){const k=Math.exp(S[T]-M);N[T]=k,q+=k}let O=w[w.length-1],L=e()*q;for(let T=0;T<w.length;T++)if(L-=N[T],L<=0){O=w[T];break}c.push(O),p[O]=1,d+=v[O].x,g+=v[O].y,y+=v[O].z}let l=2;for(let b=0;b<c.length;b++){const w=v[c[b]];for(let S=b+1;S<c.length;S++){const M=v[c[S]],q=jt(w.x*M.x+w.y*M.y+w.z*M.z,-1,1),N=Math.sqrt(Math.max(0,2-2*q));N<l&&(l=N)}}const m=Math.hypot(d,g,y)/Math.max(1,c.length),C=Math.abs(y)/Math.max(1,c.length),P=.75*l-1.2*m-.35*C;o.push({chosen:c,metric:P})}o.sort((h,c)=>h.metric-c.metric);const i=jt(Math.round(n*(o.length-1)),0,o.length-1),r=new Array(s).fill(!1);for(const h of o[i].chosen)r[h]=!0;return r}function Ms(v,t,n,e){let s=0,a=1,o=-2,i=-2;for(let r=0;r<e.length;r++){const h=e[r],c=v*h.x+t*h.y+n*h.z;c>o?(i=o,a=s,o=c,s=r):c>i&&(i=c,a=r)}return{bestIdx:s,secondIdx:a,bestDot:o,secondDot:i}}function Xs(v,t,n,e,s,a,o,i){if(s<=.005||e<=.02||e>=.999)return[];const h=ys(180,.38,i,1),c=[];for(const m of h){const C=m.x+n*t.fbm(m.x*2.3+4.1,m.y*2.3-1.7,m.z*2.3+.9,3),P=m.y+n*t.fbm(m.x*2.3-3.2,m.y*2.3+5.4,m.z*2.3-2.1,3),b=m.z+n*t.fbm(m.x*2.3+1.5,m.y*2.3+2.8,m.z*2.3+6.3,3),w=1/(Math.hypot(C,P,b)||1),S=C*w,M=P*w,q=b*w,{bestIdx:N,secondIdx:O,bestDot:L,secondDot:T}=Ms(S,M,q,v),k=v[N],I=v[O],G=Math.max(0,L-T);!k.isContinental&&!(I.isContinental&&G<.055)&&c.push({x:m.x,y:m.y,z:m.z,plate:k})}if(c.length===0)return[];const p=Math.min(c.length,Math.max(1,Math.round(s*(10+36*Math.min(1,e/.82))))),x=[],d=new Uint8Array(c.length),g=Math.floor(i()*c.length);x.push(c[g]),d[g]=1;for(let m=1;m<p;m++){let C=-1,P=-1/0;for(let b=0;b<c.length;b++){if(d[b])continue;const w=c[b];let S=-2;for(let N=0;N<x.length;N++){const O=x[N],L=w.x*O.x+w.y*O.y+w.z*O.z;L>S&&(S=L)}const q=Math.sqrt(Math.max(0,2-2*jt(S,-1,1)))+i()*.16;q>P&&(P=q,C=b)}if(C<0)break;d[C]=1,x.push(c[C])}const y=[],l=jt(a,.55,1.85);for(const m of x){const C=i(),P=C<.3?1:C<.62?2:C<.86?3:4;let b=m.plate.velX,w=m.plate.velY,S=m.plate.velZ;const M=b*m.x+w*m.y+S*m.z;b-=M*m.x,w-=M*m.y,S-=M*m.z;let q=Math.hypot(b,w,S);q<1e-4&&(b=-m.y,w=m.x,S=0,q=Math.hypot(b,w,S)||1),b/=q,w/=q,S/=q;const N=m.y*S-m.z*w,O=m.z*b-m.x*S,L=m.x*w-m.y*b,T=(i()-.5)*.85,k=Math.cos(T),I=Math.sin(T);let G=b*k+N*I,$=w*k+O*I,V=S*k+L*I;const it=(i()-.5)*.45;let Y=m.x,H=m.y,F=m.z;const E=[];let tt=0;for(let A=0;A<P;A++){const K=(.026+i()*.03)*l*(1-.13*A),J=Math.max(K,o);J>tt&&(tt=J);const Z=i()*Math.PI,X=H*V-F*$,rt=F*G-Y*V,yt=Y*$-H*G,Tt=Math.hypot(X,rt,yt)||1,Mt=X/Tt,ft=rt/Tt,vt=yt/Tt,xt=Math.cos(Z),ut=Math.sin(Z);let Pt=G*xt+Mt*ut,Ct=$*xt+ft*ut,At=V*xt+vt*ut;const St=1/(Math.hypot(Pt,Ct,At)||1);Pt*=St,Ct*=St,At*=St;const Dt=1.08+i()*.68,lt=J*Math.sqrt(Dt),Wt=J/Math.sqrt(Dt),Ot=(.76+i()*.44)*(1-.09*A);E.push({x:Y,y:H,z:F,tx:Pt,ty:Ct,tz:At,invMajor2:1/(lt*lt),invMinor2:1/(Wt*Wt),amp:Ot});const _=(J*1.65+.02*l)*(.85+.35*i()),Q=Y*Math.cos(_)+G*Math.sin(_),W=H*Math.cos(_)+$*Math.sin(_),U=F*Math.cos(_)+V*Math.sin(_),B=1/(Math.hypot(Q,W,U)||1);Y=Q*B,H=W*B,F=U*B;const ct=G*Y+$*H+V*F;G-=ct*Y,$-=ct*H,V-=ct*F;const pt=Math.hypot(G,$,V)||1;G/=pt,$/=pt,V/=pt;const mt=H*V-F*$,kt=F*G-Y*V,Bt=Y*$-H*G;G+=it*mt,$+=it*kt,V+=it*Bt;const Ft=Math.hypot(G,$,V)||1;G/=Ft,$/=Ft,V/=Ft}let st=0,D=0,z=0;for(const A of E)st+=A.x,D+=A.y,z+=A.z;const at=1/(Math.hypot(st,D,z)||1);st*=at,D*=at,z*=at;let dt=0;for(const A of E){const K=Math.acos(jt(st*A.x+D*A.y+z*A.z,-1,1));K>dt&&(dt=K)}const ht=Math.min(Math.PI,dt+tt*2.8+.08);y.push({cx:st,cy:D,cz:z,minCos:Math.cos(ht),domes:E})}return y}function Qn(v,t){const{numCells:n,cellGeom:e,neighborIdx:s,areaM2:a,latRad:o}=v,i=gs(t.seed),r=new he(t.seed+17),h=new he(t.seed+101),c=new he(t.seed+313),p=new he(t.seed+719),x=jt(t.oceanFraction,0,1),d=jt(Math.round(t.numPlates??12),6,20),g=jt(t.continentSpread??.78,0,1),y=jt(t.coastRoughness??.6,0,1),l=jt(t.islandDensity??.6,0,1),m=jt(t.islandArcStrength??.55,0,1),C=jt(t.islandScale??1,.55,1.85),P=jt(Math.round(t.continentCount??5),1,Math.max(1,d-1)),b=ys(d,.42,i,5),w=Zs(b,P,g,i),S=.3+.26*y,M=[];for(let _=0;_<d;_++){const Q=b[_];let W=i()*2-1,U=i()*2-1,B=i()*2-1;const ct=W*Q.x+U*Q.y+B*Q.z;W-=ct*Q.x,U-=ct*Q.y,B-=ct*Q.z;const pt=Math.hypot(W,U,B)||1;W/=pt,U/=pt,B/=pt;const mt=w[_];let kt;if(mt){const Bt=S*r.fbm(Q.x*2.4+1.2,Q.y*2.4-.8,Q.z*2.4+2.1,5),Ft=.22-.16*g;kt=jt(.36+(i()-.5)*Ft-.65*g*Bt,.18,.58)}else kt=-.46+(i()-.5)*.14;M.push({x:Q.x,y:Q.y,z:Q.z,isContinental:mt,baseHeight:kt,velX:W,velY:U,velZ:B})}const q=.16+.22*y,N=v.N<32?.95*(v.meanDxM/v.radiusM):0,O=Xs(M,h,q,x,l,C,N,i),L=new Float32Array(n),T=new Float32Array(n),k=new Float32Array(n),I=.12+.16*y,G=.036*(.5+y),$=5.4/Math.max(.65,C);for(let _=0;_<n;_++){const Q=_*Nt,W=e[Q+0],U=e[Q+1],B=e[Q+2],ct=h.fbm(W*2.3+4.1,U*2.3-1.7,B*2.3+.9,3),pt=h.fbm(W*2.3-3.2,U*2.3+5.4,B*2.3-2.1,3),mt=h.fbm(W*2.3+1.5,U*2.3+2.8,B*2.3+6.3,3),kt=W+q*ct,Bt=U+q*pt,Ft=B+q*mt,Ht=1/(Math.hypot(kt,Bt,Ft)||1),wt=kt*Ht,bt=Bt*Ht,te=Ft*Ht,{bestIdx:$t,secondIdx:Kt,bestDot:Rt,secondDot:_t}=Ms(wt,bt,te,M),et=M[$t],Lt=M[Kt],Ut=Math.max(0,Rt-_t),ee=Math.exp(-Ut*14),ke=Lt.x-et.x,ae=Lt.y-et.y,re=Lt.z-et.z,fe=Math.hypot(ke,ae,re)||1,Be=et.velX-Lt.velX,le=et.velY-Lt.velY,qe=et.velZ-Lt.velZ,de=(Be*ke+le*ae+qe*re)/fe,Se=.5*Math.exp(-Ut*10);let ce=et.baseHeight*(1-Se)+Lt.baseHeight*Se;const ne=wn(.22,.85,g);if(et.isContinental&&Lt.isContinental&&ne>.001){const ge=jt(.72+1.05*r.fbm(W*3-2.2,U*3+1.4,B*3-.7,3),.22,1.4),we=Math.max(0,de-.25)*(1-.55*g),xe=Math.max(0,ne*.52*ge-we*.45)*Math.exp(-Ut*5.2);ce-=xe}const $e=et.isContinental?(.07+.09*g)*(1-Math.exp(-Ut*7)):0,Te=S*r.fbm(W*2.4+1.2,U*2.4-.8,B*2.4+2.1,5),Je=I*r.fbm(W*5.2-4.3,U*5.2+3.1,B*5.2-1.9,3),Ie=c.ridged(W*4.2+2,U*4.2-3.5,B*4.2+1.1,4),Ue=et.isContinental&&Lt.isContinental,me=et.isContinental&&!Lt.isContinental?Math.exp(-Math.pow((Ut-.055)/.075,2)):ee,Ae=Ue?Math.max(.28,1-.55*ne):1,ve=et.isContinental||Lt.isContinental?Ae*Math.max(0,de+.22)*me*(.4+.55*Ie):0;L[_]=ce+$e+Te+Je+.34*ve;let on=0;if(m>.005&&!et.isContinental&&!Lt.isContinental&&de>-.05){const ge=Math.exp(-Ut*18);if(ge>.002){const we=p.ridged(W*6.8+3.1,U*6.8-2.4,B*6.8+5.2,2),xe=wn(.24,.72,we),be=Math.min(1.25,Math.max(0,de+.14)*1.15);on=m*be*ge*xe*1.22}}let Ke=0;if(O.length>0){let ge=W,we=U,xe=B,be=!1;for(let rn=0;rn<O.length;rn++){const Ve=O[rn];if(W*Ve.cx+U*Ve.cy+B*Ve.cz<Ve.minCos)continue;if(!be){const _e=W+G*p.fbm(W*5.8+2.7,U*5.8-5.1,B*5.8+1.3,2),se=U+G*p.fbm(W*5.8-4.1,U*5.8+3.8,B*5.8-2.9,2),Ee=B+G*p.fbm(W*5.8+1.9,U*5.8+2.2,B*5.8+4.7,2),ye=1/(Math.hypot(_e,se,Ee)||1);ge=_e*ye,we=se*ye,xe=Ee*ye,be=!0}const vn=.86+.36*p.fbm(W*8.6-1.3,U*8.6+2.9,B*8.6-4.1,2),Le=Ve.domes;for(let _e=0;_e<Le.length;_e++){const se=Le[_e],Ee=ge-se.x,ye=we-se.y,He=xe-se.z,en=Ee*Ee+ye*ye+He*He,gn=Ee*se.tx+ye*se.ty+He*se.tz,xn=gn*gn,kn=Math.max(0,en-xn),De=xn*se.invMajor2+kn*se.invMinor2;if(De<4.8){const nn=se.amp*vn*Math.exp(-De*1.45);nn>Ke&&(Ke=nn)}}}}let tn=0;if(l>.005&&!et.isContinental){const ge=Lt.isContinental?wn(.02,.14,Ut):1;if(ge>.02){const we=p.ridged(W*$-1.7,U*$+4.2,B*$-3.3,2);if(we>.56){const xe=(we-.56)/.44;tn=ge*l*Math.pow(xe,1.65)*1.08}}}const fn=Math.max(Ke,on,tn),mn=Ke+on+tn-fn-Math.min(Ke,on,tn);T[_]=Math.min(1.45,fn+.22*mn);const Cn=Math.pow(Math.max(0,(Ie-.28)/.72),1.25);k[_]=.58*ve+.55*Cn+.28*Math.max(0,T[_]-.3)}const V=new Float32Array(n),it=new Float32Array(n),Y=x>=.999||x<=.001?0:wn(.999,.985,x)*wn(.005,.1,x),H=Math.min(1,.72*l+.45*m);if(Y>.001&&H>.005){const _=Float32Array.from(L).sort(),Q=Math.min(.42*(1-x),H*x*.055),W=Math.min(.996,x+Q),U=jt(Math.floor(W*n),0,n-1),B=_[U];for(let ct=0;ct<n;ct++){const pt=L[ct],mt=T[ct]*Y;if(mt>5e-4){const kt=Math.max(0,B-pt),Bt=Math.pow(Math.min(1,mt/.42),1.35),Ft=Math.max(0,mt-.42)*.42,Ht=kt*Bt+Ft;V[ct]=pt+Ht,it[ct]=jt(Ht/Math.max(.14,kt+.1),0,1)*wn(.28,.48,mt)}else V[ct]=pt}}else V.set(L);const F=Float32Array.from(V).sort();let E;if(x>=.999)E=F[n-1]+.25;else if(x<=.001)E=F[0]-.1;else{const _=jt(Math.floor(x*n),0,n-1);E=F[_]}const tt=Math.max(.15,F[n-1]-E),st=Math.max(.15,E-F[0]),D=new Float32Array(n),z=new Float32Array(n),at=new Float32Array(n);let dt=0,ht=0;for(let _=0;_<n;_++){const Q=V[_]-E;if(Q<=0){dt++;const W=Math.min(1,-Q/st),U=x>=.999?900:0;D[_]=-(U+(4500-U)*Math.pow(W,.85)),z[_]=0,at[_]=0}else{const W=Math.min(1.2,Q/tt),U=t.maxMountainM*Math.min(1,.34*Math.pow(W,1.25)+.74*Math.pow(W,.78)*Math.min(1,k[_]*1.35)),B=Math.min(t.maxMountainM*.55,1750),ct=Math.min(1,Q/Math.max(.1,tt*.65)),pt=B*Math.pow(ct,1.05),mt=it[_],kt=U*(1-mt)+pt*mt,Bt=Math.min(t.maxMountainM,Math.max(15,kt));D[_]=Bt,Bt>ht&&(ht=Bt),z[_]=1,at[_]=Bt}}const A=new Float32Array(at),K=new Float32Array(n),J=v.N>=48?2:1;for(let _=0;_<J;_++){for(let Q=0;Q<n;Q++){let W=2*A[Q];for(let B=0;B<4;B++)W+=A[s[Q*4+B]];const U=W/6;K[Q]=z[Q]>.5?U:U*.25}A.set(K)}let Z=0;for(let _=0;_<n;_++){const Q=_*Nt,W=z[_],U=A[_];U>Z&&(Z=U);const B=Math.abs(o[_]);let ct,pt;if(W<.5)ct=.07,pt=5e-4;else{const mt=Math.exp(-Math.pow((B-.42)/.26,2)),kt=Math.max(0,Math.min(1,(U-2e3)/1800));ct=.17+.13*mt+.22*kt,pt=.15+.85*Math.min(1,U/2e3)}e[Q+12]=U,e[Q+13]=W,e[Q+14]=ct,e[Q+15]=pt}let X=0,rt=0,yt=0,Tt=0,Mt=0,ft=0;const vt=18,xt=new Float64Array(vt),ut=new Float64Array(vt);for(let _=0;_<n;_++){const Q=a[_];X+=Q;const W=jt(Math.floor((o[_]*180/Math.PI+90)/10),0,vt-1);if(ut[W]+=Q,z[_]>=.5){rt+=Q,xt[W]+=Q,o[_]>=0&&(yt+=Q);const U=_*Nt;Tt+=e[U+0]*Q,Mt+=e[U+1]*Q,ft+=e[U+2]*Q}}const Pt=new Float32Array(vt);for(let _=0;_<vt;_++)Pt[_]=ut[_]>0?xt[_]/ut[_]:0;let Ct=0,At=0;const St=new Uint8Array(n),Dt=new Int32Array(n),lt=X*.0045;for(let _=0;_<n;_++){if(z[_]<.5||St[_])continue;let Q=0,W=0;Dt[W++]=_,St[_]=1;let U=0;for(;Q<W;){const B=Dt[Q++];U+=a[B];const ct=B*4;for(let pt=0;pt<4;pt++){const mt=s[ct+pt];!St[mt]&&z[mt]>=.5&&(St[mt]=1,Dt[W++]=mt)}}U>=lt?Ct++:At++}const Wt=rt>0?jt(1-Math.hypot(Tt,Mt,ft)/rt,0,1):1,Ot=rt>0?yt/rt:.5;return{visualElevM:D,nwpElevM:A,landFrac:z,actualOceanFraction:dt/n,maxNwpElevM:Z,maxVisualElevM:ht,continentCountActual:Ct,islandCountActual:At,landmassCount:Ct+At,landSpreadScore:Wt,northLandFraction:Ot,latLandBins:Pt}}const fs=[{id:0,label:"Composite",legend:"Terrain + Clouds + Precipitation (0.4→45+ mm/d: Blue→Green→Yellow→Red) + Isobars"},{id:1,label:"Wind",legend:"Wind Speed & Streamlines at selected vertical layer"},{id:2,label:"MSLP Isobars",legend:"Red: Low Pressure · Slate: 1013 hPa · Silver/White: Cold High Pressure · 4 hPa lines",colorbar:{gradient:"linear-gradient(90deg, #ff4d33 0%, #cc2b29 25%, #7a2e30 47.2%, #2b3340 62.5%, #8094a6 75%, #c4d6e3 87.5%, #f0f7ff 100%)",ticks:["≤968","986","1004","1022","1040+ hPa"]}},{id:3,label:"CAPE & Storms",legend:"CAPE (1000 J/kg lines) · Cyan ring: ≥35% Active Storm · Bright cyan: ≥65% Severe Core",colorbar:{gradient:"linear-gradient(90deg, #141b2c 0%, #212461 5%, #702175 15%, #c7333b 30%, #f5751a 50%, #ffc72e 75%, #fff5c7 100%)",ticks:["0","1000","2000","3000","4000+ J/kg"]}},{id:4,label:"Surface Temp",legend:"-25°C (Indigo) → 0°C (Ice) → 15°C (Green) → 40°C (Red)"}],Js=[{hrsPerSec:1,label:"1 hr/s"},{hrsPerSec:6,label:"6 hr/s"},{hrsPerSec:24,label:"1 d/s"},{hrsPerSec:72,label:"3 d/s"},{hrsPerSec:180,label:"Max"}],ms=[{n:48,shortLbl:"C48",fullLbl:"C48 (~190km)"},{n:64,shortLbl:"C64",fullLbl:"C64 (~144km)"},{n:96,shortLbl:"C96",fullLbl:"C96 (~96km)"}];function ta(v){return v<=.18?"Pangaea":v<=.42?"Clustered":v<=.65?"Moderate":v<=.86?"Balanced":"Uniform"}class ea{constructor(t,n,e,s,a,o){f(this,"root");f(this,"params");f(this,"renderOpts");f(this,"resolution");f(this,"speedHrsPerSec");f(this,"mode","builder");f(this,"activePresetId","ocean95");f(this,"lastPreviewSummary",null);f(this,"topSeedChipEl");f(this,"topModePillEl");f(this,"topSwitchBtn");f(this,"hintBarEl");f(this,"builderViewEl");f(this,"simViewEl");f(this,"presetButtons",new Map);f(this,"presetHintEl");f(this,"seedInput");f(this,"oceanSlider");f(this,"oceanValEl");f(this,"platesSlider");f(this,"platesValEl");f(this,"continentsSlider");f(this,"continentsValEl");f(this,"spreadSlider");f(this,"spreadValEl");f(this,"roughSlider");f(this,"roughValEl");f(this,"mountainSlider");f(this,"mountainValEl");f(this,"islandDensitySlider");f(this,"islandDensityValEl");f(this,"islandArcSlider");f(this,"islandArcValEl");f(this,"islandScaleSlider");f(this,"islandScaleValEl");f(this,"builderResLblEl");f(this,"builderResButtons",[]);f(this,"builderGeoGridEl");f(this,"latLandCanvas");f(this,"builderTiltSlider");f(this,"builderTiltValEl");f(this,"builderYearSlider");f(this,"builderYearValEl");f(this,"builderDepthSlider");f(this,"builderDepthValEl");f(this,"builderAutoDepthCheck");f(this,"builderDiurnalCheck");f(this,"builderGridCheck");f(this,"builderProbeEl");f(this,"clockBannerEl");f(this,"pauseBtn");f(this,"speedButtons",[]);f(this,"jumpStatusEl");f(this,"simPlanetBadgeEl");f(this,"simResLblEl");f(this,"simResButtons",[]);f(this,"simTiltSlider");f(this,"simTiltValEl");f(this,"simYearSlider");f(this,"simYearValEl");f(this,"simDepthSlider");f(this,"simDepthValEl");f(this,"simAutoDepthCheck");f(this,"simDiurnalCheck");f(this,"parityOutEl");f(this,"profileBtn");f(this,"vizButtons",[]);f(this,"legendEl");f(this,"windLevelBoxEl");f(this,"windLevelSlider");f(this,"windLevelValEl");f(this,"simCloudsCheck");f(this,"simIsoCheck");f(this,"simPrecipCheck");f(this,"simGridCheck");f(this,"streamDensitySlider");f(this,"streamDensityValEl");f(this,"streamLengthSlider");f(this,"streamLengthValEl");f(this,"telemetryEl");f(this,"zonalCanvas");f(this,"simProbeEl");this.cb=o,this.root=t,this.params={...n},this.resolution=e,this.renderOpts={...s},this.speedHrsPerSec=a,this.activePresetId=this.detectMatchingPreset(this.params),this.buildDom(),this.syncPlanetParams(this.params),this.setAtmosphereActive(!1)}detectMatchingPreset(t){for(const n of Yn){const e=n.fields;if(Math.abs(t.oceanFraction-e.oceanFraction)<.005&&t.numPlates===e.numPlates&&t.continentCount===e.continentCount&&Math.abs(t.continentSpread-e.continentSpread)<.01&&Math.abs(t.coastRoughness-e.coastRoughness)<.01&&Math.abs(t.maxMountainM-e.maxMountainM)<10&&Math.abs(t.islandDensity-e.islandDensity)<.01&&Math.abs(t.islandArcStrength-e.islandArcStrength)<.01&&Math.abs(t.islandScale-e.islandScale)<.02)return n.id}return null}refreshPresetButtons(){this.activePresetId=this.detectMatchingPreset(this.params);let t="Custom landmass configuration";for(const n of Yn){const e=this.presetButtons.get(n.id);e&&e.classList.toggle("active",n.id===this.activePresetId),n.id===this.activePresetId&&(t=n.summary)}this.presetHintEl&&(this.presetHintEl.textContent=t)}refreshResolutionButtons(){this.builderResLblEl.textContent=`C${this.resolution}`,this.simResLblEl.textContent=`C${this.resolution}`;for(const t of this.builderResButtons)t.el.classList.toggle("active",t.n===this.resolution);for(const t of this.simResButtons)t.el.classList.toggle("active",t.n===this.resolution)}syncPlanetParams(t){this.params={...t};const n=Math.max(1,Math.min(10,this.params.numPlates-1));this.params.continentCount>n&&(this.params.continentCount=n),this.seedInput.value=String(this.params.seed);const e=Math.round(this.params.oceanFraction*100);this.oceanSlider.value=String(e),this.oceanValEl.textContent=`${e}%`,this.platesSlider.value=String(this.params.numPlates),this.platesValEl.textContent=`${this.params.numPlates}`,this.continentsSlider.max=String(n),this.continentsSlider.value=String(this.params.continentCount),this.continentsValEl.textContent=`${this.params.continentCount}`;const s=Math.round(this.params.continentSpread*100);this.spreadSlider.value=String(s),this.spreadValEl.textContent=`${s}% · ${ta(this.params.continentSpread)}`;const a=Math.round(this.params.coastRoughness*100);this.roughSlider.value=String(a),this.roughValEl.textContent=`${a}%`,this.mountainSlider.value=String(Math.round(this.params.maxMountainM)),this.mountainValEl.textContent=`${Math.round(this.params.maxMountainM).toLocaleString()} m`;const o=Math.round(this.params.islandDensity*100);this.islandDensitySlider.value=String(o),this.islandDensityValEl.textContent=`${o}%`;const i=Math.round(this.params.islandArcStrength*100);this.islandArcSlider.value=String(i),this.islandArcValEl.textContent=`${i}%`,this.islandScaleSlider.value=this.params.islandScale.toFixed(2),this.islandScaleValEl.textContent=`${this.params.islandScale.toFixed(2)}×`;const r=`${this.params.axialTiltDeg.toFixed(1)}°`;this.builderTiltSlider.value=String(this.params.axialTiltDeg),this.builderTiltValEl.textContent=r,this.simTiltSlider.value=String(this.params.axialTiltDeg),this.simTiltValEl.textContent=r;const h=`${this.params.yearDays} d`;this.builderYearSlider.value=String(this.params.yearDays),this.builderYearValEl.textContent=h,this.simYearSlider.value=String(this.params.yearDays),this.simYearValEl.textContent=h;const c=`${this.params.oceanMixedLayerM.toFixed(1)} m`;this.builderDepthSlider.value=this.params.oceanMixedLayerM.toFixed(1),this.builderDepthValEl.textContent=c,this.builderDepthSlider.disabled=this.params.autoScaleOceanDepth,this.builderAutoDepthCheck.checked=this.params.autoScaleOceanDepth,this.simDepthSlider.value=this.params.oceanMixedLayerM.toFixed(1),this.simDepthValEl.textContent=c,this.simDepthSlider.disabled=this.params.autoScaleOceanDepth,this.simAutoDepthCheck.checked=this.params.autoScaleOceanDepth,this.builderDiurnalCheck.checked=this.params.diurnalCycle,this.simDiurnalCheck.checked=this.params.diurnalCycle,this.topSeedChipEl.textContent=`Seed #${this.params.seed} · C${this.resolution}`,this.refreshPresetButtons(),this.refreshResolutionButtons(),this.updateSimPlanetBadge()}updateSimPlanetBadge(){const t=this.lastPreviewSummary;if(!t){this.simPlanetBadgeEl.textContent=`Seed #${this.params.seed} · ${Math.round(this.params.oceanFraction*100)}% Ocean`;return}const n=(t.actualOceanFraction*100).toFixed(0),e=t.landmassCount===0?"Pure Aquaplanet":`${t.continentCountActual} cont · ${t.islandCountActual} isl`;this.simPlanetBadgeEl.innerHTML=`Seed <strong>#${this.params.seed}</strong> · <strong>${n}%</strong> Ocean · ${e}`}updatePreviewSummary(t){this.lastPreviewSummary=t,this.resolution=t.gridN,this.topSeedChipEl.textContent=`Seed #${this.params.seed} · C${t.gridN}`,this.refreshResolutionButtons(),this.updateSimPlanetBadge();const n=(t.actualOceanFraction*100).toFixed(1),e=((1-t.actualOceanFraction)*100).toFixed(1),s=Math.round(t.landSpreadScore*100),a=t.landmassCount===0?"":s>=70?"good":s>=48?"":"warn",o=t.landmassCount===0?"Aquaplanet":s>=75?"Even":s>=55?"Moderate":"Clustered",i=Math.round(t.northLandFraction*100),r=100-i,h=t.landmassCount===0?"—":`${i}% N / ${r}% S`,c=t.landmassCount===0?"0 (Aquaplanet)":`${t.continentCountActual} cont · ${t.islandCountActual} isl`,p=t.maxVisualElevM>1?`${Math.round(t.maxVisualElevM).toLocaleString()} m`:"0 m";this.builderGeoGridEl.innerHTML=`
      <div class="stat"><span>Ocean / Land</span><strong>${n}% / ${e}%</strong></div>
      <div class="stat"><span>Global Spread</span><strong class="${a}">${t.landmassCount===0?"—":`${s}% · ${o}`}</strong></div>
      <div class="stat"><span>Hemispheres</span><strong>${h}</strong></div>
      <div class="stat"><span>Separate Land</span><strong>${c}</strong></div>
      <div class="stat"><span>Peak Relief</span><strong>${p}</strong></div>
      <div class="stat"><span>Grid Columns</span><strong>C${t.gridN} · ${(t.numCells/1e3).toFixed(1)}k (~${Math.round(t.meanDxKm)}km)</strong></div>
    `,this.drawLatLandChart(t.latLandBins,t.landmassCount===0)}drawLatLandChart(t,n){const e=this.latLandCanvas,s=e.getContext("2d");if(!s)return;const a=e.width,o=e.height;s.clearRect(0,0,a,o),s.fillStyle="rgba(7, 13, 28, 0.78)",s.fillRect(0,0,a,o);const i=10,r=10,h=16,c=16,p=a-i-r,x=o-h-c;s.strokeStyle="rgba(148, 163, 184, 0.22)",s.lineWidth=1,s.beginPath();for(const d of[1/6,2/6,.5,4/6,5/6]){const g=i+d*p;s.moveTo(g,h),s.lineTo(g,o-c)}if(s.moveTo(i,o-c),s.lineTo(a-r,o-c),s.stroke(),n)s.fillStyle="#64748b",s.font="10.5px Inter, system-ui, sans-serif",s.textAlign="center",s.fillText("100% Ocean (Aquaplanet)",a*.5,h+x*.55),s.textAlign="start";else{let d=.25;for(let y=0;y<t.length;y++)t[y]>d&&(d=t[y]);const g=p/t.length;for(let y=0;y<t.length;y++){const m=t[y]/d*(x-2),C=i+y*g+1.5,P=o-c-m,b=-85+y*10;s.fillStyle=Math.abs(b)<25?"rgba(52, 211, 153, 0.80)":Math.abs(b)<60?"rgba(56, 189, 248, 0.80)":"rgba(203, 213, 225, 0.72)",m>.5&&s.fillRect(C,P,Math.max(2,g-3),m)}}s.fillStyle="#cbd5e1",s.font="9.5px ui-monospace, SFMono-Regular, Menlo, monospace",s.fillText("Land % by Latitude (10° bands)",i,11),s.fillStyle="#94a3b8",s.fillText("90S",i,o-4),s.fillText("EQ",i+p*.5-6,o-4),s.fillText("90N",a-r-18,o-4)}setAtmosphereActive(t,n=!1){this.mode=t?"simulation":"builder",this.builderViewEl.style.display=t?"none":"block",this.simViewEl.style.display=t?"block":"none",t?(this.topModePillEl.textContent="Simulation",this.topModePillEl.className="mode-pill simulation",this.topSwitchBtn.textContent="◀ Planet Builder",this.topSwitchBtn.className="cta-return",this.hintBarEl.textContent="Simulation Mode · Left-drag: Rotate Globe · Scroll: Zoom · Click Globe: Live Weather Station Probe",this.pauseBtn.textContent=n?"Resume":"Pause",this.profileBtn.disabled=!1,this.updateStreamlineSliderState(),this.updateSimPlanetBadge()):(this.topModePillEl.textContent="Planet Builder",this.topModePillEl.className="mode-pill builder",this.topSwitchBtn.textContent="Launch Simulation ▶",this.topSwitchBtn.className="cta-launch",this.hintBarEl.textContent="Planet Builder · Left-drag: Rotate Globe · Scroll: Zoom · Click Globe: Inspect Elevation · Adjust landmasses then Launch Simulation",this.setJumpStatus(""),this.clearZonalChart())}updateStreamlineSliderState(){const t=!this.renderOpts.showStreamlines;this.streamDensitySlider.disabled=t,this.streamLengthSlider.disabled=t}updateVizModeControls(){const t=this.renderOpts.vizMode;this.windLevelBoxEl.style.display=t===1?"block":"none";const n=(e,s,a,o)=>{const i=e.closest("label");s==="enabled"?(e.disabled=!1,e.checked=a,i==null||i.classList.remove("disabled"),i&&(i.title="")):s==="unsupported"?(e.disabled=!0,e.checked=!1,i==null||i.classList.add("disabled"),i&&(i.title=o??"Not supported in this visualization mode")):(e.disabled=!0,e.checked=!0,i==null||i.classList.add("disabled"),i&&(i.title=o??"Always active in this visualization mode"))};n(this.simCloudsCheck,t===0||t===1?"enabled":"unsupported",this.renderOpts.showClouds,"Clouds overlay is only available in Composite and Wind modes"),n(this.simPrecipCheck,t===0?"enabled":"unsupported",this.renderOpts.showPrecip,"Precipitation overlay is only available in Composite mode"),n(this.simIsoCheck,t===2?"locked-on":"enabled",this.renderOpts.showIsobars,"4 hPa isobars are always shown in MSLP Isobars mode"),this.updateVizLegend()}updateVizLegend(){const t=this.renderOpts.vizMode;if(t===1){const e=Ze[Math.max(0,Math.min(Ze.length-1,this.renderOpts.windLevel))],s=Math.round(e.maxKt*.25),a=Math.round(e.maxKt*.5),o=Math.round(e.maxKt*.75);this.legendEl.innerHTML=`
        <div class="legend-bar" style="background:linear-gradient(90deg, #0d1c3d 0%, #126b9e 20%, #26b88f 42%, #ebc72e 65%, #f24d24 84%, #e02ec2 100%)"></div>
        <div class="legend-ticks"><span>0</span><span>${s}</span><span>${a}</span><span>${o}</span><span>${e.maxKt}+ kt</span></div>
        <div>${e.label} · Color &amp; streamlines</div>
      `;return}const n=fs.find(e=>e.id===t);if(!n){this.legendEl.textContent="";return}if(n.colorbar){const e=n.colorbar.ticks.map(s=>`<span>${s}</span>`).join("");this.legendEl.innerHTML=`
        <div class="legend-bar" style="background:${n.colorbar.gradient}"></div>
        <div class="legend-ticks">${e}</div>
        <div>${n.legend}</div>
      `}else this.legendEl.textContent=n.legend}setJumpStatus(t){this.jumpStatusEl.textContent=t,this.jumpStatusEl.style.display=t?"block":"none"}updateTelemetry(t,n,e,s,a){if(this.mode!=="simulation")return;const o=t.dayOfYear/this.params.yearDays;let i="NH Spring";o>=.125&&o<.375?i="NH Summer / SH Winter":o>=.375&&o<.625?i="NH Autumn / SH Spring":o>=.625&&o<.875&&(i="NH Winter / SH Summer");const r=Math.floor(t.hourOfDay).toString().padStart(2,"0"),h=Math.floor(t.hourOfDay%1*60).toString().padStart(2,"0"),c=t.declDeg>=0?"+":"",p=t.itczLatDeg>=0?"N":"S";this.clockBannerEl.innerHTML=`
      <div class="clock-main">Day <strong>${t.dayOfYear.toFixed(1)}</strong> / ${this.params.yearDays} &nbsp;·&nbsp; ${r}:${h} UTC</div>
      <div class="clock-sub">${i} &nbsp;|&nbsp; Sun: <strong>${c}${t.declDeg.toFixed(1)}°</strong> &nbsp;|&nbsp; ITCZ: <strong>${Math.abs(t.itczLatDeg).toFixed(1)}°${p}</strong></div>
    `,this.telemetryEl.innerHTML=`
      <div class="stat"><span>Tropics MSLP (≤30°)</span><strong>${t.tropicsMinMslpHpa.toFixed(0)} / ${t.tropicsMaxMslpHpa.toFixed(0)} hPa</strong></div>
      <div class="stat"><span>Tropics Peak Wind</span><strong>${t.tropicsMaxWind10Kt.toFixed(1)} kn</strong></div>
      <div class="stat"><span>High-Lat MSLP (>30°)</span><strong>${t.highLatMinMslpHpa.toFixed(0)} / ${t.highLatMaxMslpHpa.toFixed(0)} hPa</strong></div>
      <div class="stat"><span>High-Lat Peak Wind</span><strong>${t.highLatMaxWind10Kt.toFixed(1)} kn</strong></div>
      <div class="stat"><span>Global Mean T2m</span><strong>${t.meanTemp2mC.toFixed(1)} °C</strong></div>
      <div class="stat"><span>Peak CAPE</span><strong>${t.maxCape.toFixed(0)} J/kg</strong></div>
      <div class="stat"><span>Trades (6–26°)</span><strong class="${t.meanTradeU10Ms<0?"good":"warn"}">${t.meanTradeU10Ms.toFixed(1)} m/s</strong></div>
      <div class="stat"><span>Westerlies (36–58°)</span><strong class="${t.meanMidLatU10Ms>0?"good":"warn"}">${t.meanMidLatU10Ms>=0?"+":""}${t.meanMidLatU10Ms.toFixed(1)} m/s</strong></div>
      <div class="stat"><span>Mass Drift</span><strong>${n.toExponential(1)}</strong></div>
      <div class="stat"><span>GPU Perf (C${a}×12)</span><strong>${e.toFixed(0)} FPS · ${s.toFixed(0)} st/s</strong></div>
    `}updateProbe(t){if(!t){this.builderProbeEl.innerHTML='<div class="probe-hint">Click anywhere on the 3D globe to inspect land elevation or ocean depth.</div>',this.simProbeEl.innerHTML='<div class="probe-hint">Click anywhere on the 3D globe to drop a live weather station probe.</div>';return}const n=`${Math.abs(t.latDeg).toFixed(1)}°${t.latDeg>=0?"N":"S"}`,e=`${Math.abs(t.lonDeg).toFixed(1)}°${t.lonDeg>=0?"E":"W"}`,s=t.isLand?`Land (+${Math.max(0,t.elevM).toFixed(0)} m)`:`Ocean (${Math.abs(t.elevM).toFixed(0)} m depth)`;if(this.builderProbeEl.innerHTML=`
      <div class="probe-hdr"><strong>${n}, ${e}</strong> <span>${s}</span></div>
      <div class="probe-hint">Surface inspection pin. Switch to <strong>Simulation</strong> for live wind, pressure, and storm readings.</div>
    `,!t.hasAtmosphere){this.simProbeEl.innerHTML=`
        <div class="probe-hdr"><strong>${n}, ${e}</strong> <span>${s}</span></div>
        <div class="probe-hint">Initializing atmospheric telemetry at this station...</div>
      `;return}const a=t.isLand?`Land (${Math.max(0,t.elevM).toFixed(0)} m)`:"Open Ocean",o=t.baroHpaHr>=0?"+":"",i=Math.floor(t.localSolarHr).toString().padStart(2,"0"),r=Math.floor(t.localSolarHr%1*60).toString().padStart(2,"0");this.simProbeEl.innerHTML=`
      <div class="probe-hdr"><strong>${n}, ${e}</strong> <span>${a} · LST ${i}:${r}</span></div>
      <div class="stat-grid">
        <div class="stat"><span>10m Wind</span><strong>${t.wind10Kt.toFixed(1)} kn ${t.windCompass} (${t.windFromDeg.toFixed(0)}°)</strong></div>
        <div class="stat"><span>Squall Gusts</span><strong>+${t.gustBoostKt.toFixed(0)} kn</strong></div>
        <div class="stat"><span>MSLP / Trend</span><strong>${t.mslpHpa.toFixed(1)} hPa (${o}${t.baroHpaHr.toFixed(1)}/hr)</strong></div>
        <div class="stat"><span>T2m / Surface</span><strong>${t.t2mC.toFixed(1)}° / ${t.tSfcC.toFixed(1)}°C</strong></div>
        <div class="stat"><span>CAPE / CIN</span><strong>${t.cape.toFixed(0)} / ${t.cin.toFixed(0)} J/kg</strong></div>
        <div class="stat"><span>T-Storm Index</span><strong class="${t.stormProbPct>35?"alert":""}">${t.stormProbPct.toFixed(0)}%</strong></div>
        <div class="stat"><span>Precip / Cloud</span><strong>${t.precipMmDay.toFixed(1)} mm/d · ${t.cloudPct.toFixed(0)}%</strong></div>
        <div class="stat"><span>Soil Wetness</span><strong>${t.isLand?t.soilWetPct.toFixed(0)+"%":"Ocean"}</strong></div>
      </div>
    `}clearZonalChart(){const t=this.zonalCanvas,n=t.getContext("2d");if(!n)return;const e=t.width,s=t.height;n.clearRect(0,0,e,s),n.fillStyle="rgba(7, 13, 28, 0.78)",n.fillRect(0,0,e,s),n.fillStyle="#64748b",n.font="11px Inter, system-ui, sans-serif",n.textAlign="center",n.fillText("Zonal Trades / Westerlies / ITCZ profile awaits spin-up",e*.5,s*.52),n.textAlign="start"}drawZonalChart(t){if(this.mode!=="simulation")return;const n=this.zonalCanvas,e=n.getContext("2d");if(!e)return;const s=n.width,a=n.height;e.clearRect(0,0,s,a),e.fillStyle="rgba(7, 13, 28, 0.78)",e.fillRect(0,0,s,a);const o=28,i=10,r=16,h=18,c=s-o-i,p=a-r-h,x=m=>o+(m+90)/180*c,d=m=>r+(.5-Math.max(-14,Math.min(14,m))/28)*p;e.strokeStyle="rgba(148, 163, 184, 0.25)",e.lineWidth=1,e.beginPath(),e.moveTo(o,d(0)),e.lineTo(s-i,d(0));for(const m of[-60,-30,0,30,60]){const C=x(m);e.moveTo(C,r),e.lineTo(C,a-h)}e.stroke();const g=x(t.declDeg);e.save(),e.setLineDash([3,3]),e.strokeStyle="#fbbf24",e.lineWidth=1.4,e.beginPath(),e.moveTo(g,r),e.lineTo(g,a-h),e.stroke(),e.restore();const y=x(t.itczLatDeg);e.strokeStyle="#34d399",e.lineWidth=1.8,e.beginPath(),e.moveTo(y,r),e.lineTo(y,a-h),e.stroke(),e.beginPath();const l=Math.max(8,...Array.from(t.precipMmDay));e.moveTo(x(t.latDegs[0]),a-h);for(let m=0;m<t.latDegs.length;m++){const C=x(t.latDegs[m]),P=a-h-Math.min(l,t.precipMmDay[m])/l*(p*.62);e.lineTo(C,P)}e.lineTo(x(t.latDegs[t.latDegs.length-1]),a-h),e.closePath(),e.fillStyle="rgba(52, 211, 153, 0.24)",e.fill(),e.lineWidth=2;for(let m=1;m<t.latDegs.length;m++){const C=x(t.latDegs[m-1]),P=d(t.u10Ms[m-1]),b=x(t.latDegs[m]),w=d(t.u10Ms[m]),S=.5*(t.u10Ms[m-1]+t.u10Ms[m]);e.strokeStyle=S<0?"#38bdf8":"#fb923c",e.beginPath(),e.moveTo(C,P),e.lineTo(b,w),e.stroke()}e.fillStyle="#94a3b8",e.font="10px ui-monospace, SFMono-Regular, Menlo, monospace",e.fillText("+W",4,r+8),e.fillText("0",10,d(0)+3),e.fillText("-E",4,a-h-2),e.fillText("90S",o-4,a-5),e.fillText("EQ",x(0)-6,a-5),e.fillText("90N",s-i-18,a-5),e.fillStyle="#cbd5e1",e.fillText("Zonal u10 (Cyan=Trades, Org=West) · Green=ITCZ Rain · Gold=Sun",o,11)}emitLandmassPreview(){this.syncPlanetParams(this.params),this.cb.onPreviewConfigChange({...this.params},this.resolution)}emitClimateUpdate(){this.syncPlanetParams(this.params),this.cb.onParamsLiveUpdate({...this.params})}buildDom(){var x;const t=Math.round(this.renderOpts.streamlineCount/1e3),n=this.renderOpts.streamlineLength.toFixed(1);this.root.innerHTML=`
      <style>
        * { box-sizing: border-box; }
        body {
          margin: 0; overflow: hidden; background: #040814;
          font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
          color: #e2e8f0; user-select: none;
        }
        #gpu-canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; display: block; cursor: grab; }
        #gpu-canvas:active { cursor: grabbing; }

        /* Shipyard-style floating top-center mode/action bar */
        .top-bar {
          position: fixed;
          top: 10px;
          left: 50%;
          transform: translateX(-50%);
          pointer-events: auto;
          display: flex;
          align-items: center;
          gap: 10px;
          background: rgba(9, 15, 31, 0.88);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(148, 163, 184, 0.24);
          border-radius: 999px;
          padding: 6px 10px 6px 16px;
          box-shadow: 0 8px 28px rgba(0, 0, 0, 0.48);
          z-index: 25;
          max-width: calc(100vw - 24px);
        }
        .brand-title {
          font-size: 12.5px;
          font-weight: 800;
          letter-spacing: 0.05em;
          color: #f8fafc;
          white-space: nowrap;
        }
        .seed-chip {
          font-size: 11px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          color: #cbd5e1;
          background: rgba(15, 23, 42, 0.75);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 999px;
          padding: 2px 9px;
          white-space: nowrap;
        }
        .mode-pill {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          padding: 3px 9px;
          border-radius: 999px;
          white-space: nowrap;
        }
        .mode-pill.builder {
          background: rgba(56, 189, 248, 0.16);
          color: #7dd3fc;
          border: 1px solid rgba(56, 189, 248, 0.42);
        }
        .mode-pill.simulation {
          background: rgba(34, 197, 94, 0.16);
          color: #86efac;
          border: 1px solid rgba(34, 197, 94, 0.45);
        }
        .cta-launch {
          background: linear-gradient(135deg, #059669, #10b981);
          border: 1px solid #34d399;
          color: #ffffff;
          font-weight: 700;
          font-size: 12px;
          padding: 6px 14px;
          border-radius: 999px;
          white-space: nowrap;
          box-shadow: 0 2px 14px rgba(16, 185, 129, 0.35);
        }
        .cta-launch:hover:not(:disabled) {
          background: linear-gradient(135deg, #10b981, #34d399);
          border-color: #6ee7b7;
        }
        .cta-return {
          background: linear-gradient(135deg, #0284c7, #0ea5e9);
          border: 1px solid #38bdf8;
          color: #ffffff;
          font-weight: 700;
          font-size: 12px;
          padding: 6px 14px;
          border-radius: 999px;
          white-space: nowrap;
          box-shadow: 0 2px 14px rgba(14, 165, 233, 0.35);
        }
        .cta-return:hover:not(:disabled) {
          background: linear-gradient(135deg, #0ea5e9, #38bdf8);
          border-color: #7dd3fc;
        }
        .nav-links { display: flex; gap: 5px; align-items: center; }
        .nav-link {
          font-size: 10.5px; color: #94a3b8; text-decoration: none;
          border: 1px solid rgba(148, 163, 184, 0.24); border-radius: 6px; padding: 3px 7px;
          background: rgba(15, 23, 42, 0.55); white-space: nowrap;
          transition: color 0.12s, border-color 0.12s, background 0.12s;
        }
        .nav-link:hover { color: #e0f2fe; border-color: #38bdf8; background: rgba(56, 189, 248, 0.14); }

        .hud-col {
          position: fixed;
          top: 60px;
          bottom: 34px;
          width: 334px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          pointer-events: none;
          overflow-y: auto;
          scrollbar-width: thin;
        }
        .hud-left { left: 10px; }
        .hud-right { right: 10px; width: 344px; }
        .hud-left.sim-left { width: 316px; }

        .hint-bar {
          position: fixed;
          bottom: 8px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 10.5px;
          color: #94a3b8;
          background: rgba(9, 15, 31, 0.72);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(148, 163, 184, 0.16);
          border-radius: 999px;
          padding: 3px 12px;
          white-space: nowrap;
          pointer-events: none;
          z-index: 15;
        }

        @media (max-width: 1180px) {
          .top-bar { gap: 6px; padding: 5px 8px 5px 12px; }
          .seed-chip { display: none; }
          .hud-col { width: 290px; }
          .hud-right { width: 300px; }
          .hint-bar { display: none; }
        }

        .card {
          pointer-events: auto;
          background: rgba(9, 15, 31, 0.82);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 11px;
          padding: 9px 11px;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
        }
        .card-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 7px; gap: 6px; }
        .card-hdr h2 { margin: 0; }
        h2 {
          margin: 0 0 7px 0; font-size: 11px; text-transform: uppercase;
          letter-spacing: 0.08em; color: #94a3b8; font-weight: 600;
        }
        .badge-sub {
          font-size: 10px; color: #7dd3fc; background: rgba(56, 189, 248, 0.12);
          border: 1px solid rgba(56, 189, 248, 0.28); border-radius: 999px; padding: 1px 7px;
        }
        .preset-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-bottom: 5px; }
        .preset-btn { text-align: left; padding: 5px 8px; font-size: 11px; }
        .preset-hint { font-size: 10.5px; color: #94a3b8; line-height: 1.32; margin-bottom: 7px; }
        .planet-badge {
          font-size: 10.5px; color: #cbd5e1;
          background: rgba(15, 23, 42, 0.68); border: 1px solid rgba(148, 163, 184, 0.18);
          border-radius: 7px; padding: 5px 8px; margin-bottom: 8px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .planet-badge strong { color: #f8fafc; }
        .clock-banner {
          background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(56, 189, 248, 0.25);
          border-radius: 8px; padding: 7px 9px; margin-bottom: 8px;
        }
        .clock-main { font-size: 13px; color: #f1f5f9; }
        .clock-sub { font-size: 11px; color: #94a3b8; margin-top: 2px; line-height: 1.35; }
        .btn-row { display: flex; gap: 5px; flex-wrap: wrap; }
        button {
          background: rgba(30, 41, 59, 0.85); color: #e2e8f0;
          border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 7px;
          padding: 5px 8px; font-size: 11.5px; cursor: pointer; font-weight: 500;
          transition: background 0.12s, border-color 0.12s, opacity 0.12s;
        }
        button:hover:not(:disabled) { background: rgba(51, 65, 85, 0.95); border-color: rgba(148, 163, 184, 0.55); }
        button:disabled { opacity: 0.42; cursor: not-allowed; }
        button.active {
          background: rgba(14, 116, 144, 0.78); border-color: #38bdf8; color: #f8fafc;
        }
        button.primary {
          background: rgba(2, 132, 199, 0.78); border-color: #38bdf8; color: #fff; font-weight: 600;
        }
        button.primary:hover:not(:disabled) { background: rgba(14, 165, 233, 0.9); }
        .ctrl { margin-bottom: 6px; }
        .ctrl:last-child { margin-bottom: 0; }
        .ctrl-lbl { display: flex; justify-content: space-between; font-size: 11px; color: #cbd5e1; margin-bottom: 1px; gap: 6px; }
        .ctrl-lbl strong { color: #f8fafc; font-family: ui-monospace, monospace; font-size: 11px; }
        input[type="range"] { width: 100%; accent-color: #38bdf8; cursor: pointer; margin: 2px 0; }
        input[type="range"]:disabled { opacity: 0.45; cursor: not-allowed; }
        input[type="number"] {
          width: 82px; background: rgba(15, 23, 42, 0.9); color: #f8fafc;
          border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px; padding: 3px 6px; font-size: 12px;
          user-select: text;
        }
        .divider {
          border-top: 1px solid rgba(148, 163, 184, 0.16);
          margin: 7px 0 6px 0; padding-top: 6px;
        }
        .stream-box {
          background: rgba(15, 23, 42, 0.56); border: 1px solid rgba(56, 189, 248, 0.18);
          border-radius: 8px; padding: 7px 8px 3px 8px; margin-top: 8px;
        }
        .chk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px; margin-top: 6px; }
        .chk { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #cbd5e1; cursor: pointer; }
        .chk input { accent-color: #38bdf8; cursor: pointer; }
        .chk.disabled { opacity: 0.42; cursor: not-allowed; }
        .chk.disabled input { cursor: not-allowed; }
        .wind-lvl-ticks {
          display: flex; justify-content: space-between;
          font-size: 9px; color: #94a3b8; margin-top: -1px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .stat {
          background: rgba(15, 23, 42, 0.62); border: 1px solid rgba(148, 163, 184, 0.14);
          border-radius: 7px; padding: 5px 7px;
        }
        .stat span { display: block; font-size: 9.5px; color: #94a3b8; }
        .stat strong { font-size: 11.5px; color: #f1f5f9; font-family: ui-monospace, monospace; }
        .stat strong.good { color: #34d399; }
        .stat strong.warn { color: #fbbf24; }
        .stat strong.alert { color: #f472b6; }
        .legend { font-size: 10.5px; color: #94a3b8; margin-top: 6px; line-height: 1.35; }
        .legend-bar {
          height: 8px; border-radius: 4px; margin-bottom: 3px;
          border: 1px solid rgba(148, 163, 184, 0.28);
        }
        .legend-ticks {
          display: flex; justify-content: space-between;
          font-size: 9.5px; color: #cbd5e1; margin-bottom: 4px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .zonal-canvas { width: 100%; height: 116px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.2); display: block; margin-top: 6px; }
        .lat-canvas { width: 100%; height: 74px; border-radius: 7px; border: 1px solid rgba(148, 163, 184, 0.2); display: block; margin-top: 7px; }
        .probe-hdr { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 5px; color: #38bdf8; }
        .probe-hdr span { color: #94a3b8; font-size: 10.5px; }
        .probe-hint { font-size: 11px; color: #94a3b8; line-height: 1.36; }
        .parity-out {
          font-size: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          color: #cbd5e1; margin-top: 6px; white-space: pre; overflow-x: auto;
          line-height: 1.36; user-select: text;
        }
        .jump-status {
          display: none; margin-top: 6px; font-size: 11px; color: #38bdf8;
          background: rgba(14, 116, 144, 0.22); border: 1px solid rgba(56, 189, 248, 0.35);
          border-radius: 6px; padding: 4px 7px;
        }
      </style>

      <!-- Floating Top Mode & Navigation Bar -->
      <div class="top-bar">
        <span class="brand-title">WINDSIM WEATHER</span>
        <span id="top-seed-chip" class="seed-chip">Seed #${this.params.seed} · C${this.resolution}</span>
        <span id="top-mode-pill" class="mode-pill builder">Planet Builder</span>
        <button id="top-switch-btn" class="cta-launch">Launch Simulation ▶</button>
        <div class="nav-links">
          <a class="nav-link" href="./index.html">Sail Sim</a>
          <a class="nav-link" href="./designer.html">Shipyard</a>
        </div>
      </div>

      <!-- =============================================================== -->
      <!-- MODE 1: PLANET BUILDER WORKBENCH                                -->
      <!-- =============================================================== -->
      <div id="view-builder">
        <div class="hud-col hud-left">
          <div class="card">
            <div class="card-hdr">
              <h2>World Presets &amp; Seed</h2>
              <span class="badge-sub">Live 3D Preview</span>
            </div>
            <div id="preset-grid" class="preset-grid"></div>
            <div id="preset-hint" class="preset-hint"></div>
            <div class="btn-row" style="align-items:center; margin-bottom:7px">
              <label style="font-size:11px; color:#cbd5e1">Seed:</label>
              <input id="inp-seed" type="number" min="1" value="${this.params.seed}" />
              <button id="btn-shuffle-seed" title="Pick a new random seed without changing other sliders">Shuffle</button>
            </div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Ocean Coverage</span><strong id="val-ocean">95%</strong></div>
              <input id="sld-ocean" type="range" min="0" max="100" step="1" value="95" />
            </div>
          </div>

          <div class="card">
            <h2>Tectonics &amp; Continents</h2>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Tectonic Plates</span><strong id="val-plates">12</strong></div>
              <input id="sld-plates" type="range" min="6" max="20" step="1" value="12" />
            </div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Continent Nuclei</span><strong id="val-continents">5</strong></div>
              <input id="sld-continents" type="range" min="1" max="10" step="1" value="5" />
            </div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Global Spread (Uniformity)</span><strong id="val-spread">78%</strong></div>
              <input id="sld-spread" type="range" min="0" max="100" step="1" value="78" />
            </div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Coastline Roughness</span><strong id="val-rough">60%</strong></div>
              <input id="sld-rough" type="range" min="0" max="100" step="1" value="60" />
            </div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Peak Mountain Height</span><strong id="val-mountain">3,600 m</strong></div>
              <input id="sld-mountain" type="range" min="1000" max="5500" step="100" value="3600" />
            </div>
          </div>

          <div class="card">
            <h2>Ocean Islands &amp; Archipelagos</h2>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Ocean Island Density</span><strong id="val-isl-density">60%</strong></div>
              <input id="sld-isl-density" type="range" min="0" max="100" step="1" value="60" />
            </div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Volcanic Island Arcs</span><strong id="val-isl-arc">55%</strong></div>
              <input id="sld-isl-arc" type="range" min="0" max="100" step="1" value="55" />
            </div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Island Scale</span><strong id="val-isl-scale">1.00×</strong></div>
              <input id="sld-isl-scale" type="range" min="0.60" max="1.80" step="0.05" value="1.00" />
            </div>
          </div>
        </div>

        <div class="hud-col hud-right">
          <div class="card">
            <h2>Planet Geography Inspector</h2>
            <div id="builder-geo-grid" class="stat-grid"></div>
            <canvas id="lat-land-canvas" class="lat-canvas" width="316" height="74"></canvas>
          </div>

          <div class="card">
            <h2>Grid &amp; Climate Setup</h2>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Cubed-Sphere Grid</span><strong id="builder-res-lbl">C${this.resolution}</strong></div>
              <div id="builder-res-btns" class="btn-row"></div>
            </div>
            <div class="divider">
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Axial Tilt (Obliquity)</span><strong id="builder-val-tilt">23.4°</strong></div>
                <input id="builder-sld-tilt" type="range" min="0" max="35" step="0.5" value="23.4" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Orbital Year Length</span><strong id="builder-val-year">90 d</strong></div>
                <input id="builder-sld-year" type="range" min="30" max="365" step="5" value="90" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Ocean Mixed-Layer Depth</span><strong id="builder-val-depth">6.9 m</strong></div>
                <input id="builder-sld-depth" type="range" min="3" max="60" step="0.5" value="6.9" />
                <label class="chk" style="margin-top:3px">
                  <input id="builder-chk-autodepth" type="checkbox" checked />
                  Auto-scale ocean depth for Earth-like ITCZ swing
                </label>
              </div>
              <label class="chk" style="margin-top:4px">
                <input id="builder-chk-diurnal" type="checkbox" checked />
                24-Hour Rotating Sun (Diurnal Cycle)
              </label>
            </div>
          </div>

          <div class="card">
            <div class="card-hdr">
              <h2>Surface Probe (Click Globe)</h2>
              <label class="chk"><input id="builder-chk-grid" type="checkbox" ${this.renderOpts.showGraticule?"checked":""} />Lat Grid</label>
            </div>
            <div id="builder-probe-box"></div>
          </div>
        </div>
      </div>

      <!-- =============================================================== -->
      <!-- MODE 2: CLEAN WEATHER SIMULATION WORKBENCH                      -->
      <!-- =============================================================== -->
      <div id="view-simulation" style="display:none">
        <div class="hud-col hud-left sim-left">
          <div class="card">
            <h2>Time &amp; Seasonal Controls</h2>
            <div id="clock-banner" class="clock-banner">
              <div class="clock-main">Initializing Atmosphere...</div>
              <div class="clock-sub">12-level WebGPU Hydrostatic Primitive Equations</div>
            </div>
            <div class="btn-row" style="margin-bottom:6px">
              <button id="btn-pause" class="primary">Pause</button>
              <span id="speed-btns" class="btn-row"></span>
            </div>
            <div class="btn-row">
              <button id="btn-spin10">Spin Up +10d</button>
              <button id="btn-flip45">Flip Season +45d</button>
            </div>
            <div id="jump-status" class="jump-status"></div>
          </div>

          <div class="card">
            <h2>Simulation Config</h2>
            <div id="sim-planet-badge" class="planet-badge"></div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Grid Size</span><strong id="sim-res-lbl">C${this.resolution}</strong></div>
              <div id="sim-res-btns" class="btn-row"></div>
            </div>
            <div class="divider">
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Axial Tilt (Obliquity)</span><strong id="sim-val-tilt">23.4°</strong></div>
                <input id="sim-sld-tilt" type="range" min="0" max="35" step="0.5" value="23.4" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Orbital Year Length</span><strong id="sim-val-year">90 d</strong></div>
                <input id="sim-sld-year" type="range" min="30" max="365" step="5" value="90" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Ocean Mixed-Layer Depth</span><strong id="sim-val-depth">6.9 m</strong></div>
                <input id="sim-sld-depth" type="range" min="3" max="60" step="0.5" value="6.9" />
                <label class="chk" style="margin-top:3px">
                  <input id="sim-chk-autodepth" type="checkbox" checked />
                  Auto-scale ocean depth
                </label>
              </div>
              <label class="chk" style="margin-top:4px">
                <input id="sim-chk-diurnal" type="checkbox" checked />
                24-Hour Rotating Sun (Diurnal Cycle)
              </label>
            </div>
          </div>

          <div class="card">
            <h2>Solver Verification</h2>
            <div class="btn-row">
              <button id="btn-parity">CPU vs GPU Parity</button>
              <button id="btn-profile">GPU Profile</button>
            </div>
            <div id="parity-out" class="parity-out"></div>
          </div>
        </div>

        <div class="hud-col hud-right">
          <div class="card">
            <h2>Weather Visualization</h2>
            <div id="viz-btns" class="btn-row"></div>
            <div id="wind-level-box" class="stream-box" style="display:none; margin-top:6px">
              <div class="ctrl" style="margin-bottom:2px">
                <div class="ctrl-lbl"><span>Wind Altitude Layer</span><strong id="val-wind-level">${((x=Ze[this.renderOpts.windLevel])==null?void 0:x.label)??"10 m Surface"}</strong></div>
                <input id="sld-wind-level" type="range" min="0" max="${Ze.length-1}" step="1" value="${this.renderOpts.windLevel}" />
                <div class="wind-lvl-ticks"><span>10m</span><span>830</span><span>530</span><span>200</span><span>45 hPa</span></div>
              </div>
            </div>
            <div id="viz-legend" class="legend"></div>
            <div class="chk-grid">
              <label class="chk"><input id="chk-stream" type="checkbox" ${this.renderOpts.showStreamlines?"checked":""} />Wind Streamlines</label>
              <label class="chk"><input id="chk-clouds" type="checkbox" ${this.renderOpts.showClouds?"checked":""} />Clouds</label>
              <label class="chk"><input id="chk-iso" type="checkbox" ${this.renderOpts.showIsobars?"checked":""} />Isobars (4 hPa)</label>
              <label class="chk"><input id="chk-daynight" type="checkbox" ${this.renderOpts.showDayNight?"checked":""} />24h Day / Night</label>
              <label class="chk"><input id="chk-precip" type="checkbox" ${this.renderOpts.showPrecip?"checked":""} />Precipitation</label>
              <label class="chk"><input id="sim-chk-grid" type="checkbox" ${this.renderOpts.showGraticule?"checked":""} />Lat / Tropics Grid</label>
            </div>
            <div class="stream-box">
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Streamline Density</span><strong id="val-stream-density">${t}k</strong></div>
                <input id="sld-stream-density" type="range" min="${Jn}" max="${pn}" step="5000" value="${this.renderOpts.streamlineCount}" />
              </div>
              <div class="ctrl" style="margin-bottom:3px">
                <div class="ctrl-lbl"><span>Streamline Length</span><strong id="val-stream-length">${n}×</strong></div>
                <input id="sld-stream-length" type="range" min="0.5" max="4.0" step="0.1" value="${n}" />
              </div>
            </div>
          </div>

          <div class="card">
            <h2>Global Atmospheric Telemetry</h2>
            <div id="telemetry-grid" class="stat-grid"></div>
            <canvas id="zonal-canvas" class="zonal-canvas" width="316" height="116"></canvas>
          </div>

          <div class="card">
            <h2>Weather Station Probe (Click Globe)</h2>
            <div id="sim-probe-box"></div>
          </div>
        </div>
      </div>

      <div id="hint-bar" class="hint-bar"></div>
    `,this.topSeedChipEl=this.root.querySelector("#top-seed-chip"),this.topModePillEl=this.root.querySelector("#top-mode-pill"),this.topSwitchBtn=this.root.querySelector("#top-switch-btn"),this.hintBarEl=this.root.querySelector("#hint-bar"),this.builderViewEl=this.root.querySelector("#view-builder"),this.simViewEl=this.root.querySelector("#view-simulation"),this.topSwitchBtn.onclick=()=>{if(this.mode==="builder"){const d=parseInt(this.seedInput.value,10);Number.isFinite(d)&&d>=1&&(this.params.seed=d),this.cb.onBuildAtmosphere({...this.params},this.resolution)}else this.cb.onReturnToPreview()};const e=this.root.querySelector("#preset-grid");this.presetHintEl=this.root.querySelector("#preset-hint");for(const d of Yn){const g=document.createElement("button");g.className="preset-btn",g.textContent=d.label,g.title=d.summary,g.onclick=()=>{Object.assign(this.params,d.fields),this.emitLandmassPreview()},this.presetButtons.set(d.id,g),e.appendChild(g)}this.seedInput=this.root.querySelector("#inp-seed"),this.oceanSlider=this.root.querySelector("#sld-ocean"),this.oceanValEl=this.root.querySelector("#val-ocean"),this.platesSlider=this.root.querySelector("#sld-plates"),this.platesValEl=this.root.querySelector("#val-plates"),this.continentsSlider=this.root.querySelector("#sld-continents"),this.continentsValEl=this.root.querySelector("#val-continents"),this.spreadSlider=this.root.querySelector("#sld-spread"),this.spreadValEl=this.root.querySelector("#val-spread"),this.roughSlider=this.root.querySelector("#sld-rough"),this.roughValEl=this.root.querySelector("#val-rough"),this.mountainSlider=this.root.querySelector("#sld-mountain"),this.mountainValEl=this.root.querySelector("#val-mountain"),this.islandDensitySlider=this.root.querySelector("#sld-isl-density"),this.islandDensityValEl=this.root.querySelector("#val-isl-density"),this.islandArcSlider=this.root.querySelector("#sld-isl-arc"),this.islandArcValEl=this.root.querySelector("#val-isl-arc"),this.islandScaleSlider=this.root.querySelector("#sld-isl-scale"),this.islandScaleValEl=this.root.querySelector("#val-isl-scale"),this.builderResLblEl=this.root.querySelector("#builder-res-lbl"),this.builderGeoGridEl=this.root.querySelector("#builder-geo-grid"),this.latLandCanvas=this.root.querySelector("#lat-land-canvas"),this.builderTiltSlider=this.root.querySelector("#builder-sld-tilt"),this.builderTiltValEl=this.root.querySelector("#builder-val-tilt"),this.builderYearSlider=this.root.querySelector("#builder-sld-year"),this.builderYearValEl=this.root.querySelector("#builder-val-year"),this.builderDepthSlider=this.root.querySelector("#builder-sld-depth"),this.builderDepthValEl=this.root.querySelector("#builder-val-depth"),this.builderAutoDepthCheck=this.root.querySelector("#builder-chk-autodepth"),this.builderDiurnalCheck=this.root.querySelector("#builder-chk-diurnal"),this.builderGridCheck=this.root.querySelector("#builder-chk-grid"),this.builderProbeEl=this.root.querySelector("#builder-probe-box"),this.clockBannerEl=this.root.querySelector("#clock-banner"),this.pauseBtn=this.root.querySelector("#btn-pause"),this.jumpStatusEl=this.root.querySelector("#jump-status"),this.simPlanetBadgeEl=this.root.querySelector("#sim-planet-badge"),this.simResLblEl=this.root.querySelector("#sim-res-lbl"),this.simTiltSlider=this.root.querySelector("#sim-sld-tilt"),this.simTiltValEl=this.root.querySelector("#sim-val-tilt"),this.simYearSlider=this.root.querySelector("#sim-sld-year"),this.simYearValEl=this.root.querySelector("#sim-val-year"),this.simDepthSlider=this.root.querySelector("#sim-sld-depth"),this.simDepthValEl=this.root.querySelector("#sim-val-depth"),this.simAutoDepthCheck=this.root.querySelector("#sim-chk-autodepth"),this.simDiurnalCheck=this.root.querySelector("#sim-chk-diurnal"),this.parityOutEl=this.root.querySelector("#parity-out"),this.profileBtn=this.root.querySelector("#btn-profile"),this.legendEl=this.root.querySelector("#viz-legend"),this.windLevelBoxEl=this.root.querySelector("#wind-level-box"),this.windLevelSlider=this.root.querySelector("#sld-wind-level"),this.windLevelValEl=this.root.querySelector("#val-wind-level"),this.simCloudsCheck=this.root.querySelector("#chk-clouds"),this.simIsoCheck=this.root.querySelector("#chk-iso"),this.simPrecipCheck=this.root.querySelector("#chk-precip"),this.simGridCheck=this.root.querySelector("#sim-chk-grid"),this.streamDensitySlider=this.root.querySelector("#sld-stream-density"),this.streamDensityValEl=this.root.querySelector("#val-stream-density"),this.streamLengthSlider=this.root.querySelector("#sld-stream-length"),this.streamLengthValEl=this.root.querySelector("#val-stream-length"),this.telemetryEl=this.root.querySelector("#telemetry-grid"),this.zonalCanvas=this.root.querySelector("#zonal-canvas"),this.simProbeEl=this.root.querySelector("#sim-probe-box"),this.updateProbe(null);const s=this.root.querySelector("#builder-res-btns");for(const d of ms){const g=document.createElement("button");g.textContent=d.fullLbl,g.onclick=()=>{this.resolution=d.n,this.emitLandmassPreview()},this.builderResButtons.push({n:d.n,el:g}),s.appendChild(g)}const a=this.root.querySelector("#sim-res-btns");for(const d of ms){const g=document.createElement("button");g.textContent=d.fullLbl,g.onclick=()=>{this.resolution!==d.n&&(this.resolution=d.n,this.refreshResolutionButtons(),this.cb.onBuildAtmosphere({...this.params},this.resolution))},this.simResButtons.push({n:d.n,el:g}),a.appendChild(g)}const o=()=>{const d=parseInt(this.seedInput.value,10);!Number.isFinite(d)||d<1||(this.params.seed=d,this.emitLandmassPreview())};this.seedInput.onchange=o,this.seedInput.oninput=o,this.root.querySelector("#btn-shuffle-seed").onclick=()=>{this.params.seed=Math.floor(Math.random()*999999)+1,this.emitLandmassPreview()},this.oceanSlider.oninput=()=>{this.params.oceanFraction=parseInt(this.oceanSlider.value,10)/100,this.emitLandmassPreview()},this.platesSlider.oninput=()=>{this.params.numPlates=parseInt(this.platesSlider.value,10),this.emitLandmassPreview()},this.continentsSlider.oninput=()=>{this.params.continentCount=parseInt(this.continentsSlider.value,10),this.emitLandmassPreview()},this.spreadSlider.oninput=()=>{this.params.continentSpread=parseInt(this.spreadSlider.value,10)/100,this.emitLandmassPreview()},this.roughSlider.oninput=()=>{this.params.coastRoughness=parseInt(this.roughSlider.value,10)/100,this.emitLandmassPreview()},this.mountainSlider.oninput=()=>{this.params.maxMountainM=parseInt(this.mountainSlider.value,10),this.emitLandmassPreview()},this.islandDensitySlider.oninput=()=>{this.params.islandDensity=parseInt(this.islandDensitySlider.value,10)/100,this.emitLandmassPreview()},this.islandArcSlider.oninput=()=>{this.params.islandArcStrength=parseInt(this.islandArcSlider.value,10)/100,this.emitLandmassPreview()},this.islandScaleSlider.oninput=()=>{this.params.islandScale=parseFloat(this.islandScaleSlider.value),this.emitLandmassPreview()};const i=(d,g,y,l,m)=>{d.oninput=()=>{this.params.axialTiltDeg=parseFloat(d.value),this.emitClimateUpdate()},g.oninput=()=>{this.params.yearDays=parseInt(g.value,10),this.params.autoScaleOceanDepth&&(this.params.oceanMixedLayerM=Xn(this.params.yearDays)),this.emitClimateUpdate()},y.oninput=()=>{this.params.oceanMixedLayerM=parseFloat(y.value),this.emitClimateUpdate()},l.onchange=()=>{this.params.autoScaleOceanDepth=l.checked,this.params.autoScaleOceanDepth&&(this.params.oceanMixedLayerM=Xn(this.params.yearDays)),this.emitClimateUpdate()},m.onchange=()=>{this.params.diurnalCycle=m.checked,this.emitClimateUpdate()}};i(this.builderTiltSlider,this.builderYearSlider,this.builderDepthSlider,this.builderAutoDepthCheck,this.builderDiurnalCheck),i(this.simTiltSlider,this.simYearSlider,this.simDepthSlider,this.simAutoDepthCheck,this.simDiurnalCheck);const r=d=>{this.renderOpts.showGraticule=d,this.builderGridCheck.checked=d,this.simGridCheck.checked=d,this.cb.onRenderOptionsChange({...this.renderOpts})};this.builderGridCheck.onchange=()=>r(this.builderGridCheck.checked),this.simGridCheck.onchange=()=>r(this.simGridCheck.checked);const h=this.root.querySelector("#speed-btns");for(const d of Js){const g=document.createElement("button");g.textContent=d.label,d.hrsPerSec===this.speedHrsPerSec&&g.classList.add("active"),g.onclick=()=>{this.speedHrsPerSec=d.hrsPerSec,this.speedButtons.forEach(y=>y.classList.remove("active")),g.classList.add("active"),this.cb.onSpeedChange(d.hrsPerSec)},this.speedButtons.push(g),h.appendChild(g)}this.pauseBtn.onclick=()=>{const d=this.cb.onTogglePause();this.pauseBtn.textContent=d?"Resume":"Pause"},this.root.querySelector("#btn-spin10").onclick=()=>this.cb.onJumpDays(10),this.root.querySelector("#btn-flip45").onclick=()=>this.cb.onJumpDays(Math.round(this.params.yearDays*.5)),this.root.querySelector("#btn-parity").onclick=async()=>{this.parityOutEl.textContent="Running C16 CPU vs GPU parity benchmark...";try{this.parityOutEl.textContent=await this.cb.onRunParityCheck()}catch(d){this.parityOutEl.textContent=`Parity error: ${String(d)}`}},this.profileBtn.onclick=async()=>{this.profileBtn.disabled=!0,this.parityOutEl.textContent=`Profiling active C${this.resolution}×12 GPU passes...`;try{this.parityOutEl.textContent=await this.cb.onRunGpuProfile()}catch(d){this.parityOutEl.textContent=`Profile error: ${String(d)}`}finally{this.profileBtn.disabled=this.mode!=="simulation"}};const c=this.root.querySelector("#viz-btns");for(const d of fs){const g=document.createElement("button");g.textContent=d.label,d.id===this.renderOpts.vizMode&&g.classList.add("active"),g.onclick=()=>{this.renderOpts.vizMode=d.id,this.vizButtons.forEach(y=>y.classList.remove("active")),g.classList.add("active"),this.updateVizModeControls(),this.cb.onRenderOptionsChange({...this.renderOpts})},this.vizButtons.push(g),c.appendChild(g)}this.windLevelSlider.oninput=()=>{const d=Math.max(0,Math.min(Ze.length-1,parseInt(this.windLevelSlider.value,10)));this.renderOpts.windLevel=d,this.windLevelValEl.textContent=Ze[d].label,this.updateVizLegend(),this.cb.onRenderOptionsChange({...this.renderOpts})};const p=(d,g)=>{const y=this.root.querySelector(d);y.onchange=()=>{y.disabled||(this.renderOpts[g]=y.checked,g==="showStreamlines"&&this.updateStreamlineSliderState(),this.cb.onRenderOptionsChange({...this.renderOpts}))}};p("#chk-stream","showStreamlines"),p("#chk-clouds","showClouds"),p("#chk-iso","showIsobars"),p("#chk-daynight","showDayNight"),p("#chk-precip","showPrecip"),this.updateVizModeControls(),this.streamDensitySlider.oninput=()=>{const d=parseInt(this.streamDensitySlider.value,10);this.renderOpts.streamlineCount=d,this.streamDensityValEl.textContent=`${Math.round(d/1e3)}k`,this.cb.onRenderOptionsChange({...this.renderOpts})},this.streamLengthSlider.oninput=()=>{const d=parseFloat(this.streamLengthSlider.value);this.renderOpts.streamlineLength=d,this.streamLengthValEl.textContent=`${d.toFixed(1)}×`,this.cb.onRenderOptionsChange({...this.renderOpts})}}}const na=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];function sa(v){const t=Math.round((v%360+360)%360/22.5)%16;return na[t]}function aa(v,t,n,e){const a=new Float32Array(36),o=new Float64Array(36),i=new Float64Array(36),r=new Float64Array(36),h=new Float64Array(36);for(let d=0;d<36;d++)a[d]=-87.5+d*5;for(let d=0;d<v.numCells;d++){const g=v.latRad[d]*180/Math.PI,y=Math.max(0,Math.min(35,Math.floor((g+90)/5))),l=v.areaM2[d],m=d*Nt,C=d*Ce,P=t[C+0]*v.cellGeom[m+4]+t[C+1]*v.cellGeom[m+5]+t[C+2]*v.cellGeom[m+6];o[y]+=P*l,i[y]+=t[C+7]*l,r[y]+=t[C+4]*l,h[y]+=l}const c=new Float32Array(36),p=new Float32Array(36),x=new Float32Array(36);for(let d=0;d<36;d++)h[d]>0&&(c[d]=o[d]/h[d],p[d]=i[d]/h[d],x[d]=r[d]/h[d]);return{latDegs:a,u10Ms:c,precipMmDay:p,cape:x,declDeg:n,itczLatDeg:e}}function vs(v,t,n){const e=ns(v.x,v.y,v.z,t.N),s=t.latRad[e]*180/Math.PI,a=t.lonRad[e]*180/Math.PI,o=n.landFrac[e]>=.5,i=n.visualElevM[e];return{latDeg:s,lonDeg:a,isLand:o,elevM:i,hasAtmosphere:!1,wind10Kt:0,windFromDeg:0,windCompass:"N",gustBoostKt:0,mslpHpa:1013.25,baroHpaHr:0,t2mC:15,tSfcC:15,cape:0,cin:0,stormProbPct:0,precipMmDay:0,cloudPct:0,localSolarHr:12,soilWetPct:0}}function jn(v,t,n,e,s,a,o){const i=ns(v.x,v.y,v.z,t.N),r=i*Nt,h=i*gt,c=i*Ce,p=t.latRad[i]*180/Math.PI,x=t.lonRad[i]*180/Math.PI,d=t.cellGeom[r+13]>=.5,g=Math.max(0,n.visualElevM[i]),y=s[c+0],l=s[c+1],m=s[c+2],C=Math.hypot(y,l,m),P=y*t.cellGeom[r+4]+l*t.cellGeom[r+5]+m*t.cellGeom[r+6],b=y*t.cellGeom[r+8]+l*t.cellGeom[r+9]+m*t.cellGeom[r+10],w=(Math.atan2(-P,-b)*180/Math.PI+360)%360,M=((Xe(a,o).hourOfDay+x/15)%24+24)%24;return{latDeg:p,lonDeg:x,isLand:d,elevM:g,hasAtmosphere:!0,wind10Kt:C*1.943844,windFromDeg:w,windCompass:sa(w),gustBoostKt:s[c+14]*1.943844,mslpHpa:s[c+3]/100,baroHpaHr:s[c+15]/100,t2mC:s[c+12]-273.15,tSfcC:e[h+1]-273.15,cape:s[c+4],cin:s[c+5],stormProbPct:s[c+6]*100,precipMmDay:s[c+7],cloudPct:s[c+8]*100,localSolarHr:M,soilWetPct:e[h+2]/150*100}}async function ia(){const v=document.getElementById("gpu-canvas"),t=document.getElementById("hud-root");let n;try{n=await ss.create(v)}catch(A){t.innerHTML=`<div style="padding:24px;color:#fca5a5;font-family:sans-serif;">
      <h2>WebGPU Initialization Failed</h2>
      <p>${String(A)}</p>
      <p>Please open this demo in Chrome or Edge 113+ with WebGPU enabled.</p>
    </div>`;return}let e=ls(1337),s=64,a={vizMode:0,windLevel:0,showClouds:!0,showIsobars:!0,showDayNight:!0,showGraticule:!0,showStreamlines:!0,showPrecip:!0,streamlineCount:Hs,streamlineLength:Ns},o=24,i=!1,r=!1,h=0,c=0,p=0;const x=new Map;function d(A,K){const J=x.get(A);if(J&&J.radiusM===K)return J;const Z=os(A,K);return x.set(A,Z),Z}let g,y,l=null,m=1,C=null,P=null,b=null,w=!1,S=0,M=0,q=0,N=0,O=null,L=0;function T(){p++,h=0,c=0,i=!1,l&&(l.destroy(),l=null),C=null,P=null}function k(A,K,J){return{actualOceanFraction:K.actualOceanFraction,maxVisualElevM:K.maxVisualElevM,gridN:J,numCells:A.numCells,meanDxKm:A.meanDxM/1e3,continentCountActual:K.continentCountActual,islandCountActual:K.islandCountActual,landmassCount:K.landmassCount,landSpreadScore:K.landSpreadScore,northLandFraction:K.northLandFraction,latLandBins:K.latLandBins}}function I(A,K){T(),e={...A},s=K,g=d(s,e.radiusM),y=Qn(g,e),n.bindPreview(g,y),Y.setAtmosphereActive(!1),Y.updatePreviewSummary(k(g,y,s)),b&&Y.updateProbe(vs(b,g,y))}function G(A,K){O={params:{...A},res:K},L===0&&(L=requestAnimationFrame(()=>{L=0;const J=O;O=null,J&&I(J.params,J.res)}))}async function $(A,K){L!==0&&(cancelAnimationFrame(L),L=0,O=null);const J=++p;h=0,c=0,i=!1,l&&(l.destroy(),l=null),e={...A},s=K,g=d(s,e.radiusM),y=Qn(g,e),Y.updatePreviewSummary(k(g,y,s));const Z=new ds(g,e,{enablePhysics:!0,enableHyperdiff:!0});m=Z.computeSummary().totalMassKg;const X=await _n.create(n.device,g,e,{dtDyn:Z.dtDyn,physicsInterval:Z.physicsInterval,enablePhysics:!0,enableHyperdiff:!0});if(J!==p){X.destroy();return}l=X,l.uploadFromCpu(Z),n.bindSolver(l,y.visualElevM),C=Float32Array.from(Z.surf2d),P=Float32Array.from(Z.diag2d),Y.setAtmosphereActive(!0,i),b&&Y.updateProbe(jn(b,g,y,C,P,l.simTimeSec,e)),tt=s>=96?6:12,st=performance.now(),h=Math.round(86400/l.dtDyn)*6,c=h,Y.setJumpStatus("Spinning up atmosphere (6 simulated days)...")}async function V(){const K=ls(e.seed);K.oceanFraction=.68;const J=os(16,K.radiusM);Qn(J,K);const Z=new ds(J,K,{enablePhysics:!0,enableHyperdiff:!0}),X=await _n.create(n.device,J,K,{dtDyn:Z.dtDyn,physicsInterval:Z.physicsInterval,enablePhysics:!0,enableHyperdiff:!0});X.uploadFromCpu(Z);const rt=6,yt=performance.now();Z.stepMany(rt);const Tt=performance.now()-yt,Mt=performance.now();X.stepMany(rt);const ft=await X.readbackFullState(),vt=performance.now()-Mt;let xt=0,ut=0,Pt=1,Ct=0,At=0;for(let St=0;St<J.numCells;St++){const Dt=Z.surf2d[St*gt],lt=ft.surf2d[St*gt];xt=Math.max(xt,Math.abs(Dt-lt)/Math.max(1,Dt));const Wt=Z.diag2d[St*Ce+4],Ot=ft.diag2d[St*Ce+4];At=Math.max(At,Math.abs(Wt-Ot));for(let _=0;_<R;_++){const Q=(St*R+_)*Gt,W=Math.hypot(Z.state3d[Q]-ft.state3d[Q],Z.state3d[Q+1]-ft.state3d[Q+1],Z.state3d[Q+2]-ft.state3d[Q+2]),U=Math.hypot(Z.state3d[Q],Z.state3d[Q+1],Z.state3d[Q+2]);W>ut&&(ut=W),U>Pt&&(Pt=U);const B=Z.state3d[Q+3],ct=ft.state3d[Q+3];Ct=Math.max(Ct,Math.abs(B-ct)/Math.max(1,B))}}return X.destroy(),`C16×12 (${rt} RK3+Phys steps):
CPU ${Tt.toFixed(1)} ms · GPU ${vt.toFixed(1)} ms (${(Tt/Math.max(.1,vt)).toFixed(1)}×)
ps rel diff: ${(xt*100).toExponential(2)}%
θ  rel diff: ${(Ct*100).toExponential(2)}%
v  max diff: ${ut.toExponential(2)} m/s (${(ut/Pt*100).toExponential(2)}%)
CAPE diff:   ${At.toFixed(2)} J/kg`}async function it(){const A=l;if(!A)return"Build the atmosphere first to profile GPU execution.";r=!0;const K=F,J=dt,Z=Math.max(6,tt);try{const X=await A.profileSteps(Z,6);if(A!==l)return"Profile aborted (planet rebuilt).";const rt=Xe(A.simTimeSec,e),yt=await n.profileFrame(v,a,rt,e.axialTiltDeg*Math.PI/180,b,4),Tt=yt.particlesGpuMs+yt.renderPassGpuMs,Mt=X.singlePassMsPerStep*Z+Tt,ft=Mt>0?Z*1e3/Mt:0,vt=[`GPU Profile C${X.gridN}×12 (${X.numCells.toLocaleString()} cols)`,`Adapter: ${n.adapterDesc}`,`Timers: ${X.usedTimestampQuery?"timestamp-query (HW GPU)":"queue wall-clock fallback"}`,`Live: ${K.toFixed(0)} FPS · ${J.toFixed(0)} st/s (cap ${tt}/fr)`,`Batch(${Z} st): ${(X.singlePassMsPerStep*Z).toFixed(2)} ms (${X.singlePassMsPerStep.toFixed(2)} ms/st)`,`Compute ceiling: ${X.singlePassMaxStepsPerSec.toFixed(0)} st/s`,`Compute+Render est: ${ft.toFixed(0)} st/s (${Mt.toFixed(1)} ms/fr)`,"","NWP Kernels (ms/step · % · ms/call):"];for(const ut of X.kernels){const Pt=ut.name.replace("computeHydrostatic","Hydrostatic").replace("computeGradients","Gradients").replace("computeFluxAndStage","Flux+Stage").replace("hyperdiffPrep","HD Prep").replace("hyperdiffLap","HD Lap").replace("hyperdiffApply","HD Apply").replace("computeOceanHeatDiff","OceanDiff").replace("stepColumnPhysics","ColPhysics").replace("snapshotBarometer","BaroSnap");vt.push(`  ${Pt.padEnd(12)} ${ut.msPerStep.toFixed(2).padStart(5)}ms ${ut.pct.toFixed(1).padStart(4)}% (${ut.msPerCall.toFixed(2)}×${(ut.calls/X.profiledSteps).toFixed(2).replace(/\.00$/,"")})`)}vt.push(`  Sum kernels  ${X.sumKernelsMsPerStep.toFixed(2).padStart(5)}ms (split wall ${X.splitPassWallMsPerStep.toFixed(2)}ms)`,"",`Render (${yt.canvasW}×${yt.canvasH}, ${(yt.streamlineCount/1e3).toFixed(0)}k streams):`,`  Particles    ${yt.particlesGpuMs.toFixed(2).padStart(5)}ms/fr`,`  Globe 4×MSAA ${yt.renderPassGpuMs.toFixed(2).padStart(5)}ms/fr  (tot ${Tt.toFixed(2)}ms)`,`CPU: enc ${M.toFixed(2)}ms · tel ${q.toFixed(1)}ms · rb ${N.toFixed(0)}ms`);const xt=vt.join(`
`);return console.log(`[WindSim GPU Profile]
`+xt),xt}finally{r=!1,H=performance.now()}}const Y=new ea(t,e,s,a,o,{onPreviewConfigChange:(A,K)=>{G(A,K)},onParamsLiveUpdate:A=>{e={...A},l==null||l.updateParams(e)},onBuildAtmosphere:(A,K)=>{$(A,K)},onReturnToPreview:()=>{I(e,s)},onRenderOptionsChange:A=>{a=A},onSpeedChange:A=>{o=A},onTogglePause:()=>(i=!i,i),onJumpDays:A=>{if(!l)return;const K=Math.round(A*86400/l.dtDyn);h+=K,c=h,Y.setJumpStatus(`Fast-forwarding +${A} simulated days...`)},onRunParityCheck:V,onRunGpuProfile:it});n.camera.setOnPick((A,K)=>{const J=n.camera.pickUnitSphere(A,K);if(b=J,!J){Y.updateProbe(null);return}l&&C&&P?Y.updateProbe(jn(J,g,y,C,P,l.simTimeSec,e)):g&&y&&Y.updateProbe(vs(J,g,y))}),I(e,s);let H=performance.now(),F=60,E=16.7,tt=s>=96?6:12,st=H,D=0,z=0,at=H,dt=0;function ht(A){const K=Math.min(500,Math.max(1,A-H)),J=Math.min(.05,K*.001);if(H=A,F=F*.9+1e3/K*.1,E=E*.85+K*.15,l&&!r){const Z=performance.now(),X=s>=96?24:36;let rt=0,yt=!1;if(h>0)if(rt=Math.min(tt,h),yt=rt>=tt,h-=rt,h===0)Y.setJumpStatus("");else{const ft=Math.round((c-h)/Math.max(1,c)*100);Y.setJumpStatus(`Fast-forwarding atmosphere... ${ft}%`)}else if(!i){const ft=o*3600*J;D+=ft/l.dtDyn;const vt=Math.floor(D);rt=Math.min(tt,vt),yt=vt>=tt,D-=rt,D>tt&&(D=0)}A-st>=150&&(yt&&E<26&&tt<X?(tt++,st=A):rt>1&&E>44&&tt>1&&(tt--,st=A)),rt>0&&(l.stepMany(rt),z+=rt),A-at>=500&&(dt=z*1e3/(A-at),z=0,at=A);const Tt=Xe(l.simTimeSec,e);n.render(v,J,a,Tt,e.axialTiltDeg*Math.PI/180,b);const Mt=performance.now()-Z;if(M=M===0?Mt:M*.9+Mt*.1,!w&&A-S>=260){w=!0,S=A;const ft=performance.now(),vt=l,xt=g,ut=y,Pt=vt.simTimeSec;vt.readbackSurfaceAndDiag().then(({surf2d:Ct,diag2d:At})=>{if(vt!==l)return;const St=performance.now()-ft;N=N===0?St:N*.8+St*.2;const Dt=performance.now();C=Ct,P=At;const lt=bs(xt,Ct,At,Pt,e),Wt=Math.abs(lt.totalMassKg-m)/Math.max(1,m);Y.updateTelemetry(lt,Wt,F,dt,xt.N),Y.drawZonalChart(aa(xt,At,lt.declDeg,lt.itczLatDeg)),b&&Y.updateProbe(jn(b,xt,ut,Ct,At,Pt,e));const Ot=performance.now()-Dt;q=q===0?Ot:q*.8+Ot*.2}).catch(()=>{}).finally(()=>{w=!1})}}else if(!l){const Z=Xe(0,e);n.render(v,J,a,Z,e.axialTiltDeg*Math.PI/180,b)}requestAnimationFrame(ht)}requestAnimationFrame(ht)}ia();
