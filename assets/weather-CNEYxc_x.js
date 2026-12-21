var Ns=Object.defineProperty;var Hs=(c,t,n)=>t in c?Ns(c,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):c[t]=n;var f=(c,t,n)=>Hs(c,typeof t!="symbol"?t+"":t,n);import{c as Dn,o as Ws,p as $s,q as Ks}from"./mat-CrpzGUsU.js";const ts=6,Vt=32,Yn=16;function fs(c,t,n){const e=Math.tan(t),a=Math.tan(n);let s=0,i=0,r=0;switch(c){case 0:s=1,i=e,r=a;break;case 1:s=-e,i=1,r=a;break;case 2:s=-1,i=-e,r=a;break;case 3:s=e,i=-1,r=a;break;case 4:s=-a,i=e,r=1;break;default:s=a,i=e,r=-1;break}const o=1/Math.hypot(s,i,r);return[s*o,i*o,r*o]}function Ys(c,t,n,e){const a=Math.abs(c),s=Math.abs(t),i=Math.abs(n);let r=0,o=0,h=0;a>=s&&a>=i?c>=0?(r=0,o=t/c,h=n/c):(r=2,o=t/c,h=-n/c):s>=a&&s>=i?t>=0?(r=1,o=-c/t,h=n/t):(r=3,o=-c/t,h=-n/t):n>=0?(r=4,o=t/n,h=-c/n):(r=5,o=-t/n,h=-c/n);const d=Math.atan(o),m=Math.atan(h),S=(d/(Math.PI*.25)*.5+.5)*e,b=(m/(Math.PI*.25)*.5+.5)*e,C=Math.max(0,Math.min(e-1,Math.floor(S))),y=Math.max(0,Math.min(e-1,Math.floor(b)));return{face:r,fi:S,fj:b,i:C,j:y}}function ms(c,t,n,e){const{face:a,i:s,j:i}=Ys(c,t,n,e);return(a*e+i)*e+s}function ys(c,t,n){const e=t[1]*n[2]-t[2]*n[1],a=t[2]*n[0]-t[0]*n[2],s=t[0]*n[1]-t[1]*n[0],i=c[0]*e+c[1]*a+c[2]*s,r=c[0]*t[0]+c[1]*t[1]+c[2]*t[2],o=t[0]*n[0]+t[1]*n[1]+t[2]*n[2],h=n[0]*c[0]+n[1]*c[1]+n[2]*c[2];return 2*Math.atan2(i,1+r+o+h)}function hn(c,t,n,e){const a=(t/e*2-1)*(Math.PI*.25),s=(n/e*2-1)*(Math.PI*.25);return fs(c,a,s)}function Qs(c,t,n,e){const a=((t+.5)/e*2-1)*(Math.PI*.25),s=((n+.5)/e*2-1)*(Math.PI*.25);return fs(c,a,s)}function bs(c,t){const n=ts*c*c,e=new Float32Array(n*Vt),a=new Float32Array(n*4*Yn),s=new Uint32Array(n*4),i=new Uint8Array(n*4),r=new Float32Array(n),o=new Float32Array(n),h=new Float32Array(n),d=new Float64Array(n*3),m=t*t;for(let p=0;p<ts;p++)for(let v=0;v<c;v++)for(let l=0;l<c;l++){const u=(p*c+v)*c+l,x=Qs(p,l,v,c);d[u*3+0]=x[0],d[u*3+1]=x[1],d[u*3+2]=x[2];const M=hn(p,l,v,c),k=hn(p,l+1,v,c),w=hn(p,l+1,v+1,c),I=hn(p,l,v+1,c),W=(ys(M,k,w)+ys(M,w,I))*m;h[u]=W;const L=Math.max(-1,Math.min(1,x[2])),E=Math.asin(L),A=Math.atan2(x[1],x[0]);r[u]=E,o[u]=A;const R=Math.hypot(x[0],x[1]);let O,Q,V;R>1e-8?(O=-x[1]/R,Q=x[0]/R,V=0):(O=0,Q=1,V=0);const K=x[1]*V-x[2]*Q,tt=x[2]*O-x[0]*V,J=x[0]*Q-x[1]*O,N=1/Math.hypot(K,tt,J),z=u*Vt;e[z+0]=x[0],e[z+1]=x[1],e[z+2]=x[2],e[z+3]=W,e[z+4]=O,e[z+5]=Q,e[z+6]=V,e[z+7]=L,e[z+8]=K*N,e[z+9]=tt*N,e[z+10]=J*N,e[z+11]=1/W,e[z+12]=0,e[z+13]=0,e[z+14]=.07,e[z+15]=5e-4}const S=[1,-1,0,0],b=[0,0,1,-1];let C=1/0;for(let p=0;p<ts;p++)for(let v=0;v<c;v++)for(let l=0;l<c;l++){const u=(p*c+v)*c+l,x=d[u*3+0],M=d[u*3+1],k=d[u*3+2],w=hn(p,l,v,c),I=hn(p,l+1,v,c),H=hn(p,l+1,v+1,c),W=hn(p,l,v+1,c),L=[[I,H],[W,w],[H,W],[w,I]],E=u*Vt,A=e[E+4],R=e[E+5],O=e[E+6],Q=e[E+8],V=e[E+9],K=e[E+10];let tt=0,J=0,N=0;const z=new Float64Array(4),ut=new Float64Array(4),dt=new Float64Array(4);for(let at=0;at<4;at++){const[wt,Mt]=L[at];let Pt=wt[0]+Mt[0],yt=wt[1]+Mt[1],Bt=wt[2]+Mt[2];const Ot=1/Math.hypot(Pt,yt,Bt);Pt*=Ot,yt*=Ot,Bt*=Ot;const Kt=Math.max(-1,Math.min(1,wt[0]*Mt[0]+wt[1]*Mt[1]+wt[2]*Mt[2])),Lt=t*Math.acos(Kt),_t=Mt[0]-wt[0],Ht=Mt[1]-wt[1],It=Mt[2]-wt[2];let Ft=Ht*Bt-It*yt,Gt=It*Pt-_t*Bt,Dt=_t*yt-Ht*Pt;const Yt=1/Math.hypot(Ft,Gt,Dt);Ft*=Yt,Gt*=Yt,Dt*=Yt;const Ut=l+S[at],Nt=v+b[at];let kt;if(Ut>=0&&Ut<c&&Nt>=0&&Nt<c)kt=(p*c+Nt)*c+Ut;else{const de=.35*Math.PI*.5/c,te=Pt+Ft*de,ue=yt+Gt*de,me=Bt+Dt*de,ke=1/Math.hypot(te,ue,me);kt=ms(te*ke,ue*ke,me*ke,c)}if(kt===u)throw new Error(`Cubed-sphere topology error: self-neighbor at f=${p}, i=${l}, j=${v}, dir=${at}`);s[u*4+at]=kt;const ne=d[kt*3+0],pt=d[kt*3+1],$=d[kt*3+2];if(Ft*(ne-x)+Gt*(pt-M)+Dt*($-k)<=0)throw new Error(`Cubed-sphere outward normal inverted at cell ${u} dir ${at}`);const Z=Math.max(-1,Math.min(1,x*ne+M*pt+k*$)),q=t*Math.acos(Z);q<C&&(C=q);const F=ne-x,vt=pt-M,gt=$-k,xt=F*Pt+vt*yt+gt*Bt;let Tt=F-xt*Pt,Et=vt-xt*yt,B=gt-xt*Bt;const D=1/Math.hypot(Tt,Et,B);Tt*=D,Et*=D,B*=D;const T=Tt*Ft+Et*Gt+B*Dt,P=Math.max(-1,Math.min(1,x*Pt+M*yt+k*Bt)),X=t*Math.acos(P);let ot=Pt-P*x,st=yt-P*M,rt=Bt-P*k;const ht=X/Math.max(1e-12,Math.hypot(ot,st,rt));ot*=ht,st*=ht,rt*=ht;const j=(u*4+at)*Yn;a[j+0]=Ft,a[j+1]=Gt,a[j+2]=Dt,a[j+3]=Lt,a[j+4]=Pt,a[j+5]=yt,a[j+6]=Bt,a[j+7]=q,a[j+8]=Tt,a[j+9]=Et,a[j+10]=B,a[j+11]=kt,a[j+12]=ot,a[j+13]=st,a[j+14]=rt,a[j+15]=T;let et=ne-Z*x,Y=pt-Z*M,St=$-Z*k;const Rt=q/Math.max(1e-12,Math.hypot(et,Y,St));et*=Rt,Y*=Rt,St*=Rt;const jt=et*A+Y*R+St*O,Jt=et*Q+Y*V+St*K,Xt=1/(q*q);z[at]=jt,ut[at]=Jt,dt[at]=Xt,tt+=Xt*jt*jt,J+=Xt*jt*Jt,N+=Xt*Jt*Jt,e[E+16+at*4+3]=Lt/q}const U=1/(tt*N-J*J),lt=N*U,Ct=-J*U,bt=tt*U;for(let at=0;at<4;at++){const wt=dt[at],Mt=(lt*z[at]+Ct*ut[at])*wt,Pt=(Ct*z[at]+bt*ut[at])*wt,yt=Mt*A+Pt*Q,Bt=Mt*R+Pt*V,Ot=Mt*O+Pt*K;e[E+16+at*4+0]=yt,e[E+16+at*4+1]=Bt,e[E+16+at*4+2]=Ot}}for(let p=0;p<n;p++)for(let v=0;v<4;v++){const l=s[p*4+v];let u=-1;for(let x=0;x<4;x++)if(s[l*4+x]===p){u=x;break}if(u<0)throw new Error(`Cubed-sphere reciprocity failed between cell ${p} (dir ${v}) and ${l}`);i[p*4+v]=u}const y=Math.sqrt(4*Math.PI*m/n);return{N:c,numCells:n,radiusM:t,meanDxM:y,minDxM:C,cellGeom:e,edgeGeom:a,neighborIdx:s,neighborRevDir:i,latRad:r,lonRad:o,areaM2:h}}const _=12,Vn=3,pn=5,wn=6,js=8,Zs=_-1,ee=287.05,zn=461.5,xs=ee/zn,Ie=1004.5,We=ee/Ie,ye=2501e3,ie=9.80665,es=5670374e-14,se=1e5,ls=101325,Rn=288,Xs=1025,Js=3990,Xe=new Float32Array([.02,.075,.145,.215,.26,.265,.235,.18,.125,.075,.035,.01,0]),ze=new Float32Array([0,0,.005,.03,.095,.205,.355,.515,.66,.785,.885,.955,1]),ns=[{id:"ocean95",label:"Ocean World (95%)",summary:"Vast sailing oceans with spread mini-continents & scattered island chains",fields:{oceanFraction:.95,maxMountainM:3600,numPlates:14,continentCount:5,continentSpread:.78,coastRoughness:.62,islandDensity:.6,islandArcStrength:.55,islandScale:1}},{id:"earthlike",label:"Earth-Like (68%)",summary:"Well-distributed continents across both hemispheres plus volcanic archipelagos",fields:{oceanFraction:.68,maxMountainM:3800,numPlates:15,continentCount:6,continentSpread:.78,coastRoughness:.66,islandDensity:.55,islandArcStrength:.55,islandScale:1}},{id:"archipelago",label:"Archipelago (82%)",summary:"Fractured islands, long hotspot chains, and active subduction arcs",fields:{oceanFraction:.82,maxMountainM:3200,numPlates:16,continentCount:6,continentSpread:.86,coastRoughness:.78,islandDensity:.92,islandArcStrength:.85,islandScale:.95}},{id:"balanced",label:"Even Continents (60%)",summary:"Maximally balanced continental distribution spanning all ocean basins",fields:{oceanFraction:.6,maxMountainM:3600,numPlates:16,continentCount:6,continentSpread:.96,coastRoughness:.58,islandDensity:.45,islandArcStrength:.45,islandScale:1.05}},{id:"pangaea",label:"Supercontinent (66%)",summary:"Clustered Pangaea landmass facing a wide Panthalassa ocean",fields:{oceanFraction:.66,maxMountainM:4400,numPlates:10,continentCount:4,continentSpread:.05,coastRoughness:.62,islandDensity:.35,islandArcStrength:.45,islandScale:.95}},{id:"aquaplanet",label:"100% Aquaplanet",summary:"Pure deep-ocean benchmark world with zero land or coastlines",fields:{oceanFraction:1,maxMountainM:3600,numPlates:12,continentCount:5,continentSpread:.78,coastRoughness:.6,islandDensity:0,islandArcStrength:0,islandScale:1}}];function cs(c){const t=28*(c/365.25);return Math.max(3.5,Math.min(60,t))}function ds(c=1337){return{seed:c,radiusM:6371e3,dayLengthSec:86400,yearDays:90,axialTiltDeg:23.4,solarConstant:1361,oceanMixedLayerM:cs(90),autoScaleOceanDepth:!0,oceanFraction:.95,maxMountainM:3600,numPlates:14,continentCount:5,continentSpread:.78,coastRoughness:.62,islandDensity:.6,islandArcStrength:.55,islandScale:1,diurnalCycle:!0,initialDayOfYear:0}}function Fs(c){let t=c>>>0||1;return()=>{t|=0,t=t+1831565813|0;let n=Math.imul(t^t>>>15,1|t);return n=n+Math.imul(n^n>>>7,61|n)^n,((n^n>>>14)>>>0)/4294967296}}function Ds(c,t=6371e3){const a=.62*(Math.PI*.5/c*t*Math.SQRT1_2)/(Math.SQRT2*430);return Math.max(20,Math.floor(a/5)*5)}function Ke(c,t){const n=t.yearDays*t.dayLengthSec,e=t.initialDayOfYear*t.dayLengthSec,a=c+e,s=2*Math.PI*a/n,i=t.axialTiltDeg*Math.PI/180,r=Math.sin(i)*Math.sin(s),o=Math.asin(Math.max(-.999,Math.min(.999,r))),h=Math.cos(o),d=(c%t.dayLengthSec+t.dayLengthSec)%t.dayLengthSec/t.dayLengthSec,m=-2*Math.PI*d,S=h*Math.cos(m),b=h*Math.sin(m),C=r,y=(a/t.dayLengthSec%t.yearDays+t.yearDays)%t.yearDays,p=d*24;return{sunX:S,sunY:b,sunZ:C,declRad:o,dayOfYear:y,hourOfDay:p}}const At=8,mt=4,Zt=16,Bn=24;function ta(c){const t=Math.max(-80,Math.min(60,c-273.15));return 611.2*Math.exp(17.67*t/(t+243.5))}function oe(c,t){const n=Math.min(.5*t,ta(c));return xs*n/Math.max(1,t-(1-xs)*n)}function Ss(c,t,n,e){const a=c*Math.pow(Math.max(1e-6,e/n),We),s=oe(a,e);if(t<=s)return[a,t];const i=oe(c,n);let r=n,o=c;if(t<i&&i>s*1.0001){const S=Math.max(1e-6,Math.log(i/Math.max(1e-8,s))),b=Math.max(0,Math.min(1,Math.log(i/Math.max(1e-8,t))/S));r=n*Math.pow(Math.max(1e-6,e/n),b),o=c*Math.pow(Math.max(1e-6,r/n),We)}let h=o,d=r;const m=Math.log(Math.max(1e-6,e/d))*.5;for(let S=0;S<2;S++){const b=d*Math.exp(.5*m),C=oe(h,d),y=(ee*h+ye*C)/(Ie+ye*ye*C/(zn*h*h)),p=Math.max(170,h+.5*m*y),v=oe(p,b),l=(ee*p+ye*v)/(Ie+ye*ye*v/(zn*p*p));h=Math.max(170,h+m*l),d*=Math.exp(m)}return[h,oe(h,e)]}function Mn(c,t){const n=Xe[t]*se+ze[t]*c,e=Xe[t+1]*se+ze[t+1]*c,a=Math.max(10,e-n),s=Math.log(e/Math.max(1,n)),i=Math.max(1e-4,Math.min(.99,1-n/a*s)),r=e*Math.exp(-i);return{pTop:n,pBot:e,dp:a,alpha:i,pMid:r}}function Nn(c,t,n,e){if(n>1e-12){const a=Math.max(0,c),s=n,i=a*a+2*a*s+e,r=a*a+2*s*s+a*s+e;return Math.max(0,Math.min(1,i/r))}if(n<-1e-12){const a=Math.max(0,-t),s=-n,i=a*a+2*a*s+e,r=a*a+2*s*s+a*s+e;return Math.max(0,Math.min(1,i/r))}return 1}function ea(c,t,n){return n>1e-12?Math.min(1,Math.max(0,c/n)):n<-1e-12?Math.min(1,Math.max(0,t/n)):1}class Cn{constructor(t,n,e={}){f(this,"grid");f(this,"params");f(this,"dtDyn");f(this,"physicsInterval");f(this,"enablePhysics");f(this,"enableHyperdiff");f(this,"nu4");f(this,"simTimeSec",0);f(this,"stepCount",0);f(this,"state3dSlots");f(this,"surf2dSlots");f(this,"grad3d");f(this,"diag2d");f(this,"prevPs");f(this,"prevPsTimeSec",0);f(this,"oceanTempScratch");f(this,"oceanMixDepth");this.grid=t,this.params={...n},this.dtDyn=e.dtDyn??Ds(t.N,n.radiusM),this.physicsInterval=Math.max(1,e.physicsInterval??3),this.enablePhysics=e.enablePhysics??!0,this.enableHyperdiff=e.enableHyperdiff??!0;const a=e.hyperdiffTauSec??36e3,s=Math.pow(t.meanDxM,4),i=.18*Math.pow(t.minDxM,4)/(64*this.dtDyn);this.nu4=Math.min(i,s/(64*a));const r=t.numCells*_*At,o=t.numCells*mt;this.state3dSlots=[new Float32Array(r),new Float32Array(r),new Float32Array(r),new Float32Array(r)],this.surf2dSlots=[new Float32Array(o),new Float32Array(o),new Float32Array(o)],this.grad3d=new Float32Array(t.numCells*_*Bn),this.diag2d=new Float32Array(t.numCells*Zt),this.prevPs=new Float32Array(t.numCells),this.oceanTempScratch=new Float32Array(t.numCells),this.oceanMixDepth=new Float32Array(t.numCells),this.initRealisticClimate()}get state3d(){return this.state3dSlots[0]}get surf2d(){return this.surf2dSlots[0]}initIsothermalRest(t=Rn){const{numCells:n,cellGeom:e}=this.grid,a=this.state3dSlots[0],s=this.surf2dSlots[0];a.fill(0),s.fill(0),this.diag2d.fill(0),this.oceanMixDepth.fill(this.params.oceanMixedLayerM),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;for(let i=0;i<n;i++){const r=e[i*Vt+12],o=ls*Math.exp(-ie*r/(ee*t));s[i*mt+0]=o,s[i*mt+1]=t,s[i*mt+2]=.05,s[i*mt+3]=0,this.prevPs[i]=o;for(let h=0;h<_;h++){const{pMid:d}=Mn(o,h),m=t*Math.pow(se/d,We),S=(i*_+h)*At;a[S+0]=0,a[S+1]=0,a[S+2]=0,a[S+3]=m,a[S+4]=0}}this.computeHydrostatic(0),this.updateDiagnostics()}initBaroclinicWaveTest(t=1){const{numCells:n,cellGeom:e,latRad:a,lonRad:s}=this.grid,i=this.state3dSlots[0],r=this.surf2dSlots[0];i.fill(0),r.fill(0),this.diag2d.fill(0),this.oceanMixDepth.fill(this.params.oceanMixedLayerM),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;const o=35,h=288,d=.005,m=48e4,S=.252,b=.2,C=2*Math.PI/this.params.dayLengthSec,y=this.params.radiusM,p=Math.PI/9,v=2*Math.PI/9,u=Math.cos((1-S)*(Math.PI*.5)),x=o*Math.pow(u,1.5);for(let M=0;M<n;M++){const k=M*Vt,w=e[k+4],I=e[k+5],H=e[k+6],W=a[M],L=s[M],E=Math.sin(W),A=Math.cos(W),R=Math.sin(2*W),O=(-2*Math.pow(E,6)*(A*A+1/3)+10/63)*x,Q=(8/5*Math.pow(A,3)*(E*E+2/3)-Math.PI/4)*y*C,V=x*(O+Q),K=se*Math.exp(V/(ee*h));r[M*mt+0]=K,r[M*mt+1]=h,r[M*mt+2]=.05,r[M*mt+3]=0,this.prevPs[M]=K;const tt=Math.max(-1,Math.min(1,Math.sin(v)*E+Math.cos(v)*A*Math.cos(L-p))),J=Math.acos(tt),N=t*Math.exp(-Math.pow(J/.1,2));for(let z=0;z<_;z++){const{pMid:ut}=Mn(K,z),dt=ut/se,G=(dt-S)*(Math.PI*.5),U=Math.cos(G),lt=Math.sin(G),Ct=o*Math.pow(U,1.5)*R*R+N;let bt=h*Math.pow(dt,ee*d/ie);dt<b&&(bt+=m*Math.pow(b-dt,5));const at=(-2*Math.pow(E,6)*(A*A+1/3)+10/63)*2*o*Math.pow(U,1.5),wt=(8/5*Math.pow(A,3)*(E*E+2/3)-Math.PI/4)*y*C,Mt=bt+.75*(dt*Math.PI*o/ee)*lt*Math.sqrt(Math.max(0,U))*(at+wt),Pt=Math.max(180,Mt)*Math.pow(se/ut,We),yt=(M*_+z)*At;i[yt+0]=Ct*w,i[yt+1]=Ct*I,i[yt+2]=Ct*H,i[yt+3]=Pt,i[yt+4]=0}}this.computeHydrostatic(0),this.updateDiagnostics()}initRealisticClimate(){const{numCells:t,cellGeom:n,latRad:e,lonRad:a}=this.grid,s=this.state3dSlots[0],i=this.surf2dSlots[0];s.fill(0),i.fill(0),this.diag2d.fill(0),this.oceanMixDepth.fill(this.params.oceanMixedLayerM),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;const o=Ke(0,this.params).declRad*.45;for(let h=0;h<t;h++){const d=h*Vt,m=n[d+4],S=n[d+5],b=n[d+6],C=n[d+12],y=n[d+13],p=e[h],v=a[h],l=p-o,u=Math.cos(Math.max(-Math.PI*.5,Math.min(Math.PI*.5,l))),x=254+48.5*Math.pow(Math.max(0,u),1.45),M=Math.max(232,x-.0062*C),k=Math.abs(p),w=950*Math.exp(-Math.pow((k-.54)/.22,2)),I=-1400*Math.exp(-Math.pow((k-1.05)/.24,2)),H=-550*Math.exp(-Math.pow((p-o)/.2,2)),W=w+I+H,L=Math.exp(-Math.pow((k-.78)/.26,2)),E=L*(320*Math.sin(4*v+1.5*p)+240*Math.cos(6*v-2*p)+180*Math.sin(5*v+.7)),A=ls+W+E,R=Math.max(230,M+.0031*C),O=A*Math.exp(-ie*C/(ee*R));i[h*mt+0]=O,i[h*mt+1]=M;const Q=1-.65*Math.exp(-Math.pow((k-.44)/.22,2));i[h*mt+2]=y>.5?.07*Q:.15,i[h*mt+3]=0,this.prevPs[h]=O;const V=Math.sin(2*p),K=Math.exp(-Math.pow((k-.28)/.2,2)),tt=Math.exp(-Math.pow((k-.82)/.22,2));for(let J=0;J<_;J++){const{pMid:N}=Mn(O,J),z=N/O,ut=Math.max(0,-7800*Math.log(Math.max(.02,z))),dt=202+16*Math.sin(p)*Math.sin(p),G=Math.max(dt,M-.0065*ut),U=G*Math.pow(se/N,We),Ct=(z>.25?.76*Math.pow(z,1.4)*(.65+.35*(1-y)):.05)*oe(G,N),at=36*Math.exp(-Math.pow((z-.24)/.26,2))*V*V,wt=(-7*K+7.5*tt)*Math.pow(z,1.2),Mt=3.5*L*Math.sin(4*v+1)*(1-.4*z),Pt=at+wt+Mt,yt=(h*_+J)*At;s[yt+0]=Pt*m,s[yt+1]=Pt*S,s[yt+2]=Pt*b,s[yt+3]=U,s[yt+4]=Ct}}this.computeHydrostatic(0),this.updateDiagnostics()}step(){const t=this.dtDyn;if(this.computeHydrostatic(0),this.computeGradients(0),this.computeFluxAndStage(0,0,1,0,t),this.computeHydrostatic(1),this.computeGradients(1),this.computeFluxAndStage(0,1,2,1,t),this.computeHydrostatic(2),this.computeGradients(2),this.computeFluxAndStage(0,2,0,2,t),this.enableHyperdiff&&this.applyHyperdiffusion(t),this.stepCount++,this.simTimeSec+=t,this.enablePhysics&&this.stepCount%this.physicsInterval===0?this.stepColumnPhysics(t*this.physicsInterval):this.enablePhysics||(this.computeHydrostatic(0),this.updateDiagnostics()),this.simTimeSec-this.prevPsTimeSec>=3600){const n=this.surf2dSlots[0],e=(this.simTimeSec-this.prevPsTimeSec)/3600;for(let a=0;a<this.grid.numCells;a++){const s=n[a*mt+0];this.diag2d[a*Zt+15]=(s-this.prevPs[a])/e,this.prevPs[a]=s}this.prevPsTimeSec=this.simTimeSec}}stepMany(t){for(let n=0;n<t;n++)this.step()}computeHydrostatic(t){const{numCells:n,cellGeom:e}=this.grid,a=this.state3dSlots[t],s=this.surf2dSlots[t];for(let i=0;i<n;i++){const r=s[i*mt+0],o=e[i*Vt+12];let h=ie*o+ee*Rn*Math.log(r/se);for(let d=_-1;d>=0;d--){const m=(i*_+d)*At,S=a[m+3],b=Math.max(0,a[m+4]),{pTop:C,pBot:y,alpha:p,pMid:v}=Mn(r,d),u=S*Math.pow(v/se,We)*(1+.608*b)-Rn,x=h+p*ee*u;a[m+5]=x,h+=ee*u*Math.log(y/Math.max(1,C))}}}computeGradients(t){const{numCells:n,cellGeom:e,edgeGeom:a,neighborIdx:s}=this.grid,i=this.state3dSlots[t],r=this.surf2dSlots[t],o=this.grad3d;for(let h=0;h<n;h++){const d=h*Vt,m=e[d+0],S=e[d+1],b=e[d+2],C=r[h*mt+0],y=s[h*4+0],p=s[h*4+1],v=s[h*4+2],l=s[h*4+3];for(let u=0;u<_;u++){const x=(h*_+u)*At,M=i[x+0],k=i[x+1],w=i[x+2],I=i[x+3],H=i[x+4],W=i[x+5],L=Xe[u],E=ze[u],A=Xe[u+1],R=ze[u+1],O=L*se+E*C,Q=A*se+R*C,V=Math.max(10,Q-O),K=Math.max(1e-4,Math.min(.99,1-O/V*Math.log(Q/Math.max(1,O)))),tt=Q*Math.exp(-K),J=Math.log(tt),z=I*Math.pow(tt/se,We)*(1+.608*Math.max(0,H))-Rn;let ut=0,dt=0,G=0,U=0,lt=0,Ct=0,bt=0,at=0,wt=0,Mt=0,Pt=0,yt=0,Bt=0,Ot=0,Kt=0,Lt=0,_t=0,Ht=0,It=0,Ft=0,Gt=0,Dt=0,Yt=0,Ut=0,Nt=0,kt=0,ne=0,pt=0,$=0,it=0,Z=0;for(let P=0;P<4;P++){const X=P===0?y:P===1?p:P===2?v:l,ot=r[X*mt+0],st=d+16+P*4,rt=e[st+0],ht=e[st+1],j=e[st+2],et=(X*_+u)*At,Y=X*Vt,St=e[Y+0],Rt=e[Y+1],jt=e[Y+2],Jt=L*se+E*ot,Xt=A*se+R*ot,de=Math.max(10,Xt-Jt),te=Math.max(1e-4,Math.min(.99,1-Jt/de*Math.log(Xt/Math.max(1,Jt)))),ue=Xt*Math.exp(-te),me=i[et+5]-W,ke=Math.log(ue)-J,fe=i[et+3]-I,le=i[et+4]-H,Ye=i[et+0],Ae=i[et+1],tn=i[et+2],Ge=1+St*m+Rt*S+jt*b,Ue=Ge>1e-12?(Ye*m+Ae*S+tn*b)/Ge:0,be=Ye-Ue*(St+m)-M,Ee=Ae-Ue*(Rt+S)-k,xe=tn-Ue*(jt+b)-w;ut+=rt*me,dt+=ht*me,G+=j*me,U+=rt*ke,lt+=ht*ke,Ct+=j*ke,bt+=rt*fe,at+=ht*fe,wt+=j*fe,Mt+=rt*le,Pt+=ht*le,yt+=j*le,Bt+=rt*be,Ot+=ht*be,Kt+=j*be,Lt+=rt*Ee,_t+=ht*Ee,Ht+=j*Ee,It+=rt*xe,Ft+=ht*xe,Gt+=j*xe,fe>Dt&&(Dt=fe),fe<Yt&&(Yt=fe),le>Ut&&(Ut=le),le<Nt&&(Nt=le),be>kt&&(kt=be),be<ne&&(ne=be),Ee>pt&&(pt=Ee),Ee<$&&($=Ee),xe>it&&(it=xe),xe<Z&&(Z=xe)}let q=1,F=1,vt=1,gt=1,xt=1;for(let P=0;P<4;P++){const X=(h*4+P)*Yn,ot=a[X+12],st=a[X+13],rt=a[X+14],ht=bt*ot+at*st+wt*rt,j=Mt*ot+Pt*st+yt*rt,et=Bt*ot+Ot*st+Kt*rt,Y=Lt*ot+_t*st+Ht*rt,St=It*ot+Ft*st+Gt*rt;q=Math.min(q,Nn(Dt,Yt,ht,.25)),F=Math.min(F,ea(Ut,Nt,j)),vt=Math.min(vt,Nn(kt,ne,et,.25)),gt=Math.min(gt,Nn(pt,$,Y,.25)),xt=Math.min(xt,Nn(it,Z,St,.25))}let Tt=-(ut+ee*z*U),Et=-(dt+ee*z*lt),B=-(G+ee*z*Ct);const D=Tt*m+Et*S+B*b;Tt-=D*m,Et-=D*S,B-=D*b;const T=(h*_+u)*Bn;o[T+0]=Tt,o[T+1]=Et,o[T+2]=B,o[T+3]=z,o[T+4]=bt*q,o[T+5]=at*q,o[T+6]=wt*q,o[T+7]=tt,o[T+8]=Mt*F,o[T+9]=Pt*F,o[T+10]=yt*F,o[T+11]=V,o[T+12]=Bt*vt,o[T+13]=Ot*vt,o[T+14]=Kt*vt,o[T+15]=0,o[T+16]=Lt*gt,o[T+17]=_t*gt,o[T+18]=Ht*gt,o[T+19]=0,o[T+20]=It*xt,o[T+21]=Ft*xt,o[T+22]=Gt*xt,o[T+23]=0}}}computeFluxAndStage(t,n,e,a,s){const{numCells:i,cellGeom:r,edgeGeom:o,neighborIdx:h}=this.grid,d=this.state3dSlots[t],m=this.state3dSlots[n],S=this.state3dSlots[e],b=this.surf2dSlots[t],C=this.surf2dSlots[n],y=this.surf2dSlots[e],p=this.grad3d,v=2*Math.PI/this.params.dayLengthSec,l=.28*s,u=1/(2.5*86400),x=new Float64Array(_),M=new Float64Array(_),k=new Float64Array(_),w=new Float64Array(_),I=new Float64Array(_),H=new Float64Array(_),W=new Float64Array(_+1);for(let L=0;L<i;L++){const E=L*Vt,A=r[E+0],R=r[E+1],O=r[E+2],Q=r[E+11],V=b[L*mt+0],K=C[L*mt+0];let tt=0;for(let G=0;G<_;G++){const U=(L*_+G)*At,lt=(L*_+G)*Bn,Ct=m[U+0],bt=m[U+1],at=m[U+2],wt=m[U+3],Mt=m[U+4],Pt=m[U+5],yt=p[lt+0],Bt=p[lt+1],Ot=p[lt+2],Kt=p[lt+3],Lt=p[lt+7],_t=p[lt+11],Ht=Math.log(Lt);let It=0,Ft=0,Gt=0,Dt=0,Yt=0,Ut=0;for(let Nt=0;Nt<4;Nt++){const kt=(L*4+Nt)*Yn,ne=o[kt+0],pt=o[kt+1],$=o[kt+2],it=o[kt+3],Z=o[kt+4],q=o[kt+5],F=o[kt+6],vt=o[kt+7],gt=o[kt+8],xt=o[kt+9],Tt=o[kt+10],Et=h[L*4+Nt],B=o[kt+12],D=o[kt+13],T=o[kt+14],P=o[kt+15],X=Et*Vt,ot=r[X+0],st=r[X+1],rt=r[X+2],ht=(Et*_+G)*At,j=(Et*_+G)*Bn,et=m[ht+0],Y=m[ht+1],St=m[ht+2],Rt=m[ht+5],jt=p[j+3],Jt=p[j+7],Xt=p[j+11],de=1+A*Z+R*q+O*F,te=de>1e-12?1/de:0,ue=(Ct*Z+bt*q+at*F)*te,me=Ct-ue*(A+Z),ke=bt-ue*(R+q),fe=at-ue*(O+F),le=(yt*Z+Bt*q+Ot*F)*te,Ye=yt-le*(A+Z),Ae=Bt-le*(R+q),tn=Ot-le*(O+F),Ge=1+ot*Z+st*q+rt*F,Ue=Ge>1e-12?1/Ge:0,be=(et*Z+Y*q+St*F)*Ue,Ee=et-be*(ot+Z),xe=Y-be*(st+q),on=St-be*(rt+F),Qe=p[j+0],en=p[j+1],mn=p[j+2],vn=(Qe*Z+en*q+mn*F)*Ue,An=Qe-vn*(ot+Z),Se=en-vn*(st+q),Be=mn-vn*(rt+F),we=.5*((me+Ee)*ne+(ke+xe)*pt+(fe+on)*$),Me=-(Rt-Pt)/vt-ee*.5*(Kt+jt)*((Math.log(Jt)-Ht)/vt),ln=.5*((Ye+An)*gt+(Ae+Se)*xt+(tn+Be)*Tt),qe=we+l*(Me-ln)*P,Le=.5*(_t+Xt)*qe*it;let Oe,ce,Fe,Ce,Ne;if(qe>=0){Oe=wt+p[lt+4]*B+p[lt+5]*D+p[lt+6]*T,ce=Mt+p[lt+8]*B+p[lt+9]*D+p[lt+10]*T;const De=Ct+p[lt+12]*B+p[lt+13]*D+p[lt+14]*T,sn=bt+p[lt+16]*B+p[lt+17]*D+p[lt+18]*T,Re=at+p[lt+20]*B+p[lt+21]*D+p[lt+22]*T,Te=(De*Z+sn*q+Re*F)*te;Fe=De-Te*(A+Z),Ce=sn-Te*(R+q),Ne=Re-Te*(O+F)}else{const De=Math.max(-1,Math.min(1,ot*Z+st*q+rt*F)),sn=this.grid.radiusM*Math.acos(De);let Re=Z-De*ot,Te=q-De*st,je=F-De*rt;const In=Math.sqrt(Re*Re+Te*Te+je*je),Sn=In>1e-12?sn/In:0;Re*=Sn,Te*=Sn,je*=Sn,Oe=m[ht+3]+p[j+4]*Re+p[j+5]*Te+p[j+6]*je,ce=m[ht+4]+p[j+8]*Re+p[j+9]*Te+p[j+10]*je;const Gn=et+p[j+12]*Re+p[j+13]*Te+p[j+14]*je,Ln=Y+p[j+16]*Re+p[j+17]*Te+p[j+18]*je,Un=St+p[j+20]*Re+p[j+21]*Te+p[j+22]*je,Fn=(Gn*Z+Ln*q+Un*F)*Ue;Fe=Gn-Fn*(ot+Z),Ce=Ln-Fn*(st+q),Ne=Un-Fn*(rt+F)}const nn=(Fe*A+Ce*R+Ne*O)*te,bn=Fe-nn*(Z+A),xn=Ce-nn*(q+R),En=Ne-nn*(F+O);It+=Le,Ft+=Le*Oe,Gt+=Le*Math.max(0,ce),Dt+=Le*bn,Yt+=Le*xn,Ut+=Le*En}x[G]=It*Q,M[G]=Ft*Q,k[G]=Gt*Q,w[G]=Dt*Q,I[G]=Yt*Q,H[G]=Ut*Q,tt+=x[G]}const J=-tt;W[0]=0,W[_]=0;let N=0;for(let G=0;G<_-1;G++)N+=x[G],W[G+1]=-ze[G+1]*J-N;const z=K+s*J;let ut;a===0?ut=z:a===1?ut=.75*V+.25*z:ut=1/3*V+2/3*z,ut=Math.max(4e4,Math.min(115e3,ut));const dt=L*mt;y[dt+0]=ut,y[dt+1]=b[dt+1],y[dt+2]=b[dt+2],y[dt+3]=b[dt+3];for(let G=0;G<_;G++){const U=(L*_+G)*At,lt=(L*_+G)*Bn,Ct=(Xe[G+1]-Xe[G])*se+(ze[G+1]-ze[G])*V,bt=p[lt+11],at=(Xe[G+1]-Xe[G])*se+(ze[G+1]-ze[G])*ut,wt=m[U+0],Mt=m[U+1],Pt=m[U+2],yt=m[U+3],Bt=m[U+4];let Ot=0,Kt=0,Lt=0,_t=0,Ht=0;const It=W[G];if(G>0){const P=It>=0?(L*_+(G-1))*At:U;Ot-=It*m[P+3],Kt-=It*m[P+4],Lt-=It*m[P+0],_t-=It*m[P+1],Ht-=It*m[P+2]}const Ft=W[G+1];if(G<_-1){const P=Ft>=0?U:(L*_+(G+1))*At;Ot+=Ft*m[P+3],Kt+=Ft*m[P+4],Lt+=Ft*m[P+0],_t+=Ft*m[P+1],Ht+=Ft*m[P+2]}let Gt=p[lt+0]+2*v*Mt,Dt=p[lt+1]-2*v*wt,Yt=p[lt+2];G===0&&(Gt-=u*wt,Dt-=u*Mt,Yt-=u*Pt);const Ut=bt*wt+s*(-w[G]-Lt+bt*Gt),Nt=bt*Mt+s*(-I[G]-_t+bt*Dt),kt=bt*Pt+s*(-H[G]-Ht+bt*Yt),ne=bt*yt+s*(-M[G]-Ot),pt=bt*Bt+s*(-k[G]-Kt);let $,it,Z,q,F;a===0?($=Ut,it=Nt,Z=kt,q=ne,F=pt):a===1?($=.75*(Ct*d[U+0])+.25*Ut,it=.75*(Ct*d[U+1])+.25*Nt,Z=.75*(Ct*d[U+2])+.25*kt,q=.75*(Ct*d[U+3])+.25*ne,F=.75*(Ct*d[U+4])+.25*pt):($=1/3*(Ct*d[U+0])+2/3*Ut,it=1/3*(Ct*d[U+1])+2/3*Nt,Z=1/3*(Ct*d[U+2])+2/3*kt,q=1/3*(Ct*d[U+3])+2/3*ne,F=1/3*(Ct*d[U+4])+2/3*pt);const vt=1/Math.max(10,at);let gt=$*vt,xt=it*vt,Tt=Z*vt;const Et=gt*A+xt*R+Tt*O;gt-=Et*A,xt-=Et*R,Tt-=Et*O;const B=Math.hypot(gt,xt,Tt);if(B>140){const P=140/B;gt*=P,xt*=P,Tt*=P}const D=.5*(ze[G]+ze[G+1]),T=.5*(It+Ft)+D*J;S[U+0]=gt,S[U+1]=xt,S[U+2]=Tt,S[U+3]=Math.max(160,Math.min(750,q*vt)),S[U+4]=Math.max(0,Math.min(.06,F*vt)),S[U+5]=m[U+5],S[U+6]=T,S[U+7]=d[U+7]}}}applyHyperdiffusion(t){const{numCells:n,cellGeom:e,neighborIdx:a}=this.grid,s=this.state3dSlots[0],i=this.surf2dSlots[0],r=this.state3dSlots[3],o=t*this.nu4;if(!(o<=0)){for(let h=0;h<n;h++){const d=i[h*mt+0];for(let m=0;m<_;m++){const S=(h*_+m)*At,b=Xe[m]*se+ze[m]*d,C=Xe[m+1]*se+ze[m+1]*d,y=Math.max(10,C-b),p=Math.max(1e-4,Math.min(.99,1-b/y*Math.log(C/Math.max(1,b)))),v=C*Math.exp(-p),l=Rn*Math.pow(se/v,We);r[S+5]=s[S+3]-l}}for(let h=0;h<n;h++){const d=h*Vt,m=e[d+0],S=e[d+1],b=e[d+2],C=e[d+11];for(let y=0;y<_;y++){const p=(h*_+y)*At,v=s[p+0],l=s[p+1],u=s[p+2],x=r[p+5],M=s[p+4];let k=0,w=0,I=0,H=0,W=0;for(let L=0;L<4;L++){const E=a[h*4+L],A=e[d+16+L*4+3],R=E*Vt,O=e[R+0],Q=e[R+1],V=e[R+2],K=(E*_+y)*At,tt=s[K+0],J=s[K+1],N=s[K+2],z=1+O*m+Q*S+V*b,ut=z>1e-12?(tt*m+J*S+N*b)/z:0,dt=tt-ut*(O+m),G=J-ut*(Q+S),U=N-ut*(V+b);k+=A*(dt-v),w+=A*(G-l),I+=A*(U-u),H+=A*(r[K+5]-x),W+=A*(s[K+4]-M)}r[p+0]=k*C,r[p+1]=w*C,r[p+2]=I*C,r[p+3]=H*C,r[p+4]=W*C}}for(let h=0;h<n;h++){const d=h*Vt,m=e[d+0],S=e[d+1],b=e[d+2],C=e[d+11];for(let y=0;y<_;y++){const p=(h*_+y)*At,v=r[p+0],l=r[p+1],u=r[p+2],x=r[p+3],M=r[p+4];let k=0,w=0,I=0,H=0,W=0;for(let O=0;O<4;O++){const Q=a[h*4+O],V=e[d+16+O*4+3],K=Q*Vt,tt=e[K+0],J=e[K+1],N=e[K+2],z=(Q*_+y)*At,ut=r[z+0],dt=r[z+1],G=r[z+2],U=1+tt*m+J*S+N*b,lt=U>1e-12?(ut*m+dt*S+G*b)/U:0,Ct=ut-lt*(tt+m),bt=dt-lt*(J+S),at=G-lt*(N+b);k+=V*(Ct-v),w+=V*(bt-l),I+=V*(at-u),H+=V*(r[z+3]-x),W+=V*(r[z+4]-M)}let L=s[p+0]-o*(k*C),E=s[p+1]-o*(w*C),A=s[p+2]-o*(I*C);const R=L*m+E*S+A*b;L-=R*m,E-=R*S,A-=R*b,s[p+0]=L,s[p+1]=E,s[p+2]=A,s[p+3]=Math.max(160,Math.min(750,s[p+3]-o*(H*C))),s[p+4]=Math.max(0,s[p+4]-.5*o*(W*C))}}}}stepColumnPhysics(t){const{numCells:n,cellGeom:e,neighborIdx:a}=this.grid,s=this.state3dSlots[0],i=this.surf2dSlots[0],r=this.diag2d,o=Ke(this.simTimeSec,this.params),h=Math.sin(o.declRad),d=Math.cos(o.declRad),m=this.params.oceanMixedLayerM,S=Math.max(m,42),b=75e4,C=150,p=45e3*(365.25/Math.max(20,this.params.yearDays)),v=.15*this.grid.minDxM*this.grid.minDxM/Math.max(1,t),l=Math.min(p,v);for(let U=0;U<n;U++){const lt=U*Vt;if(e[lt+13]>.5){this.oceanTempScratch[U]=0;continue}const bt=i[U*mt+1],at=e[lt+11];let wt=0;for(let Mt=0;Mt<4;Mt++){const Pt=a[U*4+Mt];if(e[Pt*Vt+13]<=.5){const yt=e[lt+16+Mt*4+3];wt+=yt*(i[Pt*mt+1]-bt)}}this.oceanTempScratch[U]=l*wt*at}const u=new Float64Array(_+1),x=new Float64Array(_),M=new Float64Array(_),k=new Float64Array(_),w=new Float64Array(_),I=new Float64Array(_),H=new Float64Array(_),W=new Float64Array(_),L=new Float64Array(_),E=new Float64Array(_),A=new Float64Array(_),R=new Float64Array(_),O=new Float64Array(_),Q=new Float64Array(_+1),V=new Float64Array(_+1),K=new Float64Array(_),tt=new Float64Array(_),J=new Float64Array(_),N=new Float64Array(_),z=new Float64Array(_),ut=new Float64Array(_),dt=new Float64Array(_-1),G=new Float64Array(_);for(let U=0;U<n;U++){const lt=U*Vt,Ct=e[lt+0],bt=e[lt+1],at=e[lt+2],wt=e[lt+7],Mt=Math.sqrt(Math.max(1e-8,1-wt*wt)),Pt=e[lt+12],yt=e[lt+13],Bt=e[lt+14],Ot=e[lt+15],Kt=U*mt,Lt=i[Kt+0];let _t=i[Kt+1],Ht=i[Kt+2];for(let g=0;g<_;g++){const nt=(U*_+g)*At,ft=Mn(Lt,g);u[g]=ft.pTop,x[g]=ft.pMid,M[g]=ft.dp,L[g]=Math.pow(Math.max(1e-6,ft.pMid/se),We),I[g]=s[nt+0],H[g]=s[nt+1],W[g]=s[nt+2],k[g]=Math.max(160,Math.min(360,s[nt+3]*L[g])),w[g]=Math.max(0,s[nt+4]),R[g]=Math.max(0,Math.min(1,s[nt+7]))}u[_]=Lt;let It=0;for(let g=_-1;g>=0;g--){const nt=k[g]*(1+.608*w[g]),ft=ee*nt/ie*Math.log(u[g+1]/Math.max(1,u[g]));E[g]=It+.5*ft,It+=ft}for(let g=0;g<_;g++){let nt=0;if(g>=2){const ft=oe(k[g],x[g]),ct=w[g]/Math.max(1e-6,ft),zt=s[(U*_+g)*At+6];let Wt=.7;g>=5&&g<=8?Wt=.76:g>=9&&g<=10?Wt=.82:g===11&&(Wt=.94);const $t=Math.max(0,Math.min(1,(ct-Wt)/(1-Wt))),Qt=$t*Math.sqrt($t);if(g<=4){const re=Math.max(0,Math.min(1,(-zt+.015)/.045)),he=.28+.72*(re*re*(3-2*re));nt=Math.min(1,Qt*he),nt=Math.max(nt,.6*R[g])}else{const re=Math.max(0,Math.min(1,(-zt+.035)/.095)),qt=re*re*(3-2*re),he=g>=9?.07:.03,_e=he+(1-he)*qt;nt=Math.min(1,Qt*_e)}}A[g]=nt}let Ft=Math.max(A[2],A[3],A[4]),Gt=Math.max(A[5],A[6],A[7],A[8]),Dt=Math.max(A[9],A[10],A[11]),Yt=1-(1-Dt)*(1-Gt)*(1-Ft),Ut;if(this.params.diurnalCycle)Ut=Math.max(0,Ct*o.sunX+bt*o.sunY+at*o.sunZ);else{const g=-(wt/Mt)*(h/Math.max(1e-6,d)),nt=Math.max(-1,Math.min(1,g)),ft=Math.acos(nt);Ut=Math.max(0,(ft*wt*h+Mt*d*Math.sin(ft))/Math.PI)}const Nt=this.params.solarConstant*Ut;let kt=Bt;if(yt<.5&&_t<271.5){const g=Math.max(0,Math.min(1,(271.5-_t)/4.5));kt=Bt+g*(.5-Bt)}else if(yt>=.5&&_t<271){const g=Math.max(0,Math.min(1,(271-_t)/6));kt=Math.max(kt,Bt+g*(.55-Bt))}const pt=.08+.37*(1-(1-.9*Dt)*(1-.78*Gt)*(1-.52*Ft)),$=Nt*(1-pt);let it=$;for(let g=0;g<_;g++){const nt=u[g+1]/Lt,ft=$*Math.exp(-.22*nt*nt),ct=ie/(Ie*M[g])*(it-ft);k[g]+=t*ct,it=ft}const Z=(1-kt)*it;for(let g=0;g<_;g++){const nt=x[g]/Lt,ft=M[g]/Lt,ct=(.76+1*nt*nt*nt)*ft,Wt=.072*(w[g]*M[g]/ie)*(.55+1.45*nt),$t=g>=2&&g<=10?1.25*A[g]:0;O[g]=Math.max(0,Math.min(6,ct+Wt+$t))}Q[0]=0;for(let g=0;g<_;g++){const nt=Math.exp(-O[g]),ft=k[g]*k[g],ct=es*ft*ft;Q[g+1]=Q[g]*nt+ct*(1-nt)}const q=_t*_t;V[_]=es*q*q;for(let g=_-1;g>=0;g--){const nt=Math.exp(-O[g]),ft=k[g]*k[g],ct=es*ft*ft;V[g]=V[g+1]*nt+ct*(1-nt)}for(let g=0;g<_;g++){const nt=V[g+1]-V[g]+(Q[g]-Q[g+1]);k[g]=Math.max(160,Math.min(360,k[g]+t*(ie/(Ie*M[g]))*nt))}const F=Zs,vt=Math.max(35,E[F]),gt=Math.hypot(I[F],H[F],W[F]),xt=Math.hypot(gt,1.5),Tt=yt<.5?Math.max(12e-5,Math.min(.0016,12e-5+24e-7*gt*gt)):Ot,Et=Math.log(vt/Tt),B=.4/Et*(.4/Et),D=Math.pow(Math.max(1e-6,Lt/se),We),T=k[F]/L[F],P=_t/D,X=oe(_t,Lt),ot=T*(1+.608*w[F]),st=P*(1+.608*X),rt=ie*vt/Math.max(200,ot)*((ot-st)/(xt*xt));let ht,j;if(rt<0){const g=-rt;ht=Math.min(1.55,1+3.2*g/(1+3*Math.sqrt(g))),j=Math.min(2.1,1+4.8*g/(1+3*Math.sqrt(g)))}else{const g=1+5*rt,nt=Math.max(.15,1/(g*g));ht=nt,j=nt}const et=B*ht;let Y;if(yt>=.5){const g=Et+2.302585,nt=.4/g*(.4/g);Y=Math.min(.025,nt*j)}else{const g=Math.max(0,Math.min(1,(gt-12)/14)),ft=1.12+.22*(g*g*(3-2*g));Y=Math.min(.025,ft*B*j)}const St=Lt/(ee*Math.max(200,k[F]*(1+.608*w[F]))),Rt=yt<.5?1:Math.max(.05,Math.min(1,Ht/(.45*C))),jt=M[F]/ie,Jt=St*et*xt/jt,Xt=St*Y*xt/jt,de=St*Y*Rt*xt/jt;for(let g=0;g<F;g++){const nt=Math.max(80,E[g]-E[g+1]),ft=.5*(E[g]+E[g+1]),ct=I[g]-I[g+1],zt=H[g]-H[g+1],Wt=W[g]-W[g+1],$t=(ct*ct+zt*zt+Wt*Wt)/(nt*nt),Qt=k[g]/L[g]*(1+.608*w[g]),re=k[g+1]/L[g+1]*(1+.608*w[g+1]),he=ie/Math.max(200,.5*(Qt+re))*(Qt-re)/nt/Math.max(1e-6,$t),_e=150*Math.exp(-ft/2e3),an=.4*ft/(1+.4*ft/Math.max(5,_e));let Ve;he<0?Ve=Math.min(4,1-12*he):Ve=he<.25?Math.pow(1-4*he,2):0;const cn=.06+.24*Math.exp(-ft/1800),rn=Math.min(120,an*an*Math.sqrt($t+1e-6)*Ve+cn),dn=u[g+1]/(ee*Math.max(200,.5*(k[g]+k[g+1])));dt[g]=dn*rn/nt}const te=(g,nt,ft)=>{for(let ct=0;ct<_;ct++){const zt=M[ct]/ie,Wt=ct>0?t*dt[ct-1]/zt:0,$t=ct<F?t*dt[ct]/zt:0,Qt=ct===F?t*nt:0;J[ct]=-Wt,N[ct]=1+Wt+$t+Qt,z[ct]=-$t,ut[ct]=g[ct]+Qt*ft}for(let ct=1;ct<_;ct++){const zt=J[ct]/N[ct-1];N[ct]-=zt*z[ct-1],ut[ct]-=zt*ut[ct-1]}g[F]=ut[F]/N[F];for(let ct=F-1;ct>=0;ct--)g[ct]=(ut[ct]-z[ct]*g[ct+1])/N[ct]};te(I,Jt,0),te(H,Jt,0),te(W,Jt,0);for(let g=0;g<_;g++){const nt=I[g]*Ct+H[g]*bt+W[g]*at;I[g]-=nt*Ct,H[g]-=nt*bt,W[g]-=nt*at}for(let g=0;g<_;g++)G[g]=k[g]/L[g];te(G,Xt,P);for(let g=0;g<_;g++)k[g]=Math.max(160,Math.min(360,G[g]*L[g]));const ue=Ie*jt*Xt*(P-G[F])*D;te(w,de,X);for(let g=0;g<_;g++)w[g]=Math.max(0,w[g]);const me=jt*de*(X-w[F]),ke=ye*me;let fe=0;for(let g=0;g<_;g++){let nt=oe(k[g],x[g]);if(w[g]>nt)for(let ft=0;ft<2&&(nt=oe(k[g],x[g]),!(w[g]<=nt));ft++){const ct=ye*nt/(zn*k[g]*k[g]),zt=(w[g]-nt)/(1+ye/Ie*ct);w[g]-=zt,k[g]+=ye/Ie*zt,fe+=zt*M[g]/(ie*t)}}let le=k[F],Ye=w[F],Ae=0,tn=0,Ge=!1;for(let g=F-1;g>=1;g--){const[nt,ft]=Ss(le,Ye,x[g+1],x[g]);le=nt,Ye=ft;const ct=le*(1+.608*Ye),zt=k[g]*(1+.608*w[g]),Wt=Math.log(u[g+1]/Math.max(1,u[g])),$t=ee*(ct-zt)*Wt;$t>0?(Ae+=$t,Ge=!0):Ge||(tn+=-$t)}const Ue=Ge?tn:0,be=s[(U*_+pn)*At+6],Ee=s[(U*_+wn)*At+6],xe=.5*(be+Ee),on=w[pn]/Math.max(1e-6,oe(k[pn],x[pn])),Qe=w[wn]/Math.max(1e-6,oe(k[wn],x[wn])),en=.5*(on+Qe),mn=Math.max(0,Math.min(1,(en-.58)/.28)),vn=Math.max(0,Math.min(1,(-xe-.005)/.075)),An=18e-5-7e-5*mn*vn;K[F]=k[F],tt[F]=w[F];let Se=0,Be=0,we=!1,Me=F;for(let g=F-1;g>=1;g--){const[nt,ft]=Ss(K[g+1],tt[g+1],x[g+1],x[g]),ct=Math.max(80,E[g]-E[g+1]),zt=1-Math.exp(-An*ct);let Wt=(1-zt)*nt+zt*k[g],$t=(1-zt)*ft+zt*w[g];const Qt=oe(Wt,x[g]);if($t>Qt){const an=ye*Qt/(zn*Wt*Wt),Ve=($t-Qt)/(1+ye/Ie*an);$t-=Ve,Wt+=ye/Ie*Ve}K[g]=Wt,tt[g]=$t;const re=Wt*(1+.608*$t),qt=k[g]*(1+.608*w[g]),he=Math.log(u[g+1]/Math.max(1,u[g])),_e=ee*(re-qt)*he;if(_e>0)Se+=_e,we=!0,Me=g;else if(!we)Be+=-_e;else if(_e<-15)break}const ln=we?Be:9999;let qe=0,gn=!1;if(Se>35&&Me<=5&&ln<110){const g=Math.exp(-ln/45),nt=Math.max(0,Math.min(1,(-xe-.01)/.11)),ft=nt*nt*(3-2*nt),ct=10800-6300*ft,zt=(1-Math.exp(-t/ct))*g;let Wt=0,$t=0,Qt=0;for(let pe=Me;pe<F;pe++){const un=M[pe]/ie,Ze=pe<=4?.78:pe<=8?.8:.83,qn=(Ze+(.92-Ze)*ft)*oe(k[pe],x[pe]),On=ye*(w[pe]-qn)*un;On>=0?Wt+=On:$t+=-On;const jn=Math.max(0,K[pe]-k[pe]),Zn=1+.65*Math.max(0,1-x[pe]/Lt),Xn=jn*Zn+(pe<=7?.15:.05);Qt+=Ie*un*Xn}const re=M[F]/ie,he=(.84+.08*ft)*oe(k[F],x[F]),_e=Math.max(0,w[F]-he),an=.6,Ve=an*ye*_e*re,cn=Wt+Ve,rn=$t>1e-6?Math.min(1,.4*cn/$t):0,dn=cn-rn*$t;if(dn>0&&Qt>0){const pe=dn/Qt,un=Math.min(pe,1.8),Ze=zt*(un/pe);for(let ve=Me;ve<F;ve++){const qn=ve<=4?.78:ve<=8?.8:.83,jn=(qn+(.92-qn)*ft)*oe(k[ve],x[ve]),Zn=Math.max(0,K[ve]-k[ve]),Xn=1+.65*Math.max(0,1-x[ve]/Lt),Os=Zn*Xn+(ve<=7?.15:.05);k[ve]=Math.max(160,Math.min(360,k[ve]+zt*un*Os));const Jn=jn-w[ve],Vs=Jn<=0?Ze*Jn:Ze*rn*Jn;w[ve]=Math.max(0,w[ve]+Vs)}w[F]=Math.max(0,w[F]-an*Ze*_e),qe=Ze*dn/(ye*t),gn=!0}}if(!gn&&we&&Me<F){const g=Math.max(Me,js),nt=.78,ft=.45*(1-Math.exp(-t/10800));let ct=0,zt=0,Wt=0,$t=0;for(let Qt=g;Qt<=F;Qt++){const re=M[Qt]/ie,qt=nt*oe(K[Qt],x[Qt]);ct+=Ie*(K[Qt]-k[Qt])*re,zt+=Ie*re,$t+=(qt-w[Qt])*re,Wt+=re}if(ct>0&&zt>0){const Qt=$t/Math.max(1,Wt),re=-ct/zt;for(let qt=g;qt<=F;qt++){const he=nt*oe(K[qt],x[qt])-Qt;k[qt]+=ft*(K[qt]+re-k[qt]),w[qt]=Math.max(0,w[qt]+ft*(he-w[qt]))}if(g>1){const qt=g-1,he=w[g]/Math.max(1e-6,oe(k[g],x[g])),_e=w[qt]/Math.max(1e-6,oe(k[qt],x[qt]));if(he>.78&&_e<.72){const an=Math.max(0,Math.min(1,(he-.78)/.22)),Ve=M[qt]/ie,cn=M[g]/ie,rn=.1*an*ft*Math.min(Ve,cn),dn=k[qt]/L[qt],pe=k[g]/L[g],un=dn-pe,Ze=w[qt]-w[g];k[qt]=Math.max(160,Math.min(360,(dn-rn/Ve*un)*L[qt])),k[g]=Math.max(160,Math.min(360,(pe+rn/cn*un)*L[g])),w[qt]=Math.max(0,w[qt]-rn/Ve*Ze),w[g]=Math.max(0,w[g]+rn/cn*Ze)}}}}const Le=Math.max(0,fe+qe),Oe=Z+Q[_]-V[_]-ue-ke;let ce=b;if(yt<.5){const g=Math.max(0,Math.min(1,(gt-9.5)/10.5)),nt=g*g*(3-2*g),ft=m+(S-m)*nt;let ct=this.oceanMixDepth[U];ct<1&&(ct=m);const zt=ft>=ct?28800:129600;ct=ct+(1-Math.exp(-t/zt))*(ft-ct),ct=Math.max(m,Math.min(S,ct)),this.oceanMixDepth[U]=ct,ce=Xs*Js*ct}const Fe=Oe/ce+(yt<.5?this.oceanTempScratch[U]:0);_t=Math.max(225,Math.min(335,_t+t*Fe)),yt>=.5?Ht=Math.max(0,Math.min(C,Ht+t*(Le-me))):Ht=C;const Ce=qe+(Ae>250?fe:0),Ne=Math.max(0,Math.min(.95,(Ce*86400-1.5)/22));if((gn||Ae>250&&fe>0)&&Ne>0){const g=gn?Me:Math.min(Me,3),nt=Math.min(5,g+2);for(let ft=g;ft<=9;ft++)if(ft>=2){const ct=ft<=nt?1:.65;A[ft]=Math.max(A[ft],Ne*ct)}}Ft=Math.max(A[2],A[3],A[4]),Gt=Math.max(A[5],A[6],A[7],A[8]),Dt=Math.max(A[9],A[10],A[11]),Yt=1-(1-Dt)*(1-Gt)*(1-Ft),i[Kt+1]=_t,i[Kt+2]=Ht,i[Kt+3]=Le;for(let g=0;g<_;g++){const nt=(U*_+g)*At;s[nt+0]=I[g],s[nt+1]=H[g],s[nt+2]=W[g],s[nt+3]=Math.max(160,Math.min(750,k[g]/L[g])),s[nt+4]=Math.max(0,Math.min(.06,w[g])),s[nt+7]=A[g]}const nn=Math.max(.42,Math.min(.9,Math.log(10/Tt)/Math.log(vt/Tt))),bn=I[F]*nn,xn=H[F]*nn,En=W[F]*nn,De=.65*k[F]+.35*_t,sn=Math.max(255,De+.00325*Pt),Re=Lt*Math.exp(ie*Pt/(ee*sn)),Te=I[Vn]-I[F],je=H[Vn]-H[F],In=W[Vn]-W[F],Sn=Math.hypot(Te,je,In),Gn=Math.hypot(I[pn],H[pn],W[pn]),Ln=s[(U*_+wn)*At+6],Un=Le*86400,Fn=Math.min(1.4,Math.max(0,(Ae-180)/1600)),Is=Math.exp(-Ue/120),Gs=Math.min(1.5,.1+Math.max(0,-Ln)/.09+Ce*86400/22),Us=.78+.018*Math.min(35,Sn),gs=Math.max(0,Math.min(1,Fn*Is*Gs*Us)),qs=gs*Math.min(20,.34*Math.sqrt(2*Math.max(0,Ae))),Pe=U*Zt;r[Pe+0]=bn,r[Pe+1]=xn,r[Pe+2]=En,r[Pe+3]=Re,r[Pe+4]=Ae,r[Pe+5]=Ue,r[Pe+6]=gs,r[Pe+7]=Un,r[Pe+8]=Yt,r[Pe+9]=Sn,r[Pe+10]=Gn,r[Pe+11]=Ln,r[Pe+12]=De,r[Pe+13]=Nt,r[Pe+14]=qs}}updateDiagnostics(){const{numCells:t,cellGeom:n}=this.grid,e=this.state3dSlots[0],a=this.surf2dSlots[0],s=this.diag2d,i=Ke(this.simTimeSec,this.params),r=_-1;for(let o=0;o<t;o++){const h=o*Vt,d=n[h+0],m=n[h+1],S=n[h+2],b=n[h+12],C=n[h+13],y=a[o*mt+0],p=a[o*mt+1],v=(o*_+r)*At,l=(o*_+pn)*At,u=(o*_+Vn)*At,x=(o*_+wn)*At,M=C<.5?.8:.62,k=e[v+0],w=e[v+1],I=e[v+2],{pMid:H}=Mn(y,r),L=.65*(e[v+3]*Math.pow(H/se,We))+.35*p,E=y*Math.exp(ie*b/(ee*Math.max(220,L+.00325*b))),A=Math.max(0,d*i.sunX+m*i.sunY+S*i.sunZ),R=o*Zt;s[R+0]=k*M,s[R+1]=w*M,s[R+2]=I*M,s[R+3]=E,s[R+9]=Math.hypot(e[u+0]-k,e[u+1]-w,e[u+2]-I),s[R+10]=Math.hypot(e[l+0],e[l+1],e[l+2]),s[R+11]=e[x+6],s[R+12]=L,s[R+13]=this.params.solarConstant*A}}computeSummary(){return us(this.grid,this.surf2dSlots[0],this.diag2d,this.simTimeSec,this.params)}}function us(c,t,n,e,a){const{numCells:s,cellGeom:i,latRad:r,areaM2:o}=c,h=Ke(e,a);let d=0,m=0,S=1/0,b=-1/0,C=0,y=1/0,p=-1/0,v=0,l=1/0,u=-1/0,x=0,M=0,k=0,w=!1,I=0,H=0,W=0,L=0,E=0,A=0;for(let R=0;R<s;R++){const O=o[R],Q=t[R*mt+0],V=R*Zt,K=n[V+0],tt=n[V+1],J=n[V+2],N=n[V+3],z=n[V+4],ut=n[V+7],dt=n[V+12];if(!Number.isFinite(Q)||!Number.isFinite(K)||!Number.isFinite(N)){w=!0;continue}d+=Q*O/ie,m+=O,N<S&&(S=N),N>b&&(b=N);const G=Math.hypot(K,tt,J);G>C&&(C=G),z>k&&(k=z),M+=dt*O;const U=R*Vt,lt=K*i[U+4]+tt*i[U+5]+J*i[U+6],Ct=r[R]*180/Math.PI,bt=Math.abs(Ct);if(bt<=30?(N<y&&(y=N),N>p&&(p=N),G>v&&(v=G)):(N<l&&(l=N),N>u&&(u=N),G>x&&(x=G)),bt<=28){const at=ut*ut*O;I+=Ct*at,H+=at}bt>=6&&bt<=26?(W+=lt*O,L+=O):bt>=36&&bt<=58&&(E+=lt*O,A+=O)}return{simTimeSec:e,dayOfYear:h.dayOfYear,hourOfDay:h.hourOfDay,declDeg:h.declRad*180/Math.PI,totalMassKg:d,minMslpHpa:S/100,maxMslpHpa:b/100,maxWind10Kt:C*1.943844,tropicsMinMslpHpa:(Number.isFinite(y)?y:S)/100,tropicsMaxMslpHpa:(Number.isFinite(p)?p:b)/100,tropicsMaxWind10Kt:v*1.943844,highLatMinMslpHpa:(Number.isFinite(l)?l:S)/100,highLatMaxMslpHpa:(Number.isFinite(u)?u:b)/100,highLatMaxWind10Kt:x*1.943844,meanTemp2mC:M/Math.max(1,m)-273.15,maxCape:k,itczLatDeg:H>1e-6?I/H:0,meanTradeU10Ms:L>0?W/L:0,meanMidLatU10Ms:A>0?E/A:0,hasNonFinite:w}}const na=`// WindSim Global NWP 3D Globe Visualizer & GPU Wind Streamlines (WGSL)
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
`,sa=`// GPU Compute Advection for Curved Multi-Segment Spherical Wind Streamlines (WGSL)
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
`,Je=[{level:0,modelK:null,label:"10 m Surface",shortLabel:"10 m",maxKt:52,advectScale:.0045,trailBase:.0023},{level:1,modelK:11,label:"L11 · ~995 hPa (PBL)",shortLabel:"995 hPa",maxKt:52,advectScale:.0045,trailBase:.0023},{level:2,modelK:10,label:"L10 · ~955 hPa (0.5 km)",shortLabel:"955 hPa",maxKt:55,advectScale:.0042,trailBase:.0021},{level:3,modelK:9,label:"L9 · ~901 hPa (1.0 km)",shortLabel:"901 hPa",maxKt:58,advectScale:.0039,trailBase:.002},{level:4,modelK:8,label:"L8 · ~832 hPa (Trade Inv)",shortLabel:"832 hPa",maxKt:62,advectScale:.0036,trailBase:.0018},{level:5,modelK:7,label:"L7 · ~748 hPa (2.5 km)",shortLabel:"748 hPa",maxKt:66,advectScale:.0033,trailBase:.0016},{level:6,modelK:6,label:"L6 · ~648 hPa (3.6 km)",shortLabel:"648 hPa",maxKt:72,advectScale:.0029,trailBase:.0014},{level:7,modelK:5,label:"L5 · ~533 hPa (500 Jet)",shortLabel:"533 hPa",maxKt:78,advectScale:.0024,trailBase:.0012},{level:8,modelK:4,label:"L4 · ~414 hPa (7.0 km)",shortLabel:"414 hPa",maxKt:86,advectScale:.002,trailBase:.001},{level:9,modelK:3,label:"L3 · ~299 hPa (Upper Jet)",shortLabel:"299 hPa",maxKt:94,advectScale:.0017,trailBase:9e-4},{level:10,modelK:2,label:"L2 · ~196 hPa (Outflow)",shortLabel:"196 hPa",maxKt:96,advectScale:.0017,trailBase:9e-4},{level:11,modelK:1,label:"L1 · ~110 hPa (Tropopause)",shortLabel:"110 hPa",maxKt:88,advectScale:.002,trailBase:.001},{level:12,modelK:0,label:"L0 · ~45 hPa (Stratosphere)",shortLabel:"45 hPa",maxKt:80,advectScale:.0023,trailBase:.0011}],hs=2e4,fn=16e4,aa=9e4,ra=1.8,ps=4,Hn=ps+1,ia=56;async function ws(c,t,n){const e=c.createShaderModule({code:t,label:n}),s=(await e.getCompilationInfo()).messages.filter(i=>i.type==="error");if(s.length>0)throw new Error(`WGSL error in ${n}:
`+s.map(i=>`${n}:${i.lineNum}:${i.linePos} ${i.message}`).join(`
`));return e}function oa(c){const t=(c+1)*(c+1),n=new Float32Array(6*t*3),e=new Uint32Array(6*c*c*6);let a=0,s=0;for(let i=0;i<6;i++){const r=i*t;for(let o=0;o<=c;o++){const h=(o/c*2-1)*(Math.PI*.25);for(let d=0;d<=c;d++){const m=(d/c*2-1)*(Math.PI*.25),[S,b,C]=fs(i,m,h);n[a++]=S,n[a++]=b,n[a++]=C}}for(let o=0;o<c;o++)for(let h=0;h<c;h++){const d=r+o*(c+1)+h,m=d+1,S=d+(c+1),b=S+1;e[s++]=d,e[s++]=m,e[s++]=b,e[s++]=d,e[s++]=b,e[s++]=S}}return{vertices:n,indices:e}}class la{constructor(t){f(this,"yaw",.55);f(this,"pitch",.34);f(this,"distance",3.05);f(this,"dragging",!1);f(this,"movedPx",0);f(this,"lastX",0);f(this,"lastY",0);f(this,"onPickCallback",null);f(this,"onDown",t=>{this.dragging=!0,this.movedPx=0,this.lastX=t.clientX,this.lastY=t.clientY,this.canvas.setPointerCapture(t.pointerId)});f(this,"onMove",t=>{if(!this.dragging)return;const n=t.clientX-this.lastX,e=t.clientY-this.lastY;this.movedPx+=Math.hypot(n,e),this.lastX=t.clientX,this.lastY=t.clientY;const a=.0055*Math.max(.35,(this.distance-.9)/2.2);this.yaw-=n*a,this.pitch=Math.max(-1.52,Math.min(1.52,this.pitch+e*a))});f(this,"onUp",t=>{this.dragging&&(this.dragging=!1,this.movedPx<5&&this.onPickCallback&&this.onPickCallback(t.clientX,t.clientY))});f(this,"onWheel",t=>{t.preventDefault();const n=Math.exp(t.deltaY*.0011);this.distance=Math.max(1.32,Math.min(6.2,this.distance*n))});this.canvas=t,t.addEventListener("pointerdown",this.onDown),window.addEventListener("pointermove",this.onMove),window.addEventListener("pointerup",this.onUp),t.addEventListener("wheel",this.onWheel,{passive:!1}),t.addEventListener("contextmenu",n=>n.preventDefault())}setOnPick(t){this.onPickCallback=t}getEye(){const t=Math.cos(this.pitch);return Dn(this.distance*t*Math.cos(this.yaw),this.distance*t*Math.sin(this.yaw),this.distance*Math.sin(this.pitch))}getViewProj(t){const n=this.getEye(),e=Ws(n,Dn(0,0,0),Dn(0,0,1)),a=$s(42*Math.PI/180,t,.05,50);return{viewProj:Ks(a,e),eye:n,view:e,proj:a}}pickUnitSphere(t,n){const e=this.canvas.getBoundingClientRect();if(e.width<=0||e.height<=0)return null;const a=(t-e.left)/e.width*2-1,s=1-(n-e.top)/e.height*2,i=e.width/e.height,r=this.getEye(),o=1/Math.hypot(r.x,r.y,r.z),h=Dn(-r.x*o,-r.y*o,-r.z*o);let d=h.y,m=-h.x,S=0;const b=Math.hypot(d,m,S)||1;d/=b,m/=b,S/=b;const C=m*h.z-S*h.y,y=S*h.x-d*h.z,p=d*h.y-m*h.x,v=Math.tan(42*Math.PI/360);let l=h.x+a*i*v*d+s*v*C,u=h.y+a*i*v*m+s*v*y,x=h.z+a*i*v*S+s*v*p;const M=Math.hypot(l,u,x);l/=M,u/=M,x/=M;const k=r.x*l+r.y*u+r.z*x,w=r.x*r.x+r.y*r.y+r.z*r.z-1,I=k*k-w;if(I<0)return null;const H=-k-Math.sqrt(I);if(H<=0)return null;const W=r.x+H*l,L=r.y+H*u,E=r.z+H*x,A=Math.hypot(W,L,E)||1;return Dn(W/A,L/A,E/A)}}class vs{constructor(t,n,e,a,s,i,r){f(this,"device");f(this,"context");f(this,"format");f(this,"camera");f(this,"hasTimestampQuery");f(this,"adapterDesc");f(this,"globeUniformBuf");f(this,"particleUniformBuf");f(this,"sphereVertBuf");f(this,"sphereIdxBuf");f(this,"sphereIdxCount");f(this,"particleCurrBuf");f(this,"particleTrailBuf");f(this,"visualElevBuf",null);f(this,"visualElevCells",0);f(this,"previewCellGeomBuf",null);f(this,"previewSurfBuf",null);f(this,"previewDiagBuf",null);f(this,"previewCells",0);f(this,"isPreviewMode",!0);f(this,"wasmCellGeomBuf",null);f(this,"wasmSurfBuf",null);f(this,"wasmDiagBuf",null);f(this,"wasmStateBuf",null);f(this,"wasmCells",0);f(this,"planetPipeline");f(this,"streamPipeline");f(this,"particleComputePipeline");f(this,"renderBgl0");f(this,"renderBgl1");f(this,"particleCompBgl");f(this,"renderBg0",null);f(this,"renderBg1",null);f(this,"particleCompBg",null);f(this,"boundGridN",64);f(this,"msaaTexture",null);f(this,"depthTexture",null);f(this,"texW",0);f(this,"texH",0);f(this,"animTimeSec",0);f(this,"frameCounter",0);this.device=n,this.context=e,this.format=a,this.camera=new la(t),this.hasTimestampQuery=n.features.has("timestamp-query"),this.adapterDesc=r,this.globeUniformBuf=n.createBuffer({label:"globe-uniforms",size:160,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.particleUniformBuf=n.createBuffer({label:"particle-uniforms",size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});const o=oa(ia);this.sphereIdxCount=o.indices.length,this.sphereVertBuf=n.createBuffer({label:"sphere-verts",size:o.vertices.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),n.queue.writeBuffer(this.sphereVertBuf,0,o.vertices.buffer),this.sphereIdxBuf=n.createBuffer({label:"sphere-indices",size:o.indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}),n.queue.writeBuffer(this.sphereIdxBuf,0,o.indices.buffer),this.particleCurrBuf=n.createBuffer({label:"wind-particles-curr",size:fn*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.particleTrailBuf=n.createBuffer({label:"wind-particles-trail",size:fn*Hn*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.resetParticles(),this.renderBgl0=n.createBindGroupLayout({label:"globe-render-bgl0",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:5,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]}),this.renderBgl1=n.createBindGroupLayout({label:"globe-stream-bgl1",entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),this.particleCompBgl=n.createBindGroupLayout({label:"globe-particle-comp-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.planetPipeline=n.createRenderPipeline({label:"globe-planet-pipeline",layout:n.createPipelineLayout({bindGroupLayouts:[this.renderBgl0]}),vertex:{module:s,entryPoint:"vsPlanet",buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]}]},fragment:{module:s,entryPoint:"fsPlanet",targets:[{format:a}]},primitive:{topology:"triangle-list",cullMode:"back"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:4}}),this.streamPipeline=n.createRenderPipeline({label:"globe-stream-pipeline",layout:n.createPipelineLayout({bindGroupLayouts:[this.renderBgl0,this.renderBgl1]}),vertex:{module:s,entryPoint:"vsWindStream"},fragment:{module:s,entryPoint:"fsWindStream",targets:[{format:a,blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"line-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less"},multisample:{count:4}}),this.particleComputePipeline=n.createComputePipeline({label:"globe-particle-compute",layout:n.createPipelineLayout({bindGroupLayouts:[this.particleCompBgl]}),compute:{module:i,entryPoint:"stepWindParticles"}})}static async create(t){if(!navigator.gpu)throw new Error("WebGPU is not available in this browser.");const n=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!n)throw new Error("Failed to acquire a WebGPU adapter.");const e=[];n.features.has("timestamp-query")&&e.push("timestamp-query");const a=await n.requestDevice({requiredFeatures:e});a.addEventListener("uncapturederror",S=>{var b;console.error("WebGPU uncaptured error:",((b=S.error)==null?void 0:b.message)??S)});const s=n.info,i=[s==null?void 0:s.vendor,s==null?void 0:s.architecture,s==null?void 0:s.description].filter(Boolean),r=i.length>0?i.join(" / "):"WebGPU Adapter",o=t.getContext("webgpu");if(!o)throw new Error("Failed to acquire WebGPU canvas context.");const h=navigator.gpu.getPreferredCanvasFormat();o.configure({device:a,format:h,alphaMode:"opaque"});const[d,m]=await Promise.all([ws(a,na,"globeShaders.wgsl"),ws(a,sa,"globeParticles.wgsl")]);return new vs(t,a,o,h,d,m,r)}resetParticles(){const t=new Float32Array(fn*4),n=new Float32Array(fn*Hn*4);for(let e=0;e<fn;e++){const a=Math.random()*2-1,s=Math.random()*Math.PI*2,i=Math.sqrt(Math.max(0,1-a*a)),r=i*Math.cos(s),o=i*Math.sin(s);t[e*4+0]=r,t[e*4+1]=o,t[e*4+2]=a,t[e*4+3]=Math.random();const h=e*Hn*4;for(let d=0;d<Hn;d++)n[h+d*4+0]=r,n[h+d*4+1]=o,n[h+d*4+2]=a,n[h+d*4+3]=0}this.device.queue.writeBuffer(this.particleCurrBuf,0,t.buffer),this.device.queue.writeBuffer(this.particleTrailBuf,0,n.buffer)}uploadVisualElev(t){var e;let n=!1;return(!this.visualElevBuf||this.visualElevCells!==t.length)&&((e=this.visualElevBuf)==null||e.destroy(),this.visualElevCells=t.length,this.visualElevBuf=this.device.createBuffer({label:"globe-visualElev",size:t.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),n=!0),this.device.queue.writeBuffer(this.visualElevBuf,0,t.buffer,t.byteOffset,t.byteLength),n}bindPreview(t,n){var o,h,d;const e=t.numCells,a=this.isPreviewMode;this.isPreviewMode=!0,this.boundGridN=t.N,this.particleCompBg=null,this.renderBg1=null;const s=this.uploadVisualElev(n.visualElevM);let i=!1;(!this.previewCellGeomBuf||this.previewCells!==e)&&((o=this.previewCellGeomBuf)==null||o.destroy(),(h=this.previewSurfBuf)==null||h.destroy(),(d=this.previewDiagBuf)==null||d.destroy(),this.previewCells=e,this.previewCellGeomBuf=this.device.createBuffer({label:"globe-preview-cellGeom",size:t.cellGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.previewSurfBuf=this.device.createBuffer({label:"globe-preview-surf",size:e*mt*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.previewDiagBuf=this.device.createBuffer({label:"globe-preview-diag",size:e*Zt*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.previewDiagBuf,0,new Float32Array(e*Zt).buffer),i=!0),this.device.queue.writeBuffer(this.previewCellGeomBuf,0,t.cellGeom.buffer,t.cellGeom.byteOffset,t.cellGeom.byteLength);const r=new Float32Array(e*mt);for(let m=0;m<e;m++){const S=t.latRad[m],b=Math.abs(S),C=Math.cos(S),y=Math.max(0,n.visualElevM[m]),p=254+48.5*Math.pow(Math.max(0,C),1.45),v=Math.max(232,p-.0062*y),l=1-.62*Math.exp(-Math.pow((b-.44)/.22,2)),u=m*mt;r[u+0]=ls,r[u+1]=v,r[u+2]=n.landFrac[m]>=.5?92*l:150,r[u+3]=0}this.device.queue.writeBuffer(this.previewSurfBuf,0,r.buffer),(!this.renderBg0||!a||i||s)&&(this.renderBg0=this.device.createBindGroup({label:"globe-preview-bg0",layout:this.renderBgl0,entries:[{binding:0,resource:{buffer:this.globeUniformBuf}},{binding:1,resource:{buffer:this.previewCellGeomBuf}},{binding:2,resource:{buffer:this.visualElevBuf}},{binding:3,resource:{buffer:this.previewSurfBuf}},{binding:4,resource:{buffer:this.previewDiagBuf}},{binding:5,resource:{buffer:this.previewDiagBuf}}]}))}clearBinding(){this.renderBg0=null,this.renderBg1=null,this.particleCompBg=null}bindSolver(t,n){this.isPreviewMode=!1,this.boundGridN=t.grid.N,this.uploadVisualElev(n),this.resetParticles(),this.renderBg0=this.device.createBindGroup({label:"globe-render-bg0",layout:this.renderBgl0,entries:[{binding:0,resource:{buffer:this.globeUniformBuf}},{binding:1,resource:{buffer:t.cellGeomBuffer}},{binding:2,resource:{buffer:this.visualElevBuf}},{binding:3,resource:{buffer:t.surfPoolBuffer}},{binding:4,resource:{buffer:t.diag2dBuffer}},{binding:5,resource:{buffer:t.statePoolBuffer}}]}),this.renderBg1=this.device.createBindGroup({label:"globe-render-bg1",layout:this.renderBgl1,entries:[{binding:0,resource:{buffer:this.particleCurrBuf}},{binding:1,resource:{buffer:this.particleTrailBuf}}]}),this.particleCompBg=this.device.createBindGroup({label:"globe-particle-comp-bg",layout:this.particleCompBgl,entries:[{binding:0,resource:{buffer:this.particleUniformBuf}},{binding:1,resource:{buffer:t.diag2dBuffer}},{binding:2,resource:{buffer:t.statePoolBuffer}},{binding:3,resource:{buffer:this.particleCurrBuf}},{binding:4,resource:{buffer:this.particleTrailBuf}}]})}bindWasm(t,n,e=!0){var s,i,r,o;const a=t.numCells;this.isPreviewMode=!1,this.boundGridN=t.N,this.uploadVisualElev(n),e&&this.resetParticles(),(!this.wasmCellGeomBuf||this.wasmCells!==a)&&((s=this.wasmCellGeomBuf)==null||s.destroy(),(i=this.wasmSurfBuf)==null||i.destroy(),(r=this.wasmDiagBuf)==null||r.destroy(),(o=this.wasmStateBuf)==null||o.destroy(),this.wasmCells=a,this.wasmCellGeomBuf=this.device.createBuffer({label:"globe-wasm-cellGeom",size:t.cellGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.wasmSurfBuf=this.device.createBuffer({label:"globe-wasm-surf0",size:a*mt*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.wasmDiagBuf=this.device.createBuffer({label:"globe-wasm-diag2d",size:a*Zt*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.wasmStateBuf=this.device.createBuffer({label:"globe-wasm-state0",size:a*_*At*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.wasmCellGeomBuf,0,t.cellGeom.buffer,t.cellGeom.byteOffset,t.cellGeom.byteLength),this.renderBg0=this.device.createBindGroup({label:"globe-wasm-render-bg0",layout:this.renderBgl0,entries:[{binding:0,resource:{buffer:this.globeUniformBuf}},{binding:1,resource:{buffer:this.wasmCellGeomBuf}},{binding:2,resource:{buffer:this.visualElevBuf}},{binding:3,resource:{buffer:this.wasmSurfBuf}},{binding:4,resource:{buffer:this.wasmDiagBuf}},{binding:5,resource:{buffer:this.wasmStateBuf}}]}),this.renderBg1=this.device.createBindGroup({label:"globe-wasm-render-bg1",layout:this.renderBgl1,entries:[{binding:0,resource:{buffer:this.particleCurrBuf}},{binding:1,resource:{buffer:this.particleTrailBuf}}]}),this.particleCompBg=this.device.createBindGroup({label:"globe-wasm-particle-comp-bg",layout:this.particleCompBgl,entries:[{binding:0,resource:{buffer:this.particleUniformBuf}},{binding:1,resource:{buffer:this.wasmDiagBuf}},{binding:2,resource:{buffer:this.wasmStateBuf}},{binding:3,resource:{buffer:this.particleCurrBuf}},{binding:4,resource:{buffer:this.particleTrailBuf}}]})}uploadWasmFrame(t,n,e){!this.wasmSurfBuf||!this.wasmDiagBuf||(this.device.queue.writeBuffer(this.wasmSurfBuf,0,t.buffer,t.byteOffset,t.byteLength),this.device.queue.writeBuffer(this.wasmDiagBuf,0,n.buffer,n.byteOffset,n.byteLength),e&&this.wasmStateBuf&&e.byteLength===this.wasmStateBuf.size&&this.device.queue.writeBuffer(this.wasmStateBuf,0,e.buffer,e.byteOffset,e.byteLength))}ensureTargets(t,n){var e,a;t===this.texW&&n===this.texH&&this.msaaTexture&&this.depthTexture||((e=this.msaaTexture)==null||e.destroy(),(a=this.depthTexture)==null||a.destroy(),this.texW=t,this.texH=n,this.msaaTexture=this.device.createTexture({label:"globe-msaa",size:[t,n],sampleCount:4,format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),this.depthTexture=this.device.createTexture({label:"globe-depth",size:[t,n],sampleCount:4,format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT}))}render(t,n,e,a,s,i){if(!this.renderBg0)return;const r=Math.min(2,window.devicePixelRatio||1),o=Math.max(1,Math.floor(t.clientWidth*r)),h=Math.max(1,Math.floor(t.clientHeight*r));(t.width!==o||t.height!==h)&&(t.width=o,t.height=h),this.ensureTargets(o,h),this.animTimeSec+=Math.min(.05,n),this.frameCounter=this.frameCounter+1>>>0;const d=o/h,{viewProj:m,eye:S}=this.camera.getViewProj(d),b=this.isPreviewMode,C=b?0:e.vizMode,y=!b&&C===1?Math.max(0,Math.min(Je.length-1,Math.round(e.windLevel))):0,p=Je[y],v=52/p.maxKt,l=Math.max(hs,Math.min(fn,Math.round(e.streamlineCount))),u=Math.max(.4,Math.min(4.5,e.streamlineLength)),x=!b&&e.showStreamlines&&this.renderBg1!==null&&this.particleCompBg!==null;let M=0;b?(e.showGraticule&&(M|=8),M|=64):(e.showClouds&&(M|=1),e.showIsobars&&(M|=2),e.showDayNight&&(M|=4),e.showGraticule&&(M|=8),e.showPrecip&&(M|=16));const k=new ArrayBuffer(160),w=new Float32Array(k),I=new Uint32Array(k);if(w.set(m,0),w[16]=S.x,w[17]=S.y,w[18]=S.z,w[19]=1,w[20]=a.sunX,w[21]=a.sunY,w[22]=a.sunZ,w[23]=a.declRad,w[24]=i?i.x:0,w[25]=i?i.y:0,w[26]=i?i.z:1,w[27]=i?1:0,I[28]=this.boundGridN,I[29]=C,I[30]=M,I[31]=y,w[32]=n,w[33]=this.animTimeSec,w[34]=s,w[35]=v,this.device.queue.writeBuffer(this.globeUniformBuf,0,k),x){const E=new ArrayBuffer(32),A=new Uint32Array(E),R=new Float32Array(E);A[0]=this.boundGridN,A[1]=l,A[2]=y,A[3]=this.frameCounter,R[4]=n,R[5]=this.animTimeSec,R[6]=p.advectScale,R[7]=p.trailBase*u,this.device.queue.writeBuffer(this.particleUniformBuf,0,E)}const H=this.device.createCommandEncoder({label:"globe-frame"});if(x){const E=H.beginComputePass({label:"streamline-advect"});E.setPipeline(this.particleComputePipeline),E.setBindGroup(0,this.particleCompBg),E.dispatchWorkgroups(Math.ceil(l/64)),E.end()}const W=this.context.getCurrentTexture().createView(),L=H.beginRenderPass({label:"globe-render-pass",colorAttachments:[{view:this.msaaTexture.createView(),resolveTarget:W,clearValue:{r:.015,g:.025,b:.055,a:1},loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:this.depthTexture.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}});L.setPipeline(this.planetPipeline),L.setBindGroup(0,this.renderBg0),L.setVertexBuffer(0,this.sphereVertBuf),L.setIndexBuffer(this.sphereIdxBuf,"uint32"),L.drawIndexed(this.sphereIdxCount),x&&(L.setPipeline(this.streamPipeline),L.setBindGroup(0,this.renderBg0),L.setBindGroup(1,this.renderBg1),L.draw(l*ps*2)),L.end(),this.device.queue.submit([H.finish()])}async profileFrame(t,n,e,a,s,i=4){const r=Math.min(2,window.devicePixelRatio||1),o=Math.max(1,Math.floor(t.clientWidth*r)),h=Math.max(1,Math.floor(t.clientHeight*r));this.ensureTargets(o,h);const d=this.isPreviewMode,m=d?0:n.vizMode,S=!d&&m===1?Math.max(0,Math.min(Je.length-1,Math.round(n.windLevel))):0,b=Je[S],C=52/b.maxKt,y=Math.max(hs,Math.min(fn,Math.round(n.streamlineCount))),p=Math.max(.4,Math.min(4.5,n.streamlineLength)),v=!d&&n.showStreamlines&&this.renderBg1!==null&&this.particleCompBg!==null;if(!this.renderBg0)return{usedTimestampQuery:this.hasTimestampQuery,particlesGpuMs:0,renderPassGpuMs:0,totalWallMs:0,canvasW:o,canvasH:h,streamlineCount:v?y:0};const l=o/h,{viewProj:u,eye:x}=this.camera.getViewProj(l);let M=0;d?(n.showGraticule&&(M|=8),M|=64):(n.showClouds&&(M|=1),n.showIsobars&&(M|=2),n.showDayNight&&(M|=4),n.showGraticule&&(M|=8),n.showPrecip&&(M|=16));const k=new ArrayBuffer(160),w=new Float32Array(k),I=new Uint32Array(k);if(w.set(u,0),w[16]=x.x,w[17]=x.y,w[18]=x.z,w[19]=1,w[20]=e.sunX,w[21]=e.sunY,w[22]=e.sunZ,w[23]=e.declRad,w[24]=s?s.x:0,w[25]=s?s.y:0,w[26]=s?s.z:1,w[27]=s?1:0,I[28]=this.boundGridN,I[29]=m,I[30]=M,I[31]=S,w[32]=.016,w[33]=this.animTimeSec,w[34]=a,w[35]=C,this.device.queue.writeBuffer(this.globeUniformBuf,0,k),v){const Q=new ArrayBuffer(32),V=new Uint32Array(Q),K=new Float32Array(Q);V[0]=this.boundGridN,V[1]=y,V[2]=S,V[3]=this.frameCounter,K[4]=.016,K[5]=this.animTimeSec,K[6]=b.advectScale,K[7]=b.trailBase*p,this.device.queue.writeBuffer(this.particleUniformBuf,0,Q)}const H=this.device.createTexture({label:"globe-profile-resolve",size:[o,h],format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),W=H.createView(),L=Math.max(1,i),E=L*4;let A=null,R=null,O=null;try{this.hasTimestampQuery&&(A=this.device.createQuerySet({label:"globe-profile-ts",type:"timestamp",count:E}),R=this.device.createBuffer({label:"globe-profile-ts-resolve",size:E*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),O=this.device.createBuffer({label:"globe-profile-ts-read",size:E*8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})),await this.device.queue.onSubmittedWorkDone();const Q=performance.now(),V=this.device.createCommandEncoder({label:"globe-profile-frames"});for(let N=0;N<L;N++){const z=N*4;if(v){const G={label:"profile-streamline-advect"};A&&(G.timestampWrites={querySet:A,beginningOfPassWriteIndex:z,endOfPassWriteIndex:z+1});const U=V.beginComputePass(G);U.setPipeline(this.particleComputePipeline),U.setBindGroup(0,this.particleCompBg),U.dispatchWorkgroups(Math.ceil(y/64)),U.end()}const ut={label:"profile-globe-render-pass",colorAttachments:[{view:this.msaaTexture.createView(),resolveTarget:W,clearValue:{r:.015,g:.025,b:.055,a:1},loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:this.depthTexture.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}};A&&(ut.timestampWrites={querySet:A,beginningOfPassWriteIndex:z+2,endOfPassWriteIndex:z+3});const dt=V.beginRenderPass(ut);dt.setPipeline(this.planetPipeline),dt.setBindGroup(0,this.renderBg0),dt.setVertexBuffer(0,this.sphereVertBuf),dt.setIndexBuffer(this.sphereIdxBuf,"uint32"),dt.drawIndexed(this.sphereIdxCount),v&&(dt.setPipeline(this.streamPipeline),dt.setBindGroup(0,this.renderBg0),dt.setBindGroup(1,this.renderBg1),dt.draw(y*ps*2)),dt.end()}A&&R&&O&&(V.resolveQuerySet(A,0,E,R,0),V.copyBufferToBuffer(R,0,O,0,E*8)),this.device.queue.submit([V.finish()]),await this.device.queue.onSubmittedWorkDone();const K=(performance.now()-Q)/L;let tt=0,J=K;if(O){await O.mapAsync(GPUMapMode.READ);const N=new BigUint64Array(O.getMappedRange().slice(0));O.unmap();let z=0,ut=0;for(let dt=0;dt<L;dt++){const G=dt*4;v&&N[G+1]>=N[G]&&(z+=Number(N[G+1]-N[G])),N[G+3]>=N[G+2]&&(ut+=Number(N[G+3]-N[G+2]))}tt=z/(L*1e6),J=ut/(L*1e6)}return{usedTimestampQuery:this.hasTimestampQuery,particlesGpuMs:tt,renderPassGpuMs:J,totalWallMs:K,canvasW:o,canvasH:h,streamlineCount:v?y:0}}finally{H.destroy(),A==null||A.destroy(),R==null||R.destroy(),O==null||O.destroy()}}}const Rs=1,$e=192,ca=1,_n=32;let Wn=null;function Qn(c,t=0,n=c.byteLength-t){if(!Wn){Wn=new Uint32Array(256);for(let s=0;s<256;s++){let i=s;for(let r=0;r<8;r++)i=(i&1)!==0?(3988292384^i>>>1)>>>0:i>>>1;Wn[s]=i>>>0}}let e=4294967295;const a=t+n;for(let s=t;s<a;s++)e=(Wn[(e^c[s])&255]^e>>>8)>>>0;return(e^4294967295)>>>0}function Ms(c,t){const n=c.numCells,e=new Float32Array(n),a=new Float32Array(n),s=new Float32Array(n),i=new Float32Array(n),r=Float32Array.from(t.visualElevM);for(let o=0;o<n;o++){const h=o*Vt;e[o]=c.cellGeom[h+12],a[o]=c.cellGeom[h+13],s[o]=c.cellGeom[h+14],i[o]=c.cellGeom[h+15]}return{elevM:e,landFrac:a,albedoBase:s,roughnessZ0:i,visualElevM:r}}function ss(c,t){const n=c.numCells;let e=0,a=0,s=0,i=0,r=0,o=0,h=0,d=0,m=-1/0;const S=new Float64Array(18),b=new Float64Array(18);for(let w=0;w<n;w++){const I=w*Vt,H=t.elevM[w],W=t.landFrac[w],L=t.albedoBase[w],E=t.roughnessZ0[w],A=t.visualElevM[w];c.cellGeom[I+12]=H,c.cellGeom[I+13]=W,c.cellGeom[I+14]=L,c.cellGeom[I+15]=E,H>d&&(d=H),A>m&&(m=A);const R=c.areaM2[w];e+=R;const O=c.latRad[w]*180/Math.PI,Q=Math.max(0,Math.min(17,Math.floor((O+90)/10)));b[Q]+=R,W>=.5?(s+=R,S[Q]+=R,c.latRad[w]>=0&&(i+=R),r+=c.cellGeom[I+0]*R,o+=c.cellGeom[I+1]*R,h+=c.cellGeom[I+2]*R):a+=R}const C=new Float32Array(18);for(let w=0;w<18;w++)C[w]=b[w]>0?S[w]/b[w]:0;const y=s>0?Math.hypot(r/s,o/s,h/s):0,p=s>0?Math.max(0,Math.min(1,1-y)):0,v=s>0?i/s:.5,l=new Uint8Array(n),u=new Int32Array(n),x=.0045*e;let M=0,k=0;for(let w=0;w<n;w++){if(l[w]||t.landFrac[w]<.5)continue;let I=0,H=0;u[H++]=w,l[w]=1;let W=0;for(;I<H;){const L=u[I++];W+=c.areaM2[L];const E=L*4;for(let A=0;A<4;A++){const R=c.neighborIdx[E+A];!l[R]&&t.landFrac[R]>=.5&&(l[R]=1,u[H++]=R)}}W>=x?M++:k++}return{visualElevM:Float32Array.from(t.visualElevM),nwpElevM:Float32Array.from(t.elevM),landFrac:Float32Array.from(t.landFrac),actualOceanFraction:e>0?a/e:1,maxNwpElevM:d,maxVisualElevM:Number.isFinite(m)?m:0,continentCountActual:M,islandCountActual:k,landmassCount:M+k,landSpreadScore:p,northLandFraction:v,latLandBins:C}}function da(c){if(c.byteLength<$e||c[0]!==87||c[1]!==83||c[2]!==67||c[3]!==75)return null;const t=new DataView(c.buffer,c.byteOffset,c.byteLength);if(t.getUint32(4,!0)!==Rs)return null;const e=t.getInt32(8,!0),a=t.getInt32(12,!0),s=t.getInt32(16,!0);if(s!==_||e<=0||a!==6*e*e)return null;const i=t.getInt32(20,!0),r=t.getUint32(24,!0),o=t.getUint32(28,!0),h=t.getInt32(32,!0),d=t.getInt32(36,!0),m=t.getInt32(40,!0),S=t.getUint32(44,!0),b=t.getFloat64(48,!0),C=t.getFloat64(56,!0),y=t.getFloat64(64,!0),p=t.getFloat64(72,!0),v={...ds(o),seed:o,radiusM:t.getFloat64(80,!0),dayLengthSec:t.getFloat64(88,!0),yearDays:t.getFloat64(96,!0),axialTiltDeg:t.getFloat64(104,!0),solarConstant:t.getFloat64(112,!0),oceanMixedLayerM:t.getFloat64(120,!0),oceanFraction:t.getFloat64(128,!0),maxMountainM:t.getFloat64(136,!0),numPlates:d,continentCount:m,continentSpread:t.getFloat64(144,!0),coastRoughness:t.getFloat64(152,!0),islandDensity:t.getFloat64(160,!0),islandArcStrength:t.getFloat64(168,!0),islandScale:t.getFloat64(176,!0),initialDayOfYear:t.getFloat64(184,!0),diurnalCycle:(r&4)!==0,autoScaleOceanDepth:(r&8)!==0};return{gridN:e,numCells:a,numLevels:s,physicsInterval:i,enablePhysics:(r&1)!==0,enableHyperdiff:(r&2)!==0,dtDyn:b,nu4:C,simTimeSec:y,prevPsTimeSec:p,stepCount:h,crc32:S,params:v}}function Cs(c){const t=c.numCells,n=t*(5+8*_+6+16),e=n*4,a=new Uint8Array($e+e),s=new DataView(a.buffer);a[0]=87,a[1]=83,a[2]=67,a[3]=75,s.setUint32(4,Rs,!0),s.setInt32(8,c.gridN,!0),s.setInt32(12,t,!0),s.setInt32(16,_,!0),s.setInt32(20,c.physicsInterval,!0);const i=(c.enablePhysics?1:0)|(c.enableHyperdiff?2:0)|(c.params.diurnalCycle?4:0)|(c.params.autoScaleOceanDepth?8:0);s.setUint32(24,i>>>0,!0),s.setUint32(28,c.params.seed>>>0,!0),s.setInt32(32,c.stepCount,!0),s.setInt32(36,c.params.numPlates,!0),s.setInt32(40,c.params.continentCount,!0),s.setFloat64(48,c.dtDyn,!0),s.setFloat64(56,c.nu4,!0),s.setFloat64(64,c.simTimeSec,!0),s.setFloat64(72,c.prevPsTimeSec,!0),s.setFloat64(80,c.params.radiusM,!0),s.setFloat64(88,c.params.dayLengthSec,!0),s.setFloat64(96,c.params.yearDays,!0),s.setFloat64(104,c.params.axialTiltDeg,!0),s.setFloat64(112,c.params.solarConstant,!0),s.setFloat64(120,c.params.oceanMixedLayerM,!0),s.setFloat64(128,c.params.oceanFraction,!0),s.setFloat64(136,c.params.maxMountainM,!0),s.setFloat64(144,c.params.continentSpread,!0),s.setFloat64(152,c.params.coastRoughness,!0),s.setFloat64(160,c.params.islandDensity,!0),s.setFloat64(168,c.params.islandArcStrength,!0),s.setFloat64(176,c.params.islandScale,!0),s.setFloat64(184,c.params.initialDayOfYear,!0);const r=new Float32Array(a.buffer,$e,n);let o=0;const h=C=>{r.set(C.subarray(0,t),o),o+=t};h(c.elevM),h(c.landFrac),h(c.albedoBase),h(c.roughnessZ0),h(c.visualElevM);const d=c.state3d;for(let C=0;C<At;C++)for(let y=0;y<_;y++){for(let p=0;p<t;p++)r[o+p]=d[(p*_+y)*At+C];o+=t}const m=c.surf2d;for(let C=0;C<mt;C++){for(let y=0;y<t;y++)r[o+y]=m[y*mt+C];o+=t}h(c.oceanMixDepth),h(c.prevPs);const S=c.diag2d;for(let C=0;C<Zt;C++){for(let y=0;y<t;y++)r[o+y]=S[y*Zt+C];o+=t}const b=Qn(a,$e,e);return s.setUint32(44,b,!0),a}function Ps(c){const t=da(c);if(!t)throw new Error('Invalid "WSCK" v1 checkpoint header (bad magic, version, or grid dimensions).');const n=t.numCells,e=n*(5+8*_+6+16),a=e*4;if(c.byteLength<$e+a)throw new Error(`Truncated checkpoint payload: expected ${$e+a} bytes, got ${c.byteLength}.`);const s=Qn(c,$e,a);if(s!==t.crc32)throw new Error(`Checkpoint CRC32 checksum mismatch (expected 0x${t.crc32.toString(16)}, got 0x${s.toString(16)}).`);let i;if((c.byteOffset+$e)%4===0)i=new Float32Array(c.buffer,c.byteOffset+$e,e);else{const u=new Uint8Array(a);u.set(c.subarray($e,$e+a)),i=new Float32Array(u.buffer)}let r=0;const o=()=>{const u=Float32Array.from(i.subarray(r,r+n));return r+=n,u},h=o(),d=o(),m=o(),S=o(),b=o(),C=new Float32Array(n*_*At);for(let u=0;u<At;u++)for(let x=0;x<_;x++){for(let M=0;M<n;M++)C[(M*_+x)*At+u]=i[r+M];r+=n}const y=new Float32Array(n*mt);for(let u=0;u<mt;u++){for(let x=0;x<n;x++)y[x*mt+u]=i[r+x];r+=n}const p=o(),v=o(),l=new Float32Array(n*Zt);for(let u=0;u<Zt;u++){for(let x=0;x<n;x++)l[x*Zt+u]=i[r+x];r+=n}return{...t,elevM:h,landFrac:d,albedoBase:m,roughnessZ0:S,visualElevM:b,state3d:C,surf2d:y,oceanMixDepth:p,prevPs:v,diag2d:l}}function as(c){return c===48||c===64||c===96}function ua(c,t,n,e){if(c.byteLength<_n)throw new Error("Owner global slab buffer too small.");if(c[0]!==87||c[1]!==83||c[2]!==79||c[3]!==83)throw new Error('Invalid "WSOS" owner global slab magic.');const a=new DataView(c.buffer,c.byteOffset,c.byteLength);if(a.getUint32(4,!0)!==ca)throw new Error('Unsupported "WSOS" owner global slab version.');const s=a.getInt32(8,!0),i=a.getInt32(12,!0),r=a.getFloat64(16,!0),o=a.getUint32(24,!0),h=a.getInt32(28,!0);if(s!==t.N||i!==t.numCells)throw new Error(`Owner slab grid mismatch: slab is C${s} (${i}), client grid is C${t.N} (${t.numCells}).`);const d=i*16;if(c.byteLength<_n+d)throw new Error('Truncated "WSOS" owner global slab payload.');if(Qn(c,_n,d)!==o)throw new Error("Owner global slab CRC32 mismatch.");const S=c.subarray(_n,_n+d),b=new Uint8Array(16),C=new DataView(b.buffer),y=t.cellGeom;n.fill(0),e.fill(0);for(let p=0;p<i;p++){for(let tt=0;tt<16;tt++)b[tt]=b[tt]+S[tt*i+p]&255;const v=C.getInt16(0,!0)*.01,l=C.getInt16(2,!0)*.01,u=(800+C.getUint16(4,!0)*.05)*100,x=C.getUint16(6,!0)*.02,M=C.getInt16(8,!0)*.01+273.15,k=C.getInt16(10,!0)*.01+273.15,w=b[12]*.1,I=b[13]/255,H=b[14]/255,W=b[15]*25,L=p*Vt,E=v*y[L+4]+l*y[L+8],A=v*y[L+5]+l*y[L+9],R=v*y[L+6]+l*y[L+10],O=y[L+12],Q=u*Math.exp(-9.80665*Math.max(0,O)/(287.058*Math.max(200,M))),V=p*mt;n[V+0]=Q,n[V+1]=k,n[V+2]=.075,n[V+3]=x/86400;const K=p*Zt;e[K+0]=E,e[K+1]=A,e[K+2]=R,e[K+3]=u,e[K+4]=W,e[K+5]=0,e[K+6]=H,e[K+7]=x,e[K+8]=I,e[K+9]=0,e[K+10]=Math.hypot(v,l),e[K+11]=0,e[K+12]=M,e[K+13]=0,e[K+14]=w,e[K+15]=0}return{gridN:s,numCells:i,simTimeSec:r,stepCount:h}}const ha=`// WindSim Global NWP Dynamical Core (WGSL Compute)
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
`,pa=`// WindSim Global NWP Column Physics (WGSL Compute) — 12-Level Hybrid Sigma-P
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
`,ks=64,He=256,Pn=16;async function Bs(c,t,n){const e=c.createShaderModule({code:t,label:n}),s=(await e.getCompilationInfo()).messages.filter(i=>i.type==="error");if(s.length>0){const i=s.map(r=>`${n}:${r.lineNum}:${r.linePos} ${r.message}`).join(`
`);throw new Error(`WGSL compilation error in ${n}:
${i}`)}return e}class Tn{constructor(t,n,e,a,s,i){f(this,"device");f(this,"grid");f(this,"params");f(this,"dtDyn");f(this,"physicsInterval");f(this,"enablePhysics");f(this,"enableHyperdiff");f(this,"nu4");f(this,"simTimeSec",0);f(this,"stepCount",0);f(this,"prevBaroSec",0);f(this,"cellGeomBuffer");f(this,"edgeGeomBuffer");f(this,"statePoolBuffer");f(this,"surfPoolBuffer");f(this,"gradBuffer");f(this,"diag2dBuffer");f(this,"readSurfBuffer");f(this,"readSurfSlot3Buffer");f(this,"readDiagBuffer");f(this,"readState0Buffer");f(this,"dynStageUniforms");f(this,"physUniformRing");f(this,"pHydro");f(this,"pGrad");f(this,"pFlux");f(this,"pHdPrep");f(this,"pHdLap");f(this,"pHdApply");f(this,"pDiagOnly");f(this,"pOceanDiff");f(this,"pColPhys");f(this,"pBaroSnap");f(this,"dynBindGroups");f(this,"physBindGroup");f(this,"wgCols");f(this,"wgFluxCols");f(this,"wg3D");f(this,"stateSlotBytes");f(this,"surfSlotBytes");f(this,"diagBytes");f(this,"readbackQueue",Promise.resolve());f(this,"destroyed",!1);this.device=t,this.grid=n,this.params={...e},this.dtDyn=a.dtDyn??Ds(n.N,e.radiusM),this.physicsInterval=Math.max(1,a.physicsInterval??3),this.enablePhysics=a.enablePhysics??!0,this.enableHyperdiff=a.enableHyperdiff??!0;const r=a.hyperdiffTauSec??36e3,o=Math.pow(n.meanDxM,4),h=.18*Math.pow(n.minDxM,4)/(64*this.dtDyn);this.nu4=Math.min(h,o/(64*r));const d=n.numCells,m=d*_;this.wgCols=Math.ceil(d/64),this.wgFluxCols=Math.ceil(d/8),this.wg3D=Math.ceil(m/64),this.stateSlotBytes=m*At*4,this.surfSlotBytes=d*mt*4,this.diagBytes=d*Zt*4,this.cellGeomBuffer=t.createBuffer({label:"nwp-cellGeom",size:n.cellGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),t.queue.writeBuffer(this.cellGeomBuffer,0,n.cellGeom.buffer,n.cellGeom.byteOffset,n.cellGeom.byteLength),this.edgeGeomBuffer=t.createBuffer({label:"nwp-edgeGeom",size:n.edgeGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),t.queue.writeBuffer(this.edgeGeomBuffer,0,n.edgeGeom.buffer,n.edgeGeom.byteOffset,n.edgeGeom.byteLength),this.statePoolBuffer=t.createBuffer({label:"nwp-statePool",size:this.stateSlotBytes*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.surfPoolBuffer=t.createBuffer({label:"nwp-surfPool",size:this.surfSlotBytes*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.gradBuffer=t.createBuffer({label:"nwp-grad3d",size:m*Bn*4,usage:GPUBufferUsage.STORAGE}),this.diag2dBuffer=t.createBuffer({label:"nwp-diag2d",size:this.diagBytes,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.readSurfBuffer=t.createBuffer({label:"nwp-readSurf",size:this.surfSlotBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.readSurfSlot3Buffer=t.createBuffer({label:"nwp-readSurfSlot3",size:this.surfSlotBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.readDiagBuffer=t.createBuffer({label:"nwp-readDiag",size:this.diagBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.readState0Buffer=t.createBuffer({label:"nwp-readState0",size:this.stateSlotBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.dynStageUniforms=[0,1,2].map(p=>t.createBuffer({label:`nwp-dynU-stage${p}`,size:ks,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})),this.physUniformRing=t.createBuffer({label:"nwp-physU-ring",size:Pn*He,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});const S=t.createBindGroupLayout({label:"nwp-dyn-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),b=t.createPipelineLayout({bindGroupLayouts:[S]}),C=t.createBindGroupLayout({label:"nwp-phys-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform",hasDynamicOffset:!0}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),y=t.createPipelineLayout({bindGroupLayouts:[C]});this.pHydro=t.createComputePipeline({label:"nwp-hydro",layout:b,compute:{module:s,entryPoint:"computeHydrostatic"}}),this.pGrad=t.createComputePipeline({label:"nwp-grad",layout:b,compute:{module:s,entryPoint:"computeGradients"}}),this.pFlux=t.createComputePipeline({label:"nwp-flux",layout:b,compute:{module:s,entryPoint:"computeFluxAndStage"}}),this.pHdPrep=t.createComputePipeline({label:"nwp-hd-prep",layout:b,compute:{module:s,entryPoint:"hyperdiffPrep"}}),this.pHdLap=t.createComputePipeline({label:"nwp-hd-lap",layout:b,compute:{module:s,entryPoint:"hyperdiffLap"}}),this.pHdApply=t.createComputePipeline({label:"nwp-hd-apply",layout:b,compute:{module:s,entryPoint:"hyperdiffApply"}}),this.pDiagOnly=t.createComputePipeline({label:"nwp-diag-only",layout:b,compute:{module:s,entryPoint:"updateDiagnostics"}}),this.pOceanDiff=t.createComputePipeline({label:"nwp-ocean-diff",layout:y,compute:{module:i,entryPoint:"computeOceanHeatDiff"}}),this.pColPhys=t.createComputePipeline({label:"nwp-col-phys",layout:y,compute:{module:i,entryPoint:"stepColumnPhysics"}}),this.pBaroSnap=t.createComputePipeline({label:"nwp-baro-snap",layout:y,compute:{module:i,entryPoint:"snapshotBarometer"}}),this.dynBindGroups=this.dynStageUniforms.map((p,v)=>t.createBindGroup({label:`nwp-dyn-bg-${v}`,layout:S,entries:[{binding:0,resource:{buffer:p}},{binding:1,resource:{buffer:this.cellGeomBuffer}},{binding:2,resource:{buffer:this.edgeGeomBuffer}},{binding:3,resource:{buffer:this.statePoolBuffer}},{binding:4,resource:{buffer:this.surfPoolBuffer}},{binding:5,resource:{buffer:this.gradBuffer}},{binding:6,resource:{buffer:this.diag2dBuffer}}]})),this.physBindGroup=t.createBindGroup({label:"nwp-phys-bg",layout:C,entries:[{binding:0,resource:{buffer:this.physUniformRing,offset:0,size:64}},{binding:1,resource:{buffer:this.cellGeomBuffer}},{binding:2,resource:{buffer:this.edgeGeomBuffer}},{binding:3,resource:{buffer:this.statePoolBuffer}},{binding:4,resource:{buffer:this.surfPoolBuffer}},{binding:5,resource:{buffer:this.diag2dBuffer}}]}),this.uploadDynamicsUniforms()}static async create(t,n,e,a={}){const[s,i]=await Promise.all([Bs(t,ha,"nwpDynamics.wgsl"),Bs(t,pa,"nwpPhysics.wgsl")]);return new Tn(t,n,e,a,s,i)}uploadGeometry(){this.device.queue.writeBuffer(this.cellGeomBuffer,0,this.grid.cellGeom.buffer,this.grid.cellGeom.byteOffset,this.grid.cellGeom.byteLength)}get prevPsTimeSec(){return this.prevBaroSec}set prevPsTimeSec(t){this.prevBaroSec=t}uploadFromCpu(t){this.simTimeSec=t.simTimeSec,this.stepCount=t.stepCount,this.prevBaroSec=t.prevPsTimeSec,this.params={...t.params},this.uploadDynamicsUniforms(),this.device.queue.writeBuffer(this.statePoolBuffer,0,t.state3d.buffer,t.state3d.byteOffset,t.state3d.byteLength),this.device.queue.writeBuffer(this.surfPoolBuffer,0,t.surf2d.buffer,t.surf2d.byteOffset,t.surf2d.byteLength);const n=new Float32Array(this.grid.numCells*mt);for(let e=0;e<this.grid.numCells;e++){const a=t.prevPs[e];n[e*mt+1]=a>0?a:t.surf2d[e*mt+0],n[e*mt+2]=t.oceanMixDepth[e]}this.device.queue.writeBuffer(this.surfPoolBuffer,this.surfSlotBytes*3,n.buffer,n.byteOffset,n.byteLength),this.device.queue.writeBuffer(this.diag2dBuffer,0,t.diag2d.buffer,t.diag2d.byteOffset,t.diag2d.byteLength)}updateParams(t){this.params={...t},this.uploadDynamicsUniforms()}uploadDynamicsUniforms(){const t=Ke(this.simTimeSec,this.params),n=2*Math.PI/this.params.dayLengthSec,e=[[0,0,1,0],[0,1,2,1],[0,2,0,2]];for(let a=0;a<3;a++){const[s,i,r,o]=e[a],h=new ArrayBuffer(ks),d=new Uint32Array(h),m=new Float32Array(h);d[0]=this.grid.numCells,d[1]=s,d[2]=i,d[3]=r,d[4]=o,d[5]=0,d[6]=0,d[7]=0,m[8]=this.dtDyn,m[9]=n,m[10]=this.params.radiusM,m[11]=this.nu4,m[12]=t.sunX,m[13]=t.sunY,m[14]=t.sunZ,m[15]=this.params.solarConstant,this.device.queue.writeBuffer(this.dynStageUniforms[a],0,h)}}writePhysUniform(t,n,e,a,s){const i=Ke(e,this.params),r=this.params.oceanMixedLayerM,o=Math.max(r,42),h=75e4,d=365.25/Math.max(20,this.params.yearDays),m=Math.min(45e3*d,.15*this.grid.minDxM*this.grid.minDxM/Math.max(1,a)),S=new Uint32Array(t,n,16),b=new Float32Array(t,n,16);S[0]=this.grid.numCells,S[1]=this.params.diurnalCycle?1:0,S[2]=0,S[3]=0,b[4]=a,b[5]=this.params.solarConstant,b[6]=i.sunX,b[7]=i.sunY,b[8]=i.sunZ,b[9]=Math.sin(i.declRad),b[10]=Math.cos(i.declRad),b[11]=r,b[12]=h,b[13]=m,b[14]=s,b[15]=o}stepMany(t){if(this.destroyed||t<=0)return;let n=t;const e=Pn*this.physicsInterval;for(;n>0;){const a=Math.min(n,e);this.submitBatch(a),n-=a}}submitBatch(t){const n=this.dtDyn,e=n*this.physicsInterval,a=new ArrayBuffer(Pn*He),s=[];let i=0,r=this.simTimeSec,o=this.stepCount,h=this.prevBaroSec;for(let d=0;d<t;d++){o++,r+=n;const m=this.enablePhysics&&o%this.physicsInterval===0,S=r-h>=3600,b=(m?1:0)+(S&&!m?1:0);if(i+b>Pn){this.executePlannedBatch(s,a,i),this.submitBatch(t-d);return}let C=-1,y=-1,p=0;S&&(p=(r-h)/3600,h=r),(m||S)&&(C=i++,y=C,this.writePhysUniform(a,C*He,r,e,p)),s.push({runPhysics:m,physSlot:C,runBaro:S,baroSlot:y})}this.simTimeSec=r,this.stepCount=o,this.prevBaroSec=h,this.executePlannedBatch(s,a,i)}executePlannedBatch(t,n,e){e>0&&this.device.queue.writeBuffer(this.physUniformRing,0,n,0,e*He);const a=this.device.createCommandEncoder({label:"nwp-batch"}),s=a.beginComputePass({label:"nwp-compute-pass"});for(let i=0;i<t.length;i++){const r=t[i];for(let o=0;o<3;o++)s.setBindGroup(0,this.dynBindGroups[o]),s.setPipeline(this.pHydro),s.dispatchWorkgroups(this.wgCols),s.setPipeline(this.pGrad),s.dispatchWorkgroups(this.wg3D),s.setPipeline(this.pFlux),s.dispatchWorkgroups(this.wgFluxCols);if(this.enableHyperdiff&&(s.setBindGroup(0,this.dynBindGroups[0]),s.setPipeline(this.pHdPrep),s.dispatchWorkgroups(this.wg3D),s.setPipeline(this.pHdLap),s.dispatchWorkgroups(this.wg3D),s.setPipeline(this.pHdApply),s.dispatchWorkgroups(this.wg3D)),r.runPhysics){const o=r.physSlot*He;s.setBindGroup(0,this.physBindGroup,[o]),s.setPipeline(this.pOceanDiff),s.dispatchWorkgroups(this.wgCols),s.setPipeline(this.pColPhys),s.dispatchWorkgroups(this.wgCols)}else!this.enablePhysics&&i===t.length-1&&(s.setBindGroup(0,this.dynBindGroups[0]),s.setPipeline(this.pHydro),s.dispatchWorkgroups(this.wgCols),s.setPipeline(this.pDiagOnly),s.dispatchWorkgroups(this.wgCols));if(r.runBaro){const o=r.baroSlot*He;s.setBindGroup(0,this.physBindGroup,[o]),s.setPipeline(this.pBaroSnap),s.dispatchWorkgroups(this.wgCols)}}s.end(),this.device.queue.submit([a.finish()])}readbackSurfaceAndDiag(){const t=()=>({surf2d:new Float32Array(this.grid.numCells*mt),diag2d:new Float32Array(this.grid.numCells*Zt)}),n=this.readbackQueue.then(async()=>{if(this.destroyed)return t();const e=this.device.createCommandEncoder({label:"nwp-readback-2d"});e.copyBufferToBuffer(this.surfPoolBuffer,0,this.readSurfBuffer,0,this.surfSlotBytes),e.copyBufferToBuffer(this.diag2dBuffer,0,this.readDiagBuffer,0,this.diagBytes),this.device.queue.submit([e.finish()]);try{await Promise.all([this.readSurfBuffer.mapAsync(GPUMapMode.READ),this.readDiagBuffer.mapAsync(GPUMapMode.READ)])}catch(i){if(this.destroyed)return t();throw i}if(this.destroyed)return t();const a=new Float32Array(this.readSurfBuffer.getMappedRange().slice(0)),s=new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));return this.readSurfBuffer.unmap(),this.readDiagBuffer.unmap(),{surf2d:a,diag2d:s}});return this.readbackQueue=n.catch(()=>{}),n}readbackFullState(){const t=()=>({state3d:new Float32Array(this.grid.numCells*_*At),surf2d:new Float32Array(this.grid.numCells*mt),diag2d:new Float32Array(this.grid.numCells*Zt),oceanMixDepth:new Float32Array(this.grid.numCells),prevPs:new Float32Array(this.grid.numCells),prevPsTimeSec:this.prevBaroSec}),n=this.readbackQueue.then(async()=>{if(this.destroyed)return t();const e=this.device.createCommandEncoder({label:"nwp-readback-full"});e.copyBufferToBuffer(this.statePoolBuffer,0,this.readState0Buffer,0,this.stateSlotBytes),e.copyBufferToBuffer(this.surfPoolBuffer,0,this.readSurfBuffer,0,this.surfSlotBytes),e.copyBufferToBuffer(this.surfPoolBuffer,this.surfSlotBytes*3,this.readSurfSlot3Buffer,0,this.surfSlotBytes),e.copyBufferToBuffer(this.diag2dBuffer,0,this.readDiagBuffer,0,this.diagBytes),this.device.queue.submit([e.finish()]);try{await Promise.all([this.readState0Buffer.mapAsync(GPUMapMode.READ),this.readSurfBuffer.mapAsync(GPUMapMode.READ),this.readSurfSlot3Buffer.mapAsync(GPUMapMode.READ),this.readDiagBuffer.mapAsync(GPUMapMode.READ)])}catch(m){if(this.destroyed)return t();throw m}if(this.destroyed)return t();const a=new Float32Array(this.readState0Buffer.getMappedRange().slice(0)),s=new Float32Array(this.readSurfBuffer.getMappedRange().slice(0)),i=new Float32Array(this.readSurfSlot3Buffer.getMappedRange().slice(0)),r=new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));this.readState0Buffer.unmap(),this.readSurfBuffer.unmap(),this.readSurfSlot3Buffer.unmap(),this.readDiagBuffer.unmap();const o=this.grid.numCells,h=new Float32Array(o),d=new Float32Array(o);for(let m=0;m<o;m++)d[m]=i[m*mt+1],h[m]=i[m*mt+2];return{state3d:a,surf2d:s,diag2d:r,oceanMixDepth:h,prevPs:d,prevPsTimeSec:this.prevBaroSec}});return this.readbackQueue=n.catch(()=>{}),n}async profileSteps(t,n=6){const e=()=>({gridN:this.grid.N,numCells:this.grid.numCells,usedTimestampQuery:this.device.features.has("timestamp-query"),profiledSteps:0,singlePassBatchSteps:t,singlePassMsPerStep:0,singlePassMaxStepsPerSec:0,splitPassWallMsPerStep:0,sumKernelsMsPerStep:0,kernels:[]}),a=this.readbackQueue.then(async()=>{if(this.destroyed)return e();const s=this.device.features.has("timestamp-query"),i=Math.max(this.physicsInterval,Math.min(Pn*this.physicsInterval,t));await this.device.queue.onSubmittedWorkDone();const r=performance.now();this.stepMany(i),this.stepMany(i),await this.device.queue.onSubmittedWorkDone();const o=(performance.now()-r)/(2*i),h=o>0?1e3/o:0;if(this.destroyed)return e();const d=Math.max(this.physicsInterval,Math.min(12,n)),m=this.dtDyn,S=m*this.physicsInterval;if(!s){const H=this.enablePhysics,W=this.enableHyperdiff,L=async(tt,J,N)=>{this.enablePhysics=tt,this.enableHyperdiff=J,await this.device.queue.onSubmittedWorkDone();const z=performance.now();return this.stepMany(N),await this.device.queue.onSubmittedWorkDone(),(performance.now()-z)/N},E=await L(!1,!1,d),A=await L(!1,!0,d),R=await L(!0,!0,d);this.enablePhysics=H,this.enableHyperdiff=W;const O=Math.max(0,A-E),Q=Math.max(0,R-A),V=Math.max(1e-6,E+O+Q),K=[{name:"RK3 Dynamics (all)",calls:d*9,totalMs:E*d,msPerStep:E,msPerCall:E/9,pct:100*E/V},{name:"Hyperdiffusion (∇⁴)",calls:d*3,totalMs:O*d,msPerStep:O,msPerCall:O/3,pct:100*O/V},{name:"Column Physics + Ocn",calls:Math.max(1,Math.floor(d/this.physicsInterval))*2,totalMs:Q*d,msPerStep:Q,msPerCall:Q*this.physicsInterval,pct:100*Q/V}].sort((tt,J)=>J.msPerStep-tt.msPerStep);return{gridN:this.grid.N,numCells:this.grid.numCells,usedTimestampQuery:!1,profiledSteps:d,singlePassBatchSteps:i,singlePassMsPerStep:o,singlePassMaxStepsPerSec:h,splitPassWallMsPerStep:R,sumKernelsMsPerStep:V,kernels:K}}const b=new ArrayBuffer(Pn*He),C=[];let y=0,p=this.simTimeSec,v=this.stepCount,l=this.prevBaroSec;for(let H=0;H<d;H++){v++,p+=m;const W=this.enablePhysics&&v%this.physicsInterval===0,L=p-l>=3600;let E=-1,A=-1,R=0;L&&(R=(p-l)/3600,l=p),(W||L)&&(E=y++,A=E,this.writePhysUniform(b,E*He,p,S,R)),C.push({runPhysics:W,physSlot:E,runBaro:L,baroSlot:A})}this.simTimeSec=p,this.stepCount=v,this.prevBaroSec=l,y>0&&this.device.queue.writeBuffer(this.physUniformRing,0,b,0,y*He);let u=0;for(const H of C)u+=9,this.enableHyperdiff&&(u+=3),H.runPhysics&&(u+=2),H.runBaro&&(u+=1);const x=u*2,M=this.device.createQuerySet({label:"nwp-profile-ts",type:"timestamp",count:x}),k=this.device.createBuffer({label:"nwp-profile-ts-resolve",size:x*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),w=this.device.createBuffer({label:"nwp-profile-ts-read",size:x*8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),I=[];try{await this.device.queue.onSubmittedWorkDone();const H=performance.now(),W=this.device.createCommandEncoder({label:"nwp-profile-batch"});let L=0;const E=(J,N,z,ut,dt)=>{const G=W.beginComputePass({label:`prof-${J}`,timestampWrites:{querySet:M,beginningOfPassWriteIndex:L,endOfPassWriteIndex:L+1}});L+=2,I.push(J),dt?G.setBindGroup(0,N,dt):G.setBindGroup(0,N),G.setPipeline(z),G.dispatchWorkgroups(ut),G.end()};for(let J=0;J<C.length;J++){const N=C[J];for(let z=0;z<3;z++){const ut=this.dynBindGroups[z];E("computeHydrostatic",ut,this.pHydro,this.wgCols),E("computeGradients",ut,this.pGrad,this.wg3D),E("computeFluxAndStage",ut,this.pFlux,this.wgFluxCols)}if(this.enableHyperdiff){const z=this.dynBindGroups[0];E("hyperdiffPrep",z,this.pHdPrep,this.wg3D),E("hyperdiffLap",z,this.pHdLap,this.wg3D),E("hyperdiffApply",z,this.pHdApply,this.wg3D)}if(N.runPhysics){const z=[N.physSlot*He];E("computeOceanHeatDiff",this.physBindGroup,this.pOceanDiff,this.wgCols,z),E("stepColumnPhysics",this.physBindGroup,this.pColPhys,this.wgCols,z)}if(N.runBaro){const z=[N.baroSlot*He];E("snapshotBarometer",this.physBindGroup,this.pBaroSnap,this.wgCols,z)}}W.resolveQuerySet(M,0,x,k,0),W.copyBufferToBuffer(k,0,w,0,x*8),this.device.queue.submit([W.finish()]),await this.device.queue.onSubmittedWorkDone();const A=(performance.now()-H)/d;if(this.destroyed)return e();await w.mapAsync(GPUMapMode.READ);const R=new BigUint64Array(w.getMappedRange().slice(0));w.unmap();const O=new Map;let Q=0;for(let J=0;J<I.length;J++){const N=R[J*2],z=R[J*2+1],ut=z>=N?Number(z-N):0;Q+=ut;const dt=O.get(I[J])??{calls:0,ns:0};dt.calls+=1,dt.ns+=ut,O.set(I[J],dt)}const V=Q/1e6,K=V/d,tt=Array.from(O.entries()).map(([J,N])=>{const z=N.ns/1e6;return{name:J,calls:N.calls,totalMs:z,msPerStep:z/d,msPerCall:z/Math.max(1,N.calls),pct:V>0?100*z/V:0}}).sort((J,N)=>N.msPerStep-J.msPerStep);return{gridN:this.grid.N,numCells:this.grid.numCells,usedTimestampQuery:!0,profiledSteps:d,singlePassBatchSteps:i,singlePassMsPerStep:o,singlePassMaxStepsPerSec:h,splitPassWallMsPerStep:A,sumKernelsMsPerStep:K,kernels:tt}}finally{M.destroy(),k.destroy(),w.destroy()}});return this.readbackQueue=a.catch(()=>{}),a}destroy(){this.destroyed=!0,this.cellGeomBuffer.destroy(),this.edgeGeomBuffer.destroy(),this.statePoolBuffer.destroy(),this.surfPoolBuffer.destroy(),this.gradBuffer.destroy(),this.diag2dBuffer.destroy(),this.readSurfBuffer.destroy(),this.readSurfSlot3Buffer.destroy(),this.readDiagBuffer.destroy(),this.readState0Buffer.destroy(),this.physUniformRing.destroy();for(const t of this.dynStageUniforms)t.destroy()}}class ge{constructor(t){f(this,"perm",new Uint8Array(512));const n=Fs(t^2654435769),e=new Uint8Array(256);for(let a=0;a<256;a++)e[a]=a;for(let a=255;a>0;a--){const s=Math.floor(n()*(a+1)),i=e[a];e[a]=e[s],e[s]=i}for(let a=0;a<512;a++)this.perm[a]=e[a&255]}static fade(t){return t*t*t*(t*(t*6-15)+10)}static grad(t,n,e,a){const s=t&15,i=s<8?n:e,r=s<4?e:s===12||s===14?n:a;return((s&1)===0?i:-i)+((s&2)===0?r:-r)}sample(t,n,e){const a=Math.floor(t),s=Math.floor(n),i=Math.floor(e),r=a&255,o=s&255,h=i&255,d=t-a,m=n-s,S=e-i,b=ge.fade(d),C=ge.fade(m),y=ge.fade(S),p=this.perm,v=p[r]+o,l=p[v]+h,u=p[v+1]+h,x=p[r+1]+o,M=p[x]+h,k=p[x+1]+h,w=ge.grad(p[l],d,m,S),I=ge.grad(p[M],d-1,m,S),H=ge.grad(p[u],d,m-1,S),W=ge.grad(p[k],d-1,m-1,S),L=ge.grad(p[l+1],d,m,S-1),E=ge.grad(p[M+1],d-1,m,S-1),A=ge.grad(p[u+1],d,m-1,S-1),R=ge.grad(p[k+1],d-1,m-1,S-1),O=w+b*(I-w),Q=H+b*(W-H),V=L+b*(E-L),K=A+b*(R-A),tt=O+C*(Q-O),J=V+C*(K-V);return tt+y*(J-tt)}fbm(t,n,e,a,s=2.05,i=.5){let r=0,o=.5,h=1;for(let d=0;d<a;d++)r+=o*this.sample(t*h,n*h,e*h),h*=s,o*=i;return r}ridged(t,n,e,a){let s=0,i=.5,r=1;for(let o=0;o<a;o++){const h=1-Math.abs(this.sample(t*r,n*r,e*r));s+=i*h*h,r*=2.1,i*=.5}return s}}function ae(c,t,n){return c<t?t:c>n?n:c}function kn(c,t,n){if(c===t)return n<c?0:1;const e=ae((n-c)/(t-c),0,1);return e*e*(3-2*e)}function fa(c){const t=c(),n=c()*Math.PI*2,e=c()*Math.PI*2,a=Math.sqrt(Math.max(0,1-t)),s=Math.sqrt(Math.max(0,t)),i=a*Math.sin(n),r=a*Math.cos(n),o=s*Math.sin(e),h=s*Math.cos(e),d=i*i,m=r*r,S=o*o,b=i*r,C=i*o,y=r*o,p=h*i,v=h*r,l=h*o;return new Float64Array([1-2*(m+S),2*(b-l),2*(C+v),2*(b+l),1-2*(d+S),2*(y-p),2*(C-v),2*(y+p),1-2*(d+m)])}function _s(c,t,n,e=0){const a=fa(n),s=Math.PI*(3-Math.sqrt(5)),i=Math.sqrt(4*Math.PI/Math.max(1,c)),r=[];for(let o=0;o<c;o++){const h=1-2*(o+.5)/c,d=Math.sqrt(Math.max(0,1-h*h)),m=o*s,S=d*Math.cos(m),b=d*Math.sin(m),C=h;let y=a[0]*S+a[1]*b+a[2]*C,p=a[3]*S+a[4]*b+a[5]*C,v=a[6]*S+a[7]*b+a[8]*C;if(t>0){let l=n()*2-1,u=n()*2-1,x=n()*2-1;const M=l*y+u*p+x*v;l-=M*y,u-=M*p,x-=M*v;const k=Math.hypot(l,u,x)||1,w=t*i*Math.sqrt(n());y+=l/k*w,p+=u/k*w,v+=x/k*w;const I=1/(Math.hypot(y,p,v)||1);y*=I,p*=I,v*=I}r.push({x:y,y:p,z:v})}for(let o=0;o<e;o++){const h=new Float64Array(c),d=new Float64Array(c),m=new Float64Array(c);for(let b=0;b<c;b++){const C=r[b];for(let y=b+1;y<c;y++){const p=r[y],v=C.x-p.x,l=C.y-p.y,u=C.z-p.z,x=v*v+l*l+u*u+.08,M=1/(x*Math.sqrt(x));h[b]+=v*M,d[b]+=l*M,m[b]+=u*M,h[y]-=v*M,d[y]-=l*M,m[y]-=u*M}}const S=.045*i;for(let b=0;b<c;b++){const C=r[b],y=h[b]*C.x+d[b]*C.y+m[b]*C.z,p=h[b]-y*C.x,v=d[b]-y*C.y,l=m[b]-y*C.z,u=Math.hypot(p,v,l);if(u>1e-6){const x=Math.min(S,u*.012),M=C.x+p/u*x,k=C.y+v/u*x,w=C.z+l/u*x,I=1/(Math.hypot(M,k,w)||1);C.x=M*I,C.y=k*I,C.z=w*I}}}return r}function ma(c,t,n,e){const a=c.length,s=16,i=[];for(let h=0;h<s;h++){const d=[],m=new Uint8Array(a),S=Math.floor(e()*a);d.push(S),m[S]=1;let b=c[S].x,C=c[S].y,y=c[S].z;for(let x=1;x<t;x++){const M=[],k=[];let w=-1/0;for(let E=0;E<a;E++){if(m[E])continue;const A=c[E];let R=-2;for(let J=0;J<d.length;J++){const N=c[d[J]],z=A.x*N.x+A.y*N.y+A.z*N.z;z>R&&(R=z)}const O=Math.sqrt(Math.max(0,2-2*ae(R,-1,1))),Q=d.length+1,V=Math.hypot((b+A.x)/Q,(C+A.y)/Q,(y+A.z)/Q),K=Math.abs((y+A.z)/Q);let tt;if(n>=.5){const J=(n-.5)*2,N=O-.65*V-.2*K;tt=(1.6+8.4*J)*N}else tt=(.6+7.4*((.5-n)*2))*-O;M.push(E),k.push(tt),tt>w&&(w=tt)}let I=0;const H=new Float64Array(M.length);for(let E=0;E<M.length;E++){const A=Math.exp(k[E]-w);H[E]=A,I+=A}let W=M[M.length-1],L=e()*I;for(let E=0;E<M.length;E++)if(L-=H[E],L<=0){W=M[E];break}d.push(W),m[W]=1,b+=c[W].x,C+=c[W].y,y+=c[W].z}let p=2;for(let x=0;x<d.length;x++){const M=c[d[x]];for(let k=x+1;k<d.length;k++){const w=c[d[k]],I=ae(M.x*w.x+M.y*w.y+M.z*w.z,-1,1),H=Math.sqrt(Math.max(0,2-2*I));H<p&&(p=H)}}const v=Math.hypot(b,C,y)/Math.max(1,d.length),l=Math.abs(y)/Math.max(1,d.length),u=.75*p-1.2*v-.35*l;i.push({chosen:d,metric:u})}i.sort((h,d)=>h.metric-d.metric);const r=ae(Math.round(n*(i.length-1)),0,i.length-1),o=new Array(a).fill(!1);for(const h of i[r].chosen)o[h]=!0;return o}function zs(c,t,n,e){let a=0,s=1,i=-2,r=-2;for(let o=0;o<e.length;o++){const h=e[o],d=c*h.x+t*h.y+n*h.z;d>i?(r=i,s=a,i=d,a=o):d>r&&(r=d,s=o)}return{bestIdx:a,secondIdx:s,bestDot:i,secondDot:r}}function va(c,t,n,e,a,s,i,r){if(a<=.005||e<=.02||e>=.999)return[];const h=_s(180,.38,r,1),d=[];for(const v of h){const l=v.x+n*t.fbm(v.x*2.3+4.1,v.y*2.3-1.7,v.z*2.3+.9,3),u=v.y+n*t.fbm(v.x*2.3-3.2,v.y*2.3+5.4,v.z*2.3-2.1,3),x=v.z+n*t.fbm(v.x*2.3+1.5,v.y*2.3+2.8,v.z*2.3+6.3,3),M=1/(Math.hypot(l,u,x)||1),k=l*M,w=u*M,I=x*M,{bestIdx:H,secondIdx:W,bestDot:L,secondDot:E}=zs(k,w,I,c),A=c[H],R=c[W],O=Math.max(0,L-E);!A.isContinental&&!(R.isContinental&&O<.055)&&d.push({x:v.x,y:v.y,z:v.z,plate:A})}if(d.length===0)return[];const m=Math.min(d.length,Math.max(1,Math.round(a*(10+36*Math.min(1,e/.82))))),S=[],b=new Uint8Array(d.length),C=Math.floor(r()*d.length);S.push(d[C]),b[C]=1;for(let v=1;v<m;v++){let l=-1,u=-1/0;for(let x=0;x<d.length;x++){if(b[x])continue;const M=d[x];let k=-2;for(let H=0;H<S.length;H++){const W=S[H],L=M.x*W.x+M.y*W.y+M.z*W.z;L>k&&(k=L)}const I=Math.sqrt(Math.max(0,2-2*ae(k,-1,1)))+r()*.16;I>u&&(u=I,l=x)}if(l<0)break;b[l]=1,S.push(d[l])}const y=[],p=ae(s,.55,1.85);for(const v of S){const l=r(),u=l<.3?1:l<.62?2:l<.86?3:4;let x=v.plate.velX,M=v.plate.velY,k=v.plate.velZ;const w=x*v.x+M*v.y+k*v.z;x-=w*v.x,M-=w*v.y,k-=w*v.z;let I=Math.hypot(x,M,k);I<1e-4&&(x=-v.y,M=v.x,k=0,I=Math.hypot(x,M,k)||1),x/=I,M/=I,k/=I;const H=v.y*k-v.z*M,W=v.z*x-v.x*k,L=v.x*M-v.y*x,E=(r()-.5)*.85,A=Math.cos(E),R=Math.sin(E);let O=x*A+H*R,Q=M*A+W*R,V=k*A+L*R;const K=(r()-.5)*.45;let tt=v.x,J=v.y,N=v.z;const z=[];let ut=0;for(let at=0;at<u;at++){const wt=(.026+r()*.03)*p*(1-.13*at),Mt=Math.max(wt,i);Mt>ut&&(ut=Mt);const Pt=r()*Math.PI,yt=J*V-N*Q,Bt=N*O-tt*V,Ot=tt*Q-J*O,Kt=Math.hypot(yt,Bt,Ot)||1,Lt=yt/Kt,_t=Bt/Kt,Ht=Ot/Kt,It=Math.cos(Pt),Ft=Math.sin(Pt);let Gt=O*It+Lt*Ft,Dt=Q*It+_t*Ft,Yt=V*It+Ht*Ft;const Ut=1/(Math.hypot(Gt,Dt,Yt)||1);Gt*=Ut,Dt*=Ut,Yt*=Ut;const Nt=1.08+r()*.68,kt=Mt*Math.sqrt(Nt),ne=Mt/Math.sqrt(Nt),pt=(.76+r()*.44)*(1-.09*at);z.push({x:tt,y:J,z:N,tx:Gt,ty:Dt,tz:Yt,invMajor2:1/(kt*kt),invMinor2:1/(ne*ne),amp:pt});const $=(Mt*1.65+.02*p)*(.85+.35*r()),it=tt*Math.cos($)+O*Math.sin($),Z=J*Math.cos($)+Q*Math.sin($),q=N*Math.cos($)+V*Math.sin($),F=1/(Math.hypot(it,Z,q)||1);tt=it*F,J=Z*F,N=q*F;const vt=O*tt+Q*J+V*N;O-=vt*tt,Q-=vt*J,V-=vt*N;const gt=Math.hypot(O,Q,V)||1;O/=gt,Q/=gt,V/=gt;const xt=J*V-N*Q,Tt=N*O-tt*V,Et=tt*Q-J*O;O+=K*xt,Q+=K*Tt,V+=K*Et;const B=Math.hypot(O,Q,V)||1;O/=B,Q/=B,V/=B}let dt=0,G=0,U=0;for(const at of z)dt+=at.x,G+=at.y,U+=at.z;const lt=1/(Math.hypot(dt,G,U)||1);dt*=lt,G*=lt,U*=lt;let Ct=0;for(const at of z){const wt=Math.acos(ae(dt*at.x+G*at.y+U*at.z,-1,1));wt>Ct&&(Ct=wt)}const bt=Math.min(Math.PI,Ct+ut*2.8+.08);y.push({cx:dt,cy:G,cz:U,minCos:Math.cos(bt),domes:z})}return y}function rs(c,t){const{numCells:n,cellGeom:e,neighborIdx:a,areaM2:s,latRad:i}=c,r=Fs(t.seed),o=new ge(t.seed+17),h=new ge(t.seed+101),d=new ge(t.seed+313),m=new ge(t.seed+719),S=ae(t.oceanFraction,0,1),b=ae(Math.round(t.numPlates??12),6,20),C=ae(t.continentSpread??.78,0,1),y=ae(t.coastRoughness??.6,0,1),p=ae(t.islandDensity??.6,0,1),v=ae(t.islandArcStrength??.55,0,1),l=ae(t.islandScale??1,.55,1.85),u=ae(Math.round(t.continentCount??5),1,Math.max(1,b-1)),x=_s(b,.42,r,5),M=ma(x,u,C,r),k=.3+.26*y,w=[];for(let $=0;$<b;$++){const it=x[$];let Z=r()*2-1,q=r()*2-1,F=r()*2-1;const vt=Z*it.x+q*it.y+F*it.z;Z-=vt*it.x,q-=vt*it.y,F-=vt*it.z;const gt=Math.hypot(Z,q,F)||1;Z/=gt,q/=gt,F/=gt;const xt=M[$];let Tt;if(xt){const Et=k*o.fbm(it.x*2.4+1.2,it.y*2.4-.8,it.z*2.4+2.1,5),B=.22-.16*C;Tt=ae(.36+(r()-.5)*B-.65*C*Et,.18,.58)}else Tt=-.46+(r()-.5)*.14;w.push({x:it.x,y:it.y,z:it.z,isContinental:xt,baseHeight:Tt,velX:Z,velY:q,velZ:F})}const I=.16+.22*y,H=c.N<32?.95*(c.meanDxM/c.radiusM):0,W=va(w,h,I,S,p,l,H,r),L=new Float32Array(n),E=new Float32Array(n),A=new Float32Array(n),R=.12+.16*y,O=.036*(.5+y),Q=5.4/Math.max(.65,l);for(let $=0;$<n;$++){const it=$*Vt,Z=e[it+0],q=e[it+1],F=e[it+2],vt=h.fbm(Z*2.3+4.1,q*2.3-1.7,F*2.3+.9,3),gt=h.fbm(Z*2.3-3.2,q*2.3+5.4,F*2.3-2.1,3),xt=h.fbm(Z*2.3+1.5,q*2.3+2.8,F*2.3+6.3,3),Tt=Z+I*vt,Et=q+I*gt,B=F+I*xt,D=1/(Math.hypot(Tt,Et,B)||1),T=Tt*D,P=Et*D,X=B*D,{bestIdx:ot,secondIdx:st,bestDot:rt,secondDot:ht}=zs(T,P,X,w),j=w[ot],et=w[st],Y=Math.max(0,rt-ht),St=Math.exp(-Y*14),Rt=et.x-j.x,jt=et.y-j.y,Jt=et.z-j.z,Xt=Math.hypot(Rt,jt,Jt)||1,de=j.velX-et.velX,te=j.velY-et.velY,ue=j.velZ-et.velZ,me=(de*Rt+te*jt+ue*Jt)/Xt,ke=.5*Math.exp(-Y*10);let fe=j.baseHeight*(1-ke)+et.baseHeight*ke;const le=kn(.22,.85,C);if(j.isContinental&&et.isContinental&&le>.001){const Se=ae(.72+1.05*o.fbm(Z*3-2.2,q*3+1.4,F*3-.7,3),.22,1.4),Be=Math.max(0,me-.25)*(1-.55*C),we=Math.max(0,le*.52*Se-Be*.45)*Math.exp(-Y*5.2);fe-=we}const Ye=j.isContinental?(.07+.09*C)*(1-Math.exp(-Y*7)):0,Ae=k*o.fbm(Z*2.4+1.2,q*2.4-.8,F*2.4+2.1,5),tn=R*o.fbm(Z*5.2-4.3,q*5.2+3.1,F*5.2-1.9,3),Ge=d.ridged(Z*4.2+2,q*4.2-3.5,F*4.2+1.1,4),Ue=j.isContinental&&et.isContinental,be=j.isContinental&&!et.isContinental?Math.exp(-Math.pow((Y-.055)/.075,2)):St,Ee=Ue?Math.max(.28,1-.55*le):1,xe=j.isContinental||et.isContinental?Ee*Math.max(0,me+.22)*be*(.4+.55*Ge):0;L[$]=fe+Ye+Ae+tn+.34*xe;let on=0;if(v>.005&&!j.isContinental&&!et.isContinental&&me>-.05){const Se=Math.exp(-Y*18);if(Se>.002){const Be=m.ridged(Z*6.8+3.1,q*6.8-2.4,F*6.8+5.2,2),we=kn(.24,.72,Be),Me=Math.min(1.25,Math.max(0,me+.14)*1.15);on=v*Me*Se*we*1.22}}let Qe=0;if(W.length>0){let Se=Z,Be=q,we=F,Me=!1;for(let ln=0;ln<W.length;ln++){const qe=W[ln];if(Z*qe.cx+q*qe.cy+F*qe.cz<qe.minCos)continue;if(!Me){const Oe=Z+O*m.fbm(Z*5.8+2.7,q*5.8-5.1,F*5.8+1.3,2),ce=q+O*m.fbm(Z*5.8-4.1,q*5.8+3.8,F*5.8-2.9,2),Fe=F+O*m.fbm(Z*5.8+1.9,q*5.8+2.2,F*5.8+4.7,2),Ce=1/(Math.hypot(Oe,ce,Fe)||1);Se=Oe*Ce,Be=ce*Ce,we=Fe*Ce,Me=!0}const gn=.86+.36*m.fbm(Z*8.6-1.3,q*8.6+2.9,F*8.6-4.1,2),Le=qe.domes;for(let Oe=0;Oe<Le.length;Oe++){const ce=Le[Oe],Fe=Se-ce.x,Ce=Be-ce.y,Ne=we-ce.z,nn=Fe*Fe+Ce*Ce+Ne*Ne,bn=Fe*ce.tx+Ce*ce.ty+Ne*ce.tz,xn=bn*bn,En=Math.max(0,nn-xn),De=xn*ce.invMajor2+En*ce.invMinor2;if(De<4.8){const sn=ce.amp*gn*Math.exp(-De*1.45);sn>Qe&&(Qe=sn)}}}}let en=0;if(p>.005&&!j.isContinental){const Se=et.isContinental?kn(.02,.14,Y):1;if(Se>.02){const Be=m.ridged(Z*Q-1.7,q*Q+4.2,F*Q-3.3,2);if(Be>.56){const we=(Be-.56)/.44;en=Se*p*Math.pow(we,1.65)*1.08}}}const mn=Math.max(Qe,on,en),vn=Qe+on+en-mn-Math.min(Qe,on,en);E[$]=Math.min(1.45,mn+.22*vn);const An=Math.pow(Math.max(0,(Ge-.28)/.72),1.25);A[$]=.58*xe+.55*An+.28*Math.max(0,E[$]-.3)}const V=new Float32Array(n),K=new Float32Array(n),tt=S>=.999||S<=.001?0:kn(.999,.985,S)*kn(.005,.1,S),J=Math.min(1,.72*p+.45*v);if(tt>.001&&J>.005){const $=Float32Array.from(L).sort(),it=Math.min(.42*(1-S),J*S*.055),Z=Math.min(.996,S+it),q=ae(Math.floor(Z*n),0,n-1),F=$[q];for(let vt=0;vt<n;vt++){const gt=L[vt],xt=E[vt]*tt;if(xt>5e-4){const Tt=Math.max(0,F-gt),Et=Math.pow(Math.min(1,xt/.42),1.35),B=Math.max(0,xt-.42)*.42,D=Tt*Et+B;V[vt]=gt+D,K[vt]=ae(D/Math.max(.14,Tt+.1),0,1)*kn(.28,.48,xt)}else V[vt]=gt}}else V.set(L);const N=Float32Array.from(V).sort();let z;if(S>=.999)z=N[n-1]+.25;else if(S<=.001)z=N[0]-.1;else{const $=ae(Math.floor(S*n),0,n-1);z=N[$]}const ut=Math.max(.15,N[n-1]-z),dt=Math.max(.15,z-N[0]),G=new Float32Array(n),U=new Float32Array(n),lt=new Float32Array(n);let Ct=0,bt=0;for(let $=0;$<n;$++){const it=V[$]-z;if(it<=0){Ct++;const Z=Math.min(1,-it/dt),q=S>=.999?900:0;G[$]=-(q+(4500-q)*Math.pow(Z,.85)),U[$]=0,lt[$]=0}else{const Z=Math.min(1.2,it/ut),q=t.maxMountainM*Math.min(1,.34*Math.pow(Z,1.25)+.74*Math.pow(Z,.78)*Math.min(1,A[$]*1.35)),F=Math.min(t.maxMountainM*.55,1750),vt=Math.min(1,it/Math.max(.1,ut*.65)),gt=F*Math.pow(vt,1.05),xt=K[$],Tt=q*(1-xt)+gt*xt,Et=Math.min(t.maxMountainM,Math.max(15,Tt));G[$]=Et,Et>bt&&(bt=Et),U[$]=1,lt[$]=Et}}const at=new Float32Array(lt),wt=new Float32Array(n),Mt=c.N>=48?2:1;for(let $=0;$<Mt;$++){for(let it=0;it<n;it++){let Z=2*at[it];for(let F=0;F<4;F++)Z+=at[a[it*4+F]];const q=Z/6;wt[it]=U[it]>.5?q:q*.25}at.set(wt)}let Pt=0;for(let $=0;$<n;$++){const it=$*Vt,Z=U[$],q=at[$];q>Pt&&(Pt=q);const F=Math.abs(i[$]);let vt,gt;if(Z<.5)vt=.07,gt=5e-4;else{const xt=Math.exp(-Math.pow((F-.42)/.26,2)),Tt=Math.max(0,Math.min(1,(q-2e3)/1800));vt=.17+.13*xt+.22*Tt,gt=.15+.85*Math.min(1,q/2e3)}e[it+12]=q,e[it+13]=Z,e[it+14]=vt,e[it+15]=gt}let yt=0,Bt=0,Ot=0,Kt=0,Lt=0,_t=0;const Ht=18,It=new Float64Array(Ht),Ft=new Float64Array(Ht);for(let $=0;$<n;$++){const it=s[$];yt+=it;const Z=ae(Math.floor((i[$]*180/Math.PI+90)/10),0,Ht-1);if(Ft[Z]+=it,U[$]>=.5){Bt+=it,It[Z]+=it,i[$]>=0&&(Ot+=it);const q=$*Vt;Kt+=e[q+0]*it,Lt+=e[q+1]*it,_t+=e[q+2]*it}}const Gt=new Float32Array(Ht);for(let $=0;$<Ht;$++)Gt[$]=Ft[$]>0?It[$]/Ft[$]:0;let Dt=0,Yt=0;const Ut=new Uint8Array(n),Nt=new Int32Array(n),kt=yt*.0045;for(let $=0;$<n;$++){if(U[$]<.5||Ut[$])continue;let it=0,Z=0;Nt[Z++]=$,Ut[$]=1;let q=0;for(;it<Z;){const F=Nt[it++];q+=s[F];const vt=F*4;for(let gt=0;gt<4;gt++){const xt=a[vt+gt];!Ut[xt]&&U[xt]>=.5&&(Ut[xt]=1,Nt[Z++]=xt)}}q>=kt?Dt++:Yt++}const ne=Bt>0?ae(1-Math.hypot(Kt,Lt,_t)/Bt,0,1):1,pt=Bt>0?Ot/Bt:.5;return{visualElevM:G,nwpElevM:at,landFrac:U,actualOceanFraction:Ct/n,maxNwpElevM:Pt,maxVisualElevM:bt,continentCountActual:Dt,islandCountActual:Yt,landmassCount:Dt+Yt,landSpreadScore:ne,northLandFraction:pt,latLandBins:Gt}}const yn=32;function ga(c){if(c.byteLength<yn)throw new Error("WSGO geography packet too small.");if(c[0]!==87||c[1]!==83||c[2]!==71||c[3]!==79)throw new Error('Invalid "WSGO" geography magic.');const t=new DataView(c.buffer,c.byteOffset,c.byteLength);if(t.getUint32(4,!0)!==1)throw new Error('Unsupported "WSGO" geography version.');const n=t.getInt32(8,!0),e=t.getInt32(12,!0),a=t.getUint32(16,!0),i=t.getUint32(20,!0)*4294967296+a,r=t.getUint32(24,!0),o=t.getUint32(28,!0),h=e*5*4;if(e<=0||c.byteLength<yn+h)throw new Error('Truncated "WSGO" geography payload.');if(Qn(c,yn,h)!==o)throw new Error("WSGO geography CRC32 checksum mismatch.");let m;if((c.byteOffset+yn)%4===0)m=new Float32Array(c.buffer,c.byteOffset+yn,e*5);else{const S=new Uint8Array(h);S.set(c.subarray(yn,yn+h)),m=new Float32Array(S.buffer)}return{gridN:n,numCells:e,worldVersion:i,seed:r,geo:{elevM:Float32Array.from(m.subarray(0,e)),landFrac:Float32Array.from(m.subarray(e,e*2)),albedoBase:Float32Array.from(m.subarray(e*2,e*3)),roughnessZ0:Float32Array.from(m.subarray(e*3,e*4)),visualElevM:Float32Array.from(m.subarray(e*4,e*5))}}}class $n{constructor(t,n=""){f(this,"baseUrl");f(this,"token");this.baseUrl=t.trim().replace(/\/+$/,""),this.token=n.trim()}authHeaders(t){const n={...t??{}};return this.token&&(n.Authorization=`Bearer ${this.token}`),n}async checkedFetch(t,n){const e=await fetch(`${this.baseUrl}${t}`,{...n,headers:this.authHeaders(n==null?void 0:n.headers)});if(!e.ok){let a=`${e.status} ${e.statusText}`;try{const s=await e.text();s&&(a+=`: ${s.slice(0,180)}`)}catch{}throw new Error(a)}return e}async fetchStatus(){const t=performance.now();return{status:await(await this.checkedFetch("/api/status")).json(),latencyMs:performance.now()-t}}async fetchGeography(){const t=await this.checkedFetch("/api/geography"),n=new Uint8Array(await t.arrayBuffer());return ga(n)}async fetchOwnerSlab(t,n,e){const a=performance.now(),s=await this.checkedFetch("/api/slab"),i=parseInt(s.headers.get("X-World-Version")??"0",10)||0,r=new Uint8Array(await s.arrayBuffer());return{...ua(r,t,n,e),worldVersion:i,bytes:r.byteLength,latencyMs:performance.now()-a}}async downloadCheckpoint(){const t=await this.checkedFetch("/api/checkpoint"),n=t.headers.get("Content-Disposition")??"",e=/filename="([^"]+)"/.exec(n),a=e?e[1]:"windsim_server.wsck";return{bytes:new Uint8Array(await t.arrayBuffer()),filename:a}}async uploadCheckpoint(t){const n=new ArrayBuffer(t.byteLength);return new Uint8Array(n).set(t),await(await this.checkedFetch("/api/checkpoint",{method:"POST",headers:{"Content-Type":"application/octet-stream"},body:n})).json()}async sendControl(t){return await(await this.checkedFetch("/api/control",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(t)})).json()}}class ya{constructor(t,n){f(this,"mod");f(this,"targetName");f(this,"isMultiThreaded");f(this,"numThreads");this.mod=t,this.targetName=t.UTF8ToString(t._ws_nwp_get_target_name()),this.isMultiThreaded=t._ws_nwp_is_multithreaded()!==0,this.isMultiThreaded&&n>1&&t._ws_nwp_set_num_threads(n),this.numThreads=t._ws_nwp_get_num_threads()}get readyWorkers(){return this.mod._ws_nwp_get_ready_workers()}get label(){const t=this.targetName.toUpperCase()==="WASM"?"SIMD128":this.targetName;return this.isMultiThreaded?`WASM ${t} (${this.numThreads}T)`:`WASM ${t} (1T)`}get shortLabel(){return this.isMultiThreaded?`WASM ${this.numThreads}T`:"WASM 1T"}createEngine(){return new Ma(this)}}let Kn=null;function ba(){return typeof globalThis.SharedArrayBuffer>"u"?!1:typeof window<"u"?!!window.crossOriginIsolated:!0}function xa(){if(typeof window>"u"||window.crossOriginIsolated||!("serviceWorker"in navigator)||!window.isSecureContext)return;const c=new URL("./coi-serviceworker.js",window.location.href);navigator.serviceWorker.register(c).then(t=>{t.active&&!navigator.serviceWorker.controller?sessionStorage.getItem("windsim_coi_reloaded")||(sessionStorage.setItem("windsim_coi_reloaded","1"),window.location.reload()):t.installing&&t.installing.addEventListener("statechange",function(){this.state==="activated"&&!sessionStorage.getItem("windsim_coi_reloaded")&&(sessionStorage.setItem("windsim_coi_reloaded","1"),window.location.reload())})}).catch(()=>{})}async function Sa(c={}){const t=!c.forceSingleThread&&!c.forceMultiThread&&c.threads===void 0&&c.wasmBaseUrl===void 0;if(t&&Kn)return Kn;const e=(async()=>{const a=typeof window<"u"&&typeof document<"u";a&&!c.forceSingleThread&&xa();const s=c.forceSingleThread?!1:c.forceMultiThread?!0:a?ba():!1,i=a?Math.max(1,Math.min(4,navigator.hardwareConcurrency||4)):4,r=s?Math.max(1,Math.min(4,c.threads??i)):1,o=async h=>{const d=h?"windsim_weather_mt.mjs":"windsim_weather_st.mjs";let m;if(c.wasmBaseUrl)m=`${c.wasmBaseUrl}${d}`;else if(a)m=`${new URL("./",window.location.href).href}wasm/${d}`;else{const C="../../public/wasm/"+d;m=new URL(C,import.meta.url).href}const b=await(await import(m)).default();return new ya(b,h?r:1)};if(s)try{return await o(!0)}catch(h){return console.warn("[WindSim Weather WASM] MT pthreads load failed; falling back to 1T SIMD128:",h),await o(!1)}return await o(!1)})();return t&&(Kn=e.catch(a=>{throw Kn=null,a})),e}class wa{constructor(t){f(this,"ptr",0);f(this,"capBytes",0);this.mod=t}ensure(t){const n=Math.max(16,t);return n>this.capBytes&&(this.ptr!==0&&this.mod._ws_nwp_free(this.ptr),this.capBytes=Math.max(n,this.capBytes*2),this.ptr=this.mod._ws_nwp_alloc(this.capBytes)),this.ptr}free(){this.ptr!==0&&(this.mod._ws_nwp_free(this.ptr),this.ptr=0,this.capBytes=0)}}class Ma{constructor(t){f(this,"runtime");f(this,"mod");f(this,"handle");f(this,"destroyed",!1);f(this,"gridN",0);f(this,"numCells",0);f(this,"dtDyn",110);f(this,"physicsInterval",3);f(this,"surf2dOut",new Float32Array(0));f(this,"diag2dOut",new Float32Array(0));f(this,"state3dOut",new Float32Array(0));f(this,"cellGeomOut",new Float32Array(0));f(this,"visualElevOut",new Float32Array(0));f(this,"uploadScratch");this.runtime=t,this.mod=t.mod,this.handle=this.mod._ws_nwp_create(),this.uploadScratch=new wa(this.mod)}assertAlive(){if(this.destroyed||this.handle===0)throw new Error("WasmWeatherEngine has been destroyed")}destroy(){this.destroyed||(this.destroyed=!0,this.uploadScratch.free(),this.handle!==0&&(this.mod._ws_nwp_destroy(this.handle),this.handle=0))}writeParamsToWasm(t){const n=this.mod._ws_nwp_get_params_buf(this.handle),e=new Float64Array(this.mod.wasmMemory.buffer,n,24);e[0]=t.seed,e[1]=t.radiusM,e[2]=t.dayLengthSec,e[3]=t.yearDays,e[4]=t.axialTiltDeg,e[5]=t.solarConstant,e[6]=t.oceanMixedLayerM,e[7]=t.autoScaleOceanDepth?1:0,e[8]=t.oceanFraction,e[9]=t.maxMountainM,e[10]=t.numPlates,e[11]=t.continentCount,e[12]=t.continentSpread,e[13]=t.coastRoughness,e[14]=t.islandDensity,e[15]=t.islandArcStrength,e[16]=t.islandScale,e[17]=t.diurnalCycle?1:0,e[18]=t.initialDayOfYear}buildGrid(t,n,e={}){this.assertAlive(),this.writeParamsToWasm(n);const a=e.dtDyn??0,s=Math.max(1,e.physicsInterval??3),i=e.enablePhysics??!0?1:0,r=e.enableHyperdiff??!0?1:0,o=this.mod._ws_nwp_build_grid(this.handle,t,a,s,i,r);if(o<=0)throw new Error(`WASM weather buildGrid failed for C${t}`);this.gridN=t,this.numCells=o,this.dtDyn=this.mod._ws_nwp_get_dt_dyn(this.handle),this.physicsInterval=s,this.surf2dOut.length!==o*mt&&(this.surf2dOut=new Float32Array(o*mt),this.diag2dOut=new Float32Array(o*Zt),this.visualElevOut=new Float32Array(o))}updateParams(t){this.assertAlive(),this.writeParamsToWasm(t),this.mod._ws_nwp_update_params(this.handle)}generatePlanetSurface(t){this.assertAlive(),t&&this.writeParamsToWasm(t),this.mod._ws_nwp_generate_planet(this.handle);const n=this.mod._ws_nwp_get_geo_buf(this.handle),e=new Float64Array(this.mod.wasmMemory.buffer,n,32),a=new Float32Array(18);for(let i=0;i<18;i++)a[i]=e[7+i];const s=this.mod._ws_nwp_get_visual_elev_ptr(this.handle);return this.visualElevOut.set(new Float32Array(this.mod.wasmMemory.buffer,s,this.numCells)),{actualOceanFraction:e[0],maxVisualElevM:e[1],continentCountActual:Math.round(e[2]),islandCountActual:Math.round(e[3]),landmassCount:Math.round(e[4]),landSpreadScore:e[5],northLandFraction:e[6],latLandBins:a}}importSurfaceFromGrid(t,n){this.assertAlive();const e=this.numCells,a=e*5,s=this.uploadScratch.ensure(a*4),i=new Float32Array(this.mod.wasmMemory.buffer,s,a);for(let r=0;r<e;r++){const o=r*Vt;i[0*e+r]=t.cellGeom[o+12],i[1*e+r]=t.cellGeom[o+13],i[2*e+r]=t.cellGeom[o+14],i[3*e+r]=t.cellGeom[o+15],i[4*e+r]=n?n.visualElevM[r]:t.cellGeom[o+12]}this.mod._ws_nwp_import_surface(this.handle,s,s+e*4,s+2*e*4,s+3*e*4,s+4*e*4),n&&this.visualElevOut.set(n.visualElevM)}initRealisticClimate(){this.assertAlive(),this.mod._ws_nwp_init_realistic_climate(this.handle)}initIsothermalRest(t=288){this.assertAlive(),this.mod._ws_nwp_init_isothermal_rest(this.handle,t)}initWilliamson2(t=30){this.assertAlive(),this.mod._ws_nwp_init_williamson2(this.handle,t)}uploadFromCpu(t,n){this.assertAlive(),this.importSurfaceFromGrid(t.grid,n);const e=this.numCells,a=e*_*At,s=e*mt,i=e,r=e*Zt,o=a+s+i+r,h=this.uploadScratch.ensure(o*4),d=new Float32Array(this.mod.wasmMemory.buffer,h,o);let m=0;d.set(t.state3d,m);const S=h+m*4;m+=a,d.set(t.surf2d,m);const b=h+m*4;m+=s,d.set(t.oceanMixDepth,m);const C=h+m*4;m+=i,d.set(t.diag2d,m);const y=h+m*4;this.mod._ws_nwp_import_state_aos(this.handle,S,b,C,y,t.simTimeSec,t.stepCount)}uploadStateAoS(t,n,e,a,s,i){this.assertAlive();const r=this.numCells,o=t.length,h=n.length,d=e?e.length:0,m=a.length,S=o+h+d+m,b=this.uploadScratch.ensure(S*4),C=new Float32Array(this.mod.wasmMemory.buffer,b,S);let y=0;C.set(t,y);const p=b+y*4;y+=o,C.set(n,y);const v=b+y*4;y+=h;let l=0;e&&d===r&&(C.set(e,y),l=b+y*4,y+=d),C.set(a,y);const u=b+y*4;this.mod._ws_nwp_import_state_aos(this.handle,p,v,l,u,s,i)}stepMany(t){return this.assertAlive(),this.mod._ws_nwp_step_many(this.handle,t)!==0}get simTimeSec(){return this.destroyed?0:this.mod._ws_nwp_get_sim_time(this.handle)}get stepCount(){return this.destroyed?0:this.mod._ws_nwp_get_step_count(this.handle)}get nu4(){return this.destroyed?0:this.mod._ws_nwp_get_nu4(this.handle)}packRender2D(){this.assertAlive(),this.mod._ws_nwp_pack_render_2d(this.handle);const t=this.mod._ws_nwp_get_surf2d_ptr(this.handle),n=this.mod._ws_nwp_get_diag2d_ptr(this.handle);return this.surf2dOut.set(new Float32Array(this.mod.wasmMemory.buffer,t,this.numCells*mt)),this.diag2dOut.set(new Float32Array(this.mod.wasmMemory.buffer,n,this.numCells*Zt)),{surf2d:this.surf2dOut,diag2d:this.diag2dOut}}packRender3D(){this.assertAlive(),this.mod._ws_nwp_pack_render_3d(this.handle);const t=this.numCells*_*At;this.state3dOut.length!==t&&(this.state3dOut=new Float32Array(t));const n=this.mod._ws_nwp_get_state3d_ptr(this.handle);return this.state3dOut.set(new Float32Array(this.mod.wasmMemory.buffer,n,t)),this.state3dOut}packCellGeom(){this.assertAlive(),this.mod._ws_nwp_pack_cell_geom(this.handle);const t=this.numCells*Vt;this.cellGeomOut.length!==t&&(this.cellGeomOut=new Float32Array(t));const n=this.mod._ws_nwp_get_cell_geom_ptr(this.handle);return this.cellGeomOut.set(new Float32Array(this.mod.wasmMemory.buffer,n,t)),this.cellGeomOut}getElevArray(){this.assertAlive();const t=new Float32Array(this.numCells),n=this.mod._ws_nwp_get_elev_ptr(this.handle);return t.set(new Float32Array(this.mod.wasmMemory.buffer,n,this.numCells)),t}getLandFracArray(){this.assertAlive();const t=new Float32Array(this.numCells),n=this.mod._ws_nwp_get_land_frac_ptr(this.handle);return t.set(new Float32Array(this.mod.wasmMemory.buffer,n,this.numCells)),t}getOceanMixArray(){this.assertAlive();const t=new Float32Array(this.numCells),n=this.mod._ws_nwp_get_ocean_mix_ptr(this.handle);return t.set(new Float32Array(this.mod.wasmMemory.buffer,n,this.numCells)),t}computeSummary(){this.assertAlive(),this.mod._ws_nwp_compute_summary(this.handle);const t=this.mod._ws_nwp_get_summary_buf(this.handle),n=new Float64Array(this.mod.wasmMemory.buffer,t,24);return{simTimeSec:n[0],dayOfYear:n[1],hourOfDay:n[2],declDeg:n[3],totalMassKg:n[4],minMslpHpa:n[5],maxMslpHpa:n[6],maxWind10Kt:n[7],tropicsMinMslpHpa:n[8],tropicsMaxMslpHpa:n[9],tropicsMaxWind10Kt:n[10],highLatMinMslpHpa:n[11],highLatMaxMslpHpa:n[12],highLatMaxWind10Kt:n[13],meanTemp2mC:n[14],maxCape:n[15],itczLatDeg:n[16],meanTradeU10Ms:n[17],meanMidLatU10Ms:n[18],hasNonFinite:n[19]!==0}}serializeCheckpoint(){this.assertAlive();const t=this.mod._ws_nwp_serialize_checkpoint(this.handle);if(t===0)return new Uint8Array(0);const n=this.mod._ws_nwp_get_io_buf_ptr(this.handle),e=new Uint8Array(t);return e.set(new Uint8Array(this.mod.wasmMemory.buffer,n,t)),e}deserializeCheckpoint(t){if(this.assertAlive(),t.byteLength===0)return!1;const n=this.uploadScratch.ensure(t.byteLength);new Uint8Array(this.mod.wasmMemory.buffer,n,t.byteLength).set(t);const e=this.mod._ws_nwp_deserialize_checkpoint(this.handle,n,t.byteLength)!==0;return e&&(this.dtDyn=this.mod._ws_nwp_get_dt_dyn(this.handle)),e}extractLocalStencil(t,n,e=1){this.assertAlive();const a=this.mod._ws_nwp_extract_local_stencil(this.handle,t,n,e);if(a===0)return new Uint8Array(0);const s=this.mod._ws_nwp_get_io_buf_ptr(this.handle),i=new Uint8Array(a);return i.set(new Uint8Array(this.mod.wasmMemory.buffer,s,a)),i}exportOwnerGlobalSlab(){this.assertAlive();const t=this.mod._ws_nwp_export_owner_slab(this.handle);if(t===0)return new Uint8Array(0);const n=this.mod._ws_nwp_get_io_buf_ptr(this.handle),e=new Uint8Array(t);return e.set(new Uint8Array(this.mod.wasmMemory.buffer,n,t)),e}sampleWeather(t,n,e=!0){this.assertAlive(),this.mod._ws_nwp_sample_weather(this.handle,t,n,e?1:0);const a=this.mod._ws_nwp_get_sample_buf(this.handle),s=new Float32Array(this.mod.wasmMemory.buffer,a,24);return{u10EastMs:s[0],v10NorthMs:s[1],windSpeed10Ms:s[2],windFromRad:s[3],gustBoostMs:s[4],mslpPa:s[5],pTendPaHr:s[6],t2mK:s[7],tSfcK:s[8],precipMmDay:s[9],cloudFrac:s[10],cape:s[11],cin:s[12],stormIdx:s[13],omega700:s[14],deepShearMs:s[15],landFrac:s[16],elevM:s[17],seaWaveHsM:s[18],seaWaveTpS:s[19],seaWaveDirRad:s[20]}}}const Ts=[{id:0,label:"Composite",legend:"Terrain + Clouds + Precipitation (0.4→45+ mm/d: Blue→Green→Yellow→Red) + Isobars"},{id:1,label:"Wind",legend:"Wind Speed & Streamlines at selected vertical layer"},{id:2,label:"MSLP Isobars",legend:"Red: Low Pressure · Slate: 1013 hPa · Silver/White: Cold High Pressure · 4 hPa lines",colorbar:{gradient:"linear-gradient(90deg, #ff4d33 0%, #cc2b29 25%, #7a2e30 47.2%, #2b3340 62.5%, #8094a6 75%, #c4d6e3 87.5%, #f0f7ff 100%)",ticks:["≤968","986","1004","1022","1040+ hPa"]}},{id:3,label:"CAPE & Storms",legend:"CAPE (1000 J/kg lines) · Cyan ring: ≥35% Active Storm · Bright cyan: ≥65% Severe Core",colorbar:{gradient:"linear-gradient(90deg, #141b2c 0%, #212461 5%, #702175 15%, #c7333b 30%, #f5751a 50%, #ffc72e 75%, #fff5c7 100%)",ticks:["0","1000","2000","3000","4000+ J/kg"]}},{id:4,label:"Surface Temp",legend:"-25°C (Indigo) → 0°C (Ice) → 15°C (Green) → 40°C (Red)"}],Ca=[{hrsPerSec:1,label:"1 hr/s"},{hrsPerSec:6,label:"6 hr/s"},{hrsPerSec:24,label:"1 d/s"},{hrsPerSec:72,label:"3 d/s"},{hrsPerSec:180,label:"Max"}],As=[{n:48,shortLbl:"C48",fullLbl:"C48 (~190km)"},{n:64,shortLbl:"C64",fullLbl:"C64 (~144km)"},{n:96,shortLbl:"C96",fullLbl:"C96 (~96km)"}];function Pa(c){return c<=.18?"Pangaea":c<=.42?"Clustered":c<=.65?"Moderate":c<=.86?"Balanced":"Uniform"}class ka{constructor(t,n,e,a,s,i){f(this,"root");f(this,"params");f(this,"renderOpts");f(this,"resolution");f(this,"speedHrsPerSec");f(this,"mode","builder");f(this,"setupTab","new");f(this,"stagedCheckpointBytes",null);f(this,"stagedCheckpointInfo",null);f(this,"activeBackend","gpu");f(this,"activeBackendLabel","GPU (WGSL)");f(this,"activePresetId","ocean95");f(this,"lastPreviewSummary",null);f(this,"topSeedChipEl");f(this,"topModePillEl");f(this,"topSwitchBtn");f(this,"hintBarEl");f(this,"builderViewEl");f(this,"simViewEl");f(this,"presetButtons",new Map);f(this,"presetHintEl");f(this,"seedInput");f(this,"oceanSlider");f(this,"oceanValEl");f(this,"platesSlider");f(this,"platesValEl");f(this,"continentsSlider");f(this,"continentsValEl");f(this,"spreadSlider");f(this,"spreadValEl");f(this,"roughSlider");f(this,"roughValEl");f(this,"mountainSlider");f(this,"mountainValEl");f(this,"islandDensitySlider");f(this,"islandDensityValEl");f(this,"islandArcSlider");f(this,"islandArcValEl");f(this,"islandScaleSlider");f(this,"islandScaleValEl");f(this,"builderResLblEl");f(this,"builderResButtons",[]);f(this,"builderGeoGridEl");f(this,"latLandCanvas");f(this,"builderTiltSlider");f(this,"builderTiltValEl");f(this,"builderYearSlider");f(this,"builderYearValEl");f(this,"builderDepthSlider");f(this,"builderDepthValEl");f(this,"builderAutoDepthCheck");f(this,"builderDiurnalCheck");f(this,"builderGridCheck");f(this,"builderProbeEl");f(this,"clockBannerEl");f(this,"pauseBtn");f(this,"speedButtons",[]);f(this,"jumpStatusEl");f(this,"simPlanetBadgeEl");f(this,"simBackendLblEl");f(this,"simBackendButtons",[]);f(this,"simResLblEl");f(this,"simResButtons",[]);f(this,"simTiltSlider");f(this,"simTiltValEl");f(this,"simYearSlider");f(this,"simYearValEl");f(this,"simDepthSlider");f(this,"simDepthValEl");f(this,"simAutoDepthCheck");f(this,"simDiurnalCheck");f(this,"parityOutEl");f(this,"profileBtn");f(this,"ckptFileInput");f(this,"ckptStatusEl");f(this,"exportCkptBtn");f(this,"importCkptBtn");f(this,"setupTabBtns",[]);f(this,"setupLeftNewEl");f(this,"setupLeftCkptEl");f(this,"setupLeftServerEl");f(this,"setupRightGeoEl");f(this,"setupRightClimateEl");f(this,"setupRightCkptEl");f(this,"setupRightServerEl");f(this,"setupRightProbeEl");f(this,"ckptDropzoneEl");f(this,"setupCkptFileInput");f(this,"setupCkptBackendBtns",[]);f(this,"setupResumeCkptBtn");f(this,"setupCkptStatusEl");f(this,"setupCkptSummaryEl");f(this,"setupServerUrlInput");f(this,"setupServerTokenInput");f(this,"setupProbeServerBtn");f(this,"setupConnectServerBtn");f(this,"setupServerStatusEl");f(this,"setupServerPreviewEl");f(this,"serverUrlInput");f(this,"serverTokenInput");f(this,"serverConnectBtn");f(this,"serverPushBtn");f(this,"serverPullBtn");f(this,"serverControlsRowEl");f(this,"serverPauseBtn");f(this,"serverStepBtn");f(this,"serverSpeedBtns",[]);f(this,"serverConnected",!1);f(this,"serverPaused",!1);f(this,"serverRole","admin");f(this,"vizButtons",[]);f(this,"legendEl");f(this,"windLevelBoxEl");f(this,"windLevelSlider");f(this,"windLevelValEl");f(this,"simCloudsCheck");f(this,"simIsoCheck");f(this,"simPrecipCheck");f(this,"simGridCheck");f(this,"streamDensitySlider");f(this,"streamDensityValEl");f(this,"streamLengthSlider");f(this,"streamLengthValEl");f(this,"telemetryEl");f(this,"zonalCanvas");f(this,"simProbeEl");this.cb=i,this.root=t,this.params={...n},this.resolution=e,this.renderOpts={...a},this.speedHrsPerSec=s,this.activePresetId=this.detectMatchingPreset(this.params),this.buildDom(),this.syncPlanetParams(this.params),this.setAtmosphereActive(!1)}detectMatchingPreset(t){for(const n of ns){const e=n.fields;if(Math.abs(t.oceanFraction-e.oceanFraction)<.005&&t.numPlates===e.numPlates&&t.continentCount===e.continentCount&&Math.abs(t.continentSpread-e.continentSpread)<.01&&Math.abs(t.coastRoughness-e.coastRoughness)<.01&&Math.abs(t.maxMountainM-e.maxMountainM)<10&&Math.abs(t.islandDensity-e.islandDensity)<.01&&Math.abs(t.islandArcStrength-e.islandArcStrength)<.01&&Math.abs(t.islandScale-e.islandScale)<.02)return n.id}return null}refreshPresetButtons(){this.activePresetId=this.detectMatchingPreset(this.params);let t="Custom landmass configuration";for(const n of ns){const e=this.presetButtons.get(n.id);e&&e.classList.toggle("active",n.id===this.activePresetId),n.id===this.activePresetId&&(t=n.summary)}this.presetHintEl&&(this.presetHintEl.textContent=t)}refreshResolutionButtons(){this.builderResLblEl.textContent=`C${this.resolution}`,this.simResLblEl.textContent=`C${this.resolution}`;for(const t of this.builderResButtons)t.el.classList.toggle("active",t.n===this.resolution);for(const t of this.simResButtons)t.el.classList.toggle("active",t.n===this.resolution)}syncPlanetParams(t){this.params={...t};const n=Math.max(1,Math.min(10,this.params.numPlates-1));this.params.continentCount>n&&(this.params.continentCount=n),this.seedInput.value=String(this.params.seed);const e=Math.round(this.params.oceanFraction*100);this.oceanSlider.value=String(e),this.oceanValEl.textContent=`${e}%`,this.platesSlider.value=String(this.params.numPlates),this.platesValEl.textContent=`${this.params.numPlates}`,this.continentsSlider.max=String(n),this.continentsSlider.value=String(this.params.continentCount),this.continentsValEl.textContent=`${this.params.continentCount}`;const a=Math.round(this.params.continentSpread*100);this.spreadSlider.value=String(a),this.spreadValEl.textContent=`${a}% · ${Pa(this.params.continentSpread)}`;const s=Math.round(this.params.coastRoughness*100);this.roughSlider.value=String(s),this.roughValEl.textContent=`${s}%`,this.mountainSlider.value=String(Math.round(this.params.maxMountainM)),this.mountainValEl.textContent=`${Math.round(this.params.maxMountainM).toLocaleString()} m`;const i=Math.round(this.params.islandDensity*100);this.islandDensitySlider.value=String(i),this.islandDensityValEl.textContent=`${i}%`;const r=Math.round(this.params.islandArcStrength*100);this.islandArcSlider.value=String(r),this.islandArcValEl.textContent=`${r}%`,this.islandScaleSlider.value=this.params.islandScale.toFixed(2),this.islandScaleValEl.textContent=`${this.params.islandScale.toFixed(2)}×`;const o=`${this.params.axialTiltDeg.toFixed(1)}°`;this.builderTiltSlider.value=String(this.params.axialTiltDeg),this.builderTiltValEl.textContent=o,this.simTiltSlider.value=String(this.params.axialTiltDeg),this.simTiltValEl.textContent=o;const h=`${this.params.yearDays} d`;this.builderYearSlider.value=String(this.params.yearDays),this.builderYearValEl.textContent=h,this.simYearSlider.value=String(this.params.yearDays),this.simYearValEl.textContent=h;const d=`${this.params.oceanMixedLayerM.toFixed(1)} m`;this.builderDepthSlider.value=this.params.oceanMixedLayerM.toFixed(1),this.builderDepthValEl.textContent=d,this.builderDepthSlider.disabled=this.params.autoScaleOceanDepth,this.builderAutoDepthCheck.checked=this.params.autoScaleOceanDepth,this.simDepthSlider.value=this.params.oceanMixedLayerM.toFixed(1),this.simDepthValEl.textContent=d,this.simDepthSlider.disabled=this.params.autoScaleOceanDepth,this.simAutoDepthCheck.checked=this.params.autoScaleOceanDepth,this.builderDiurnalCheck.checked=this.params.diurnalCycle,this.simDiurnalCheck.checked=this.params.diurnalCycle,this.topSeedChipEl.textContent=`Seed #${this.params.seed} · C${this.resolution}`,this.refreshPresetButtons(),this.refreshResolutionButtons(),this.updateSimPlanetBadge()}updateSimPlanetBadge(){const t=this.lastPreviewSummary;if(!t){this.simPlanetBadgeEl.textContent=`Seed #${this.params.seed} · ${Math.round(this.params.oceanFraction*100)}% Ocean`;return}const n=(t.actualOceanFraction*100).toFixed(0),e=t.landmassCount===0?"Pure Aquaplanet":`${t.continentCountActual} cont · ${t.islandCountActual} isl`;this.simPlanetBadgeEl.innerHTML=`Seed <strong>#${this.params.seed}</strong> · <strong>${n}%</strong> Ocean · ${e}`}updatePreviewSummary(t){this.lastPreviewSummary=t,this.resolution=t.gridN,this.topSeedChipEl.textContent=`Seed #${this.params.seed} · C${t.gridN}`,this.refreshResolutionButtons(),this.updateSimPlanetBadge();const n=(t.actualOceanFraction*100).toFixed(1),e=((1-t.actualOceanFraction)*100).toFixed(1),a=Math.round(t.landSpreadScore*100),s=t.landmassCount===0?"":a>=70?"good":a>=48?"":"warn",i=t.landmassCount===0?"Aquaplanet":a>=75?"Even":a>=55?"Moderate":"Clustered",r=Math.round(t.northLandFraction*100),o=100-r,h=t.landmassCount===0?"—":`${r}% N / ${o}% S`,d=t.landmassCount===0?"0 (Aquaplanet)":`${t.continentCountActual} cont · ${t.islandCountActual} isl`,m=t.maxVisualElevM>1?`${Math.round(t.maxVisualElevM).toLocaleString()} m`:"0 m";this.builderGeoGridEl.innerHTML=`
      <div class="stat"><span>Ocean / Land</span><strong>${n}% / ${e}%</strong></div>
      <div class="stat"><span>Global Spread</span><strong class="${s}">${t.landmassCount===0?"—":`${a}% · ${i}`}</strong></div>
      <div class="stat"><span>Hemispheres</span><strong>${h}</strong></div>
      <div class="stat"><span>Separate Land</span><strong>${d}</strong></div>
      <div class="stat"><span>Peak Relief</span><strong>${m}</strong></div>
      <div class="stat"><span>Grid Columns</span><strong>C${t.gridN} · ${(t.numCells/1e3).toFixed(1)}k (~${Math.round(t.meanDxKm)}km)</strong></div>
    `,this.drawLatLandChart(t.latLandBins,t.landmassCount===0)}drawLatLandChart(t,n){const e=this.latLandCanvas,a=e.getContext("2d");if(!a)return;const s=e.width,i=e.height;a.clearRect(0,0,s,i),a.fillStyle="rgba(7, 13, 28, 0.78)",a.fillRect(0,0,s,i);const r=10,o=10,h=16,d=16,m=s-r-o,S=i-h-d;a.strokeStyle="rgba(148, 163, 184, 0.22)",a.lineWidth=1,a.beginPath();for(const b of[1/6,2/6,.5,4/6,5/6]){const C=r+b*m;a.moveTo(C,h),a.lineTo(C,i-d)}if(a.moveTo(r,i-d),a.lineTo(s-o,i-d),a.stroke(),n)a.fillStyle="#64748b",a.font="10.5px Inter, system-ui, sans-serif",a.textAlign="center",a.fillText("100% Ocean (Aquaplanet)",s*.5,h+S*.55),a.textAlign="start";else{let b=.25;for(let y=0;y<t.length;y++)t[y]>b&&(b=t[y]);const C=m/t.length;for(let y=0;y<t.length;y++){const v=t[y]/b*(S-2),l=r+y*C+1.5,u=i-d-v,x=-85+y*10;a.fillStyle=Math.abs(x)<25?"rgba(52, 211, 153, 0.80)":Math.abs(x)<60?"rgba(56, 189, 248, 0.80)":"rgba(203, 213, 225, 0.72)",v>.5&&a.fillRect(l,u,Math.max(2,C-3),v)}}a.fillStyle="#cbd5e1",a.font="9.5px ui-monospace, SFMono-Regular, Menlo, monospace",a.fillText("Land % by Latitude (10° bands)",r,11),a.fillStyle="#94a3b8",a.fillText("90S",r,i-4),a.fillText("EQ",r+m*.5-6,i-4),a.fillText("90N",s-o-18,i-4)}syncFromLoadedWorld(t,n,e){this.resolution=n,this.syncPlanetParams(t),this.refreshResolutionButtons(),this.updatePreviewSummary(e)}setCheckpointStatus(t){this.ckptStatusEl&&(this.ckptStatusEl.textContent=t)}setServerConnectionInputs(t,n=""){const e=t.trim();this.setupServerUrlInput&&(this.setupServerUrlInput.value=e),this.serverUrlInput&&(this.serverUrlInput.value=e),this.setupServerTokenInput&&(this.setupServerTokenInput.value=n),this.serverTokenInput&&(this.serverTokenInput.value=n)}setSetupServerStatus(t){this.setupServerStatusEl&&(this.setupServerStatusEl.textContent=t)}selectSetupTab(t){this.setupTab=t,this.applySetupTabView(!1)}setRemoteServerState(t,n,e=!1,a,s="admin"){this.serverConnected=t,this.serverPaused=e,this.serverRole=s;const i=s==="admin";if(this.serverConnectBtn&&(this.serverConnectBtn.textContent=t?"Disconnect":"Connect",this.serverConnectBtn.classList.toggle("active",t)),this.serverControlsRowEl&&(this.serverControlsRowEl.style.display=t&&i?"flex":"none"),this.serverPushBtn&&(this.serverPushBtn.disabled=t&&!i,this.serverPushBtn.title=t&&!i?"Admin token (WINDSIM_TOKEN) required to push a .wsck checkpoint":"Capture current local simulation state (.wsck) and warm-start the remote Native AVX2 server"),this.serverPullBtn&&(this.serverPullBtn.disabled=t&&!i,this.serverPullBtn.title=t&&!i?"Admin token (WINDSIM_TOKEN) required to download full .wsck checkpoint":"Download lossless WSCK checkpoint from server into local solver"),this.serverPauseBtn&&(this.serverPauseBtn.textContent=e?"Srv Resume":"Srv Pause"),a!==void 0)for(const r of this.serverSpeedBtns)r.el.classList.toggle("active",Math.abs(r.rt-a)<.01);t?(this.topModePillEl.textContent=i?"Server Monitor":"Live Viewer (RO)",this.topModePillEl.className="mode-pill simulation"):this.mode==="simulation"&&(this.topModePillEl.textContent="Simulation",this.topModePillEl.className="mode-pill simulation"),n&&this.ckptStatusEl&&(this.ckptStatusEl.textContent=n)}applySetupTabView(t){const n=this.setupTab;for(const e of this.setupTabBtns)e.el.classList.toggle("active",e.id===n);this.setupLeftNewEl.style.display=n==="new"?"flex":"none",this.setupLeftCkptEl.style.display=n==="checkpoint"?"flex":"none",this.setupLeftServerEl.style.display=n==="server"?"flex":"none",this.setupRightGeoEl.style.display=n==="server"?"none":"block",this.setupRightClimateEl.style.display=n==="new"?"block":"none",this.setupRightCkptEl.style.display=n==="checkpoint"?"block":"none",this.setupRightServerEl.style.display=n==="server"?"block":"none",this.setupRightProbeEl.style.display=n==="server"?"none":"block",this.mode==="builder"&&this.updateSetupTopBar(),t&&n==="new"&&this.stagedCheckpointBytes!==null&&this.cb.onClearCheckpointPreview()}updateSetupTopBar(){this.topModePillEl.className="mode-pill builder",this.topSwitchBtn.className="cta-launch",this.setupTab==="new"?(this.topModePillEl.textContent="New World",this.topSwitchBtn.textContent="Launch Simulation ▶",this.topSwitchBtn.disabled=!1,this.hintBarEl.textContent="New World Setup · Left-drag: Rotate Globe · Scroll: Zoom · Click Globe: Inspect Elevation · Adjust landmasses then Launch Simulation"):this.setupTab==="checkpoint"?(this.topModePillEl.textContent="Load .wsck",this.topSwitchBtn.textContent="Resume Simulation ▶",this.topSwitchBtn.disabled=this.stagedCheckpointBytes===null,this.hintBarEl.textContent="Load Checkpoint · Drop or browse a lossless .wsck file to inspect its terrain & metadata, then Resume Simulation"):(this.topModePillEl.textContent="Connect Server",this.topSwitchBtn.textContent="Connect & Monitor ▶",this.topSwitchBtn.disabled=!1,this.hintBarEl.textContent="Native Server · Enter your windsim_weather_server URL (localhost or GCP HTTPS) to stream live Owner God-View weather")}renderCheckpointPreviewCard(t){if(!this.setupCkptSummaryEl)return;if(!t){this.setupCkptSummaryEl.innerHTML='<div class="probe-hint">Select or drop a <code>.wsck</code> checkpoint on the left to validate its CRC32 checksum, inspect parameters, and preview its exact terrain on the 3D globe.</div>',this.setupResumeCkptBtn.disabled=!0,this.mode==="builder"&&this.setupTab==="checkpoint"&&(this.topSwitchBtn.disabled=!0);return}const n=(t.byteLength/(1024*1024)).toFixed(2),e=(t.simTimeSec/86400).toFixed(2),a=(t.simTimeSec%86400/3600).toFixed(1),s=(t.oceanFraction*100).toFixed(0);this.setupCkptSummaryEl.innerHTML=`
      <div class="stat-grid">
        <div class="stat"><span>Resolution &amp; Seed</span><strong>C${t.gridN}×12 · #${t.seed}</strong></div>
        <div class="stat"><span>Integrity</span><strong class="good">CRC32 OK · ${n} MB</strong></div>
        <div class="stat"><span>Sim Clock</span><strong>Day ${e} (${a}h)</strong></div>
        <div class="stat"><span>Dynamics Steps</span><strong>${t.stepCount.toLocaleString()}</strong></div>
        <div class="stat"><span>Ocean / Tilt</span><strong>${s}% · ${t.axialTiltDeg.toFixed(1)}°</strong></div>
        <div class="stat"><span>Year / Diurnal</span><strong>${t.yearDays}d · ${t.diurnalCycle?"24h":"Mean"}</strong></div>
      </div>
    `,this.setupResumeCkptBtn.disabled=!1,this.mode==="builder"&&this.setupTab==="checkpoint"&&(this.topSwitchBtn.disabled=!1)}renderServerPreviewCard(t,n=0){if(!this.setupServerPreviewEl)return;if(!t){this.setupServerPreviewEl.innerHTML=`
        <div class="probe-hint">
          Connect directly to a running <strong>Native C++17 + Highway</strong> server (<code>windsim_weather_server</code>) without starting a local browser simulation.<br/><br/>
          • Streams compact <strong>384 KB</strong> <code>WSOS</code> Owner God-View slabs straight into the 3D WebGPU globe<br/>
          • Live remote <strong>Pause / Step / Speed</strong> controls<br/>
          • Pull a lossless <code>.wsck</code> snapshot back to local WGSL anytime
        </div>
      `;return}const e=t.server,a=t.world,s=(a.simTimeSec/86400).toFixed(2),i=e.paused?"PAUSED":e.targetSpeedRt<=0?`MAX (${e.effectiveRt.toFixed(0)}×)`:`${e.targetSpeedRt.toFixed(0)}× RT`,r=e.role==="viewer"?"Viewer (Read-Only)":"Admin (Full Control)";this.setupServerPreviewEl.innerHTML=`
      <div class="stat-grid">
        <div class="stat"><span>Server Engine</span><strong class="good">${e.target} (${e.threads}T)</strong></div>
        <div class="stat"><span>Access Role</span><strong>${r}</strong></div>
        <div class="stat"><span>World &amp; Seed</span><strong>C${a.gridN}×12 · #${a.params.seed}</strong></div>
        <div class="stat"><span>Sim Clock</span><strong>Day ${s} · #${a.stepCount}</strong></div>
        <div class="stat"><span>Pace / Step</span><strong>${i} · ${e.msPerStep.toFixed(1)}ms</strong></div>
        <div class="stat"><span>Probe / RAM</span><strong>${n.toFixed(0)} ms · ${e.persistentRamMb.toFixed(1)} MB</strong></div>
      </div>
    `}setAtmosphereActive(t,n=!1){this.mode=t?"simulation":"builder",this.builderViewEl.style.display=t?"none":"block",this.simViewEl.style.display=t?"block":"none",t?(this.topModePillEl.textContent=this.serverConnected?this.serverRole==="viewer"?"Live Viewer (RO)":"Server Monitor":"Simulation",this.topModePillEl.className="mode-pill simulation",this.topSwitchBtn.textContent="◀ World Setup",this.topSwitchBtn.className="cta-return",this.topSwitchBtn.disabled=!1,this.hintBarEl.textContent="Simulation Mode · Left-drag: Rotate Globe · Scroll: Zoom · Click Globe: Live Weather Station Probe",this.pauseBtn.textContent=n?"Resume":"Pause",this.profileBtn.disabled=!1,this.updateStreamlineSliderState(),this.updateSimPlanetBadge()):(this.updateSetupTopBar(),this.setJumpStatus(""),this.clearZonalChart())}updateStreamlineSliderState(){const t=!this.renderOpts.showStreamlines;this.streamDensitySlider.disabled=t,this.streamLengthSlider.disabled=t}updateVizModeControls(){const t=this.renderOpts.vizMode;this.windLevelBoxEl.style.display=t===1?"block":"none";const n=(e,a,s,i)=>{const r=e.closest("label");a==="enabled"?(e.disabled=!1,e.checked=s,r==null||r.classList.remove("disabled"),r&&(r.title="")):a==="unsupported"?(e.disabled=!0,e.checked=!1,r==null||r.classList.add("disabled"),r&&(r.title=i??"Not supported in this visualization mode")):(e.disabled=!0,e.checked=!0,r==null||r.classList.add("disabled"),r&&(r.title=i??"Always active in this visualization mode"))};n(this.simCloudsCheck,t===0||t===1?"enabled":"unsupported",this.renderOpts.showClouds,"Clouds overlay is only available in Composite and Wind modes"),n(this.simPrecipCheck,t===0?"enabled":"unsupported",this.renderOpts.showPrecip,"Precipitation overlay is only available in Composite mode"),n(this.simIsoCheck,t===2?"locked-on":"enabled",this.renderOpts.showIsobars,"4 hPa isobars are always shown in MSLP Isobars mode"),this.updateVizLegend()}updateVizLegend(){const t=this.renderOpts.vizMode;if(t===1){const e=Je[Math.max(0,Math.min(Je.length-1,this.renderOpts.windLevel))],a=Math.round(e.maxKt*.25),s=Math.round(e.maxKt*.5),i=Math.round(e.maxKt*.75);this.legendEl.innerHTML=`
        <div class="legend-bar" style="background:linear-gradient(90deg, #0d1c3d 0%, #126b9e 20%, #26b88f 42%, #ebc72e 65%, #f24d24 84%, #e02ec2 100%)"></div>
        <div class="legend-ticks"><span>0</span><span>${a}</span><span>${s}</span><span>${i}</span><span>${e.maxKt}+ kt</span></div>
        <div>${e.label} · Color &amp; streamlines</div>
      `;return}const n=Ts.find(e=>e.id===t);if(!n){this.legendEl.textContent="";return}if(n.colorbar){const e=n.colorbar.ticks.map(a=>`<span>${a}</span>`).join("");this.legendEl.innerHTML=`
        <div class="legend-bar" style="background:${n.colorbar.gradient}"></div>
        <div class="legend-ticks">${e}</div>
        <div>${n.legend}</div>
      `}else this.legendEl.textContent=n.legend}setJumpStatus(t){this.jumpStatusEl.textContent=t,this.jumpStatusEl.style.display=t?"block":"none"}setBackendState(t,n){this.activeBackend=t,this.activeBackendLabel=n,this.simBackendLblEl&&(this.simBackendLblEl.textContent=n);for(const e of this.simBackendButtons)e.el.classList.toggle("active",e.id===t),e.id==="wasm"&&t==="wasm"&&(e.el.textContent=n);for(const e of this.setupCkptBackendBtns)e.el.classList.toggle("active",e.id===t),e.id==="wasm"&&t==="wasm"&&(e.el.textContent=n);this.profileBtn&&(this.profileBtn.textContent=t==="gpu"?"GPU Profile":`${n} Profile`)}updateTelemetry(t,n,e,a,s){if(this.mode!=="simulation")return;const i=t.dayOfYear/this.params.yearDays;let r="NH Spring";i>=.125&&i<.375?r="NH Summer / SH Winter":i>=.375&&i<.625?r="NH Autumn / SH Spring":i>=.625&&i<.875&&(r="NH Winter / SH Summer");const o=Math.floor(t.hourOfDay).toString().padStart(2,"0"),h=Math.floor(t.hourOfDay%1*60).toString().padStart(2,"0"),d=t.declDeg>=0?"+":"",m=t.itczLatDeg>=0?"N":"S";this.clockBannerEl.innerHTML=`
      <div class="clock-main">Day <strong>${t.dayOfYear.toFixed(1)}</strong> / ${this.params.yearDays} &nbsp;·&nbsp; ${o}:${h} UTC</div>
      <div class="clock-sub">${r} &nbsp;|&nbsp; Sun: <strong>${d}${t.declDeg.toFixed(1)}°</strong> &nbsp;|&nbsp; ITCZ: <strong>${Math.abs(t.itczLatDeg).toFixed(1)}°${m}</strong></div>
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
      <div class="stat"><span>${this.activeBackendLabel} (C${s}×12)</span><strong>${e.toFixed(0)} FPS · ${a.toFixed(1)} st/s</strong></div>
    `}updateProbe(t){if(!t){this.builderProbeEl.innerHTML='<div class="probe-hint">Click anywhere on the 3D globe to inspect land elevation or ocean depth.</div>',this.simProbeEl.innerHTML='<div class="probe-hint">Click anywhere on the 3D globe to drop a live weather station probe.</div>';return}const n=`${Math.abs(t.latDeg).toFixed(1)}°${t.latDeg>=0?"N":"S"}`,e=`${Math.abs(t.lonDeg).toFixed(1)}°${t.lonDeg>=0?"E":"W"}`,a=t.isLand?`Land (+${Math.max(0,t.elevM).toFixed(0)} m)`:`Ocean (${Math.abs(t.elevM).toFixed(0)} m depth)`;if(this.builderProbeEl.innerHTML=`
      <div class="probe-hdr"><strong>${n}, ${e}</strong> <span>${a}</span></div>
      <div class="probe-hint">Surface inspection pin. Switch to <strong>Simulation</strong> for live wind, pressure, and storm readings.</div>
    `,!t.hasAtmosphere){this.simProbeEl.innerHTML=`
        <div class="probe-hdr"><strong>${n}, ${e}</strong> <span>${a}</span></div>
        <div class="probe-hint">Initializing atmospheric telemetry at this station...</div>
      `;return}const s=t.isLand?`Land (${Math.max(0,t.elevM).toFixed(0)} m)`:"Open Ocean",i=t.baroHpaHr>=0?"+":"",r=Math.floor(t.localSolarHr).toString().padStart(2,"0"),o=Math.floor(t.localSolarHr%1*60).toString().padStart(2,"0");this.simProbeEl.innerHTML=`
      <div class="probe-hdr"><strong>${n}, ${e}</strong> <span>${s} · LST ${r}:${o}</span></div>
      <div class="stat-grid">
        <div class="stat"><span>10m Wind</span><strong>${t.wind10Kt.toFixed(1)} kn ${t.windCompass} (${t.windFromDeg.toFixed(0)}°)</strong></div>
        <div class="stat"><span>Squall Gusts</span><strong>+${t.gustBoostKt.toFixed(0)} kn</strong></div>
        <div class="stat"><span>MSLP / Trend</span><strong>${t.mslpHpa.toFixed(1)} hPa (${i}${t.baroHpaHr.toFixed(1)}/hr)</strong></div>
        <div class="stat"><span>T2m / Surface</span><strong>${t.t2mC.toFixed(1)}° / ${t.tSfcC.toFixed(1)}°C</strong></div>
        <div class="stat"><span>CAPE / CIN</span><strong>${t.cape.toFixed(0)} / ${t.cin.toFixed(0)} J/kg</strong></div>
        <div class="stat"><span>T-Storm Index</span><strong class="${t.stormProbPct>35?"alert":""}">${t.stormProbPct.toFixed(0)}%</strong></div>
        <div class="stat"><span>Precip / Cloud</span><strong>${t.precipMmDay.toFixed(1)} mm/d · ${t.cloudPct.toFixed(0)}%</strong></div>
        <div class="stat"><span>Soil Wetness</span><strong>${t.isLand?t.soilWetPct.toFixed(0)+"%":"Ocean"}</strong></div>
      </div>
    `}clearZonalChart(){const t=this.zonalCanvas,n=t.getContext("2d");if(!n)return;const e=t.width,a=t.height;n.clearRect(0,0,e,a),n.fillStyle="rgba(7, 13, 28, 0.78)",n.fillRect(0,0,e,a),n.fillStyle="#64748b",n.font="11px Inter, system-ui, sans-serif",n.textAlign="center",n.fillText("Zonal Trades / Westerlies / ITCZ profile awaits spin-up",e*.5,a*.52),n.textAlign="start"}drawZonalChart(t){if(this.mode!=="simulation")return;const n=this.zonalCanvas,e=n.getContext("2d");if(!e)return;const a=n.width,s=n.height;e.clearRect(0,0,a,s),e.fillStyle="rgba(7, 13, 28, 0.78)",e.fillRect(0,0,a,s);const i=28,r=10,o=16,h=18,d=a-i-r,m=s-o-h,S=v=>i+(v+90)/180*d,b=v=>o+(.5-Math.max(-14,Math.min(14,v))/28)*m;e.strokeStyle="rgba(148, 163, 184, 0.25)",e.lineWidth=1,e.beginPath(),e.moveTo(i,b(0)),e.lineTo(a-r,b(0));for(const v of[-60,-30,0,30,60]){const l=S(v);e.moveTo(l,o),e.lineTo(l,s-h)}e.stroke();const C=S(t.declDeg);e.save(),e.setLineDash([3,3]),e.strokeStyle="#fbbf24",e.lineWidth=1.4,e.beginPath(),e.moveTo(C,o),e.lineTo(C,s-h),e.stroke(),e.restore();const y=S(t.itczLatDeg);e.strokeStyle="#34d399",e.lineWidth=1.8,e.beginPath(),e.moveTo(y,o),e.lineTo(y,s-h),e.stroke(),e.beginPath();const p=Math.max(8,...Array.from(t.precipMmDay));e.moveTo(S(t.latDegs[0]),s-h);for(let v=0;v<t.latDegs.length;v++){const l=S(t.latDegs[v]),u=s-h-Math.min(p,t.precipMmDay[v])/p*(m*.62);e.lineTo(l,u)}e.lineTo(S(t.latDegs[t.latDegs.length-1]),s-h),e.closePath(),e.fillStyle="rgba(52, 211, 153, 0.24)",e.fill(),e.lineWidth=2;for(let v=1;v<t.latDegs.length;v++){const l=S(t.latDegs[v-1]),u=b(t.u10Ms[v-1]),x=S(t.latDegs[v]),M=b(t.u10Ms[v]),k=.5*(t.u10Ms[v-1]+t.u10Ms[v]);e.strokeStyle=k<0?"#38bdf8":"#fb923c",e.beginPath(),e.moveTo(l,u),e.lineTo(x,M),e.stroke()}e.fillStyle="#94a3b8",e.font="10px ui-monospace, SFMono-Regular, Menlo, monospace",e.fillText("+W",4,o+8),e.fillText("0",10,b(0)+3),e.fillText("-E",4,s-h-2),e.fillText("90S",i-4,s-5),e.fillText("EQ",S(0)-6,s-5),e.fillText("90N",a-r-18,s-5),e.fillStyle="#cbd5e1",e.fillText("Zonal u10 (Cyan=Trades, Org=West) · Green=ITCZ Rain · Gold=Sun",i,11)}emitLandmassPreview(){this.syncPlanetParams(this.params),this.cb.onPreviewConfigChange({...this.params},this.resolution)}emitClimateUpdate(){this.syncPlanetParams(this.params),this.cb.onParamsLiveUpdate({...this.params})}buildDom(){var v;const t=Math.round(this.renderOpts.streamlineCount/1e3),n=this.renderOpts.streamlineLength.toFixed(1);this.root.innerHTML=`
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
        .srv-input {
          width: 100%; box-sizing: border-box;
          background: rgba(15, 23, 42, 0.9); color: #f8fafc;
          border: 1px solid rgba(148, 163, 184, 0.32); border-radius: 6px;
          padding: 4px 7px; font-size: 11px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          user-select: text; margin-bottom: 5px;
        }
        .srv-input:focus { outline: none; border-color: #38bdf8; }
        .ckpt-status {
          font-size: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          color: #93c5fd; margin-top: 6px; white-space: pre-wrap; line-height: 1.35;
          user-select: text;
        }
        .setup-tabs {
          display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px;
          padding: 4px;
        }
        .setup-tab-btn {
          padding: 6px 4px; font-size: 11px; font-weight: 600;
          text-align: center; border-radius: 7px;
          background: rgba(15, 23, 42, 0.55); color: #94a3b8;
          border: 1px solid rgba(148, 163, 184, 0.18);
        }
        .setup-tab-btn:hover { color: #e2e8f0; border-color: rgba(148, 163, 184, 0.45); }
        .setup-tab-btn.active {
          background: rgba(14, 116, 144, 0.82); color: #f8fafc;
          border-color: #38bdf8; box-shadow: 0 0 12px rgba(56, 189, 248, 0.22);
        }
        .setup-pane { display: flex; flex-direction: column; gap: 8px; pointer-events: none; }
        .dropzone {
          border: 1.5px dashed rgba(56, 189, 248, 0.45);
          background: rgba(15, 23, 42, 0.65);
          border-radius: 9px; padding: 14px 10px; text-align: center;
          cursor: pointer; transition: border-color 0.14s, background 0.14s;
          margin-bottom: 8px;
        }
        .dropzone:hover, .dropzone.dragover {
          border-color: #7dd3fc; background: rgba(14, 116, 144, 0.25);
        }
        .dropzone-title { font-size: 12px; font-weight: 600; color: #f1f5f9; margin-bottom: 3px; }
        .dropzone-sub { font-size: 10.5px; color: #94a3b8; line-height: 1.32; }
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
      <!-- MODE 1: WORLD SETUP (3 MUTUALLY EXCLUSIVE TABS)                 -->
      <!-- =============================================================== -->
      <div id="view-builder">
        <div class="hud-col hud-left">
          <div class="card setup-tabs">
            <button id="tab-setup-new" class="setup-tab-btn active">New World</button>
            <button id="tab-setup-ckpt" class="setup-tab-btn">Load .wsck</button>
            <button id="tab-setup-server" class="setup-tab-btn">Connect Server</button>
          </div>

          <!-- TAB 1: NEW PROCEDURAL WORLD -->
          <div id="setup-left-new" class="setup-pane">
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

          <!-- TAB 2: LOAD .WSCK CHECKPOINT -->
          <div id="setup-left-ckpt" class="setup-pane" style="display:none">
            <div class="card">
              <div class="card-hdr">
                <h2>Load Saved World (.wsck)</h2>
                <span class="badge-sub">Lossless float32</span>
              </div>
              <input id="inp-setup-ckpt-file" type="file" accept=".wsck,.bin" style="display:none" />
              <div id="ckpt-dropzone" class="dropzone">
                <div class="dropzone-title">Drop .wsck file here or click to browse</div>
                <div class="dropzone-sub">Restores exact planet geography, seed, climate config, clock, and 12-level atmosphere (CRC32 verified).</div>
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Resume Backend</span></div>
                <div id="setup-ckpt-backend-btns" class="btn-row"></div>
              </div>
              <div class="btn-row" style="margin-top:8px">
                <button id="btn-setup-resume-ckpt" class="primary" disabled style="flex:1">Resume Simulation ▶</button>
              </div>
              <div id="setup-ckpt-status" class="ckpt-status"></div>
            </div>
          </div>

          <!-- TAB 3: CONNECT TO NATIVE SERVER -->
          <div id="setup-left-server" class="setup-pane" style="display:none">
            <div class="card">
              <div class="card-hdr">
                <h2>Connect to Weather Server</h2>
                <span class="badge-sub">Native AVX2 / AVX-512</span>
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Server URL</span></div>
                <input id="setup-server-url" class="srv-input" type="text" value="http://127.0.0.1:8787" placeholder="http://127.0.0.1:8787 or https://weather.example.com" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Bearer Token (Optional)</span></div>
                <input id="setup-server-token" class="srv-input" type="password" value="" placeholder="Authorization token (not stored)" />
              </div>
              <div class="btn-row" style="margin-top:6px">
                <button id="btn-setup-probe">Probe Server</button>
                <button id="btn-setup-connect" class="primary" style="flex:1">Connect &amp; Monitor ▶</button>
              </div>
              <div id="setup-server-status" class="ckpt-status"></div>
            </div>
          </div>
        </div>

        <div class="hud-col hud-right">
          <div id="setup-right-ckpt" class="card" style="display:none">
            <h2>Checkpoint Inspector</h2>
            <div id="setup-ckpt-summary"></div>
          </div>

          <div id="setup-right-server" class="card" style="display:none">
            <h2>Remote Server Preview</h2>
            <div id="setup-server-preview"></div>
          </div>

          <div id="setup-right-geo" class="card">
            <h2>Planet Geography Inspector</h2>
            <div id="builder-geo-grid" class="stat-grid"></div>
            <canvas id="lat-land-canvas" class="lat-canvas" width="316" height="74"></canvas>
          </div>

          <div id="setup-right-climate" class="card">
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

          <div id="setup-right-probe" class="card">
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
              <div class="ctrl-lbl"><span>Compute Backend</span><strong id="sim-backend-lbl">GPU (WGSL)</strong></div>
              <div id="sim-backend-btns" class="btn-row"></div>
            </div>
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
            <h2>Checkpoint &amp; Native Server</h2>
            <input id="inp-ckpt-file" type="file" accept=".wsck,.bin" style="display:none" />
            <div class="btn-row" style="margin-bottom:7px">
              <button id="btn-export-ckpt" title="Export lossless WSCK v1 float32 checkpoint (compatible across WGSL, WASM &amp; Linux AVX2 server)">Export .wsck</button>
              <button id="btn-import-ckpt" title="Import a WSCK v1 checkpoint into the active backend">Import .wsck</button>
            </div>
            <div class="divider">
              <input id="inp-server-url" class="srv-input" type="text" value="http://127.0.0.1:8787" placeholder="http://&lt;server-host&gt;:8787" />
              <input id="inp-server-token" class="srv-input" type="password" value="" placeholder="Bearer token (optional)" />
              <div class="btn-row" style="margin-bottom:5px">
                <button id="btn-server-connect" title="Connect to live windsim_weather_server Owner God-View stream">Connect</button>
                <button id="btn-server-push" title="Capture current local simulation state (.wsck) and warm-start the remote Native AVX2 server">Push Local → Srv</button>
                <button id="btn-server-pull" title="Download remote server checkpoint (.wsck) and resume locally on WGSL/WASM">Pull Srv → Local</button>
              </div>
              <div id="srv-controls-row" class="btn-row" style="display:none; margin-top:4px">
                <button id="btn-srv-pause">Srv Pause</button>
                <button id="btn-srv-step" title="Advance server by 6 dynamics steps">+6 st</button>
                <button class="srv-spd-btn" data-rt="1">1×</button>
                <button class="srv-spd-btn" data-rt="24">24×</button>
                <button class="srv-spd-btn" data-rt="120">120×</button>
                <button class="srv-spd-btn" data-rt="0">Max</button>
              </div>
              <div id="ckpt-server-status" class="ckpt-status"></div>
            </div>
          </div>

          <div class="card">
            <h2>Solver Verification</h2>
            <div class="btn-row">
              <button id="btn-parity">3-Way Parity</button>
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
                <div class="ctrl-lbl"><span>Wind Altitude Layer</span><strong id="val-wind-level">${((v=Je[this.renderOpts.windLevel])==null?void 0:v.label)??"10 m Surface"}</strong></div>
                <input id="sld-wind-level" type="range" min="0" max="${Je.length-1}" step="1" value="${this.renderOpts.windLevel}" />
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
                <input id="sld-stream-density" type="range" min="${hs}" max="${fn}" step="5000" value="${this.renderOpts.streamlineCount}" />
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
    `,this.topSeedChipEl=this.root.querySelector("#top-seed-chip"),this.topModePillEl=this.root.querySelector("#top-mode-pill"),this.topSwitchBtn=this.root.querySelector("#top-switch-btn"),this.hintBarEl=this.root.querySelector("#hint-bar"),this.builderViewEl=this.root.querySelector("#view-builder"),this.simViewEl=this.root.querySelector("#view-simulation"),this.topSwitchBtn.onclick=()=>{if(this.mode==="builder")if(this.setupTab==="new"){const l=parseInt(this.seedInput.value,10);Number.isFinite(l)&&l>=1&&(this.params.seed=l),this.cb.onBuildAtmosphere({...this.params},this.resolution)}else this.setupTab==="checkpoint"?this.setupResumeCkptBtn.click():this.setupConnectServerBtn.click();else this.cb.onReturnToPreview()},this.setupLeftNewEl=this.root.querySelector("#setup-left-new"),this.setupLeftCkptEl=this.root.querySelector("#setup-left-ckpt"),this.setupLeftServerEl=this.root.querySelector("#setup-left-server"),this.setupRightGeoEl=this.root.querySelector("#setup-right-geo"),this.setupRightClimateEl=this.root.querySelector("#setup-right-climate"),this.setupRightCkptEl=this.root.querySelector("#setup-right-ckpt"),this.setupRightServerEl=this.root.querySelector("#setup-right-server"),this.setupRightProbeEl=this.root.querySelector("#setup-right-probe"),this.ckptDropzoneEl=this.root.querySelector("#ckpt-dropzone"),this.setupCkptFileInput=this.root.querySelector("#inp-setup-ckpt-file"),this.setupResumeCkptBtn=this.root.querySelector("#btn-setup-resume-ckpt"),this.setupCkptStatusEl=this.root.querySelector("#setup-ckpt-status"),this.setupCkptSummaryEl=this.root.querySelector("#setup-ckpt-summary"),this.setupServerUrlInput=this.root.querySelector("#setup-server-url"),this.setupServerTokenInput=this.root.querySelector("#setup-server-token"),this.setupProbeServerBtn=this.root.querySelector("#btn-setup-probe"),this.setupConnectServerBtn=this.root.querySelector("#btn-setup-connect"),this.setupServerStatusEl=this.root.querySelector("#setup-server-status"),this.setupServerPreviewEl=this.root.querySelector("#setup-server-preview"),this.setupTabBtns=[{id:"new",el:this.root.querySelector("#tab-setup-new")},{id:"checkpoint",el:this.root.querySelector("#tab-setup-ckpt")},{id:"server",el:this.root.querySelector("#tab-setup-server")}];for(const l of this.setupTabBtns)l.el.onclick=()=>{this.setupTab!==l.id&&(this.setupTab=l.id,this.applySetupTabView(!0))};const e=this.root.querySelector("#preset-grid");this.presetHintEl=this.root.querySelector("#preset-hint");for(const l of ns){const u=document.createElement("button");u.className="preset-btn",u.textContent=l.label,u.title=l.summary,u.onclick=()=>{Object.assign(this.params,l.fields),this.emitLandmassPreview()},this.presetButtons.set(l.id,u),e.appendChild(u)}this.seedInput=this.root.querySelector("#inp-seed"),this.oceanSlider=this.root.querySelector("#sld-ocean"),this.oceanValEl=this.root.querySelector("#val-ocean"),this.platesSlider=this.root.querySelector("#sld-plates"),this.platesValEl=this.root.querySelector("#val-plates"),this.continentsSlider=this.root.querySelector("#sld-continents"),this.continentsValEl=this.root.querySelector("#val-continents"),this.spreadSlider=this.root.querySelector("#sld-spread"),this.spreadValEl=this.root.querySelector("#val-spread"),this.roughSlider=this.root.querySelector("#sld-rough"),this.roughValEl=this.root.querySelector("#val-rough"),this.mountainSlider=this.root.querySelector("#sld-mountain"),this.mountainValEl=this.root.querySelector("#val-mountain"),this.islandDensitySlider=this.root.querySelector("#sld-isl-density"),this.islandDensityValEl=this.root.querySelector("#val-isl-density"),this.islandArcSlider=this.root.querySelector("#sld-isl-arc"),this.islandArcValEl=this.root.querySelector("#val-isl-arc"),this.islandScaleSlider=this.root.querySelector("#sld-isl-scale"),this.islandScaleValEl=this.root.querySelector("#val-isl-scale"),this.builderResLblEl=this.root.querySelector("#builder-res-lbl"),this.builderGeoGridEl=this.root.querySelector("#builder-geo-grid"),this.latLandCanvas=this.root.querySelector("#lat-land-canvas"),this.builderTiltSlider=this.root.querySelector("#builder-sld-tilt"),this.builderTiltValEl=this.root.querySelector("#builder-val-tilt"),this.builderYearSlider=this.root.querySelector("#builder-sld-year"),this.builderYearValEl=this.root.querySelector("#builder-val-year"),this.builderDepthSlider=this.root.querySelector("#builder-sld-depth"),this.builderDepthValEl=this.root.querySelector("#builder-val-depth"),this.builderAutoDepthCheck=this.root.querySelector("#builder-chk-autodepth"),this.builderDiurnalCheck=this.root.querySelector("#builder-chk-diurnal"),this.builderGridCheck=this.root.querySelector("#builder-chk-grid"),this.builderProbeEl=this.root.querySelector("#builder-probe-box"),this.clockBannerEl=this.root.querySelector("#clock-banner"),this.pauseBtn=this.root.querySelector("#btn-pause"),this.jumpStatusEl=this.root.querySelector("#jump-status"),this.simPlanetBadgeEl=this.root.querySelector("#sim-planet-badge"),this.simBackendLblEl=this.root.querySelector("#sim-backend-lbl"),this.simResLblEl=this.root.querySelector("#sim-res-lbl"),this.simTiltSlider=this.root.querySelector("#sim-sld-tilt"),this.simTiltValEl=this.root.querySelector("#sim-val-tilt"),this.simYearSlider=this.root.querySelector("#sim-sld-year"),this.simYearValEl=this.root.querySelector("#sim-val-year"),this.simDepthSlider=this.root.querySelector("#sim-sld-depth"),this.simDepthValEl=this.root.querySelector("#sim-val-depth"),this.simAutoDepthCheck=this.root.querySelector("#sim-chk-autodepth"),this.simDiurnalCheck=this.root.querySelector("#sim-chk-diurnal"),this.parityOutEl=this.root.querySelector("#parity-out"),this.profileBtn=this.root.querySelector("#btn-profile"),this.ckptFileInput=this.root.querySelector("#inp-ckpt-file"),this.ckptStatusEl=this.root.querySelector("#ckpt-server-status"),this.exportCkptBtn=this.root.querySelector("#btn-export-ckpt"),this.importCkptBtn=this.root.querySelector("#btn-import-ckpt"),this.serverUrlInput=this.root.querySelector("#inp-server-url"),this.serverTokenInput=this.root.querySelector("#inp-server-token"),this.serverConnectBtn=this.root.querySelector("#btn-server-connect"),this.serverPushBtn=this.root.querySelector("#btn-server-push"),this.serverPullBtn=this.root.querySelector("#btn-server-pull"),this.serverControlsRowEl=this.root.querySelector("#srv-controls-row"),this.serverPauseBtn=this.root.querySelector("#btn-srv-pause"),this.serverStepBtn=this.root.querySelector("#btn-srv-step"),this.serverSpeedBtns=[],this.root.querySelectorAll(".srv-spd-btn").forEach(l=>{const u=l,x=parseFloat(u.dataset.rt??"24");this.serverSpeedBtns.push({rt:x,el:u})}),this.legendEl=this.root.querySelector("#viz-legend"),this.windLevelBoxEl=this.root.querySelector("#wind-level-box"),this.windLevelSlider=this.root.querySelector("#sld-wind-level"),this.windLevelValEl=this.root.querySelector("#val-wind-level"),this.simCloudsCheck=this.root.querySelector("#chk-clouds"),this.simIsoCheck=this.root.querySelector("#chk-iso"),this.simPrecipCheck=this.root.querySelector("#chk-precip"),this.simGridCheck=this.root.querySelector("#sim-chk-grid"),this.streamDensitySlider=this.root.querySelector("#sld-stream-density"),this.streamDensityValEl=this.root.querySelector("#val-stream-density"),this.streamLengthSlider=this.root.querySelector("#sld-stream-length"),this.streamLengthValEl=this.root.querySelector("#val-stream-length"),this.telemetryEl=this.root.querySelector("#telemetry-grid"),this.zonalCanvas=this.root.querySelector("#zonal-canvas"),this.simProbeEl=this.root.querySelector("#sim-probe-box"),this.updateProbe(null);const a=this.root.querySelector("#builder-res-btns");for(const l of As){const u=document.createElement("button");u.textContent=l.fullLbl,u.onclick=()=>{this.resolution=l.n,this.emitLandmassPreview()},this.builderResButtons.push({n:l.n,el:u}),a.appendChild(u)}const s=[{id:"gpu",lbl:"GPU (WGSL)"},{id:"wasm",lbl:"WASM (Hwy)"},{id:"cpu",lbl:"CPU Ref"}],i=this.root.querySelector("#sim-backend-btns"),r=this.root.querySelector("#setup-ckpt-backend-btns");for(const l of s){const u=document.createElement("button");u.textContent=l.lbl,l.id===this.activeBackend&&u.classList.add("active"),u.onclick=()=>{this.activeBackend!==l.id&&this.cb.onBackendChange(l.id)},this.simBackendButtons.push({id:l.id,el:u}),i.appendChild(u);const x=document.createElement("button");x.textContent=l.lbl,l.id===this.activeBackend&&x.classList.add("active"),x.onclick=()=>{this.activeBackend=l.id;for(const M of this.setupCkptBackendBtns)M.el.classList.toggle("active",M.id===l.id);for(const M of this.simBackendButtons)M.el.classList.toggle("active",M.id===l.id)},this.setupCkptBackendBtns.push({id:l.id,el:x}),r.appendChild(x)}try{const l=localStorage.getItem("windsim_weather_server_url");l&&l.trim()&&(this.setupServerUrlInput.value=l,this.serverUrlInput.value=l)}catch{}const o=(l,u)=>{u.value=l;try{localStorage.setItem("windsim_weather_server_url",l.trim())}catch{}};this.setupServerUrlInput.oninput=()=>o(this.setupServerUrlInput.value,this.serverUrlInput),this.serverUrlInput.oninput=()=>o(this.serverUrlInput.value,this.setupServerUrlInput),this.setupServerTokenInput.oninput=()=>{this.serverTokenInput.value=this.setupServerTokenInput.value},this.serverTokenInput.oninput=()=>{this.setupServerTokenInput.value=this.serverTokenInput.value};const h=async l=>{this.setupCkptStatusEl.textContent=`Validating ${l.name}...`;try{const u=new Uint8Array(await l.arrayBuffer()),x=this.cb.onPreviewCheckpoint(u,l.name);this.stagedCheckpointBytes=u,this.stagedCheckpointInfo=x,this.renderCheckpointPreviewCard(x),this.setupCkptStatusEl.textContent=`Ready: ${l.name} (C${x.gridN} · Day ${(x.simTimeSec/86400).toFixed(2)} · Step ${x.stepCount})`}catch(u){this.stagedCheckpointBytes=null,this.stagedCheckpointInfo=null,this.renderCheckpointPreviewCard(null),this.setupCkptStatusEl.textContent=`Invalid checkpoint: ${String(u)}`}};this.ckptDropzoneEl.onclick=()=>{this.setupCkptFileInput.value="",this.setupCkptFileInput.click()},this.setupCkptFileInput.onchange=()=>{var u;const l=(u=this.setupCkptFileInput.files)==null?void 0:u[0];l&&h(l)},this.ckptDropzoneEl.ondragover=l=>{l.preventDefault(),this.ckptDropzoneEl.classList.add("dragover")},this.ckptDropzoneEl.ondragleave=()=>{this.ckptDropzoneEl.classList.remove("dragover")},this.ckptDropzoneEl.ondrop=l=>{var x,M;l.preventDefault(),this.ckptDropzoneEl.classList.remove("dragover");const u=(M=(x=l.dataTransfer)==null?void 0:x.files)==null?void 0:M[0];u&&h(u)},this.setupResumeCkptBtn.onclick=async()=>{if(this.stagedCheckpointBytes){this.setupResumeCkptBtn.disabled=!0,this.setupCkptStatusEl.textContent=`Resuming checkpoint on ${this.activeBackend.toUpperCase()}...`;try{const l=await this.cb.onResumeCheckpoint(this.stagedCheckpointBytes,this.activeBackend);this.ckptStatusEl.textContent=l,this.setupCkptStatusEl.textContent=l}catch(l){this.setupCkptStatusEl.textContent=`Resume failed: ${String(l)}`,this.setupResumeCkptBtn.disabled=!1}}},this.setupProbeServerBtn.onclick=async()=>{this.setupProbeServerBtn.disabled=!0,this.setupServerStatusEl.textContent="Probing server /api/status...";try{const{status:l,latencyMs:u}=await this.cb.onProbeServer(this.setupServerUrlInput.value,this.setupServerTokenInput.value);this.renderServerPreviewCard(l,u),this.setupServerStatusEl.textContent=`Online: ${l.server.target} (${l.server.threads}T) · C${l.world.gridN} · Day ${(l.world.simTimeSec/86400).toFixed(2)} (${u.toFixed(0)} ms)`}catch(l){this.renderServerPreviewCard(null),this.setupServerStatusEl.textContent=`Probe failed: ${String(l)}`}finally{this.setupProbeServerBtn.disabled=!1}},this.setupConnectServerBtn.onclick=async()=>{this.setupConnectServerBtn.disabled=!0,this.setupServerStatusEl.textContent="Connecting to server Owner God-View stream...";try{await this.cb.onServerConnectToggle(this.setupServerUrlInput.value,this.setupServerTokenInput.value)}catch(l){this.setupServerStatusEl.textContent=`Connect failed: ${String(l)}`}finally{this.setupConnectServerBtn.disabled=!1}},this.renderCheckpointPreviewCard(this.stagedCheckpointInfo),this.renderServerPreviewCard(null),this.applySetupTabView(!1);const d=this.root.querySelector("#sim-res-btns");for(const l of As){const u=document.createElement("button");u.textContent=l.fullLbl,u.onclick=()=>{this.resolution!==l.n&&(this.resolution=l.n,this.refreshResolutionButtons(),this.cb.onBuildAtmosphere({...this.params},this.resolution))},this.simResButtons.push({n:l.n,el:u}),d.appendChild(u)}const m=()=>{const l=parseInt(this.seedInput.value,10);!Number.isFinite(l)||l<1||(this.params.seed=l,this.emitLandmassPreview())};this.seedInput.onchange=m,this.seedInput.oninput=m,this.root.querySelector("#btn-shuffle-seed").onclick=()=>{this.params.seed=Math.floor(Math.random()*999999)+1,this.emitLandmassPreview()},this.oceanSlider.oninput=()=>{this.params.oceanFraction=parseInt(this.oceanSlider.value,10)/100,this.emitLandmassPreview()},this.platesSlider.oninput=()=>{this.params.numPlates=parseInt(this.platesSlider.value,10),this.emitLandmassPreview()},this.continentsSlider.oninput=()=>{this.params.continentCount=parseInt(this.continentsSlider.value,10),this.emitLandmassPreview()},this.spreadSlider.oninput=()=>{this.params.continentSpread=parseInt(this.spreadSlider.value,10)/100,this.emitLandmassPreview()},this.roughSlider.oninput=()=>{this.params.coastRoughness=parseInt(this.roughSlider.value,10)/100,this.emitLandmassPreview()},this.mountainSlider.oninput=()=>{this.params.maxMountainM=parseInt(this.mountainSlider.value,10),this.emitLandmassPreview()},this.islandDensitySlider.oninput=()=>{this.params.islandDensity=parseInt(this.islandDensitySlider.value,10)/100,this.emitLandmassPreview()},this.islandArcSlider.oninput=()=>{this.params.islandArcStrength=parseInt(this.islandArcSlider.value,10)/100,this.emitLandmassPreview()},this.islandScaleSlider.oninput=()=>{this.params.islandScale=parseFloat(this.islandScaleSlider.value),this.emitLandmassPreview()};const S=(l,u,x,M,k)=>{l.oninput=()=>{this.params.axialTiltDeg=parseFloat(l.value),this.emitClimateUpdate()},u.oninput=()=>{this.params.yearDays=parseInt(u.value,10),this.params.autoScaleOceanDepth&&(this.params.oceanMixedLayerM=cs(this.params.yearDays)),this.emitClimateUpdate()},x.oninput=()=>{this.params.oceanMixedLayerM=parseFloat(x.value),this.emitClimateUpdate()},M.onchange=()=>{this.params.autoScaleOceanDepth=M.checked,this.params.autoScaleOceanDepth&&(this.params.oceanMixedLayerM=cs(this.params.yearDays)),this.emitClimateUpdate()},k.onchange=()=>{this.params.diurnalCycle=k.checked,this.emitClimateUpdate()}};S(this.builderTiltSlider,this.builderYearSlider,this.builderDepthSlider,this.builderAutoDepthCheck,this.builderDiurnalCheck),S(this.simTiltSlider,this.simYearSlider,this.simDepthSlider,this.simAutoDepthCheck,this.simDiurnalCheck);const b=l=>{this.renderOpts.showGraticule=l,this.builderGridCheck.checked=l,this.simGridCheck.checked=l,this.cb.onRenderOptionsChange({...this.renderOpts})};this.builderGridCheck.onchange=()=>b(this.builderGridCheck.checked),this.simGridCheck.onchange=()=>b(this.simGridCheck.checked);const C=this.root.querySelector("#speed-btns");for(const l of Ca){const u=document.createElement("button");u.textContent=l.label,l.hrsPerSec===this.speedHrsPerSec&&u.classList.add("active"),u.onclick=()=>{this.speedHrsPerSec=l.hrsPerSec,this.speedButtons.forEach(x=>x.classList.remove("active")),u.classList.add("active"),this.cb.onSpeedChange(l.hrsPerSec)},this.speedButtons.push(u),C.appendChild(u)}this.pauseBtn.onclick=()=>{const l=this.cb.onTogglePause();this.pauseBtn.textContent=l?"Resume":"Pause"},this.root.querySelector("#btn-spin10").onclick=()=>this.cb.onJumpDays(10),this.root.querySelector("#btn-flip45").onclick=()=>this.cb.onJumpDays(Math.round(this.params.yearDays*.5)),this.root.querySelector("#btn-parity").onclick=async()=>{this.parityOutEl.textContent="Running C16 3-way CPU · WASM · GPU parity benchmark...";try{this.parityOutEl.textContent=await this.cb.onRunParityCheck()}catch(l){this.parityOutEl.textContent=`Parity error: ${String(l)}`}},this.profileBtn.onclick=async()=>{this.profileBtn.disabled=!0,this.parityOutEl.textContent=`Profiling active C${this.resolution}×12 (${this.activeBackendLabel})...`;try{this.parityOutEl.textContent=await this.cb.onRunGpuProfile()}catch(l){this.parityOutEl.textContent=`Profile error: ${String(l)}`}finally{this.profileBtn.disabled=this.mode!=="simulation"}},this.importCkptBtn.onclick=()=>{this.ckptFileInput.value="",this.ckptFileInput.click()},this.ckptFileInput.onchange=async()=>{var u;const l=(u=this.ckptFileInput.files)==null?void 0:u[0];if(l){this.ckptStatusEl.textContent=`Importing ${l.name}...`;try{const x=new Uint8Array(await l.arrayBuffer());this.ckptStatusEl.textContent=await this.cb.onImportCheckpoint(x,l.name)}catch(x){this.ckptStatusEl.textContent=`Import failed: ${String(x)}`}}},this.exportCkptBtn.onclick=async()=>{this.exportCkptBtn.disabled=!0,this.ckptStatusEl.textContent="Exporting lossless WSCK v1 checkpoint...";try{this.ckptStatusEl.textContent=await this.cb.onExportCheckpoint()}catch(l){this.ckptStatusEl.textContent=`Export failed: ${String(l)}`}finally{this.exportCkptBtn.disabled=!1}},this.serverConnectBtn.onclick=async()=>{this.serverConnectBtn.disabled=!0;try{await this.cb.onServerConnectToggle(this.serverUrlInput.value,this.serverTokenInput.value)}catch(l){this.ckptStatusEl.textContent=`Server error: ${String(l)}`}finally{this.serverConnectBtn.disabled=!1}},this.serverPushBtn.onclick=async()=>{this.serverPushBtn.disabled=!0,this.ckptStatusEl.textContent="Capturing local WSCK & pushing to server...";try{this.ckptStatusEl.textContent=await this.cb.onServerPushLocal(this.serverUrlInput.value,this.serverTokenInput.value)}catch(l){this.ckptStatusEl.textContent=`Push failed: ${String(l)}`}finally{this.serverPushBtn.disabled=!1}},this.serverPullBtn.onclick=async()=>{this.serverPullBtn.disabled=!0,this.ckptStatusEl.textContent="Downloading server WSCK checkpoint...";try{this.ckptStatusEl.textContent=await this.cb.onServerPullToLocal(this.serverUrlInput.value,this.serverTokenInput.value)}catch(l){this.ckptStatusEl.textContent=`Pull failed: ${String(l)}`}finally{this.serverPullBtn.disabled=!1}},this.serverPauseBtn.onclick=async()=>{if(this.serverConnected)try{await this.cb.onServerControl({paused:!this.serverPaused})}catch(l){this.ckptStatusEl.textContent=`Control failed: ${String(l)}`}},this.serverStepBtn.onclick=async()=>{if(this.serverConnected)try{await this.cb.onServerControl({step:6})}catch(l){this.ckptStatusEl.textContent=`Step failed: ${String(l)}`}};for(const l of this.serverSpeedBtns)l.el.onclick=async()=>{if(this.serverConnected)try{await this.cb.onServerControl({speedRt:l.rt})}catch(u){this.ckptStatusEl.textContent=`Speed control failed: ${String(u)}`}};const y=this.root.querySelector("#viz-btns");for(const l of Ts){const u=document.createElement("button");u.textContent=l.label,l.id===this.renderOpts.vizMode&&u.classList.add("active"),u.onclick=()=>{this.renderOpts.vizMode=l.id,this.vizButtons.forEach(x=>x.classList.remove("active")),u.classList.add("active"),this.updateVizModeControls(),this.cb.onRenderOptionsChange({...this.renderOpts})},this.vizButtons.push(u),y.appendChild(u)}this.windLevelSlider.oninput=()=>{const l=Math.max(0,Math.min(Je.length-1,parseInt(this.windLevelSlider.value,10)));this.renderOpts.windLevel=l,this.windLevelValEl.textContent=Je[l].label,this.updateVizLegend(),this.cb.onRenderOptionsChange({...this.renderOpts})};const p=(l,u)=>{const x=this.root.querySelector(l);x.onchange=()=>{x.disabled||(this.renderOpts[u]=x.checked,u==="showStreamlines"&&this.updateStreamlineSliderState(),this.cb.onRenderOptionsChange({...this.renderOpts}))}};p("#chk-stream","showStreamlines"),p("#chk-clouds","showClouds"),p("#chk-iso","showIsobars"),p("#chk-daynight","showDayNight"),p("#chk-precip","showPrecip"),this.updateVizModeControls(),this.streamDensitySlider.oninput=()=>{const l=parseInt(this.streamDensitySlider.value,10);this.renderOpts.streamlineCount=l,this.streamDensityValEl.textContent=`${Math.round(l/1e3)}k`,this.cb.onRenderOptionsChange({...this.renderOpts})},this.streamLengthSlider.oninput=()=>{const l=parseFloat(this.streamLengthSlider.value);this.renderOpts.streamlineLength=l,this.streamLengthValEl.textContent=`${l.toFixed(1)}×`,this.cb.onRenderOptionsChange({...this.renderOpts})}}}const Ba=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];function Ta(c){const t=Math.round((c%360+360)%360/22.5)%16;return Ba[t]}function Es(c,t,n,e){const s=new Float32Array(36),i=new Float64Array(36),r=new Float64Array(36),o=new Float64Array(36),h=new Float64Array(36);for(let b=0;b<36;b++)s[b]=-87.5+b*5;for(let b=0;b<c.numCells;b++){const C=c.latRad[b]*180/Math.PI,y=Math.max(0,Math.min(35,Math.floor((C+90)/5))),p=c.areaM2[b],v=b*Vt,l=b*Zt,u=t[l+0]*c.cellGeom[v+4]+t[l+1]*c.cellGeom[v+5]+t[l+2]*c.cellGeom[v+6];i[y]+=u*p,r[y]+=t[l+7]*p,o[y]+=t[l+4]*p,h[y]+=p}const d=new Float32Array(36),m=new Float32Array(36),S=new Float32Array(36);for(let b=0;b<36;b++)h[b]>0&&(d[b]=i[b]/h[b],m[b]=r[b]/h[b],S[b]=o[b]/h[b]);return{latDegs:s,u10Ms:d,precipMmDay:m,cape:S,declDeg:n,itczLatDeg:e}}function is(c,t,n){const e=ms(c.x,c.y,c.z,t.N),a=t.latRad[e]*180/Math.PI,s=t.lonRad[e]*180/Math.PI,i=n.landFrac[e]>=.5,r=n.visualElevM[e];return{latDeg:a,lonDeg:s,isLand:i,elevM:r,hasAtmosphere:!1,wind10Kt:0,windFromDeg:0,windCompass:"N",gustBoostKt:0,mslpHpa:1013.25,baroHpaHr:0,t2mC:15,tSfcC:15,cape:0,cin:0,stormProbPct:0,precipMmDay:0,cloudPct:0,localSolarHr:12,soilWetPct:0}}function os(c,t,n,e,a,s,i){const r=ms(c.x,c.y,c.z,t.N),o=r*Vt,h=r*mt,d=r*Zt,m=t.latRad[r]*180/Math.PI,S=t.lonRad[r]*180/Math.PI,b=t.cellGeom[o+13]>=.5,C=Math.max(0,n.visualElevM[r]),y=a[d+0],p=a[d+1],v=a[d+2],l=Math.hypot(y,p,v),u=y*t.cellGeom[o+4]+p*t.cellGeom[o+5]+v*t.cellGeom[o+6],x=y*t.cellGeom[o+8]+p*t.cellGeom[o+9]+v*t.cellGeom[o+10],M=(Math.atan2(-u,-x)*180/Math.PI+360)%360,w=((Ke(s,i).hourOfDay+S/15)%24+24)%24;return{latDeg:m,lonDeg:S,isLand:b,elevM:C,hasAtmosphere:!0,wind10Kt:l*1.943844,windFromDeg:M,windCompass:Ta(M),gustBoostKt:a[d+14]*1.943844,mslpHpa:a[d+3]/100,baroHpaHr:a[d+15]/100,t2mC:a[d+12]-273.15,tSfcC:e[h+1]-273.15,cape:a[d+4],cin:a[d+5],stormProbPct:a[d+6]*100,precipMmDay:a[d+7],cloudPct:a[d+8]*100,localSolarHr:w,soilWetPct:e[h+2]/150*100}}function Ls(c,t,n,e,a,s,i){let r=0,o=0,h=1,d=0,m=0;for(let S=0;S<c;S++){const b=n[S*mt],C=s[S*mt];r=Math.max(r,Math.abs(b-C)/Math.max(1,b));const y=e[S*Zt+4],p=i[S*Zt+4];m=Math.max(m,Math.abs(y-p));for(let v=0;v<_;v++){const l=(S*_+v)*At,u=Math.hypot(t[l]-a[l],t[l+1]-a[l+1],t[l+2]-a[l+2]),x=Math.hypot(t[l],t[l+1],t[l+2]);u>o&&(o=u),x>h&&(h=x);const M=t[l+3],k=a[l+3];d=Math.max(d,Math.abs(M-k)/Math.max(1,M))}}return{psRelPct:r*100,thRelPct:d*100,vRelPct:o/h*100,maxVErr:o,maxCapeDiff:m}}async function Aa(){const c=document.getElementById("gpu-canvas"),t=document.getElementById("hud-root");let n;try{n=await vs.create(c)}catch(B){t.innerHTML=`<div style="padding:24px;color:#fca5a5;font-family:sans-serif;">
      <h2>WebGPU Initialization Failed</h2>
      <p>${String(B)}</p>
      <p>Please open this demo in Chrome or Edge 113+ with WebGPU enabled.</p>
    </div>`;return}let e=ds(1337),a=64,s="gpu",i={vizMode:0,windLevel:0,showClouds:!0,showIsobars:!0,showDayNight:!0,showGraticule:!0,showStreamlines:!0,showPrecip:!0,streamlineCount:aa,streamlineLength:ra},r=24,o=!1,h=!1,d=0,m=0,S=0;const b=new Map;function C(B,D){const T=b.get(B);if(T&&T.radiusM===D)return T;const P=bs(B,D);return b.set(B,P),P}let y,p,v=null,l=null,u=null,x=null,M=!0,k=1,w=null,I=-1,H=!1,W=0,L=0,E=110,A=null,R=null,O=0,Q=0,V=null,K=null,tt=null,J=!1,N=0,z=0,ut=0,dt=0,G=null,U=0;function lt(){return v!==null||l!==null||u!==null||w!==null}function Ct(){return v?v.dtDyn:l?l.dtDyn:u?u.dtDyn:w?E:110}function bt(){return v?v.simTimeSec:l?l.simTimeSec:u?u.simTimeSec:w?L:0}async function at(){return x||(x=await Sa(),x)}function wt(B){return B==="gpu"?"GPU (WGSL)":B==="wasm"?x?x.shortLabel:"WASM (Hwy)":"CPU Ref"}function Mt(){n.clearBinding(),v&&(v.destroy(),v=null),l&&(l.destroy(),l=null),u=null,M=!0}function Pt(B=!1){w=null,I=-1,H=!1,A=null,R=null,B?pt.setRemoteServerState(!1,""):pt.setRemoteServerState(!1,"Disconnected from remote server.")}function yt(){S++,d=0,m=0,o=!1,Pt(!0),Mt(),V=null,K=null}function Bt(B,D,T){return{actualOceanFraction:D.actualOceanFraction,maxVisualElevM:D.maxVisualElevM,gridN:T,numCells:B.numCells,meanDxKm:B.meanDxM/1e3,continentCountActual:D.continentCountActual,islandCountActual:D.islandCountActual,landmassCount:D.landmassCount,landSpreadScore:D.landSpreadScore,northLandFraction:D.northLandFraction,latLandBins:D.latLandBins}}function Ot(B,D){yt(),e={...B},a=D,y=C(a,e.radiusM),p=rs(y,e),n.bindPreview(y,p),pt.setAtmosphereActive(!1),pt.updatePreviewSummary(Bt(y,p,a)),tt&&pt.updateProbe(is(tt,y,p))}function Kt(B,D){G={params:{...B},res:D},U===0&&(U=requestAnimationFrame(()=>{U=0;const T=G;G=null,T&&Ot(T.params,T.res)}))}function Lt(B,D,T){const P=performance.now();V=B,K=D;const X=us(y,B,D,T,e),ot=Math.abs(X.totalMassKg-k)/Math.max(1,k);pt.updateTelemetry(X,ot,it,Tt,y.N),pt.drawZonalChart(Es(y,D,X.declDeg,X.itczLatDeg)),tt&&pt.updateProbe(os(tt,y,p,B,D,T,e));const st=performance.now()-P;ut=ut===0?st:ut*.8+st*.2}async function _t(B,D){U!==0&&(cancelAnimationFrame(U),U=0,G=null);const T=++S;d=0,m=0,o=!1,Pt(!0),Mt(),e={...B},a=D,y=C(a,e.radiusM),p=rs(y,e),pt.updatePreviewSummary(Bt(y,p,a));const P=new Cn(y,e,{enablePhysics:!0,enableHyperdiff:!0});if(k=P.computeSummary().totalMassKg,s==="gpu"){const st=await Tn.create(n.device,y,e,{dtDyn:P.dtDyn,physicsInterval:P.physicsInterval,enablePhysics:!0,enableHyperdiff:!0});if(T!==S){st.destroy();return}v=st,v.uploadFromCpu(P),n.bindSolver(v,p.visualElevM)}else if(s==="wasm"){const st=await at();if(T!==S)return;const rt=st.createEngine();rt.buildGrid(a,e,{dtDyn:P.dtDyn,physicsInterval:P.physicsInterval,enablePhysics:!0,enableHyperdiff:!0}),rt.uploadFromCpu(P,p),l=rt,n.bindWasm(y,p.visualElevM,!0);const{surf2d:ht,diag2d:j}=l.packRender2D(),et=l.packRender3D();n.uploadWasmFrame(ht,j,et),M=!1}else u=P,n.bindWasm(y,p.visualElevM,!0),n.uploadWasmFrame(u.surf2d,u.diag2d,u.state3d),M=!1;pt.setBackendState(s,wt(s)),V=Float32Array.from(P.surf2d),K=Float32Array.from(P.diag2d),pt.setAtmosphereActive(!0,o),Lt(V,K,bt()),q=s==="gpu"?a>=96?6:12:s==="wasm"?2:1,F=performance.now();const X=Math.round(86400/Ct()),ot=s==="gpu"?6:s==="wasm"?1.5:.25;d=Math.max(6,Math.round(X*ot)),m=d,pt.setJumpStatus(`Spinning up atmosphere (${ot} simulated days on ${wt(s)})...`)}async function Ht(B){if(B===s)return;if(!lt()){s=B,B==="wasm"&&await at(),pt.setBackendState(s,wt(s));return}const D=++S;d=0,m=0;let T,P,X,ot=null,st=null,rt=0;const ht=bt();let j=0;const et=Ct();if(v){j=v.stepCount;const Y=await v.readbackFullState();if(D!==S)return;T=Y.state3d,P=Y.surf2d,X=Y.diag2d,ot=Y.oceanMixDepth,st=Y.prevPs,rt=Y.prevPsTimeSec}else if(l){j=l.stepCount;const{surf2d:Y,diag2d:St}=l.packRender2D();P=Float32Array.from(Y),X=Float32Array.from(St),T=Float32Array.from(l.packRender3D()),ot=l.getOceanMixArray()}else if(u)j=u.stepCount,T=Float32Array.from(u.state3d),P=Float32Array.from(u.surf2d),X=Float32Array.from(u.diag2d),ot=Float32Array.from(u.oceanMixDepth),st=Float32Array.from(u.prevPs),rt=u.prevPsTimeSec;else if(w){s=B;const{bytes:Y}=await w.downloadCheckpoint();if(D!==S)return;await Dt(Y,B);return}else return;if(B==="wasm"){try{await at()}catch(Y){console.error("[WindSim Weather] Failed to load WASM weather runtime:",Y),pt.setJumpStatus(`WASM load failed: ${String(Y)}`);return}if(D!==S)return}if(Mt(),s=B,B==="gpu"){const Y=new Cn(y,e,{dtDyn:et,enablePhysics:!0,enableHyperdiff:!0});Y.state3d.set(T),Y.surf2d.set(P),Y.diag2d.set(X),ot&&Y.oceanMixDepth.set(ot),st&&Y.prevPs.set(st),Y.prevPsTimeSec=rt||ht,Y.simTimeSec=ht,Y.stepCount=j;const St=await Tn.create(n.device,y,e,{dtDyn:et,physicsInterval:Y.physicsInterval,enablePhysics:!0,enableHyperdiff:!0});if(D!==S){St.destroy();return}v=St,v.uploadFromCpu(Y),n.bindSolver(v,p.visualElevM),q=a>=96?6:12}else if(B==="wasm"){const Y=x.createEngine();Y.buildGrid(a,e,{dtDyn:et,physicsInterval:3,enablePhysics:!0,enableHyperdiff:!0}),Y.importSurfaceFromGrid(y,p),Y.uploadStateAoS(T,P,ot,X,ht,j),l=Y,n.bindWasm(y,p.visualElevM,!1);const{surf2d:St,diag2d:Rt}=l.packRender2D();n.uploadWasmFrame(St,Rt,T),M=!1,q=a>=96?1:2}else{const Y=new Cn(y,e,{dtDyn:et,enablePhysics:!0,enableHyperdiff:!0});Y.state3d.set(T),Y.surf2d.set(P),Y.diag2d.set(X),ot&&Y.oceanMixDepth.set(ot),st&&Y.prevPs.set(st),Y.prevPsTimeSec=rt||ht,Y.simTimeSec=ht,Y.stepCount=j,u=Y,n.bindWasm(y,p.visualElevM,!1),n.uploadWasmFrame(u.surf2d,u.diag2d,u.state3d),M=!1,q=1}pt.setBackendState(s,wt(s)),pt.setJumpStatus(""),gt=0,xt=performance.now(),Lt(P,X,ht)}function It(B,D,T){const P=String(Math.floor(Math.max(0,T)/86400)).padStart(3,"0");return`windsim_C${B}_s${D}_d${P}.wsck`}function Ft(B,D){const T=new ArrayBuffer(B.byteLength);new Uint8Array(T).set(B);const P=new Blob([T],{type:"application/octet-stream"}),X=URL.createObjectURL(P),ot=document.createElement("a");ot.href=X,ot.download=D,document.body.appendChild(ot),ot.click(),ot.remove(),setTimeout(()=>URL.revokeObjectURL(X),5e3)}async function Gt(){if(w)return await w.downloadCheckpoint();if(v){const B=await v.readbackFullState(),D=Ms(y,p);return{bytes:Cs({gridN:y.N,numCells:y.numCells,physicsInterval:v.physicsInterval,enablePhysics:v.enablePhysics,enableHyperdiff:v.enableHyperdiff,dtDyn:v.dtDyn,nu4:v.nu4,simTimeSec:v.simTimeSec,prevPsTimeSec:B.prevPsTimeSec,stepCount:v.stepCount,params:e,...D,state3d:B.state3d,surf2d:B.surf2d,oceanMixDepth:B.oceanMixDepth,prevPs:B.prevPs,diag2d:B.diag2d}),filename:It(y.N,e.seed,v.simTimeSec)}}if(l)return{bytes:l.serializeCheckpoint(),filename:It(y.N,e.seed,l.simTimeSec)};if(u){const B=Ms(y,p);return{bytes:Cs({gridN:y.N,numCells:y.numCells,physicsInterval:u.physicsInterval,enablePhysics:u.enablePhysics,enableHyperdiff:u.enableHyperdiff,dtDyn:u.dtDyn,nu4:u.nu4,simTimeSec:u.simTimeSec,prevPsTimeSec:u.prevPsTimeSec,stepCount:u.stepCount,params:e,...B,state3d:u.state3d,surf2d:u.surf2d,oceanMixDepth:u.oceanMixDepth,prevPs:u.prevPs,diag2d:u.diag2d}),filename:It(y.N,e.seed,u.simTimeSec)}}throw new Error("Launch a simulation first before exporting a checkpoint.")}async function Dt(B,D){const T=performance.now(),P=Ps(B);if(!as(P.gridN))throw new Error(`Unsupported UI grid resolution C${P.gridN} (expected C48, C64, or C96).`);const X=++S;d=0,m=0,o=!1;const ot=D??s;if(ot==="wasm"&&(await at(),X!==S))return"Cancelled.";if(Pt(!0),Mt(),s=ot,a=P.gridN,e={...P.params},y=C(a,e.radiusM),p=ss(y,P),s==="gpu"){const et=new Cn(y,e,{dtDyn:P.dtDyn,physicsInterval:P.physicsInterval,enablePhysics:P.enablePhysics,enableHyperdiff:P.enableHyperdiff});et.state3d.set(P.state3d),et.surf2d.set(P.surf2d),et.diag2d.set(P.diag2d),et.oceanMixDepth.set(P.oceanMixDepth),et.prevPs.set(P.prevPs),et.prevPsTimeSec=P.prevPsTimeSec,et.simTimeSec=P.simTimeSec,et.stepCount=P.stepCount;const Y=await Tn.create(n.device,y,e,{dtDyn:P.dtDyn,physicsInterval:P.physicsInterval,enablePhysics:P.enablePhysics,enableHyperdiff:P.enableHyperdiff});if(X!==S)return Y.destroy(),"Cancelled.";v=Y,v.uploadFromCpu(et),n.bindSolver(v,p.visualElevM),q=a>=96?6:12}else if(s==="wasm"){const et=x.createEngine();if(et.buildGrid(a,e,{dtDyn:P.dtDyn,physicsInterval:P.physicsInterval,enablePhysics:P.enablePhysics,enableHyperdiff:P.enableHyperdiff}),!et.deserializeCheckpoint(B))throw et.destroy(),new Error("WASM C++ engine rejected WSCK checkpoint.");l=et,n.bindWasm(y,p.visualElevM,!0);const{surf2d:Y,diag2d:St}=l.packRender2D(),Rt=l.packRender3D();n.uploadWasmFrame(Y,St,Rt),M=!1,q=a>=96?1:2}else{const et=new Cn(y,e,{dtDyn:P.dtDyn,physicsInterval:P.physicsInterval,enablePhysics:P.enablePhysics,enableHyperdiff:P.enableHyperdiff});et.state3d.set(P.state3d),et.surf2d.set(P.surf2d),et.diag2d.set(P.diag2d),et.oceanMixDepth.set(P.oceanMixDepth),et.prevPs.set(P.prevPs),et.prevPsTimeSec=P.prevPsTimeSec,et.simTimeSec=P.simTimeSec,et.stepCount=P.stepCount,u=et,n.bindWasm(y,p.visualElevM,!0),n.uploadWasmFrame(u.surf2d,u.diag2d,u.state3d),M=!1,q=1}k=us(y,P.surf2d,P.diag2d,P.simTimeSec,e).totalMassKg,V=Float32Array.from(P.surf2d),K=Float32Array.from(P.diag2d),pt.syncFromLoadedWorld(e,a,Bt(y,p,a)),pt.setBackendState(s,wt(s)),pt.setAtmosphereActive(!0,o),pt.setJumpStatus(""),Lt(V,K,P.simTimeSec);const rt=performance.now()-T,ht=(B.byteLength/(1024*1024)).toFixed(2),j=(P.simTimeSec/86400).toFixed(2);return`Loaded WSCK (${ht} MB in ${rt.toFixed(0)} ms): C${P.gridN} · Day ${j} · Step ${P.stepCount} on ${wt(s)}`}function Yt(B,D,T){const P=B.server,X=P.paused?"PAUSED":P.targetSpeedRt<=0?`MAX (${P.effectiveRt.toFixed(0)}× RT)`:`${P.targetSpeedRt.toFixed(0)}× RT (${P.effectiveRt.toFixed(1)}× actual)`;return[`LIVE [${P.role==="viewer"?"READ-ONLY":"ADMIN"}] ${P.target} (${P.threads}T) · C${B.world.gridN} · ${X}`,`Step ${B.world.stepCount} · ${P.msPerStep.toFixed(1)} ms/st · ${P.persistentRamMb.toFixed(1)} MB RAM`,`Owner Slab: ${D.toFixed(0)} KB @ ${T.toFixed(0)} ms RTT`].join(`
`)}async function Ut(B,D=!1){if(!(H||B!==w)){H=!0;try{const{status:T,latencyMs:P}=await B.fetchStatus();if(B!==w)return;const X=T.world.gridN;if(!as(X))throw new Error(`Server grid C${X} is outside UI resolutions (C48/C64/C96).`);if(D||T.server.worldVersion!==I||!A||!R||a!==X){const ht=await B.fetchGeography();if(B!==w)return;a=X,e={...T.world.params},y=C(a,e.radiusM),p=ss(y,ht.geo),A=new Float32Array(y.numCells*mt),R=new Float32Array(y.numCells*Zt),I=ht.worldVersion,k=T.summary.totalMassKg>0?T.summary.totalMassKg:1,n.bindWasm(y,p.visualElevM,!0),pt.syncFromLoadedWorld(e,a,Bt(y,p,a)),pt.setAtmosphereActive(!0,T.server.paused)}const st=await B.fetchOwnerSlab(y,A,R);if(B!==w)return;L=st.simTimeSec,E=T.world.dtDyn,O=st.bytes/1024,Q=P+st.latencyMs,n.uploadWasmFrame(A,R,null),V=A,K=R,pt.updateTelemetry(T.summary,0,it,T.server.stepsPerSec,y.N),pt.drawZonalChart(Es(y,R,T.summary.declDeg,T.summary.itczLatDeg)),tt&&pt.updateProbe(os(tt,y,p,A,R,L,e)),pt.setRemoteServerState(!0,Yt(T,O,Q),T.server.paused,T.server.targetSpeedRt,T.server.role??"admin")}finally{H=!1}}}async function Nt(B,D){if(w)return Pt(!1),Ot(e,a),!1;const T=B.trim();if(!T)throw new Error("Enter a server URL (e.g. http://localhost:8787).");const P=new $n(T,D);return await P.fetchStatus(),S++,d=0,m=0,Mt(),w=P,I=-1,await Ut(P,!0),W=performance.now(),!0}async function kt(){const D=ds(e.seed);D.oceanFraction=.68;const T=bs(16,D.radiusM),P=rs(T,D),X=new Cn(T,D,{enablePhysics:!0,enableHyperdiff:!0}),ot=await Tn.create(n.device,T,D,{dtDyn:X.dtDyn,physicsInterval:X.physicsInterval,enablePhysics:!0,enableHyperdiff:!0});ot.uploadFromCpu(X);const st=await at(),rt=st.createEngine();rt.buildGrid(16,D,{dtDyn:X.dtDyn,physicsInterval:X.physicsInterval,enablePhysics:!0,enableHyperdiff:!0}),rt.uploadFromCpu(X,P);const ht=6,j=performance.now();X.stepMany(ht);const et=performance.now()-j,Y=performance.now();rt.stepMany(ht);const St=rt.packRender2D(),Rt=rt.packRender3D(),jt=performance.now()-Y,Jt=performance.now();ot.stepMany(ht);const Xt=await ot.readbackFullState(),de=performance.now()-Jt,te=Ls(T.numCells,X.state3d,X.surf2d,X.diag2d,Rt,St.surf2d,St.diag2d),ue=Ls(T.numCells,X.state3d,X.surf2d,X.diag2d,Xt.state3d,Xt.surf2d,Xt.diag2d);return ot.destroy(),rt.destroy(),`C16×12 (${ht} RK3+Phys steps · ${st.shortLabel}):
CPU ${et.toFixed(1)}ms · WASM ${jt.toFixed(1)}ms (${(et/Math.max(.1,jt)).toFixed(1)}×) · GPU ${de.toFixed(1)}ms
WASM vs CPU:
  ps ${te.psRelPct.toExponential(2)}% · θ ${te.thRelPct.toExponential(2)}%
  v  ${te.vRelPct.toExponential(2)}% (${te.maxVErr.toExponential(2)} m/s) · CAPE ${te.maxCapeDiff.toFixed(2)} J/kg
GPU  vs CPU:
  ps ${ue.psRelPct.toExponential(2)}% · θ ${ue.thRelPct.toExponential(2)}%
  v  ${ue.vRelPct.toExponential(2)}% (${ue.maxVErr.toExponential(2)} m/s) · CAPE ${ue.maxCapeDiff.toFixed(2)} J/kg`}async function ne(){if(!lt())return"Build the atmosphere first to profile solver execution.";h=!0;const B=it,D=Tt;try{const T=Ke(bt(),e),P=await n.profileFrame(c,i,T,e.axialTiltDeg*Math.PI/180,tt,4),X=P.particlesGpuMs+P.renderPassGpuMs;if(v){const ot=v,st=Math.max(6,q),rt=await ot.profileSteps(st,6);if(ot!==v)return"Profile aborted (planet rebuilt).";const ht=rt.singlePassMsPerStep*st+X,j=ht>0?st*1e3/ht:0,et=[`GPU Profile C${rt.gridN}×12 (${rt.numCells.toLocaleString()} cols)`,`Adapter: ${n.adapterDesc}`,`Timers: ${rt.usedTimestampQuery?"timestamp-query (HW GPU)":"queue wall-clock fallback"}`,`Live: ${B.toFixed(0)} FPS · ${D.toFixed(0)} st/s (cap ${q}/fr)`,`Batch(${st} st): ${(rt.singlePassMsPerStep*st).toFixed(2)} ms (${rt.singlePassMsPerStep.toFixed(2)} ms/st)`,`Compute ceiling: ${rt.singlePassMaxStepsPerSec.toFixed(0)} st/s`,`Compute+Render est: ${j.toFixed(0)} st/s (${ht.toFixed(1)} ms/fr)`,"","NWP Kernels (ms/step · % · ms/call):"];for(const St of rt.kernels){const Rt=St.name.replace("computeHydrostatic","Hydrostatic").replace("computeGradients","Gradients").replace("computeFluxAndStage","Flux+Stage").replace("hyperdiffPrep","HD Prep").replace("hyperdiffLap","HD Lap").replace("hyperdiffApply","HD Apply").replace("computeOceanHeatDiff","OceanDiff").replace("stepColumnPhysics","ColPhysics").replace("snapshotBarometer","BaroSnap");et.push(`  ${Rt.padEnd(12)} ${St.msPerStep.toFixed(2).padStart(5)}ms ${St.pct.toFixed(1).padStart(4)}% (${St.msPerCall.toFixed(2)}×${(St.calls/rt.profiledSteps).toFixed(2).replace(/\.00$/,"")})`)}et.push(`  Sum kernels  ${rt.sumKernelsMsPerStep.toFixed(2).padStart(5)}ms (split wall ${rt.splitPassWallMsPerStep.toFixed(2)}ms)`,"",`Render (${P.canvasW}×${P.canvasH}, ${(P.streamlineCount/1e3).toFixed(0)}k streams):`,`  Particles    ${P.particlesGpuMs.toFixed(2).padStart(5)}ms/fr`,`  Globe 4×MSAA ${P.renderPassGpuMs.toFixed(2).padStart(5)}ms/fr  (tot ${X.toFixed(2)}ms)`,`CPU: enc ${z.toFixed(2)}ms · tel ${ut.toFixed(1)}ms · rb ${dt.toFixed(0)}ms`);const Y=et.join(`
`);return console.log(`[WindSim GPU Profile]
`+Y),Y}if(l){const ot=a>=96?3:6,st=performance.now();l.stepMany(ot);const rt=(performance.now()-st)/ot,ht=performance.now(),{surf2d:j,diag2d:et}=l.packRender2D();n.uploadWasmFrame(j,et,null);const Y=performance.now()-ht,St=performance.now(),Rt=l.packRender3D();n.uploadWasmFrame(j,et,Rt);const jt=performance.now()-St,Jt=1e3/Math.max(.01,rt),Xt=l.dtDyn*1e3/Math.max(.01,rt),de=[`${l.runtime.label} Profile C${a}×12 (${y.numCells.toLocaleString()} cols)`,`Live: ${B.toFixed(0)} FPS · ${D.toFixed(1)} st/s (0 GPU NWP dispatches)`,`Step (${ot}-st avg): ${rt.toFixed(2)} ms/st (${Jt.toFixed(1)} st/s · ${Xt.toFixed(0)}× RT)`,`Selective GPU Upload: 2D ${Y.toFixed(2)} ms · 2D+3D ${jt.toFixed(2)} ms`,`Render (${P.canvasW}×${P.canvasH}, ${(P.streamlineCount/1e3).toFixed(0)}k streams): ${X.toFixed(2)} ms/fr`].join(`
`);return console.log(`[WindSim WASM Profile]
`+de),de}if(u){const st=performance.now();u.stepMany(3);const rt=(performance.now()-st)/3,ht=u.dtDyn*1e3/Math.max(.01,rt);return[`CPU Ref Profile C${a}×12 (${y.numCells.toLocaleString()} cols)`,`Step (3-st avg): ${rt.toFixed(1)} ms/st (${ht.toFixed(0)}× RT)`,`Render GPU: ${X.toFixed(2)} ms/fr`].join(`
`)}return"No active solver."}finally{h=!1,$=performance.now()}}const pt=new ka(t,e,a,i,r,{onPreviewConfigChange:(B,D)=>{Kt(B,D)},onParamsLiveUpdate:B=>{e={...B},v==null||v.updateParams(e),l==null||l.updateParams(e),u&&(u.params={...e})},onBuildAtmosphere:(B,D)=>{_t(B,D)},onReturnToPreview:()=>{Ot(e,a)},onRenderOptionsChange:B=>{const D=i.vizMode===1&&i.windLevel>0,T=B.vizMode===1&&B.windLevel>0;i=B,!D&&T&&(l||u)&&(M=!0)},onSpeedChange:B=>{r=B},onTogglePause:()=>(o=!o,o),onJumpDays:B=>{if(!lt())return;const D=Math.round(B*86400/Ct());d+=D,m=d,pt.setJumpStatus(`Fast-forwarding +${B} simulated days...`)},onBackendChange:B=>{Ht(B)},onRunParityCheck:kt,onRunGpuProfile:ne,onExportCheckpoint:async()=>{const B=performance.now(),{bytes:D,filename:T}=await Gt();Ft(D,T);const P=performance.now()-B,X=(D.byteLength/(1024*1024)).toFixed(2);return`Exported ${T} (${X} MB in ${P.toFixed(0)} ms)`},onImportCheckpoint:async B=>await Dt(B),onPreviewCheckpoint:(B,D)=>{const T=Ps(B);if(!as(T.gridN))throw new Error(`Unsupported UI grid resolution C${T.gridN} (expected C48, C64, or C96).`);const P=C(T.gridN,T.params.radiusM),X=ss(P,T);return y=P,p=X,n.bindPreview(P,X),pt.updatePreviewSummary(Bt(P,X,T.gridN)),tt&&pt.updateProbe(is(tt,P,X)),{filename:D,byteLength:B.byteLength,gridN:T.gridN,seed:T.params.seed,simTimeSec:T.simTimeSec,stepCount:T.stepCount,oceanFraction:X.actualOceanFraction,axialTiltDeg:T.params.axialTiltDeg,yearDays:T.params.yearDays,diurnalCycle:T.params.diurnalCycle,enablePhysics:T.enablePhysics}},onClearCheckpointPreview:()=>{Ot(e,a)},onResumeCheckpoint:async(B,D)=>await Dt(B,D),onProbeServer:async(B,D)=>{const T=B.trim();if(!T)throw new Error("Enter a server URL (e.g. http://127.0.0.1:8787).");return await new $n(T,D).fetchStatus()},onServerConnectToggle:async(B,D)=>await Nt(B,D),onServerPushLocal:async(B,D)=>{if(w)throw new Error("Disconnect remote monitor (or pull locally) before pushing a local state.");const T=performance.now(),{bytes:P}=await Gt(),ot=await new $n(B,D).uploadCheckpoint(P),st=performance.now()-T,rt=(P.byteLength/(1024*1024)).toFixed(2),ht=(ot.world.simTimeSec/86400).toFixed(2);return`Pushed ${rt} MB WSCK to ${ot.server.target} (${ot.server.threads}T) in ${st.toFixed(0)} ms → C${ot.world.gridN} Day ${ht} Step ${ot.world.stepCount}`},onServerPullToLocal:async(B,D)=>{const T=w??new $n(B,D),{bytes:P}=await T.downloadCheckpoint();return await Dt(P)},onServerControl:async B=>{if(!w)return;const D=await w.sendControl(B);pt.setRemoteServerState(!0,Yt(D,O,Q),D.server.paused,D.server.targetSpeedRt,D.server.role??"admin"),Ut(w,!1)}});n.camera.setOnPick((B,D)=>{const T=n.camera.pickUnitSphere(B,D);if(tt=T,!T){pt.updateProbe(null);return}lt()&&V&&K?pt.updateProbe(os(T,y,p,V,K,bt(),e)):y&&p&&pt.updateProbe(is(T,y,p))}),Ot(e,a);{const B=new URLSearchParams(window.location.hash.replace(/^#/,"")),D=new URLSearchParams(window.location.search),T=(B.get("server")??D.get("server")??"").trim(),P=(B.get("token")??D.get("token")??"").trim();T&&(pt.selectSetupTab("server"),pt.setServerConnectionInputs(T,P),pt.setSetupServerStatus(`Auto-connecting to ${T}...`),Nt(T,P).catch(X=>{pt.setSetupServerStatus(`Auto-connect failed: ${String(X)}`)}))}let $=performance.now(),it=60,Z=16.7,q=a>=96?6:12,F=$,vt=0,gt=0,xt=$,Tt=0;function Et(B){const D=Math.min(500,Math.max(1,B-$)),T=Math.min(.05,D*.001);if($=B,it=it*.9+1e3/D*.1,Z=Z*.85+D*.15,w){if(!H&&B-W>=650){W=B;const X=w;Ut(X,!1).catch(ot=>{X===w&&pt.setCheckpointStatus(`Server poll warning: ${String(ot)}`)})}const P=Ke(bt(),e);n.render(c,T,i,P,e.axialTiltDeg*Math.PI/180,tt)}else if(lt()&&!h){const P=performance.now(),X=s==="gpu"?a>=96?24:36:s==="wasm"?a>=96?1:3:1,ot=Ct();let st=0,rt=!1;if(d>0)if(st=Math.min(Math.min(q,X),d),rt=st>=Math.min(q,X),d-=st,d===0)pt.setJumpStatus("");else{const Y=Math.round((m-d)/Math.max(1,m)*100);pt.setJumpStatus(`Fast-forwarding atmosphere... ${Y}%`)}else if(!o){const Y=r*3600*T;vt+=Y/ot;const St=Math.floor(vt),Rt=Math.min(q,X);st=Math.min(Rt,St),rt=St>=Rt,vt-=st,vt>Rt&&(vt=0)}B-F>=150&&(rt&&Z<26&&q<X?(q++,F=B):st>1&&Z>44&&q>1&&(q--,F=B));const ht=i.vizMode===1&&i.windLevel>0;if(v)st>0&&(v.stepMany(st),gt+=st);else if(l){if(st>0){l.stepMany(st),gt+=st,M=!0;const{surf2d:Y,diag2d:St}=l.packRender2D(),Rt=ht?l.packRender3D():null;n.uploadWasmFrame(Y,St,Rt),ht&&(M=!1)}else if(ht&&M){const{surf2d:Y,diag2d:St}=l.packRender2D(),Rt=l.packRender3D();n.uploadWasmFrame(Y,St,Rt),M=!1}}else u&&(st>0?(u.stepMany(st),gt+=st,M=!0,n.uploadWasmFrame(u.surf2d,u.diag2d,ht?u.state3d:null),ht&&(M=!1)):ht&&M&&(n.uploadWasmFrame(u.surf2d,u.diag2d,u.state3d),M=!1));B-xt>=500&&(Tt=gt*1e3/(B-xt),gt=0,xt=B);const j=Ke(bt(),e);n.render(c,T,i,j,e.axialTiltDeg*Math.PI/180,tt);const et=performance.now()-P;if(z=z===0?et:z*.9+et*.1,v){if(!J&&B-N>=260){J=!0,N=B;const Y=performance.now(),St=v,Rt=St.simTimeSec;St.readbackSurfaceAndDiag().then(({surf2d:jt,diag2d:Jt})=>{if(St!==v)return;const Xt=performance.now()-Y;dt=dt===0?Xt:dt*.8+Xt*.2,Lt(jt,Jt,Rt)}).catch(()=>{}).finally(()=>{J=!1})}}else B-N>=260&&(N=B,l?Lt(l.surf2dOut,l.diag2dOut,l.simTimeSec):u&&Lt(u.surf2d,u.diag2d,u.simTimeSec))}else if(!lt()){const P=Ke(0,e);n.render(c,T,i,P,e.axialTiltDeg*Math.PI/180,tt)}requestAnimationFrame(Et)}requestAnimationFrame(Et)}Aa();
