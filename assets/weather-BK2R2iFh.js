var aa=Object.defineProperty;var sa=(v,t,n)=>t in v?aa(v,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):v[t]=n;var f=(v,t,n)=>sa(v,typeof t!="symbol"?t+"":t,n);import{v as an,o as oa,p as ra,q as ia}from"./mat-BsJkWru6.js";const kn=6,Lt=32,xn=16;function Dn(v,t,n){const e=Math.tan(t),s=Math.tan(n);let a=0,i=0,r=0;switch(v){case 0:a=1,i=e,r=s;break;case 1:a=-e,i=1,r=s;break;case 2:a=-1,i=-e,r=s;break;case 3:a=e,i=-1,r=s;break;case 4:a=-s,i=e,r=1;break;default:a=s,i=e,r=-1;break}const l=1/Math.hypot(a,i,r);return[a*l,i*l,r*l]}function la(v,t,n,e){const s=Math.abs(v),a=Math.abs(t),i=Math.abs(n);let r=0,l=0,d=0;s>=a&&s>=i?v>=0?(r=0,l=t/v,d=n/v):(r=2,l=t/v,d=-n/v):a>=s&&a>=i?t>=0?(r=1,l=-v/t,d=n/t):(r=3,l=-v/t,d=-n/t):n>=0?(r=4,l=t/n,d=-v/n):(r=5,l=-t/n,d=-v/n);const u=Math.atan(l),h=Math.atan(d),g=(u/(Math.PI*.25)*.5+.5)*e,m=(h/(Math.PI*.25)*.5+.5)*e,p=Math.max(0,Math.min(e-1,Math.floor(g))),x=Math.max(0,Math.min(e-1,Math.floor(m)));return{face:r,fi:g,fj:m,i:p,j:x}}function Fn(v,t,n,e){const{face:s,i:a,j:i}=la(v,t,n,e);return(s*e+i)*e+a}function In(v,t,n){const e=t[1]*n[2]-t[2]*n[1],s=t[2]*n[0]-t[0]*n[2],a=t[0]*n[1]-t[1]*n[0],i=v[0]*e+v[1]*s+v[2]*a,r=v[0]*t[0]+v[1]*t[1]+v[2]*t[2],l=t[0]*n[0]+t[1]*n[1]+t[2]*n[2],d=n[0]*v[0]+n[1]*v[1]+n[2]*v[2];return 2*Math.atan2(i,1+r+l+d)}function Ue(v,t,n,e){const s=(t/e*2-1)*(Math.PI*.25),a=(n/e*2-1)*(Math.PI*.25);return Dn(v,s,a)}function ca(v,t,n,e){const s=((t+.5)/e*2-1)*(Math.PI*.25),a=((n+.5)/e*2-1)*(Math.PI*.25);return Dn(v,s,a)}function Vn(v,t){const n=kn*v*v,e=new Float32Array(n*Lt),s=new Float32Array(n*4*xn),a=new Uint32Array(n*4),i=new Uint8Array(n*4),r=new Float32Array(n),l=new Float32Array(n),d=new Float32Array(n),u=new Float64Array(n*3),h=t*t;for(let c=0;c<kn;c++)for(let M=0;M<v;M++)for(let k=0;k<v;k++){const y=(c*v+M)*v+k,B=ca(c,k,M,v);u[y*3+0]=B[0],u[y*3+1]=B[1],u[y*3+2]=B[2];const b=Ue(c,k,M,v),w=Ue(c,k+1,M,v),N=Ue(c,k+1,M+1,v),K=Ue(c,k,M+1,v),T=(In(b,w,N)+In(b,N,K))*h;d[y]=T;const A=Math.max(-1,Math.min(1,B[2])),P=Math.asin(A),L=Math.atan2(B[1],B[0]);r[y]=P,l[y]=L;const R=Math.hypot(B[0],B[1]);let V,W,O;R>1e-8?(V=-B[1]/R,W=B[0]/R,O=0):(V=0,W=1,O=0);const j=B[1]*O-B[2]*W,nt=B[2]*V-B[0]*O,X=B[0]*W-B[1]*V,U=1/Math.hypot(j,nt,X),E=y*Lt;e[E+0]=B[0],e[E+1]=B[1],e[E+2]=B[2],e[E+3]=T,e[E+4]=V,e[E+5]=W,e[E+6]=O,e[E+7]=A,e[E+8]=j*U,e[E+9]=nt*U,e[E+10]=X*U,e[E+11]=1/T,e[E+12]=0,e[E+13]=0,e[E+14]=.07,e[E+15]=5e-4}const g=[1,-1,0,0],m=[0,0,1,-1];let p=1/0;for(let c=0;c<kn;c++)for(let M=0;M<v;M++)for(let k=0;k<v;k++){const y=(c*v+M)*v+k,B=u[y*3+0],b=u[y*3+1],w=u[y*3+2],N=Ue(c,k,M,v),K=Ue(c,k+1,M,v),I=Ue(c,k+1,M+1,v),T=Ue(c,k,M+1,v),A=[[K,I],[T,N],[I,T],[N,K]],P=y*Lt,L=e[P+4],R=e[P+5],V=e[P+6],W=e[P+8],O=e[P+9],j=e[P+10];let nt=0,X=0,U=0;const E=new Float64Array(4),z=new Float64Array(4),q=new Float64Array(4);for(let _=0;_<4;_++){const[tt,at]=A[_];let J=tt[0]+at[0],et=tt[1]+at[1],vt=tt[2]+at[2];const gt=1/Math.hypot(J,et,vt);J*=gt,et*=gt,vt*=gt;const ft=Math.max(-1,Math.min(1,tt[0]*at[0]+tt[1]*at[1]+tt[2]*at[2])),mt=t*Math.acos(ft),Ft=at[0]-tt[0],Nt=at[1]-tt[1],Pt=at[2]-tt[2];let ht=Nt*vt-Pt*et,lt=Pt*J-Ft*vt,bt=Ft*et-Nt*J;const Bt=1/Math.hypot(ht,lt,bt);ht*=Bt,lt*=Bt,bt*=Bt;const Ct=k+g[_],Et=M+m[_];let pt;if(Ct>=0&&Ct<v&&Et>=0&&Et<v)pt=(c*v+Et)*v+Ct;else{const ce=.35*Math.PI*.5/v,Pe=J+ht*ce,Ce=et+lt*ce,Be=vt+bt*ce,we=1/Math.hypot(Pe,Ce,Be);pt=Fn(Pe*we,Ce*we,Be*we,v)}if(pt===y)throw new Error(`Cubed-sphere topology error: self-neighbor at f=${c}, i=${k}, j=${M}, dir=${_}`);a[y*4+_]=pt;const te=u[pt*3+0],Xt=u[pt*3+1],Wt=u[pt*3+2];if(ht*(te-B)+lt*(Xt-b)+bt*(Wt-w)<=0)throw new Error(`Cubed-sphere outward normal inverted at cell ${y} dir ${_}`);const dt=Math.max(-1,Math.min(1,B*te+b*Xt+w*Wt)),F=t*Math.acos(dt);F<p&&(p=F);const ct=te-B,Ut=Xt-b,zt=Wt-w,It=ct*J+Ut*et+zt*vt;let Ot=ct-It*J,Yt=Ut-It*et,Ht=zt-It*vt;const Jt=1/Math.hypot(Ot,Yt,Ht);Ot*=Jt,Yt*=Jt,Ht*=Jt;const rt=Ot*ht+Yt*lt+Ht*bt,it=Math.max(-1,Math.min(1,B*J+b*et+w*vt)),ee=t*Math.acos(it);let Vt=J-it*B,Tt=et-it*b,yt=vt-it*w;const kt=ee/Math.max(1e-12,Math.hypot(Vt,Tt,yt));Vt*=kt,Tt*=kt,yt*=kt;const Q=(y*4+_)*xn;s[Q+0]=ht,s[Q+1]=lt,s[Q+2]=bt,s[Q+3]=mt,s[Q+4]=J,s[Q+5]=et,s[Q+6]=vt,s[Q+7]=F,s[Q+8]=Ot,s[Q+9]=Yt,s[Q+10]=Ht,s[Q+11]=pt,s[Q+12]=Vt,s[Q+13]=Tt,s[Q+14]=yt,s[Q+15]=rt;let Gt=te-dt*B,$t=Xt-dt*b,ae=Wt-dt*w;const le=F/Math.max(1e-12,Math.hypot(Gt,$t,ae));Gt*=le,$t*=le,ae*=le;const ge=Gt*L+$t*R+ae*V,xe=Gt*W+$t*O+ae*j,be=1/(F*F);E[_]=ge,z[_]=xe,q[_]=be,nt+=be*ge*ge,X+=be*ge*xe,U+=be*xe*xe,e[P+16+_*4+3]=mt/F}const D=1/(nt*U-X*X),Y=U*D,Z=-X*D,ot=nt*D;for(let _=0;_<4;_++){const tt=q[_],at=(Y*E[_]+Z*z[_])*tt,J=(Z*E[_]+ot*z[_])*tt,et=at*L+J*W,vt=at*R+J*O,gt=at*V+J*j;e[P+16+_*4+0]=et,e[P+16+_*4+1]=vt,e[P+16+_*4+2]=gt}}for(let c=0;c<n;c++)for(let M=0;M<4;M++){const k=a[c*4+M];let y=-1;for(let B=0;B<4;B++)if(a[k*4+B]===c){y=B;break}if(y<0)throw new Error(`Cubed-sphere reciprocity failed between cell ${c} (dir ${M}) and ${k}`);i[c*4+M]=y}const x=Math.sqrt(4*Math.PI*h/n);return{N:v,numCells:n,radiusM:t,meanDxM:x,minDxM:p,cellGeom:e,edgeGeom:s,neighborIdx:a,neighborRevDir:i,latRad:r,lonRad:l,areaM2:d}}const C=12,pn=3,fn=5,qn=6,da=8,ua=C-1,Dt=287.05,on=461.5,_n=Dt/on,fe=1004.5,ke=Dt/fe,ne=2501e3,_t=9.80665,Bn=5670374e-14,Rt=1e5,Ln=101325,sn=288,jn=1025,Zn=3990,Le=new Float32Array([.02,.075,.145,.215,.26,.265,.235,.18,.125,.075,.035,.01,0]),Se=new Float32Array([0,0,.005,.03,.095,.205,.355,.515,.66,.785,.885,.955,1]);function En(v){const t=28*(v/365.25);return Math.max(3.5,Math.min(60,t))}function On(v=1337){return{seed:v,radiusM:6371e3,dayLengthSec:86400,yearDays:90,axialTiltDeg:23.4,solarConstant:1361,oceanMixedLayerM:En(90),autoScaleOceanDepth:!0,oceanFraction:.95,maxMountainM:3600,numPlates:9,diurnalCycle:!0,initialDayOfYear:0}}function Xn(v){let t=v>>>0||1;return()=>{t|=0,t=t+1831565813|0;let n=Math.imul(t^t>>>15,1|t);return n=n+Math.imul(n^n>>>7,61|n)^n,((n^n>>>14)>>>0)/4294967296}}function Jn(v,t=6371e3){const s=.62*(Math.PI*.5/v*t*Math.SQRT1_2)/(Math.SQRT2*430);return Math.max(20,Math.floor(s/5)*5)}function Fe(v,t){const n=t.yearDays*t.dayLengthSec,e=t.initialDayOfYear*t.dayLengthSec,s=v+e,a=2*Math.PI*s/n,i=t.axialTiltDeg*Math.PI/180,r=Math.sin(i)*Math.sin(a),l=Math.asin(Math.max(-.999,Math.min(.999,r))),d=Math.cos(l),u=(v%t.dayLengthSec+t.dayLengthSec)%t.dayLengthSec/t.dayLengthSec,h=-2*Math.PI*u,g=d*Math.cos(h),m=d*Math.sin(h),p=r,x=(s/t.dayLengthSec%t.yearDays+t.yearDays)%t.yearDays,c=u*24;return{sunX:g,sunY:m,sunZ:p,declRad:l,dayOfYear:x,hourOfDay:c}}const St=8,st=4,me=16,Qe=24;function ha(v){const t=Math.max(-80,Math.min(60,v-273.15));return 611.2*Math.exp(17.67*t/(t+243.5))}function Zt(v,t){const n=Math.min(.5*t,ha(v));return _n*n/Math.max(1,t-(1-_n)*n)}function Hn(v,t,n,e){const s=v*Math.pow(Math.max(1e-6,e/n),ke),a=Zt(s,e);if(t<=a)return[s,t];const i=Zt(v,n);let r=n,l=v;if(t<i&&i>a*1.0001){const g=Math.max(1e-6,Math.log(i/Math.max(1e-8,a))),m=Math.max(0,Math.min(1,Math.log(i/Math.max(1e-8,t))/g));r=n*Math.pow(Math.max(1e-6,e/n),m),l=v*Math.pow(Math.max(1e-6,r/n),ke)}let d=l,u=r;const h=Math.log(Math.max(1e-6,e/u))*.5;for(let g=0;g<2;g++){const m=u*Math.exp(.5*h),p=Zt(d,u),x=(Dt*d+ne*p)/(fe+ne*ne*p/(on*d*d)),c=Math.max(170,d+.5*h*x),M=Zt(c,m),k=(Dt*c+ne*M)/(fe+ne*ne*M/(on*c*c));d=Math.max(170,d+h*k),u*=Math.exp(h)}return[d,Zt(d,e)]}function Ke(v,t){const n=Le[t]*Rt+Se[t]*v,e=Le[t+1]*Rt+Se[t+1]*v,s=Math.max(10,e-n),a=Math.log(e/Math.max(1,n)),i=Math.max(1e-4,Math.min(.99,1-n/s*a)),r=e*Math.exp(-i);return{pTop:n,pBot:e,dp:s,alpha:i,pMid:r}}function mn(v,t,n,e){if(n>1e-12){const s=Math.max(0,v),a=n,i=s*s+2*s*a+e,r=s*s+2*a*a+s*a+e;return Math.max(0,Math.min(1,i/r))}if(n<-1e-12){const s=Math.max(0,-t),a=-n,i=s*s+2*s*a+e,r=s*s+2*a*a+s*a+e;return Math.max(0,Math.min(1,i/r))}return 1}function pa(v,t,n){return n>1e-12?Math.min(1,Math.max(0,v/n)):n<-1e-12?Math.min(1,Math.max(0,t/n)):1}class Nn{constructor(t,n,e={}){f(this,"grid");f(this,"params");f(this,"dtDyn");f(this,"physicsInterval");f(this,"enablePhysics");f(this,"enableHyperdiff");f(this,"nu4");f(this,"simTimeSec",0);f(this,"stepCount",0);f(this,"state3dSlots");f(this,"surf2dSlots");f(this,"grad3d");f(this,"diag2d");f(this,"prevPs");f(this,"prevPsTimeSec",0);f(this,"oceanTempScratch");this.grid=t,this.params={...n},this.dtDyn=e.dtDyn??Jn(t.N,n.radiusM),this.physicsInterval=Math.max(1,e.physicsInterval??3),this.enablePhysics=e.enablePhysics??!0,this.enableHyperdiff=e.enableHyperdiff??!0;const s=e.hyperdiffTauSec??36e3,a=Math.pow(t.meanDxM,4),i=.18*Math.pow(t.minDxM,4)/(64*this.dtDyn);this.nu4=Math.min(i,a/(64*s));const r=t.numCells*C*St,l=t.numCells*st;this.state3dSlots=[new Float32Array(r),new Float32Array(r),new Float32Array(r),new Float32Array(r)],this.surf2dSlots=[new Float32Array(l),new Float32Array(l),new Float32Array(l)],this.grad3d=new Float32Array(t.numCells*C*Qe),this.diag2d=new Float32Array(t.numCells*me),this.prevPs=new Float32Array(t.numCells),this.oceanTempScratch=new Float32Array(t.numCells),this.initRealisticClimate()}get state3d(){return this.state3dSlots[0]}get surf2d(){return this.surf2dSlots[0]}initIsothermalRest(t=sn){const{numCells:n,cellGeom:e}=this.grid,s=this.state3dSlots[0],a=this.surf2dSlots[0];s.fill(0),a.fill(0),this.diag2d.fill(0),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;for(let i=0;i<n;i++){const r=e[i*Lt+12],l=Ln*Math.exp(-_t*r/(Dt*t));a[i*st+0]=l,a[i*st+1]=t,a[i*st+2]=.05,a[i*st+3]=0,this.prevPs[i]=l;for(let d=0;d<C;d++){const{pMid:u}=Ke(l,d),h=t*Math.pow(Rt/u,ke),g=(i*C+d)*St;s[g+0]=0,s[g+1]=0,s[g+2]=0,s[g+3]=h,s[g+4]=0}}this.computeHydrostatic(0),this.updateDiagnostics()}initBaroclinicWaveTest(t=1){const{numCells:n,cellGeom:e,latRad:s,lonRad:a}=this.grid,i=this.state3dSlots[0],r=this.surf2dSlots[0];i.fill(0),r.fill(0),this.diag2d.fill(0),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;const l=35,d=288,u=.005,h=48e4,g=.252,m=.2,p=2*Math.PI/this.params.dayLengthSec,x=this.params.radiusM,c=Math.PI/9,M=2*Math.PI/9,y=Math.cos((1-g)*(Math.PI*.5)),B=l*Math.pow(y,1.5);for(let b=0;b<n;b++){const w=b*Lt,N=e[w+4],K=e[w+5],I=e[w+6],T=s[b],A=a[b],P=Math.sin(T),L=Math.cos(T),R=Math.sin(2*T),V=(-2*Math.pow(P,6)*(L*L+1/3)+10/63)*B,W=(8/5*Math.pow(L,3)*(P*P+2/3)-Math.PI/4)*x*p,O=B*(V+W),j=Rt*Math.exp(O/(Dt*d));r[b*st+0]=j,r[b*st+1]=d,r[b*st+2]=.05,r[b*st+3]=0,this.prevPs[b]=j;const nt=Math.max(-1,Math.min(1,Math.sin(M)*P+Math.cos(M)*L*Math.cos(A-c))),X=Math.acos(nt),U=t*Math.exp(-Math.pow(X/.1,2));for(let E=0;E<C;E++){const{pMid:z}=Ke(j,E),q=z/Rt,S=(q-g)*(Math.PI*.5),D=Math.cos(S),Y=Math.sin(S),Z=l*Math.pow(D,1.5)*R*R+U;let ot=d*Math.pow(q,Dt*u/_t);q<m&&(ot+=h*Math.pow(m-q,5));const _=(-2*Math.pow(P,6)*(L*L+1/3)+10/63)*2*l*Math.pow(D,1.5),tt=(8/5*Math.pow(L,3)*(P*P+2/3)-Math.PI/4)*x*p,at=ot+.75*(q*Math.PI*l/Dt)*Y*Math.sqrt(Math.max(0,D))*(_+tt),J=Math.max(180,at)*Math.pow(Rt/z,ke),et=(b*C+E)*St;i[et+0]=Z*N,i[et+1]=Z*K,i[et+2]=Z*I,i[et+3]=J,i[et+4]=0}}this.computeHydrostatic(0),this.updateDiagnostics()}initRealisticClimate(){const{numCells:t,cellGeom:n,latRad:e,lonRad:s}=this.grid,a=this.state3dSlots[0],i=this.surf2dSlots[0];a.fill(0),i.fill(0),this.diag2d.fill(0),this.simTimeSec=0,this.stepCount=0,this.prevPsTimeSec=0;const l=Fe(0,this.params).declRad*.45;for(let d=0;d<t;d++){const u=d*Lt,h=n[u+4],g=n[u+5],m=n[u+6],p=n[u+12],x=n[u+13],c=e[d],M=s[d],k=c-l,y=Math.cos(Math.max(-Math.PI*.5,Math.min(Math.PI*.5,k))),B=254+48.5*Math.pow(Math.max(0,y),1.45),b=Math.max(232,B-.0062*p),w=Math.abs(c),N=950*Math.exp(-Math.pow((w-.54)/.22,2)),K=-1400*Math.exp(-Math.pow((w-1.05)/.24,2)),I=-550*Math.exp(-Math.pow((c-l)/.2,2)),T=N+K+I,A=Math.exp(-Math.pow((w-.78)/.26,2)),P=A*(320*Math.sin(4*M+1.5*c)+240*Math.cos(6*M-2*c)+180*Math.sin(5*M+.7)),L=Ln+T+P,R=Math.max(230,b+.0031*p),V=L*Math.exp(-_t*p/(Dt*R));i[d*st+0]=V,i[d*st+1]=b;const W=1-.65*Math.exp(-Math.pow((w-.44)/.22,2));i[d*st+2]=x>.5?.07*W:.15,i[d*st+3]=0,this.prevPs[d]=V;const O=Math.sin(2*c),j=Math.exp(-Math.pow((w-.28)/.2,2)),nt=Math.exp(-Math.pow((w-.82)/.22,2));for(let X=0;X<C;X++){const{pMid:U}=Ke(V,X),E=U/V,z=Math.max(0,-7800*Math.log(Math.max(.02,E))),q=202+16*Math.sin(c)*Math.sin(c),S=Math.max(q,b-.0065*z),D=S*Math.pow(Rt/U,ke),Z=(E>.25?.76*Math.pow(E,1.4)*(.65+.35*(1-x)):.05)*Zt(S,U),_=36*Math.exp(-Math.pow((E-.24)/.26,2))*O*O,tt=(-7*j+7.5*nt)*Math.pow(E,1.2),at=3.5*A*Math.sin(4*M+1)*(1-.4*E),J=_+tt+at,et=(d*C+X)*St;a[et+0]=J*h,a[et+1]=J*g,a[et+2]=J*m,a[et+3]=D,a[et+4]=Z}}this.computeHydrostatic(0),this.updateDiagnostics()}step(){const t=this.dtDyn;if(this.computeHydrostatic(0),this.computeGradients(0),this.computeFluxAndStage(0,0,1,0,t),this.computeHydrostatic(1),this.computeGradients(1),this.computeFluxAndStage(0,1,2,1,t),this.computeHydrostatic(2),this.computeGradients(2),this.computeFluxAndStage(0,2,0,2,t),this.enableHyperdiff&&this.applyHyperdiffusion(t),this.stepCount++,this.simTimeSec+=t,this.enablePhysics&&this.stepCount%this.physicsInterval===0?this.stepColumnPhysics(t*this.physicsInterval):this.enablePhysics||(this.computeHydrostatic(0),this.updateDiagnostics()),this.simTimeSec-this.prevPsTimeSec>=3600){const n=this.surf2dSlots[0],e=(this.simTimeSec-this.prevPsTimeSec)/3600;for(let s=0;s<this.grid.numCells;s++){const a=n[s*st+0];this.diag2d[s*me+15]=(a-this.prevPs[s])/e,this.prevPs[s]=a}this.prevPsTimeSec=this.simTimeSec}}stepMany(t){for(let n=0;n<t;n++)this.step()}computeHydrostatic(t){const{numCells:n,cellGeom:e}=this.grid,s=this.state3dSlots[t],a=this.surf2dSlots[t];for(let i=0;i<n;i++){const r=a[i*st+0],l=e[i*Lt+12];let d=_t*l+Dt*sn*Math.log(r/Rt);for(let u=C-1;u>=0;u--){const h=(i*C+u)*St,g=s[h+3],m=Math.max(0,s[h+4]),{pTop:p,pBot:x,alpha:c,pMid:M}=Ke(r,u),y=g*Math.pow(M/Rt,ke)*(1+.608*m)-sn,B=d+c*Dt*y;s[h+5]=B,d+=Dt*y*Math.log(x/Math.max(1,p))}}}computeGradients(t){const{numCells:n,cellGeom:e,edgeGeom:s,neighborIdx:a}=this.grid,i=this.state3dSlots[t],r=this.surf2dSlots[t],l=this.grad3d;for(let d=0;d<n;d++){const u=d*Lt,h=e[u+0],g=e[u+1],m=e[u+2],p=r[d*st+0],x=a[d*4+0],c=a[d*4+1],M=a[d*4+2],k=a[d*4+3];for(let y=0;y<C;y++){const B=(d*C+y)*St,b=i[B+0],w=i[B+1],N=i[B+2],K=i[B+3],I=i[B+4],T=i[B+5],A=Le[y],P=Se[y],L=Le[y+1],R=Se[y+1],V=A*Rt+P*p,W=L*Rt+R*p,O=Math.max(10,W-V),j=Math.max(1e-4,Math.min(.99,1-V/O*Math.log(W/Math.max(1,V)))),nt=W*Math.exp(-j),X=Math.log(nt),E=K*Math.pow(nt/Rt,ke)*(1+.608*Math.max(0,I))-sn;let z=0,q=0,S=0,D=0,Y=0,Z=0,ot=0,_=0,tt=0,at=0,J=0,et=0,vt=0,gt=0,ft=0,mt=0,Ft=0,Nt=0,Pt=0,ht=0,lt=0,bt=0,Bt=0,Ct=0,Et=0,pt=0,te=0,Xt=0,Wt=0,ve=0,dt=0;for(let it=0;it<4;it++){const ee=it===0?x:it===1?c:it===2?M:k,Vt=r[ee*st+0],Tt=u+16+it*4,yt=e[Tt+0],kt=e[Tt+1],Q=e[Tt+2],Gt=(ee*C+y)*St,$t=ee*Lt,ae=e[$t+0],le=e[$t+1],ge=e[$t+2],xe=A*Rt+P*Vt,be=L*Rt+R*Vt,ce=Math.max(10,be-xe),Pe=Math.max(1e-4,Math.min(.99,1-xe/ce*Math.log(be/Math.max(1,xe)))),Ce=be*Math.exp(-Pe),Be=i[Gt+5]-T,we=Math.log(Ce)-X,ye=i[Gt+3]-K,se=i[Gt+4]-I,Ee=i[Gt+0],Ie=i[Gt+1],ze=i[Gt+2],Ge=1+ae*h+le*g+ge*m,Te=Ge>1e-12?(Ee*h+Ie*g+ze*m)/Ge:0,de=Ee-Te*(ae+h)-b,ue=Ie-Te*(le+g)-w,Qt=ze-Te*(ge+m)-N;z+=yt*Be,q+=kt*Be,S+=Q*Be,D+=yt*we,Y+=kt*we,Z+=Q*we,ot+=yt*ye,_+=kt*ye,tt+=Q*ye,at+=yt*se,J+=kt*se,et+=Q*se,vt+=yt*de,gt+=kt*de,ft+=Q*de,mt+=yt*ue,Ft+=kt*ue,Nt+=Q*ue,Pt+=yt*Qt,ht+=kt*Qt,lt+=Q*Qt,ye>bt&&(bt=ye),ye<Bt&&(Bt=ye),se>Ct&&(Ct=se),se<Et&&(Et=se),de>pt&&(pt=de),de<te&&(te=de),ue>Xt&&(Xt=ue),ue<Wt&&(Wt=ue),Qt>ve&&(ve=Qt),Qt<dt&&(dt=Qt)}let F=1,ct=1,Ut=1,zt=1,It=1;for(let it=0;it<4;it++){const ee=(d*4+it)*xn,Vt=s[ee+12],Tt=s[ee+13],yt=s[ee+14],kt=ot*Vt+_*Tt+tt*yt,Q=at*Vt+J*Tt+et*yt,Gt=vt*Vt+gt*Tt+ft*yt,$t=mt*Vt+Ft*Tt+Nt*yt,ae=Pt*Vt+ht*Tt+lt*yt;F=Math.min(F,mn(bt,Bt,kt,.25)),ct=Math.min(ct,pa(Ct,Et,Q)),Ut=Math.min(Ut,mn(pt,te,Gt,.25)),zt=Math.min(zt,mn(Xt,Wt,$t,.25)),It=Math.min(It,mn(ve,dt,ae,.25))}let Ot=-(z+Dt*E*D),Yt=-(q+Dt*E*Y),Ht=-(S+Dt*E*Z);const Jt=Ot*h+Yt*g+Ht*m;Ot-=Jt*h,Yt-=Jt*g,Ht-=Jt*m;const rt=(d*C+y)*Qe;l[rt+0]=Ot,l[rt+1]=Yt,l[rt+2]=Ht,l[rt+3]=E,l[rt+4]=ot*F,l[rt+5]=_*F,l[rt+6]=tt*F,l[rt+7]=nt,l[rt+8]=at*ct,l[rt+9]=J*ct,l[rt+10]=et*ct,l[rt+11]=O,l[rt+12]=vt*Ut,l[rt+13]=gt*Ut,l[rt+14]=ft*Ut,l[rt+15]=0,l[rt+16]=mt*zt,l[rt+17]=Ft*zt,l[rt+18]=Nt*zt,l[rt+19]=0,l[rt+20]=Pt*It,l[rt+21]=ht*It,l[rt+22]=lt*It,l[rt+23]=0}}}computeFluxAndStage(t,n,e,s,a){const{numCells:i,cellGeom:r,edgeGeom:l,neighborIdx:d}=this.grid,u=this.state3dSlots[t],h=this.state3dSlots[n],g=this.state3dSlots[e],m=this.surf2dSlots[t],p=this.surf2dSlots[n],x=this.surf2dSlots[e],c=this.grad3d,M=2*Math.PI/this.params.dayLengthSec,k=.28*a,y=1/(2.5*86400),B=new Float64Array(C),b=new Float64Array(C),w=new Float64Array(C),N=new Float64Array(C),K=new Float64Array(C),I=new Float64Array(C),T=new Float64Array(C+1);for(let A=0;A<i;A++){const P=A*Lt,L=r[P+0],R=r[P+1],V=r[P+2],W=r[P+11],O=m[A*st+0],j=p[A*st+0];let nt=0;for(let S=0;S<C;S++){const D=(A*C+S)*St,Y=(A*C+S)*Qe,Z=h[D+0],ot=h[D+1],_=h[D+2],tt=h[D+3],at=h[D+4],J=h[D+5],et=c[Y+0],vt=c[Y+1],gt=c[Y+2],ft=c[Y+3],mt=c[Y+7],Ft=c[Y+11],Nt=Math.log(mt);let Pt=0,ht=0,lt=0,bt=0,Bt=0,Ct=0;for(let Et=0;Et<4;Et++){const pt=(A*4+Et)*xn,te=l[pt+0],Xt=l[pt+1],Wt=l[pt+2],ve=l[pt+3],dt=l[pt+4],F=l[pt+5],ct=l[pt+6],Ut=l[pt+7],zt=l[pt+8],It=l[pt+9],Ot=l[pt+10],Yt=d[A*4+Et],Ht=l[pt+12],Jt=l[pt+13],rt=l[pt+14],it=l[pt+15],ee=Yt*Lt,Vt=r[ee+0],Tt=r[ee+1],yt=r[ee+2],kt=(Yt*C+S)*St,Q=(Yt*C+S)*Qe,Gt=h[kt+0],$t=h[kt+1],ae=h[kt+2],le=h[kt+5],ge=c[Q+3],xe=c[Q+7],be=c[Q+11],ce=1+L*dt+R*F+V*ct,Pe=ce>1e-12?1/ce:0,Ce=(Z*dt+ot*F+_*ct)*Pe,Be=Z-Ce*(L+dt),we=ot-Ce*(R+F),ye=_-Ce*(V+ct),se=(et*dt+vt*F+gt*ct)*Pe,Ee=et-se*(L+dt),Ie=vt-se*(R+F),ze=gt-se*(V+ct),Ge=1+Vt*dt+Tt*F+yt*ct,Te=Ge>1e-12?1/Ge:0,de=(Gt*dt+$t*F+ae*ct)*Te,ue=Gt-de*(Vt+dt),Qt=$t-de*(Tt+F),rn=ae-de*(yt+ct),Ve=c[Q+0],Oe=c[Q+1],ln=c[Q+2],je=(Ve*dt+Oe*F+ln*ct)*Te,yn=Ve-je*(Vt+dt),Ze=Oe-je*(Tt+F),cn=ln-je*(yt+ct),Xe=.5*((Be+ue)*te+(we+Qt)*Xt+(ye+rn)*Wt),Mn=-(le-J)/Ut-Dt*.5*(ft+ge)*((Math.log(xe)-Nt)/Ut),Sn=.5*((Ee+yn)*zt+(Ie+Ze)*It+(ze+cn)*Ot),dn=Xe+k*(Mn-Sn)*it,Re=.5*(Ft+be)*dn*ve;let Je,tn,He,Ne,qe;if(dn>=0){Je=tt+c[Y+4]*Ht+c[Y+5]*Jt+c[Y+6]*rt,tn=at+c[Y+8]*Ht+c[Y+9]*Jt+c[Y+10]*rt;const De=Z+c[Y+12]*Ht+c[Y+13]*Jt+c[Y+14]*rt,We=ot+c[Y+16]*Ht+c[Y+17]*Jt+c[Y+18]*rt,Me=_+c[Y+20]*Ht+c[Y+21]*Jt+c[Y+22]*rt,oe=(De*dt+We*F+Me*ct)*Pe;He=De-oe*(L+dt),Ne=We-oe*(R+F),qe=Me-oe*(V+ct)}else{const De=Math.max(-1,Math.min(1,Vt*dt+Tt*F+yt*ct)),We=this.grid.radiusM*Math.acos(De);let Me=dt-De*Vt,oe=F-De*Tt,Ae=ct-De*yt;const jt=Math.sqrt(Me*Me+oe*oe+Ae*Ae),o=jt>1e-12?We/jt:0;Me*=o,oe*=o,Ae*=o,Je=h[kt+3]+c[Q+4]*Me+c[Q+5]*oe+c[Q+6]*Ae,tn=h[kt+4]+c[Q+8]*Me+c[Q+9]*oe+c[Q+10]*Ae;const G=Gt+c[Q+12]*Me+c[Q+13]*oe+c[Q+14]*Ae,$=$t+c[Q+16]*Me+c[Q+17]*oe+c[Q+18]*Ae,H=ae+c[Q+20]*Me+c[Q+21]*oe+c[Q+22]*Ae,ut=(G*dt+$*F+H*ct)*Te;He=G-ut*(Vt+dt),Ne=$-ut*(Tt+F),qe=H-ut*(yt+ct)}const en=(He*L+Ne*R+qe*V)*Pe,un=He-en*(dt+L),Pn=Ne-en*(F+R),Cn=qe-en*(ct+V);Pt+=Re,ht+=Re*Je,lt+=Re*Math.max(0,tn),bt+=Re*un,Bt+=Re*Pn,Ct+=Re*Cn}B[S]=Pt*W,b[S]=ht*W,w[S]=lt*W,N[S]=bt*W,K[S]=Bt*W,I[S]=Ct*W,nt+=B[S]}const X=-nt;T[0]=0,T[C]=0;let U=0;for(let S=0;S<C-1;S++)U+=B[S],T[S+1]=-Se[S+1]*X-U;const E=j+a*X;let z;s===0?z=E:s===1?z=.75*O+.25*E:z=1/3*O+2/3*E,z=Math.max(4e4,Math.min(115e3,z));const q=A*st;x[q+0]=z,x[q+1]=m[q+1],x[q+2]=m[q+2],x[q+3]=m[q+3];for(let S=0;S<C;S++){const D=(A*C+S)*St,Y=(A*C+S)*Qe,Z=(Le[S+1]-Le[S])*Rt+(Se[S+1]-Se[S])*O,ot=c[Y+11],_=(Le[S+1]-Le[S])*Rt+(Se[S+1]-Se[S])*z,tt=h[D+0],at=h[D+1],J=h[D+2],et=h[D+3],vt=h[D+4];let gt=0,ft=0,mt=0,Ft=0,Nt=0;const Pt=T[S];if(S>0){const it=Pt>=0?(A*C+(S-1))*St:D;gt-=Pt*h[it+3],ft-=Pt*h[it+4],mt-=Pt*h[it+0],Ft-=Pt*h[it+1],Nt-=Pt*h[it+2]}const ht=T[S+1];if(S<C-1){const it=ht>=0?D:(A*C+(S+1))*St;gt+=ht*h[it+3],ft+=ht*h[it+4],mt+=ht*h[it+0],Ft+=ht*h[it+1],Nt+=ht*h[it+2]}let lt=c[Y+0]+2*M*at,bt=c[Y+1]-2*M*tt,Bt=c[Y+2];S===0&&(lt-=y*tt,bt-=y*at,Bt-=y*J);const Ct=ot*tt+a*(-N[S]-mt+ot*lt),Et=ot*at+a*(-K[S]-Ft+ot*bt),pt=ot*J+a*(-I[S]-Nt+ot*Bt),te=ot*et+a*(-b[S]-gt),Xt=ot*vt+a*(-w[S]-ft);let Wt,ve,dt,F,ct;s===0?(Wt=Ct,ve=Et,dt=pt,F=te,ct=Xt):s===1?(Wt=.75*(Z*u[D+0])+.25*Ct,ve=.75*(Z*u[D+1])+.25*Et,dt=.75*(Z*u[D+2])+.25*pt,F=.75*(Z*u[D+3])+.25*te,ct=.75*(Z*u[D+4])+.25*Xt):(Wt=1/3*(Z*u[D+0])+2/3*Ct,ve=1/3*(Z*u[D+1])+2/3*Et,dt=1/3*(Z*u[D+2])+2/3*pt,F=1/3*(Z*u[D+3])+2/3*te,ct=1/3*(Z*u[D+4])+2/3*Xt);const Ut=1/Math.max(10,_);let zt=Wt*Ut,It=ve*Ut,Ot=dt*Ut;const Yt=zt*L+It*R+Ot*V;zt-=Yt*L,It-=Yt*R,Ot-=Yt*V;const Ht=Math.hypot(zt,It,Ot);if(Ht>140){const it=140/Ht;zt*=it,It*=it,Ot*=it}const Jt=.5*(Se[S]+Se[S+1]),rt=.5*(Pt+ht)+Jt*X;g[D+0]=zt,g[D+1]=It,g[D+2]=Ot,g[D+3]=Math.max(160,Math.min(750,F*Ut)),g[D+4]=Math.max(0,Math.min(.06,ct*Ut)),g[D+5]=h[D+5],g[D+6]=rt,g[D+7]=u[D+7]}}}applyHyperdiffusion(t){const{numCells:n,cellGeom:e,neighborIdx:s}=this.grid,a=this.state3dSlots[0],i=this.surf2dSlots[0],r=this.state3dSlots[3],l=t*this.nu4;if(!(l<=0)){for(let d=0;d<n;d++){const u=i[d*st+0];for(let h=0;h<C;h++){const g=(d*C+h)*St,m=Le[h]*Rt+Se[h]*u,p=Le[h+1]*Rt+Se[h+1]*u,x=Math.max(10,p-m),c=Math.max(1e-4,Math.min(.99,1-m/x*Math.log(p/Math.max(1,m)))),M=p*Math.exp(-c),k=sn*Math.pow(Rt/M,ke);r[g+5]=a[g+3]-k}}for(let d=0;d<n;d++){const u=d*Lt,h=e[u+0],g=e[u+1],m=e[u+2],p=e[u+11];for(let x=0;x<C;x++){const c=(d*C+x)*St,M=a[c+0],k=a[c+1],y=a[c+2],B=r[c+5],b=a[c+4];let w=0,N=0,K=0,I=0,T=0;for(let A=0;A<4;A++){const P=s[d*4+A],L=e[u+16+A*4+3],R=P*Lt,V=e[R+0],W=e[R+1],O=e[R+2],j=(P*C+x)*St,nt=a[j+0],X=a[j+1],U=a[j+2],E=1+V*h+W*g+O*m,z=E>1e-12?(nt*h+X*g+U*m)/E:0,q=nt-z*(V+h),S=X-z*(W+g),D=U-z*(O+m);w+=L*(q-M),N+=L*(S-k),K+=L*(D-y),I+=L*(r[j+5]-B),T+=L*(a[j+4]-b)}r[c+0]=w*p,r[c+1]=N*p,r[c+2]=K*p,r[c+3]=I*p,r[c+4]=T*p}}for(let d=0;d<n;d++){const u=d*Lt,h=e[u+0],g=e[u+1],m=e[u+2],p=e[u+11];for(let x=0;x<C;x++){const c=(d*C+x)*St,M=r[c+0],k=r[c+1],y=r[c+2],B=r[c+3],b=r[c+4];let w=0,N=0,K=0,I=0,T=0;for(let V=0;V<4;V++){const W=s[d*4+V],O=e[u+16+V*4+3],j=W*Lt,nt=e[j+0],X=e[j+1],U=e[j+2],E=(W*C+x)*St,z=r[E+0],q=r[E+1],S=r[E+2],D=1+nt*h+X*g+U*m,Y=D>1e-12?(z*h+q*g+S*m)/D:0,Z=z-Y*(nt+h),ot=q-Y*(X+g),_=S-Y*(U+m);w+=O*(Z-M),N+=O*(ot-k),K+=O*(_-y),I+=O*(r[E+3]-B),T+=O*(r[E+4]-b)}let A=a[c+0]-l*(w*p),P=a[c+1]-l*(N*p),L=a[c+2]-l*(K*p);const R=A*h+P*g+L*m;A-=R*h,P-=R*g,L-=R*m,a[c+0]=A,a[c+1]=P,a[c+2]=L,a[c+3]=Math.max(160,Math.min(750,a[c+3]-l*(I*p))),a[c+4]=Math.max(0,a[c+4]-.5*l*(T*p))}}}}stepColumnPhysics(t){const{numCells:n,cellGeom:e,neighborIdx:s}=this.grid,a=this.state3dSlots[0],i=this.surf2dSlots[0],r=this.diag2d,l=Fe(this.simTimeSec,this.params),d=Math.sin(l.declRad),u=Math.cos(l.declRad),h=jn*Zn*this.params.oceanMixedLayerM,g=75e4,m=150,x=45e3*(365.25/Math.max(20,this.params.yearDays)),c=.15*this.grid.minDxM*this.grid.minDxM/Math.max(1,t),M=Math.min(x,c);for(let S=0;S<n;S++){const D=S*Lt;if(e[D+13]>.5){this.oceanTempScratch[S]=0;continue}const Z=i[S*st+1],ot=e[D+11];let _=0;for(let tt=0;tt<4;tt++){const at=s[S*4+tt];if(e[at*Lt+13]<=.5){const J=e[D+16+tt*4+3];_+=J*(i[at*st+1]-Z)}}this.oceanTempScratch[S]=M*_*ot}const k=new Float64Array(C+1),y=new Float64Array(C),B=new Float64Array(C),b=new Float64Array(C),w=new Float64Array(C),N=new Float64Array(C),K=new Float64Array(C),I=new Float64Array(C),T=new Float64Array(C),A=new Float64Array(C),P=new Float64Array(C),L=new Float64Array(C),R=new Float64Array(C),V=new Float64Array(C+1),W=new Float64Array(C+1),O=new Float64Array(C),j=new Float64Array(C),nt=new Float64Array(C),X=new Float64Array(C),U=new Float64Array(C),E=new Float64Array(C),z=new Float64Array(C-1),q=new Float64Array(C);for(let S=0;S<n;S++){const D=S*Lt,Y=e[D+0],Z=e[D+1],ot=e[D+2],_=e[D+7],tt=Math.sqrt(Math.max(1e-8,1-_*_)),at=e[D+12],J=e[D+13],et=e[D+14],vt=e[D+15],gt=S*st,ft=i[gt+0];let mt=i[gt+1],Ft=i[gt+2];for(let o=0;o<C;o++){const G=(S*C+o)*St,$=Ke(ft,o);k[o]=$.pTop,y[o]=$.pMid,B[o]=$.dp,T[o]=Math.pow(Math.max(1e-6,$.pMid/Rt),ke),N[o]=a[G+0],K[o]=a[G+1],I[o]=a[G+2],b[o]=Math.max(160,Math.min(360,a[G+3]*T[o])),w[o]=Math.max(0,a[G+4]),L[o]=Math.max(0,Math.min(1,a[G+7]))}k[C]=ft;let Nt=0;for(let o=C-1;o>=0;o--){const G=b[o]*(1+.608*w[o]),$=Dt*G/_t*Math.log(k[o+1]/Math.max(1,k[o]));A[o]=Nt+.5*$,Nt+=$}for(let o=0;o<C;o++){const G=Zt(b[o],y[o]),$=w[o]/Math.max(1e-6,G),H=a[(S*C+o)*St+6],ut=o>=9?.88:o===8?.85:.82,wt=Math.max(0,Math.min(1,($-ut)/(1-ut))),At=H<-.025?Math.min(.35,(-H-.025)*2.4):0;let Mt=0;o>=2&&(Mt=Math.min(1,wt*wt+At*wt),o>=9&&H>=-.025&&(Mt*=.65),o<=4&&(Mt=Math.max(Mt,.68*L[o]))),P[o]=Mt}let Pt=Math.max(P[2],P[3],P[4]),ht=Math.max(P[5],P[6],P[7],P[8]),lt=Math.max(P[9],P[10],P[11]),bt=1-(1-lt)*(1-ht)*(1-Pt),Bt;if(this.params.diurnalCycle)Bt=Math.max(0,Y*l.sunX+Z*l.sunY+ot*l.sunZ);else{const o=-(_/tt)*(d/Math.max(1e-6,u)),G=Math.max(-1,Math.min(1,o)),$=Math.acos(G);Bt=Math.max(0,($*_*d+tt*u*Math.sin($))/Math.PI)}const Ct=this.params.solarConstant*Bt;let Et=et;if(J<.5&&mt<271.5){const o=Math.max(0,Math.min(1,(271.5-mt)/4.5));Et=et+o*(.5-et)}else if(J>=.5&&mt<271){const o=Math.max(0,Math.min(1,(271-mt)/6));Et=Math.max(Et,et+o*(.55-et))}const te=.08+.27*(1-(1-.9*lt)*(1-.78*ht)*(1-.52*Pt)),Xt=Ct*(1-te);let Wt=Xt;for(let o=0;o<C;o++){const G=k[o+1]/ft,$=Xt*Math.exp(-.22*G*G),H=_t/(fe*B[o])*(Wt-$);b[o]+=t*H,Wt=$}const ve=(1-Et)*Wt;for(let o=0;o<C;o++){const G=y[o]/ft,$=B[o]/ft,H=(.76+1*G*G*G)*$,wt=.072*(w[o]*B[o]/_t)*(.55+1.45*G),At=o>=2&&o<=10?1.25*P[o]:0;R[o]=Math.max(0,Math.min(6,H+wt+At))}V[0]=0;for(let o=0;o<C;o++){const G=Math.exp(-R[o]),$=b[o]*b[o],H=Bn*$*$;V[o+1]=V[o]*G+H*(1-G)}const dt=mt*mt;W[C]=Bn*dt*dt;for(let o=C-1;o>=0;o--){const G=Math.exp(-R[o]),$=b[o]*b[o],H=Bn*$*$;W[o]=W[o+1]*G+H*(1-G)}for(let o=0;o<C;o++){const G=W[o+1]-W[o]+(V[o]-V[o+1]);b[o]=Math.max(160,Math.min(360,b[o]+t*(_t/(fe*B[o]))*G))}const F=ua,ct=Math.max(35,A[F]),Ut=Math.hypot(N[F],K[F],I[F]),zt=Math.hypot(Ut,1.5),It=J<.5?Math.max(12e-5,Math.min(.0024,12e-5+26e-7*Ut*Ut)):vt,Ot=Math.log(ct/It),Yt=.4/Ot*(.4/Ot),Ht=Math.pow(Math.max(1e-6,ft/Rt),ke),Jt=b[F]/T[F],rt=mt/Ht,it=Zt(mt,ft),ee=Jt*(1+.608*w[F]),Vt=rt*(1+.608*it),Tt=_t*ct/Math.max(200,ee)*((ee-Vt)/(zt*zt));let yt,kt;if(Tt<0){const o=-Tt;yt=Math.min(1.55,1+3.2*o/(1+3*Math.sqrt(o))),kt=Math.min(2.1,1+4.8*o/(1+3*Math.sqrt(o)))}else{const o=1+5*Tt,G=Math.max(.15,1/(o*o));yt=G,kt=G}const Q=Yt*yt;let Gt;if(J>=.5){const o=Ot+2.302585,G=.4/o*(.4/o);Gt=Math.min(.025,G*kt)}else Gt=Math.min(.025,1.12*Yt*kt);const $t=ft/(Dt*Math.max(200,b[F]*(1+.608*w[F]))),ae=J<.5?1:Math.max(.05,Math.min(1,Ft/(.45*m))),le=B[F]/_t,ge=$t*Q*zt/le,xe=$t*Gt*zt/le,be=$t*Gt*ae*zt/le;for(let o=0;o<F;o++){const G=Math.max(80,A[o]-A[o+1]),$=.5*(A[o]+A[o+1]),H=N[o]-N[o+1],ut=K[o]-K[o+1],wt=I[o]-I[o+1],At=(H*H+ut*ut+wt*wt)/(G*G),Mt=b[o]/T[o]*(1+.608*w[o]),he=b[o+1]/T[o+1]*(1+.608*w[o+1]),re=_t/Math.max(200,.5*(Mt+he))*(Mt-he)/G/Math.max(1e-6,At),Kt=150*Math.exp(-$/2e3),qt=.4*$/(1+.4*$/Math.max(5,Kt));let pe;re<0?pe=Math.min(4,1-12*re):pe=re<.25?Math.pow(1-4*re,2):0;const nn=.06+.24*Math.exp(-$/1800),Ye=Math.min(120,qt*qt*Math.sqrt(At+1e-6)*pe+nn),hn=k[o+1]/(Dt*Math.max(200,.5*(b[o]+b[o+1])));z[o]=hn*Ye/G}const ce=(o,G,$)=>{for(let H=0;H<C;H++){const ut=B[H]/_t,wt=H>0?t*z[H-1]/ut:0,At=H<F?t*z[H]/ut:0,Mt=H===F?t*G:0;nt[H]=-wt,X[H]=1+wt+At+Mt,U[H]=-At,E[H]=o[H]+Mt*$}for(let H=1;H<C;H++){const ut=nt[H]/X[H-1];X[H]-=ut*U[H-1],E[H]-=ut*E[H-1]}o[F]=E[F]/X[F];for(let H=F-1;H>=0;H--)o[H]=(E[H]-U[H]*o[H+1])/X[H]};ce(N,ge,0),ce(K,ge,0),ce(I,ge,0);for(let o=0;o<C;o++){const G=N[o]*Y+K[o]*Z+I[o]*ot;N[o]-=G*Y,K[o]-=G*Z,I[o]-=G*ot}for(let o=0;o<C;o++)q[o]=b[o]/T[o];ce(q,xe,rt);for(let o=0;o<C;o++)b[o]=Math.max(160,Math.min(360,q[o]*T[o]));const Pe=fe*le*xe*(rt-q[F])*Ht;ce(w,be,it);for(let o=0;o<C;o++)w[o]=Math.max(0,w[o]);const Ce=le*be*(it-w[F]),Be=ne*Ce;let we=0;for(let o=0;o<C;o++){let G=Zt(b[o],y[o]);if(w[o]>G)for(let $=0;$<2&&(G=Zt(b[o],y[o]),!(w[o]<=G));$++){const H=ne*G/(on*b[o]*b[o]),ut=(w[o]-G)/(1+ne/fe*H);w[o]-=ut,b[o]+=ne/fe*ut,we+=ut*B[o]/(_t*t)}}let ye=b[F],se=w[F],Ee=0,Ie=0,ze=!1;for(let o=F-1;o>=1;o--){const[G,$]=Hn(ye,se,y[o+1],y[o]);ye=G,se=$;const H=ye*(1+.608*se),ut=b[o]*(1+.608*w[o]),wt=Math.log(k[o+1]/Math.max(1,k[o])),At=Dt*(H-ut)*wt;At>0?(Ee+=At,ze=!0):ze||(Ie+=-At)}const Ge=ze?Ie:0;O[F]=b[F],j[F]=w[F];let Te=0,de=0,ue=!1,Qt=F;for(let o=F-1;o>=1;o--){const[G,$]=Hn(O[o+1],j[o+1],y[o+1],y[o]),H=Math.max(80,A[o]-A[o+1]),ut=1-Math.exp(-18e-5*H);let wt=(1-ut)*G+ut*b[o],At=(1-ut)*$+ut*w[o];const Mt=Zt(wt,y[o]);if(At>Mt){const qt=ne*Mt/(on*wt*wt),pe=(At-Mt)/(1+ne/fe*qt);At-=pe,wt+=ne/fe*pe}O[o]=wt,j[o]=At;const he=wt*(1+.608*At),xt=b[o]*(1+.608*w[o]),re=Math.log(k[o+1]/Math.max(1,k[o])),Kt=Dt*(he-xt)*re;if(Kt>0)Te+=Kt,ue=!0,Qt=o;else if(!ue)de+=-Kt;else if(Kt<-15)break}const rn=ue?de:9999;let Ve=0,Oe=!1;if(Te>35&&Qt<=5&&rn<110){const G=Math.exp(-rn/45),$=(1-Math.exp(-t/10800))*G;let H=0,ut=0,wt=0;for(let Kt=Qt;Kt<F;Kt++){const qt=B[Kt]/_t,pe=.8*Zt(O[Kt],y[Kt]);H+=fe*(O[Kt]-b[Kt])*qt,ut+=ne*(w[Kt]-pe)*qt,wt+=fe*qt}const At=B[F]/_t,Mt=.84*Zt(b[F],y[F]),he=Math.max(0,w[F]-Mt),xt=.6*ne*he*At,re=ut+xt;if(re>0&&H>0&&wt>0){const Kt=(re-H)/wt;for(let qt=Qt;qt<F;qt++){const pe=.8*Zt(O[qt],y[qt]);b[qt]+=$*(O[qt]+Kt-b[qt]),w[qt]=Math.max(0,w[qt]+$*(pe-w[qt]))}w[F]=Math.max(0,w[F]-.6*$*he),Ve=$*re/(ne*t),Oe=!0}}if(!Oe&&ue&&Qt<F){const o=Math.max(Qt,da),G=.78,$=.45*(1-Math.exp(-t/10800));let H=0,ut=0,wt=0,At=0;for(let Mt=o;Mt<=F;Mt++){const he=B[Mt]/_t,xt=G*Zt(O[Mt],y[Mt]);H+=fe*(O[Mt]-b[Mt])*he,ut+=fe*he,At+=(xt-w[Mt])*he,wt+=he}if(H>0&&ut>0){const Mt=At/Math.max(1,wt),he=-H/ut;for(let xt=o;xt<=F;xt++){const re=G*Zt(O[xt],y[xt])-Mt;b[xt]+=$*(O[xt]+he-b[xt]),w[xt]=Math.max(0,w[xt]+$*(re-w[xt]))}if(o>1){const xt=o-1,re=w[o]/Math.max(1e-6,Zt(b[o],y[o])),Kt=w[xt]/Math.max(1e-6,Zt(b[xt],y[xt]));if(re>.78&&Kt<.72){const qt=Math.max(0,Math.min(1,(re-.78)/.22)),pe=B[xt]/_t,nn=B[o]/_t,Ye=.1*qt*$*Math.min(pe,nn),hn=b[xt]/T[xt],Gn=b[o]/T[o],Rn=hn-Gn,Un=w[xt]-w[o];b[xt]=Math.max(160,Math.min(360,(hn-Ye/pe*Rn)*T[xt])),b[o]=Math.max(160,Math.min(360,(Gn+Ye/nn*Rn)*T[o])),w[xt]=Math.max(0,w[xt]-Ye/pe*Un),w[o]=Math.max(0,w[o]+Ye/nn*Un)}}}}const ln=ve+V[C]-W[C]-Pe-Be,je=J<.5?h:g,yn=ln/je+(J<.5?this.oceanTempScratch[S]:0);mt=Math.max(225,Math.min(335,mt+t*yn));const Ze=Math.max(0,we+Ve);J>=.5?Ft=Math.max(0,Math.min(m,Ft+t*(Ze-Ce))):Ft=m;const cn=Math.max(0,Math.min(.95,(Ve*86400-2)/24));if(Oe&&cn>0){const o=Math.min(5,Qt+2);for(let G=Qt;G<=9;G++)if(G>=2){const $=G<=o?1:.65;P[G]=Math.max(P[G],cn*$)}}Pt=Math.max(P[2],P[3],P[4]),ht=Math.max(P[5],P[6],P[7],P[8]),lt=Math.max(P[9],P[10],P[11]),bt=1-(1-lt)*(1-ht)*(1-Pt),i[gt+1]=mt,i[gt+2]=Ft,i[gt+3]=Ze;for(let o=0;o<C;o++){const G=(S*C+o)*St;a[G+0]=N[o],a[G+1]=K[o],a[G+2]=I[o],a[G+3]=Math.max(160,Math.min(750,b[o]/T[o])),a[G+4]=Math.max(0,Math.min(.06,w[o])),a[G+7]=P[o]}const Xe=Math.max(.42,Math.min(.9,Math.log(10/It)/Math.log(ct/It))),Mn=N[F]*Xe,Sn=K[F]*Xe,dn=I[F]*Xe,wn=.65*b[F]+.35*mt,Re=Math.max(255,wn+.00325*at),Je=ft*Math.exp(_t*at/(Dt*Re)),tn=N[pn]-N[F],He=K[pn]-K[F],Ne=I[pn]-I[F],qe=Math.hypot(tn,He,Ne),en=Math.hypot(N[fn],K[fn],I[fn]),un=a[(S*C+qn)*St+6],Pn=Ze*86400,Cn=Math.min(1.4,Math.max(0,(Ee-180)/1600)),De=Math.exp(-Ge/120),We=Math.min(1.5,.1+Math.max(0,-un)/.09+Ve*86400/22),Me=.78+.018*Math.min(35,qe),oe=Math.max(0,Math.min(1,Cn*De*We*Me)),Ae=oe*Math.min(20,.34*Math.sqrt(2*Math.max(0,Ee))),jt=S*me;r[jt+0]=Mn,r[jt+1]=Sn,r[jt+2]=dn,r[jt+3]=Je,r[jt+4]=Ee,r[jt+5]=Ge,r[jt+6]=oe,r[jt+7]=Pn,r[jt+8]=bt,r[jt+9]=qe,r[jt+10]=en,r[jt+11]=un,r[jt+12]=wn,r[jt+13]=Ct,r[jt+14]=Ae}}updateDiagnostics(){const{numCells:t,cellGeom:n}=this.grid,e=this.state3dSlots[0],s=this.surf2dSlots[0],a=this.diag2d,i=Fe(this.simTimeSec,this.params),r=C-1;for(let l=0;l<t;l++){const d=l*Lt,u=n[d+0],h=n[d+1],g=n[d+2],m=n[d+12],p=n[d+13],x=s[l*st+0],c=s[l*st+1],M=(l*C+r)*St,k=(l*C+fn)*St,y=(l*C+pn)*St,B=(l*C+qn)*St,b=p<.5?.8:.62,w=e[M+0],N=e[M+1],K=e[M+2],{pMid:I}=Ke(x,r),A=.65*(e[M+3]*Math.pow(I/Rt,ke))+.35*c,P=x*Math.exp(_t*m/(Dt*Math.max(220,A+.00325*m))),L=Math.max(0,u*i.sunX+h*i.sunY+g*i.sunZ),R=l*me;a[R+0]=w*b,a[R+1]=N*b,a[R+2]=K*b,a[R+3]=P,a[R+9]=Math.hypot(e[y+0]-w,e[y+1]-N,e[y+2]-K),a[R+10]=Math.hypot(e[k+0],e[k+1],e[k+2]),a[R+11]=e[B+6],a[R+12]=A,a[R+13]=this.params.solarConstant*L}}computeSummary(){return ta(this.grid,this.surf2dSlots[0],this.diag2d,this.simTimeSec,this.params)}}function ta(v,t,n,e,s){const{numCells:a,cellGeom:i,latRad:r,areaM2:l}=v,d=Fe(e,s);let u=0,h=0,g=1/0,m=-1/0,p=0,x=0,c=0,M=!1,k=0,y=0,B=0,b=0,w=0,N=0;for(let K=0;K<a;K++){const I=l[K],T=t[K*st+0],A=K*me,P=n[A+0],L=n[A+1],R=n[A+2],V=n[A+3],W=n[A+4],O=n[A+7],j=n[A+12];if(!Number.isFinite(T)||!Number.isFinite(P)||!Number.isFinite(V)){M=!0;continue}u+=T*I/_t,h+=I,V<g&&(g=V),V>m&&(m=V);const nt=Math.hypot(P,L,R);nt>p&&(p=nt),W>c&&(c=W),x+=j*I;const X=K*Lt,U=P*i[X+4]+L*i[X+5]+R*i[X+6],E=r[K]*180/Math.PI,z=Math.abs(E);if(z<=28){const q=O*O*I;k+=E*q,y+=q}z>=6&&z<=26?(B+=U*I,b+=I):z>=36&&z<=58&&(w+=U*I,N+=I)}return{simTimeSec:e,dayOfYear:d.dayOfYear,hourOfDay:d.hourOfDay,declDeg:d.declRad*180/Math.PI,totalMassKg:u,minMslpHpa:g/100,maxMslpHpa:m/100,maxWind10Kt:p*1.943844,meanTemp2mC:x/Math.max(1,h)-273.15,maxCape:c,itczLatDeg:y>1e-6?k/y:0,meanTradeU10Ms:b>0?B/b:0,meanMidLatU10Ms:N>0?w/N:0,hasNonFinite:M}}const fa=`// WindSim Global NWP 3D Globe Visualizer & GPU Wind Streamlines (WGSL)
// Zero-copy reads from NWP compute buffers (cellGeom, surfPool, diag2d, statePool).
// Strictly <= 4 storage buffers per stage.

struct GlobeUniforms {
  viewProj: mat4x4<f32>,
  eyePos: vec4<f32>,        // xyz = camera eye, w = planet radius (render units = 1.0)
  sunDir: vec4<f32>,        // xyz = subsolar unit vec, w = declRad
  probeDir: vec4<f32>,      // xyz = clicked probe unit vec, w = probeActive (0 or 1)
  flags: vec4<u32>,         // x = N (grid res), y = vizMode, z = bitmask, w = numParticles
  animParams: vec4<f32>,    // x = dtFrame, y = timeSec, z = axialTiltRad, w = windScale
};

// Bitmask flags.z:
//   bit 0 (1u):  showClouds
//   bit 1 (2u):  showIsobars
//   bit 2 (4u):  showDayNight
//   bit 3 (8u):  showGraticule
//   bit 4 (16u): showStormGlow
//   bit 5 (32u): streamlineJet500 (1 = 500 hPa wind, 0 = 10 m surface wind)
//   bit 6 (64u): isPreviewMode (landmass preview before atmosphere is built)

@group(0) @binding(0) var<uniform> gu: GlobeUniforms;
@group(0) @binding(1) var<storage, read> cellGeom: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> visualElev: array<f32>;
@group(0) @binding(3) var<storage, read> surfPool: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read> diag2d: array<vec4<f32>>;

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
  // 965 hPa (deep purple/blue low) -> 1013 hPa (slate neutral) -> 1040 hPa (warm amber/red high)
  let t = clamp((hpa - 972.0) / 68.0, 0.0, 1.0);
  let cLow = vec3<f32>(0.42, 0.12, 0.76);
  let cTro = vec3<f32>(0.10, 0.44, 0.88);
  let cMid = vec3<f32>(0.24, 0.36, 0.44);
  let cHi = vec3<f32>(0.88, 0.58, 0.18);
  let cMax = vec3<f32>(0.86, 0.20, 0.16);
  if (t < 0.25) { return mix(cLow, cTro, t / 0.25); }
  if (t < 0.58) { return mix(cTro, cMid, (t - 0.25) / 0.33); }
  if (t < 0.82) { return mix(cMid, cHi, (t - 0.58) / 0.24); }
  return mix(cHi, cMax, (t - 0.82) / 0.18);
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
  let t = clamp(cape / 2200.0, 0.0, 1.0);
  let c0 = vec3<f32>(0.06, 0.09, 0.16);
  let c1 = vec3<f32>(0.14, 0.42, 0.52);
  let c2 = vec3<f32>(0.94, 0.82, 0.18);
  let c3 = vec3<f32>(0.96, 0.34, 0.12);
  let c4 = vec3<f32>(0.96, 0.18, 0.82);
  if (t < 0.18) { return mix(c0, c1, t / 0.18); }
  if (t < 0.45) { return mix(c1, c2, (t - 0.18) / 0.27); }
  if (t < 0.75) { return mix(c2, c3, (t - 0.45) / 0.30); }
  return mix(c3, c4, (t - 0.75) / 0.25);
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
  let showStormGlow = (mask & 16u) != 0u;
  let isPreview = (mask & 64u) != 0u;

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
  let v500Kt = d2.z * 1.943844;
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
    // 10 m Surface Wind Speed (subtle brightness/desaturation distinction on land)
    let wc = windColor(wind10Kt);
    baseCol = mix(wc * 0.94, mix(landCol, wc, 0.62) * 1.08, isLand);
  } else if (vizMode == 2u) {
    // MSLP & Pressure Systems
    let pc = pressureColor(mslpHpa);
    baseCol = mix(pc * 0.92, mix(landCol, pc, 0.58) * 1.10, isLand);
  } else if (vizMode == 3u) {
    // CAPE & Thunderstorms
    let cc = capeColor(cape);
    baseCol = mix(naturalCol * 0.34 + cc * 0.66, cc, clamp(cape / 600.0, 0.0, 0.90));
    let pulse = 0.78 + 0.22 * sin(gu.animParams.y * 5.0 + rHat.x * 25.0 + rHat.y * 25.0);
    baseCol = mix(baseCol, vec3<f32>(0.65, 0.97, 1.0) * pulse, smoothstep(0.32, 0.88, stormIdx) * 0.85);
  } else if (vizMode == 4u) {
    // Precipitation / ITCZ Rainband
    let pc = precipColor(precipMmDay);
    baseCol = mix(naturalCol * 0.48, pc, smoothstep(0.3, 4.0, precipMmDay) * 0.90);
  } else if (vizMode == 5u) {
    // Surface Temperature (SST & Land Diurnal Wave)
    baseCol = mix(tempColor(tSfcC) * 0.94, tempColor(tSfcC) * 1.06, isLand);
  } else if (vizMode == 6u) {
    // 500 hPa Jet Stream
    baseCol = mix(naturalCol * 0.42, windColor(v500Kt * 0.72), smoothstep(10.0, 35.0, v500Kt) * 0.90);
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

  // Cloud layer (vivid ITCZ band & mid-latitude comma fronts)
  if (showClouds && (vizMode == 0u || vizMode == 1u)) {
    let cVis = smoothstep(0.18, 0.88, cloudFrac);
    let cloudShade = select(0.94, mix(0.34, 0.98, smoothstep(-0.15, 0.28, sunDot)), showDayNight);
    let cCol = vec3<f32>(0.93, 0.96, 1.0) * cloudShade;
    let alpha = select(cVis * 0.34, cVis * 0.72, vizMode == 0u);
    baseCol = mix(baseCol, cCol, alpha);
  }

  // Convective thunderstorm glow in Composite mode
  if (showStormGlow && vizMode == 0u && stormIdx > 0.28) {
    let glow = smoothstep(0.28, 0.85, stormIdx);
    let pulse = 0.75 + 0.25 * sin(gu.animParams.y * 6.0 + rHat.x * 40.0 + rHat.z * 40.0);
    let stormCol = mix(vec3<f32>(1.0, 0.62, 0.14), vec3<f32>(0.98, 0.25, 0.88), glow);
    baseCol = mix(baseCol, stormCol * pulse, glow * 0.62);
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
    let isoAlpha = select(0.38, 0.78, vizMode == 2u) * (0.75 + 0.25 * isMajor);
    let isoCol = select(vec3<f32>(0.90, 0.95, 1.0), vec3<f32>(1.0, 0.98, 0.82), isMajor > 0.5);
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

  // Crisp luminous streamline colors (white-cyan trades -> bright gold/magenta gales)
  var col = mix(vec3<f32>(0.76, 0.94, 1.0), vec3<f32>(1.0, 0.96, 0.52), smoothstep(12.0, 26.0, speedKt));
  col = mix(col, vec3<f32>(1.0, 0.38, 0.78), smoothstep(26.0, 42.0, speedKt));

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
`,ma=`// GPU Compute Advection for Curved Multi-Segment Spherical Wind Streamlines (WGSL)
// Reads live 10 m wind (diag2d) or 500 hPa jet wind (statePool slot 0, k=5) zero-copy.
// Computes 4 smoothly curved tangent segments (5 trail points) per particle.
// Strictly 4 storage buffers (<= 8 WebGPU limit).

const TRAIL_PTS: u32 = 5u;

struct ParticleUniforms {
  gridN: u32,
  numParticles: u32,
  useJet500: u32,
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
  if (pu.useJet500 != 0u) {
    let v00 = statePool[(bc.c00 * 12u + 5u) * 2u].xyz;
    let v10 = statePool[(bc.c10 * 12u + 5u) * 2u].xyz;
    let v01 = statePool[(bc.c01 * 12u + 5u) * 2u].xyz;
    let v11 = statePool[(bc.c11 * 12u + 5u) * 2u].xyz;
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
`,ea=2e4,_e=16e4,va=9e4,ga=1.8,na=4,vn=na+1,xa=56;async function Wn(v,t,n){const e=v.createShaderModule({code:t,label:n}),a=(await e.getCompilationInfo()).messages.filter(i=>i.type==="error");if(a.length>0)throw new Error(`WGSL error in ${n}:
`+a.map(i=>`${n}:${i.lineNum}:${i.linePos} ${i.message}`).join(`
`));return e}function ba(v){const t=(v+1)*(v+1),n=new Float32Array(6*t*3),e=new Uint32Array(6*v*v*6);let s=0,a=0;for(let i=0;i<6;i++){const r=i*t;for(let l=0;l<=v;l++){const d=(l/v*2-1)*(Math.PI*.25);for(let u=0;u<=v;u++){const h=(u/v*2-1)*(Math.PI*.25),[g,m,p]=Dn(i,h,d);n[s++]=g,n[s++]=m,n[s++]=p}}for(let l=0;l<v;l++)for(let d=0;d<v;d++){const u=r+l*(v+1)+d,h=u+1,g=u+(v+1),m=g+1;e[a++]=u,e[a++]=h,e[a++]=m,e[a++]=u,e[a++]=m,e[a++]=g}}return{vertices:n,indices:e}}class ya{constructor(t){f(this,"yaw",.55);f(this,"pitch",.34);f(this,"distance",3.05);f(this,"dragging",!1);f(this,"movedPx",0);f(this,"lastX",0);f(this,"lastY",0);f(this,"onPickCallback",null);f(this,"onDown",t=>{this.dragging=!0,this.movedPx=0,this.lastX=t.clientX,this.lastY=t.clientY,this.canvas.setPointerCapture(t.pointerId)});f(this,"onMove",t=>{if(!this.dragging)return;const n=t.clientX-this.lastX,e=t.clientY-this.lastY;this.movedPx+=Math.hypot(n,e),this.lastX=t.clientX,this.lastY=t.clientY;const s=.0055*Math.max(.35,(this.distance-.9)/2.2);this.yaw-=n*s,this.pitch=Math.max(-1.52,Math.min(1.52,this.pitch+e*s))});f(this,"onUp",t=>{this.dragging&&(this.dragging=!1,this.movedPx<5&&this.onPickCallback&&this.onPickCallback(t.clientX,t.clientY))});f(this,"onWheel",t=>{t.preventDefault();const n=Math.exp(t.deltaY*.0011);this.distance=Math.max(1.32,Math.min(6.2,this.distance*n))});this.canvas=t,t.addEventListener("pointerdown",this.onDown),window.addEventListener("pointermove",this.onMove),window.addEventListener("pointerup",this.onUp),t.addEventListener("wheel",this.onWheel,{passive:!1}),t.addEventListener("contextmenu",n=>n.preventDefault())}setOnPick(t){this.onPickCallback=t}getEye(){const t=Math.cos(this.pitch);return an(this.distance*t*Math.cos(this.yaw),this.distance*t*Math.sin(this.yaw),this.distance*Math.sin(this.pitch))}getViewProj(t){const n=this.getEye(),e=oa(n,an(0,0,0),an(0,0,1)),s=ra(42*Math.PI/180,t,.05,50);return{viewProj:ia(s,e),eye:n,view:e,proj:s}}pickUnitSphere(t,n){const e=this.canvas.getBoundingClientRect();if(e.width<=0||e.height<=0)return null;const s=(t-e.left)/e.width*2-1,a=1-(n-e.top)/e.height*2,i=e.width/e.height,r=this.getEye(),l=1/Math.hypot(r.x,r.y,r.z),d=an(-r.x*l,-r.y*l,-r.z*l);let u=d.y,h=-d.x,g=0;const m=Math.hypot(u,h,g)||1;u/=m,h/=m,g/=m;const p=h*d.z-g*d.y,x=g*d.x-u*d.z,c=u*d.y-h*d.x,M=Math.tan(42*Math.PI/360);let k=d.x+s*i*M*u+a*M*p,y=d.y+s*i*M*h+a*M*x,B=d.z+s*i*M*g+a*M*c;const b=Math.hypot(k,y,B);k/=b,y/=b,B/=b;const w=r.x*k+r.y*y+r.z*B,N=r.x*r.x+r.y*r.y+r.z*r.z-1,K=w*w-N;if(K<0)return null;const I=-w-Math.sqrt(K);if(I<=0)return null;const T=r.x+I*k,A=r.y+I*y,P=r.z+I*B,L=Math.hypot(T,A,P)||1;return an(T/L,A/L,P/L)}}class zn{constructor(t,n,e,s,a,i){f(this,"device");f(this,"context");f(this,"format");f(this,"camera");f(this,"globeUniformBuf");f(this,"particleUniformBuf");f(this,"sphereVertBuf");f(this,"sphereIdxBuf");f(this,"sphereIdxCount");f(this,"particleCurrBuf");f(this,"particleTrailBuf");f(this,"visualElevBuf",null);f(this,"visualElevCells",0);f(this,"previewCellGeomBuf",null);f(this,"previewSurfBuf",null);f(this,"previewDiagBuf",null);f(this,"previewCells",0);f(this,"isPreviewMode",!0);f(this,"planetPipeline");f(this,"streamPipeline");f(this,"particleComputePipeline");f(this,"renderBgl0");f(this,"renderBgl1");f(this,"particleCompBgl");f(this,"renderBg0",null);f(this,"renderBg1",null);f(this,"particleCompBg",null);f(this,"boundGridN",64);f(this,"msaaTexture",null);f(this,"depthTexture",null);f(this,"texW",0);f(this,"texH",0);f(this,"animTimeSec",0);f(this,"frameCounter",0);this.device=n,this.context=e,this.format=s,this.camera=new ya(t),this.globeUniformBuf=n.createBuffer({label:"globe-uniforms",size:160,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.particleUniformBuf=n.createBuffer({label:"particle-uniforms",size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});const r=ba(xa);this.sphereIdxCount=r.indices.length,this.sphereVertBuf=n.createBuffer({label:"sphere-verts",size:r.vertices.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),n.queue.writeBuffer(this.sphereVertBuf,0,r.vertices.buffer),this.sphereIdxBuf=n.createBuffer({label:"sphere-indices",size:r.indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}),n.queue.writeBuffer(this.sphereIdxBuf,0,r.indices.buffer),this.particleCurrBuf=n.createBuffer({label:"wind-particles-curr",size:_e*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.particleTrailBuf=n.createBuffer({label:"wind-particles-trail",size:_e*vn*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.resetParticles(),this.renderBgl0=n.createBindGroupLayout({label:"globe-render-bgl0",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]}),this.renderBgl1=n.createBindGroupLayout({label:"globe-stream-bgl1",entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),this.particleCompBgl=n.createBindGroupLayout({label:"globe-particle-comp-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.planetPipeline=n.createRenderPipeline({label:"globe-planet-pipeline",layout:n.createPipelineLayout({bindGroupLayouts:[this.renderBgl0]}),vertex:{module:a,entryPoint:"vsPlanet",buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]}]},fragment:{module:a,entryPoint:"fsPlanet",targets:[{format:s}]},primitive:{topology:"triangle-list",cullMode:"back"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:4}}),this.streamPipeline=n.createRenderPipeline({label:"globe-stream-pipeline",layout:n.createPipelineLayout({bindGroupLayouts:[this.renderBgl0,this.renderBgl1]}),vertex:{module:a,entryPoint:"vsWindStream"},fragment:{module:a,entryPoint:"fsWindStream",targets:[{format:s,blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"line-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less"},multisample:{count:4}}),this.particleComputePipeline=n.createComputePipeline({label:"globe-particle-compute",layout:n.createPipelineLayout({bindGroupLayouts:[this.particleCompBgl]}),compute:{module:i,entryPoint:"stepWindParticles"}})}static async create(t){if(!navigator.gpu)throw new Error("WebGPU is not available in this browser.");const n=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!n)throw new Error("Failed to acquire a WebGPU adapter.");const e=await n.requestDevice();e.addEventListener("uncapturederror",l=>{var d;console.error("WebGPU uncaptured error:",((d=l.error)==null?void 0:d.message)??l)});const s=t.getContext("webgpu");if(!s)throw new Error("Failed to acquire WebGPU canvas context.");const a=navigator.gpu.getPreferredCanvasFormat();s.configure({device:e,format:a,alphaMode:"opaque"});const[i,r]=await Promise.all([Wn(e,fa,"globeShaders.wgsl"),Wn(e,ma,"globeParticles.wgsl")]);return new zn(t,e,s,a,i,r)}resetParticles(){const t=new Float32Array(_e*4),n=new Float32Array(_e*vn*4);for(let e=0;e<_e;e++){const s=Math.random()*2-1,a=Math.random()*Math.PI*2,i=Math.sqrt(Math.max(0,1-s*s)),r=i*Math.cos(a),l=i*Math.sin(a);t[e*4+0]=r,t[e*4+1]=l,t[e*4+2]=s,t[e*4+3]=Math.random();const d=e*vn*4;for(let u=0;u<vn;u++)n[d+u*4+0]=r,n[d+u*4+1]=l,n[d+u*4+2]=s,n[d+u*4+3]=0}this.device.queue.writeBuffer(this.particleCurrBuf,0,t.buffer),this.device.queue.writeBuffer(this.particleTrailBuf,0,n.buffer)}uploadVisualElev(t){var e;let n=!1;return(!this.visualElevBuf||this.visualElevCells!==t.length)&&((e=this.visualElevBuf)==null||e.destroy(),this.visualElevCells=t.length,this.visualElevBuf=this.device.createBuffer({label:"globe-visualElev",size:t.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),n=!0),this.device.queue.writeBuffer(this.visualElevBuf,0,t.buffer,t.byteOffset,t.byteLength),n}bindPreview(t,n){var l,d,u;const e=t.numCells,s=this.isPreviewMode;this.isPreviewMode=!0,this.boundGridN=t.N,this.particleCompBg=null,this.renderBg1=null;const a=this.uploadVisualElev(n.visualElevM);let i=!1;(!this.previewCellGeomBuf||this.previewCells!==e)&&((l=this.previewCellGeomBuf)==null||l.destroy(),(d=this.previewSurfBuf)==null||d.destroy(),(u=this.previewDiagBuf)==null||u.destroy(),this.previewCells=e,this.previewCellGeomBuf=this.device.createBuffer({label:"globe-preview-cellGeom",size:t.cellGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.previewSurfBuf=this.device.createBuffer({label:"globe-preview-surf",size:e*st*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.previewDiagBuf=this.device.createBuffer({label:"globe-preview-diag",size:e*me*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.previewDiagBuf,0,new Float32Array(e*me).buffer),i=!0),this.device.queue.writeBuffer(this.previewCellGeomBuf,0,t.cellGeom.buffer,t.cellGeom.byteOffset,t.cellGeom.byteLength);const r=new Float32Array(e*st);for(let h=0;h<e;h++){const g=t.latRad[h],m=Math.abs(g),p=Math.cos(g),x=Math.max(0,n.visualElevM[h]),c=254+48.5*Math.pow(Math.max(0,p),1.45),M=Math.max(232,c-.0062*x),k=1-.62*Math.exp(-Math.pow((m-.44)/.22,2)),y=h*st;r[y+0]=Ln,r[y+1]=M,r[y+2]=n.landFrac[h]>=.5?92*k:150,r[y+3]=0}this.device.queue.writeBuffer(this.previewSurfBuf,0,r.buffer),(!this.renderBg0||!s||i||a)&&(this.renderBg0=this.device.createBindGroup({label:"globe-preview-bg0",layout:this.renderBgl0,entries:[{binding:0,resource:{buffer:this.globeUniformBuf}},{binding:1,resource:{buffer:this.previewCellGeomBuf}},{binding:2,resource:{buffer:this.visualElevBuf}},{binding:3,resource:{buffer:this.previewSurfBuf}},{binding:4,resource:{buffer:this.previewDiagBuf}}]}))}bindSolver(t,n){this.isPreviewMode=!1,this.boundGridN=t.grid.N,this.uploadVisualElev(n),this.resetParticles(),this.renderBg0=this.device.createBindGroup({label:"globe-render-bg0",layout:this.renderBgl0,entries:[{binding:0,resource:{buffer:this.globeUniformBuf}},{binding:1,resource:{buffer:t.cellGeomBuffer}},{binding:2,resource:{buffer:this.visualElevBuf}},{binding:3,resource:{buffer:t.surfPoolBuffer}},{binding:4,resource:{buffer:t.diag2dBuffer}}]}),this.renderBg1=this.device.createBindGroup({label:"globe-render-bg1",layout:this.renderBgl1,entries:[{binding:0,resource:{buffer:this.particleCurrBuf}},{binding:1,resource:{buffer:this.particleTrailBuf}}]}),this.particleCompBg=this.device.createBindGroup({label:"globe-particle-comp-bg",layout:this.particleCompBgl,entries:[{binding:0,resource:{buffer:this.particleUniformBuf}},{binding:1,resource:{buffer:t.diag2dBuffer}},{binding:2,resource:{buffer:t.statePoolBuffer}},{binding:3,resource:{buffer:this.particleCurrBuf}},{binding:4,resource:{buffer:this.particleTrailBuf}}]})}ensureTargets(t,n){var e,s;t===this.texW&&n===this.texH&&this.msaaTexture&&this.depthTexture||((e=this.msaaTexture)==null||e.destroy(),(s=this.depthTexture)==null||s.destroy(),this.texW=t,this.texH=n,this.msaaTexture=this.device.createTexture({label:"globe-msaa",size:[t,n],sampleCount:4,format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),this.depthTexture=this.device.createTexture({label:"globe-depth",size:[t,n],sampleCount:4,format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT}))}render(t,n,e,s,a,i){if(!this.renderBg0)return;const r=Math.min(2,window.devicePixelRatio||1),l=Math.max(1,Math.floor(t.clientWidth*r)),d=Math.max(1,Math.floor(t.clientHeight*r));(t.width!==l||t.height!==d)&&(t.width=l,t.height=d),this.ensureTargets(l,d),this.animTimeSec+=Math.min(.05,n),this.frameCounter=this.frameCounter+1>>>0;const u=l/d,{viewProj:h,eye:g}=this.camera.getViewProj(u),m=this.isPreviewMode,p=m?0:e.vizMode,x=!m&&p===6,c=Math.max(ea,Math.min(_e,Math.round(e.streamlineCount))),M=Math.max(.4,Math.min(4.5,e.streamlineLength)),k=!m&&e.showStreamlines&&this.renderBg1!==null&&this.particleCompBg!==null;let y=0;m?(e.showGraticule&&(y|=8),y|=64):(e.showClouds&&(y|=1),e.showIsobars&&(y|=2),e.showDayNight&&(y|=4),e.showGraticule&&(y|=8),e.showStormGlow&&(y|=16),x&&(y|=32));const B=new ArrayBuffer(160),b=new Float32Array(B),w=new Uint32Array(B);if(b.set(h,0),b[16]=g.x,b[17]=g.y,b[18]=g.z,b[19]=1,b[20]=s.sunX,b[21]=s.sunY,b[22]=s.sunZ,b[23]=s.declRad,b[24]=i?i.x:0,b[25]=i?i.y:0,b[26]=i?i.z:1,b[27]=i?1:0,w[28]=this.boundGridN,w[29]=p,w[30]=y,w[31]=c,b[32]=n,b[33]=this.animTimeSec,b[34]=a,b[35]=x?.0022:.0042,this.device.queue.writeBuffer(this.globeUniformBuf,0,B),k){const T=new ArrayBuffer(32),A=new Uint32Array(T),P=new Float32Array(T);A[0]=this.boundGridN,A[1]=c,A[2]=x?1:0,A[3]=this.frameCounter,P[4]=n,P[5]=this.animTimeSec,P[6]=x?.0022:.0045,P[7]=(x?.0011:.0023)*M,this.device.queue.writeBuffer(this.particleUniformBuf,0,T)}const N=this.device.createCommandEncoder({label:"globe-frame"});if(k){const T=N.beginComputePass({label:"streamline-advect"});T.setPipeline(this.particleComputePipeline),T.setBindGroup(0,this.particleCompBg),T.dispatchWorkgroups(Math.ceil(c/64)),T.end()}const K=this.context.getCurrentTexture().createView(),I=N.beginRenderPass({label:"globe-render-pass",colorAttachments:[{view:this.msaaTexture.createView(),resolveTarget:K,clearValue:{r:.015,g:.025,b:.055,a:1},loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:this.depthTexture.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}});I.setPipeline(this.planetPipeline),I.setBindGroup(0,this.renderBg0),I.setVertexBuffer(0,this.sphereVertBuf),I.setIndexBuffer(this.sphereIdxBuf,"uint32"),I.drawIndexed(this.sphereIdxCount),k&&(I.setPipeline(this.streamPipeline),I.setBindGroup(0,this.renderBg0),I.setBindGroup(1,this.renderBg1),I.draw(c*na*2)),I.end(),this.device.queue.submit([N.finish()])}}const Ma=`// WindSim Global NWP Dynamical Core (WGSL Compute)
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
// =========================================================================
@compute @workgroup_size(64)
fn computeFluxAndStage(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }

  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let invArea = cellGeom[cBase + 2u].w;

  let s2Base = surfPool[surfOffset(u.baseSlot, c)];
  let s2In = surfPool[surfOffset(u.inSlot, c)];
  let ps0 = s2Base.x;
  let psIn = s2In.x;

  let dt = u.dt;
  let tauRC = 0.28 * dt;
  let spongeRate = 1.0 / (2.5 * 86400.0);

  var divM: array<f32, 12>;
  var divTh: array<f32, 12>;
  var divQ: array<f32, 12>;
  var divV: array<vec3<f32>, 12>;
  var vertFluxM: array<f32, 13>;

  var sumDivM: f32 = 0.0;

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let idx3d = c * NUM_LEVELS + k;
    let sIdx = state3dOffset(u.inSlot, c, k);
    let gBase = idx3d * 6u;

    let vThC = statePool[sIdx];
    let qDC = statePool[sIdx + 1u];
    let vC = vThC.xyz;
    let thC = vThC.w;
    let qC = qDC.x;
    let phiC = qDC.y;

    let g0 = gradBuf[gBase + 0u];
    let g1 = gradBuf[gBase + 1u];
    let g2 = gradBuf[gBase + 2u];
    let g3 = gradBuf[gBase + 3u].xyz;
    let g4 = gradBuf[gBase + 4u].xyz;
    let g5 = gradBuf[gBase + 5u].xyz;

    let pgfC = g0.xyz;
    let tvPC = g0.w;
    let gThC = g1.xyz;
    let pMidC = g1.w;
    let gQC = g2.xyz;
    let dpC = g2.w;
    let lnPC = log(pMidC);

    var fM: f32 = 0.0;
    var fTh: f32 = 0.0;
    var fQ: f32 = 0.0;
    var fV = vec3<f32>(0.0);

    for (var d: u32 = 0u; d < 4u; d = d + 1u) {
      let eBase = (c * 4u + d) * 4u;
      let e0 = edgeGeom[eBase + 0u];
      let e1 = edgeGeom[eBase + 1u];
      let e2 = edgeGeom[eBase + 2u];
      let e3 = edgeGeom[eBase + 3u];

      let nVec = e0.xyz;
      let edgeLen = e0.w;
      let mVec = e1.xyz;
      let distCenter = e1.w;
      let eDir = e2.xyz;
      let nb = u32(e2.w + 0.5);
      let drm = e3.xyz;
      let cosNO = e3.w;

      let rN = cellGeom[nb * 8u].xyz;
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
        let dotNM = clamp(dot(rN, mVec), -1.0, 1.0);
        let distNM = u.radiusM * acos(dotNM);
        var nrm = mVec - dotNM * rN;
        let nrmLen = length(nrm);
        if (nrmLen > 1e-12) {
          nrm = nrm * (distNM / nrmLen);
        } else {
          nrm = vec3<f32>(0.0);
        }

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

    divM[k] = fM * invArea;
    divTh[k] = fTh * invArea;
    divQ[k] = fQ * invArea;
    divV[k] = fV * invArea;
    sumDivM = sumDivM + divM[k];
  }

  let dPsDt = -sumDivM;
  vertFluxM[0u] = 0.0;
  vertFluxM[12u] = 0.0;
  var cumDiv: f32 = 0.0;
  for (var k: u32 = 0u; k < 11u; k = k + 1u) {
    cumDiv = cumDiv + divM[k];
    vertFluxM[k + 1u] = -hybridB(k + 1u) * dPsDt - cumDiv;
  }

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

  surfPool[surfOffset(u.outSlot, c)] = vec4<f32>(psNew, s2Base.y, s2Base.z, s2Base.w);

  // Read column in-state into register arrays before writing outSlot (safe when baseSlot == outSlot)
  var vInArr: array<vec3<f32>, 12>;
  var thInArr: array<f32, 12>;
  var qInArr: array<f32, 12>;
  var phiInArr: array<f32, 12>;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sIdx = state3dOffset(u.inSlot, c, k);
    let vt = statePool[sIdx];
    let qd = statePool[sIdx + 1u];
    vInArr[k] = vt.xyz;
    thInArr[k] = vt.w;
    qInArr[k] = qd.x;
    phiInArr[k] = qd.y;
  }

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let idx3d = c * NUM_LEVELS + k;
    let gBase = idx3d * 6u;
    let baseSIdx = state3dOffset(u.baseSlot, c, k);
    let outSIdx = state3dOffset(u.outSlot, c, k);

    let dA = hybridA(k + 1u) - hybridA(k);
    let dB = hybridB(k + 1u) - hybridB(k);
    let dp0 = dA * P_REF + dB * ps0;
    let dpIn = gradBuf[gBase + 2u].w;
    let dpNew = dA * P_REF + dB * psNew;

    let vIn = vInArr[k];
    let thIn = thInArr[k];
    let qIn = qInArr[k];

    var vFluxTh: f32 = 0.0;
    var vFluxQ: f32 = 0.0;
    var vFluxV = vec3<f32>(0.0);

    let mTop = vertFluxM[k];
    if (k > 0u) {
      let upK = select(k, k - 1u, mTop >= 0.0);
      vFluxTh = vFluxTh - mTop * thInArr[upK];
      vFluxQ = vFluxQ - mTop * qInArr[upK];
      vFluxV = vFluxV - mTop * vInArr[upK];
    }
    let mBot = vertFluxM[k + 1u];
    if (k < K_SFC) {
      let upK = select(k + 1u, k, mBot >= 0.0);
      vFluxTh = vFluxTh + mBot * thInArr[upK];
      vFluxQ = vFluxQ + mBot * qInArr[upK];
      vFluxV = vFluxV + mBot * vInArr[upK];
    }

    let pgf = gradBuf[gBase + 0u].xyz;
    var acc = pgf + vec3<f32>(2.0 * u.omegaRot * vIn.y, -2.0 * u.omegaRot * vIn.x, 0.0);
    if (k == 0u) {
      acc = acc - spongeRate * vIn;
    }

    let eulMv = dpIn * vIn + dt * (-divV[k] - vFluxV + dpIn * acc);
    let eulMth = dpIn * thIn + dt * (-divTh[k] - vFluxTh);
    let eulMq = dpIn * qIn + dt * (-divQ[k] - vFluxQ);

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
    statePool[outSIdx + 1u] = vec4<f32>(clamp(newMq * invDp, 0.0, 0.06), phiInArr[k], omega, baseQD.w);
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
`,Sa=`// WindSim Global NWP Column Physics (WGSL Compute) — 12-Level Hybrid Sigma-P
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
  cOcean: f32,
  cLand: f32,
  kOceanDiff: f32,
  baroDtHr: f32,
  pad2: f32,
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
  let ocnDiffRate = surfPool[3u * u.numCells + c].x;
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

  // Diagnostic layer clouds (stratiform RH + ascent + decaying convective anvil memory)
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let qs = satSpecHumidity(tAir[k], pMid[k]);
    let rh = qAir[k] / max(1e-6, qs);
    let omegaK = statePool[(c * NUM_LEVELS + k) * 2u + 1u].z;
    let rhCrit = select(select(0.82, 0.85, k == 8u), 0.88, k >= 9u);
    let rhCloud = clamp((rh - rhCrit) / (1.0 - rhCrit), 0.0, 1.0);
    var liftBoost: f32 = 0.0;
    if (omegaK < -0.025) {
      liftBoost = min(0.35, (-omegaK - 0.025) * 2.4);
    }
    var cf: f32 = 0.0;
    if (k >= 2u) {
      cf = min(1.0, rhCloud * rhCloud + liftBoost * rhCloud);
      // Fair-weather shallow trade cumulus stays scattered unless forced by synoptic ascent
      if (k >= 9u && omegaK >= -0.025) {
        cf = cf * 0.65;
      }
      // Retain decaying high convective anvil cloud into radiation for realistic cloud-LW feedback
      if (k <= 4u) {
        cf = max(cf, 0.68 * prevCloud[k]);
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
  let atmReflect = 0.08 + 0.27 * cloudSwEff;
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
    // True Charnock ocean roughness with Powell/Donelan high-wind saturation cap
    z0 = clamp(0.00012 + 2.6e-6 * vSfcMag * vSfcMag, 0.00012, 0.0024);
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
  // Over land, aerodynamic roughness for heat/moisture is ~0.1 * z0m (Garratt 1992 / ECMWF),
  // preserving realistic 24h diurnal land heating on the finer 139 m surface layer;
  // over ocean, keep WISHE-ready Ck/Cd ~ 1.12-1.25.
  var cHeat: f32;
  if (landFrac >= 0.5) {
    let lnZh = lnZ + 2.302585;
    let cdHeatNeutral = (0.4 / lnZh) * (0.4 / lnZh);
    cHeat = min(0.025, cdHeatNeutral * stabHeat);
  } else {
    cHeat = min(0.025, 1.12 * cdNeutral * stabHeat);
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

  // 5b. Entraining Plume Lift (sensitive to free-tropospheric humidity & trade inversion)
  var tEnt: array<f32, 12>;
  var qEnt: array<f32, 12>;
  tEnt[K_SFC] = tAir[K_SFC];
  qEnt[K_SFC] = qAir[K_SFC];

  let epsEnt: f32 = 0.18e-3;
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

  // 5c. Deep Precipitating Convection (free-tropospheric heating, WISHE-safe) vs.
  //     Trade-Inversion-Capped Shallow Cumulus (strictly k = max(lnbEnt, 8)..11)
  var precipConv: f32 = 0.0;
  var didDeep: bool = false;

  if (capeEnt > 35.0 && lnbEnt <= 5u && cinEnt < 110.0) {
    let rhTarget: f32 = 0.80;
    let cinGate = exp(-cinEnt / 45.0);
    let alphaDeep = (1.0 - exp(-dtPhys / 10800.0)) * cinGate;

    var deltaH: f32 = 0.0;
    var deltaQ: f32 = 0.0;
    var sumCpM: f32 = 0.0;
    for (var k: u32 = lnbEnt; k < K_SFC; k = k + 1u) {
      let mK = dp[k] / GRAVITY;
      let qTgt = rhTarget * satSpecHumidity(tEnt[k], pMid[k]);
      deltaH = deltaH + CP_DRY * (tEnt[k] - tAir[k]) * mK;
      deltaQ = deltaQ + L_VAPOR * (qAir[k] - qTgt) * mK;
      sumCpM = sumCpM + CP_DRY * mK;
    }

    // Export excess subcloud moisture (above 84% RH) upward into free-tropospheric latent heating
    // without heating k=11 (preserves WISHE disequilibrium while capping runaway CAPE)
    let mSfcC = dp[K_SFC] / GRAVITY;
    let qTgtSfc = 0.84 * satSpecHumidity(tAir[K_SFC], pMid[K_SFC]);
    let dqSfcEx = max(0.0, qAir[K_SFC] - qTgtSfc);
    let dESfcRate = 0.60 * L_VAPOR * dqSfcEx * mSfcC;
    let deltaQTot = deltaQ + dESfcRate;

    if (deltaQTot > 0.0 && deltaH > 0.0 && sumCpM > 0.0) {
      let shiftT = (deltaQTot - deltaH) / sumCpM;
      for (var k: u32 = lnbEnt; k < K_SFC; k = k + 1u) {
        let qTgt = rhTarget * satSpecHumidity(tEnt[k], pMid[k]);
        tAir[k] = tAir[k] + alphaDeep * (tEnt[k] + shiftT - tAir[k]);
        qAir[k] = max(0.0, qAir[k] + alphaDeep * (qTgt - qAir[k]));
      }
      qAir[K_SFC] = max(0.0, qAir[K_SFC] - 0.60 * alphaDeep * dqSfcEx);
      precipConv = (alphaDeep * deltaQTot) / (L_VAPOR * dtPhys);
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

  // 6. Slab Ocean / Land Surface Temperature & Soil Moisture Update
  let netSfcFlux = swSfcAbs + downLw[12u] - upLw[12u] - shFlux - lhFlux;
  let cSfc = select(u.cOcean, u.cLand, landFrac >= 0.5);
  var dTsDt = netSfcFlux / cSfc;
  if (landFrac < 0.5) {
    dTsDt = dTsDt + ocnDiffRate;
  }
  tSfc = clamp(tSfc + dtPhys * dTsDt, 225.0, 335.0);

  let totalPrecip = max(0.0, precipLs + precipConv);
  if (landFrac >= 0.5) {
    wSoil = clamp(wSoil + dtPhys * (totalPrecip - evapMassFlux), 0.0, wMaxSoil);
  } else {
    wSoil = wMaxSoil;
  }

  // Update layer clouds with active deep convective tower / anvil cloud
  let convCloud = clamp((precipConv * 86400.0 - 2.0) / 24.0, 0.0, 0.95);
  if (didDeep && convCloud > 0.0) {
    let kAnvilBot = min(5u, lnbEnt + 2u);
    for (var k: u32 = lnbEnt; k <= 9u; k = k + 1u) {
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
  let fLift = clamp(0.10 + max(0.0, -omega700) / 0.09 + (precipConv * 86400.0) / 22.0, 0.0, 1.5);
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
`,Yn=64,$e=256,gn=16;async function Kn(v,t,n){const e=v.createShaderModule({code:t,label:n}),a=(await e.getCompilationInfo()).messages.filter(i=>i.type==="error");if(a.length>0){const i=a.map(r=>`${n}:${r.lineNum}:${r.linePos} ${r.message}`).join(`
`);throw new Error(`WGSL compilation error in ${n}:
${i}`)}return e}class bn{constructor(t,n,e,s,a,i){f(this,"device");f(this,"grid");f(this,"params");f(this,"dtDyn");f(this,"physicsInterval");f(this,"enablePhysics");f(this,"enableHyperdiff");f(this,"nu4");f(this,"simTimeSec",0);f(this,"stepCount",0);f(this,"prevBaroSec",0);f(this,"cellGeomBuffer");f(this,"edgeGeomBuffer");f(this,"statePoolBuffer");f(this,"surfPoolBuffer");f(this,"gradBuffer");f(this,"diag2dBuffer");f(this,"readSurfBuffer");f(this,"readDiagBuffer");f(this,"readState0Buffer");f(this,"dynStageUniforms");f(this,"physUniformRing");f(this,"pHydro");f(this,"pGrad");f(this,"pFlux");f(this,"pHdPrep");f(this,"pHdLap");f(this,"pHdApply");f(this,"pDiagOnly");f(this,"pOceanDiff");f(this,"pColPhys");f(this,"pBaroSnap");f(this,"dynBindGroups");f(this,"physBindGroup");f(this,"wgCols");f(this,"wg3D");f(this,"stateSlotBytes");f(this,"surfSlotBytes");f(this,"diagBytes");f(this,"readbackQueue",Promise.resolve());f(this,"destroyed",!1);this.device=t,this.grid=n,this.params={...e},this.dtDyn=s.dtDyn??Jn(n.N,e.radiusM),this.physicsInterval=Math.max(1,s.physicsInterval??3),this.enablePhysics=s.enablePhysics??!0,this.enableHyperdiff=s.enableHyperdiff??!0;const r=s.hyperdiffTauSec??36e3,l=Math.pow(n.meanDxM,4),d=.18*Math.pow(n.minDxM,4)/(64*this.dtDyn);this.nu4=Math.min(d,l/(64*r));const u=n.numCells,h=u*C;this.wgCols=Math.ceil(u/64),this.wg3D=Math.ceil(h/64),this.stateSlotBytes=h*St*4,this.surfSlotBytes=u*st*4,this.diagBytes=u*me*4,this.cellGeomBuffer=t.createBuffer({label:"nwp-cellGeom",size:n.cellGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),t.queue.writeBuffer(this.cellGeomBuffer,0,n.cellGeom.buffer,n.cellGeom.byteOffset,n.cellGeom.byteLength),this.edgeGeomBuffer=t.createBuffer({label:"nwp-edgeGeom",size:n.edgeGeom.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),t.queue.writeBuffer(this.edgeGeomBuffer,0,n.edgeGeom.buffer,n.edgeGeom.byteOffset,n.edgeGeom.byteLength),this.statePoolBuffer=t.createBuffer({label:"nwp-statePool",size:this.stateSlotBytes*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.surfPoolBuffer=t.createBuffer({label:"nwp-surfPool",size:this.surfSlotBytes*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.gradBuffer=t.createBuffer({label:"nwp-grad3d",size:h*Qe*4,usage:GPUBufferUsage.STORAGE}),this.diag2dBuffer=t.createBuffer({label:"nwp-diag2d",size:this.diagBytes,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.readSurfBuffer=t.createBuffer({label:"nwp-readSurf",size:this.surfSlotBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.readDiagBuffer=t.createBuffer({label:"nwp-readDiag",size:this.diagBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.readState0Buffer=t.createBuffer({label:"nwp-readState0",size:this.stateSlotBytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),this.dynStageUniforms=[0,1,2].map(c=>t.createBuffer({label:`nwp-dynU-stage${c}`,size:Yn,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})),this.physUniformRing=t.createBuffer({label:"nwp-physU-ring",size:gn*$e,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});const g=t.createBindGroupLayout({label:"nwp-dyn-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),m=t.createPipelineLayout({bindGroupLayouts:[g]}),p=t.createBindGroupLayout({label:"nwp-phys-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform",hasDynamicOffset:!0}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),x=t.createPipelineLayout({bindGroupLayouts:[p]});this.pHydro=t.createComputePipeline({label:"nwp-hydro",layout:m,compute:{module:a,entryPoint:"computeHydrostatic"}}),this.pGrad=t.createComputePipeline({label:"nwp-grad",layout:m,compute:{module:a,entryPoint:"computeGradients"}}),this.pFlux=t.createComputePipeline({label:"nwp-flux",layout:m,compute:{module:a,entryPoint:"computeFluxAndStage"}}),this.pHdPrep=t.createComputePipeline({label:"nwp-hd-prep",layout:m,compute:{module:a,entryPoint:"hyperdiffPrep"}}),this.pHdLap=t.createComputePipeline({label:"nwp-hd-lap",layout:m,compute:{module:a,entryPoint:"hyperdiffLap"}}),this.pHdApply=t.createComputePipeline({label:"nwp-hd-apply",layout:m,compute:{module:a,entryPoint:"hyperdiffApply"}}),this.pDiagOnly=t.createComputePipeline({label:"nwp-diag-only",layout:m,compute:{module:a,entryPoint:"updateDiagnostics"}}),this.pOceanDiff=t.createComputePipeline({label:"nwp-ocean-diff",layout:x,compute:{module:i,entryPoint:"computeOceanHeatDiff"}}),this.pColPhys=t.createComputePipeline({label:"nwp-col-phys",layout:x,compute:{module:i,entryPoint:"stepColumnPhysics"}}),this.pBaroSnap=t.createComputePipeline({label:"nwp-baro-snap",layout:x,compute:{module:i,entryPoint:"snapshotBarometer"}}),this.dynBindGroups=this.dynStageUniforms.map((c,M)=>t.createBindGroup({label:`nwp-dyn-bg-${M}`,layout:g,entries:[{binding:0,resource:{buffer:c}},{binding:1,resource:{buffer:this.cellGeomBuffer}},{binding:2,resource:{buffer:this.edgeGeomBuffer}},{binding:3,resource:{buffer:this.statePoolBuffer}},{binding:4,resource:{buffer:this.surfPoolBuffer}},{binding:5,resource:{buffer:this.gradBuffer}},{binding:6,resource:{buffer:this.diag2dBuffer}}]})),this.physBindGroup=t.createBindGroup({label:"nwp-phys-bg",layout:p,entries:[{binding:0,resource:{buffer:this.physUniformRing,offset:0,size:64}},{binding:1,resource:{buffer:this.cellGeomBuffer}},{binding:2,resource:{buffer:this.edgeGeomBuffer}},{binding:3,resource:{buffer:this.statePoolBuffer}},{binding:4,resource:{buffer:this.surfPoolBuffer}},{binding:5,resource:{buffer:this.diag2dBuffer}}]}),this.uploadDynamicsUniforms()}static async create(t,n,e,s={}){const[a,i]=await Promise.all([Kn(t,Ma,"nwpDynamics.wgsl"),Kn(t,Sa,"nwpPhysics.wgsl")]);return new bn(t,n,e,s,a,i)}uploadGeometry(){this.device.queue.writeBuffer(this.cellGeomBuffer,0,this.grid.cellGeom.buffer,this.grid.cellGeom.byteOffset,this.grid.cellGeom.byteLength)}uploadFromCpu(t){this.simTimeSec=t.simTimeSec,this.stepCount=t.stepCount,this.prevBaroSec=t.simTimeSec,this.params={...t.params},this.uploadDynamicsUniforms(),this.device.queue.writeBuffer(this.statePoolBuffer,0,t.state3d.buffer,t.state3d.byteOffset,t.state3d.byteLength),this.device.queue.writeBuffer(this.surfPoolBuffer,0,t.surf2d.buffer,t.surf2d.byteOffset,t.surf2d.byteLength);const n=new Float32Array(this.grid.numCells*st);for(let e=0;e<this.grid.numCells;e++)n[e*st+1]=t.surf2d[e*st+0];this.device.queue.writeBuffer(this.surfPoolBuffer,this.surfSlotBytes*3,n.buffer,n.byteOffset,n.byteLength),this.device.queue.writeBuffer(this.diag2dBuffer,0,t.diag2d.buffer,t.diag2d.byteOffset,t.diag2d.byteLength)}updateParams(t){this.params={...t},this.uploadDynamicsUniforms()}uploadDynamicsUniforms(){const t=Fe(this.simTimeSec,this.params),n=2*Math.PI/this.params.dayLengthSec,e=[[0,0,1,0],[0,1,2,1],[0,2,0,2]];for(let s=0;s<3;s++){const[a,i,r,l]=e[s],d=new ArrayBuffer(Yn),u=new Uint32Array(d),h=new Float32Array(d);u[0]=this.grid.numCells,u[1]=a,u[2]=i,u[3]=r,u[4]=l,u[5]=0,u[6]=0,u[7]=0,h[8]=this.dtDyn,h[9]=n,h[10]=this.params.radiusM,h[11]=this.nu4,h[12]=t.sunX,h[13]=t.sunY,h[14]=t.sunZ,h[15]=this.params.solarConstant,this.device.queue.writeBuffer(this.dynStageUniforms[s],0,d)}}writePhysUniform(t,n,e,s,a){const i=Fe(e,this.params),r=jn*Zn*this.params.oceanMixedLayerM,l=75e4,d=365.25/Math.max(20,this.params.yearDays),u=Math.min(45e3*d,.15*this.grid.minDxM*this.grid.minDxM/Math.max(1,s)),h=new Uint32Array(t,n,16),g=new Float32Array(t,n,16);h[0]=this.grid.numCells,h[1]=this.params.diurnalCycle?1:0,h[2]=0,h[3]=0,g[4]=s,g[5]=this.params.solarConstant,g[6]=i.sunX,g[7]=i.sunY,g[8]=i.sunZ,g[9]=Math.sin(i.declRad),g[10]=Math.cos(i.declRad),g[11]=r,g[12]=l,g[13]=u,g[14]=a,g[15]=0}stepMany(t){if(this.destroyed||t<=0)return;let n=t;const e=gn*this.physicsInterval;for(;n>0;){const s=Math.min(n,e);this.submitBatch(s),n-=s}}submitBatch(t){const n=this.dtDyn,e=n*this.physicsInterval,s=new ArrayBuffer(gn*$e),a=[];let i=0,r=this.simTimeSec,l=this.stepCount,d=this.prevBaroSec;for(let u=0;u<t;u++){l++,r+=n;const h=this.enablePhysics&&l%this.physicsInterval===0,g=r-d>=3600,m=(h?1:0)+(g&&!h?1:0);if(i+m>gn){this.executePlannedBatch(a,s,i),this.submitBatch(t-u);return}let p=-1,x=-1,c=0;g&&(c=(r-d)/3600,d=r),(h||g)&&(p=i++,x=p,this.writePhysUniform(s,p*$e,r,e,c)),a.push({runPhysics:h,physSlot:p,runBaro:g,baroSlot:x})}this.simTimeSec=r,this.stepCount=l,this.prevBaroSec=d,this.executePlannedBatch(a,s,i)}executePlannedBatch(t,n,e){e>0&&this.device.queue.writeBuffer(this.physUniformRing,0,n,0,e*$e);const s=this.device.createCommandEncoder({label:"nwp-batch"}),a=s.beginComputePass({label:"nwp-compute-pass"});for(let i=0;i<t.length;i++){const r=t[i];for(let l=0;l<3;l++)a.setBindGroup(0,this.dynBindGroups[l]),a.setPipeline(this.pHydro),a.dispatchWorkgroups(this.wgCols),a.setPipeline(this.pGrad),a.dispatchWorkgroups(this.wg3D),a.setPipeline(this.pFlux),a.dispatchWorkgroups(this.wgCols);if(this.enableHyperdiff&&(a.setBindGroup(0,this.dynBindGroups[0]),a.setPipeline(this.pHdPrep),a.dispatchWorkgroups(this.wg3D),a.setPipeline(this.pHdLap),a.dispatchWorkgroups(this.wg3D),a.setPipeline(this.pHdApply),a.dispatchWorkgroups(this.wg3D)),r.runPhysics){const l=r.physSlot*$e;a.setBindGroup(0,this.physBindGroup,[l]),a.setPipeline(this.pOceanDiff),a.dispatchWorkgroups(this.wgCols),a.setPipeline(this.pColPhys),a.dispatchWorkgroups(this.wgCols)}else!this.enablePhysics&&i===t.length-1&&(a.setBindGroup(0,this.dynBindGroups[0]),a.setPipeline(this.pHydro),a.dispatchWorkgroups(this.wgCols),a.setPipeline(this.pDiagOnly),a.dispatchWorkgroups(this.wgCols));if(r.runBaro){const l=r.baroSlot*$e;a.setBindGroup(0,this.physBindGroup,[l]),a.setPipeline(this.pBaroSnap),a.dispatchWorkgroups(this.wgCols)}}a.end(),this.device.queue.submit([s.finish()])}readbackSurfaceAndDiag(){const t=()=>({surf2d:new Float32Array(this.grid.numCells*st),diag2d:new Float32Array(this.grid.numCells*me)}),n=this.readbackQueue.then(async()=>{if(this.destroyed)return t();const e=this.device.createCommandEncoder({label:"nwp-readback-2d"});e.copyBufferToBuffer(this.surfPoolBuffer,0,this.readSurfBuffer,0,this.surfSlotBytes),e.copyBufferToBuffer(this.diag2dBuffer,0,this.readDiagBuffer,0,this.diagBytes),this.device.queue.submit([e.finish()]);try{await Promise.all([this.readSurfBuffer.mapAsync(GPUMapMode.READ),this.readDiagBuffer.mapAsync(GPUMapMode.READ)])}catch(i){if(this.destroyed)return t();throw i}if(this.destroyed)return t();const s=new Float32Array(this.readSurfBuffer.getMappedRange().slice(0)),a=new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));return this.readSurfBuffer.unmap(),this.readDiagBuffer.unmap(),{surf2d:s,diag2d:a}});return this.readbackQueue=n.catch(()=>{}),n}readbackFullState(){const t=()=>({state3d:new Float32Array(this.grid.numCells*C*St),surf2d:new Float32Array(this.grid.numCells*st),diag2d:new Float32Array(this.grid.numCells*me)}),n=this.readbackQueue.then(async()=>{if(this.destroyed)return t();const e=this.device.createCommandEncoder({label:"nwp-readback-full"});e.copyBufferToBuffer(this.statePoolBuffer,0,this.readState0Buffer,0,this.stateSlotBytes),e.copyBufferToBuffer(this.surfPoolBuffer,0,this.readSurfBuffer,0,this.surfSlotBytes),e.copyBufferToBuffer(this.diag2dBuffer,0,this.readDiagBuffer,0,this.diagBytes),this.device.queue.submit([e.finish()]);try{await Promise.all([this.readState0Buffer.mapAsync(GPUMapMode.READ),this.readSurfBuffer.mapAsync(GPUMapMode.READ),this.readDiagBuffer.mapAsync(GPUMapMode.READ)])}catch(r){if(this.destroyed)return t();throw r}if(this.destroyed)return t();const s=new Float32Array(this.readState0Buffer.getMappedRange().slice(0)),a=new Float32Array(this.readSurfBuffer.getMappedRange().slice(0)),i=new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));return this.readState0Buffer.unmap(),this.readSurfBuffer.unmap(),this.readDiagBuffer.unmap(),{state3d:s,surf2d:a,diag2d:i}});return this.readbackQueue=n.catch(()=>{}),n}destroy(){this.destroyed=!0,this.cellGeomBuffer.destroy(),this.edgeGeomBuffer.destroy(),this.statePoolBuffer.destroy(),this.surfPoolBuffer.destroy(),this.gradBuffer.destroy(),this.diag2dBuffer.destroy(),this.readSurfBuffer.destroy(),this.readDiagBuffer.destroy(),this.readState0Buffer.destroy(),this.physUniformRing.destroy();for(const t of this.dynStageUniforms)t.destroy()}}class ie{constructor(t){f(this,"perm",new Uint8Array(512));const n=Xn(t^2654435769),e=new Uint8Array(256);for(let s=0;s<256;s++)e[s]=s;for(let s=255;s>0;s--){const a=Math.floor(n()*(s+1)),i=e[s];e[s]=e[a],e[a]=i}for(let s=0;s<512;s++)this.perm[s]=e[s&255]}static fade(t){return t*t*t*(t*(t*6-15)+10)}static grad(t,n,e,s){const a=t&15,i=a<8?n:e,r=a<4?e:a===12||a===14?n:s;return((a&1)===0?i:-i)+((a&2)===0?r:-r)}sample(t,n,e){const s=Math.floor(t),a=Math.floor(n),i=Math.floor(e),r=s&255,l=a&255,d=i&255,u=t-s,h=n-a,g=e-i,m=ie.fade(u),p=ie.fade(h),x=ie.fade(g),c=this.perm,M=c[r]+l,k=c[M]+d,y=c[M+1]+d,B=c[r+1]+l,b=c[B]+d,w=c[B+1]+d,N=ie.grad(c[k],u,h,g),K=ie.grad(c[b],u-1,h,g),I=ie.grad(c[y],u,h-1,g),T=ie.grad(c[w],u-1,h-1,g),A=ie.grad(c[k+1],u,h,g-1),P=ie.grad(c[b+1],u-1,h,g-1),L=ie.grad(c[y+1],u,h-1,g-1),R=ie.grad(c[w+1],u-1,h-1,g-1),V=N+m*(K-N),W=I+m*(T-I),O=A+m*(P-A),j=L+m*(R-L),nt=V+p*(W-V),X=O+p*(j-O);return nt+x*(X-nt)}fbm(t,n,e,s,a=2.05,i=.5){let r=0,l=.5,d=1;for(let u=0;u<s;u++)r+=l*this.sample(t*d,n*d,e*d),d*=a,l*=i;return r}ridged(t,n,e,s){let a=0,i=.5,r=1;for(let l=0;l<s;l++){const d=1-Math.abs(this.sample(t*r,n*r,e*r));a+=i*d*d,r*=2.1,i*=.5}return a}}function Tn(v,t){const{numCells:n,cellGeom:e,neighborIdx:s}=v,a=Xn(t.seed),i=new ie(t.seed+17),r=new ie(t.seed+101),l=new ie(t.seed+313),d=Math.max(5,Math.min(16,Math.round(t.numPlates))),u=[],h=Math.max(2,Math.round(d*(1-t.oceanFraction+.14)));for(let T=0;T<d;T++){const A=a()*2-1,P=a()*Math.PI*2,L=Math.sqrt(Math.max(0,1-A*A)),R=L*Math.cos(P),V=L*Math.sin(P),W=A;let O=a()*2-1,j=a()*2-1,nt=a()*2-1;const X=O*R+j*V+nt*W;O-=X*R,j-=X*V,nt-=X*W;const U=Math.hypot(O,j,nt)||1;O/=U,j/=U,nt/=U;const z=T<h?.28+a()*.25:-.35-a()*.2;u.push({x:R,y:V,z:W,baseHeight:z,velX:O,velY:j,velZ:nt})}const g=new Float32Array(n),m=new Float32Array(n);for(let T=0;T<n;T++){const A=T*Lt,P=e[A+0],L=e[A+1],R=e[A+2],V=P+.28*r.fbm(P*2.3+4.1,L*2.3-1.7,R*2.3+.9,3),W=L+.28*r.fbm(P*2.3-3.2,L*2.3+5.4,R*2.3-2.1,3),O=R+.28*r.fbm(P*2.3+1.5,L*2.3+2.8,R*2.3+6.3,3),j=1/Math.hypot(V,W,O),nt=V*j,X=W*j,U=O*j;let E=0,z=1,q=-2,S=-2;for(let bt=0;bt<d;bt++){const Bt=u[bt],Ct=nt*Bt.x+X*Bt.y+U*Bt.z;Ct>q?(S=q,z=E,q=Ct,E=bt):Ct>S&&(S=Ct,z=bt)}const D=u[E],Y=u[z],Z=Math.max(0,q-S),ot=Math.exp(-Z*14),_=Y.x-D.x,tt=Y.y-D.y,at=Y.z-D.z,J=Math.hypot(_,tt,at)||1,et=D.velX-Y.velX,vt=D.velY-Y.velY,gt=D.velZ-Y.velZ,ft=(et*_+vt*tt+gt*at)/J,mt=.5*Math.exp(-Z*9),Ft=D.baseHeight*(1-mt)+Y.baseHeight*mt,Nt=.55*i.fbm(P*2.4+1.2,L*2.4-.8,R*2.4+2.1,5),Pt=.22*i.fbm(P*6.5-4.3,L*6.5+3.1,R*6.5-1.9,4),ht=l.ridged(P*4.2+2,L*4.2-3.5,R*4.2+1.1,4),lt=Math.max(0,ft+.15)*ot*(.35+.45*ht);g[T]=Ft+Nt+Pt+.35*lt,m[T]=.45*lt+.35*Math.max(0,ht-.35)}const p=Float32Array.from(g).sort();let x;if(t.oceanFraction>=.999)x=p[n-1]+.25;else if(t.oceanFraction<=.001)x=p[0]-.1;else{const T=Math.max(0,Math.min(n-1,Math.floor(t.oceanFraction*n)));x=p[T]}const c=Math.max(.15,p[n-1]-x),M=Math.max(.15,x-p[0]),k=new Float32Array(n),y=new Float32Array(n),B=new Float32Array(n);let b=0;for(let T=0;T<n;T++){const A=g[T]-x;if(A<=0){b++;const P=Math.min(1,-A/M),L=t.oceanFraction>=.999?900:0;k[T]=-(L+(4500-L)*Math.pow(P,.85)),y[T]=0,B[T]=0}else{const P=Math.min(1.2,A/c),L=t.maxMountainM*(.42*Math.pow(P,1.35)+.58*P*Math.min(1,m[T]*1.45));k[T]=Math.min(t.maxMountainM,Math.max(15,L)),y[T]=1,B[T]=k[T]}}const w=new Float32Array(B),N=new Float32Array(n),K=v.N>=48?2:1;for(let T=0;T<K;T++){for(let A=0;A<n;A++){let P=2*w[A];for(let R=0;R<4;R++)P+=w[s[A*4+R]];const L=P/6;N[A]=y[A]>.5?L:L*.25}w.set(N)}let I=0;for(let T=0;T<n;T++){const A=T*Lt,P=y[T],L=w[T];L>I&&(I=L);const R=Math.abs(v.latRad[T]);let V,W;if(P<.5)V=.07,W=5e-4;else{const O=Math.exp(-Math.pow((R-.42)/.26,2)),j=Math.max(0,Math.min(1,(L-2e3)/1800));V=.17+.13*O+.22*j,W=.15+.85*Math.min(1,L/2e3)}e[A+12]=L,e[A+13]=P,e[A+14]=V,e[A+15]=W}return{visualElevM:k,nwpElevM:w,landFrac:y,actualOceanFraction:b/n,maxNwpElevM:I}}const $n=[{id:0,label:"Composite",legend:"Terrain + Clouds + Storms + Isobars"},{id:1,label:"10m Wind",legend:"0 kt (Navy) → 20 kt (Teal) → 40+ kt (Orange/Magenta)"},{id:2,label:"MSLP Isobars",legend:"972 hPa Low (Violet/Blue) ↔ 1040 hPa High (Amber/Red) · 4 hPa lines"},{id:3,label:"CAPE & Storms",legend:"0 → 2200+ J/kg CAPE (Gold/Magenta) + Cyan Thunderstorm Cores"},{id:4,label:"Precip / ITCZ",legend:"0.5 → 45+ mm/day Rain Rate (Blue → Green → Yellow → Red)"},{id:5,label:"Surface Temp",legend:"-25°C (Indigo) → 0°C (Ice) → 15°C (Green) → 40°C (Red)"},{id:6,label:"500 hPa Jet",legend:"Mid-Tropospheric Rossby Wave Jet Stream (kn)"}],wa=[{hrsPerSec:1,label:"1 hr/s"},{hrsPerSec:6,label:"6 hr/s"},{hrsPerSec:24,label:"1 d/s"},{hrsPerSec:72,label:"3 d/s"},{hrsPerSec:180,label:"Max"}];class Pa{constructor(t,n,e,s,a,i){f(this,"root");f(this,"params");f(this,"renderOpts");f(this,"resolution");f(this,"speedHrsPerSec");f(this,"atmosphereActive",!1);f(this,"modeBadgeEl");f(this,"previewSummaryEl");f(this,"buildBtn");f(this,"editLandBtn");f(this,"clockBannerEl");f(this,"telemetryEl");f(this,"probeEl");f(this,"legendEl");f(this,"vizPreviewHintEl");f(this,"zonalCanvas");f(this,"parityOutEl");f(this,"pauseBtn");f(this,"spin10Btn");f(this,"flip45Btn");f(this,"speedButtons",[]);f(this,"vizButtons",[]);f(this,"atmoLayerChecks",[]);f(this,"jumpStatusEl");f(this,"seedInput");f(this,"tiltSlider");f(this,"tiltValEl");f(this,"yearSlider");f(this,"yearValEl");f(this,"depthSlider");f(this,"depthValEl");f(this,"autoDepthCheck");f(this,"oceanSlider");f(this,"oceanValEl");f(this,"diurnalCheck");f(this,"streamDensitySlider");f(this,"streamDensityValEl");f(this,"streamLengthSlider");f(this,"streamLengthValEl");this.cb=i,this.root=t,this.params={...n},this.resolution=e,this.renderOpts={...s},this.speedHrsPerSec=a,this.buildDom(),this.setAtmosphereActive(!1)}syncPlanetParams(t){this.params={...t},this.seedInput.value=String(t.seed),this.tiltSlider.value=String(t.axialTiltDeg),this.tiltValEl.textContent=`${t.axialTiltDeg.toFixed(1)}°`,this.yearSlider.value=String(t.yearDays),this.yearValEl.textContent=`${t.yearDays} d`,this.depthSlider.value=t.oceanMixedLayerM.toFixed(1),this.depthValEl.textContent=`${t.oceanMixedLayerM.toFixed(1)} m`,this.depthSlider.disabled=t.autoScaleOceanDepth,this.autoDepthCheck.checked=t.autoScaleOceanDepth;const n=Math.round(t.oceanFraction*100);this.oceanSlider.value=String(n),this.oceanValEl.textContent=`${n}%`,this.diurnalCheck.checked=t.diurnalCycle}updatePreviewSummary(t){const n=(t.actualOceanFraction*100).toFixed(1),e=((1-t.actualOceanFraction)*100).toFixed(1),s=t.maxVisualElevM>1?`${Math.round(t.maxVisualElevM).toLocaleString()} m`:"0 m (Aquaplanet)";this.previewSummaryEl.innerHTML=`Ocean <strong>${n}%</strong> · Land <strong>${e}%</strong> · Peak <strong>${s}</strong> · C${t.gridN} (${t.numCells.toLocaleString()} cols)`}setAtmosphereActive(t,n=!1){this.atmosphereActive=t,t?(this.modeBadgeEl.textContent="ATMOSPHERE LIVE",this.modeBadgeEl.className="mode-badge live",this.buildBtn.textContent="Rebuild Atmosphere",this.buildBtn.classList.remove("cta-glow"),this.editLandBtn.style.display="inline-block",this.vizPreviewHintEl.style.display="none"):(this.modeBadgeEl.textContent="LANDMASS PREVIEW",this.modeBadgeEl.className="mode-badge preview",this.buildBtn.textContent="Build Atmosphere & Start Simulation",this.buildBtn.classList.add("cta-glow"),this.editLandBtn.style.display="none",this.vizPreviewHintEl.style.display="block",this.setJumpStatus(""),this.clockBannerEl.innerHTML=`
        <div class="clock-main">Atmosphere Standby · <strong>Previewing Landmasses</strong></div>
        <div class="clock-sub">Rotate/zoom the globe, adjust Seed, Tilt, Grid &amp; Ocean Coverage, then press <strong>Build Atmosphere &amp; Start Simulation</strong>.</div>
      `,this.telemetryEl.innerHTML=`
        <div class="standby-note">Build the atmosphere to begin 12-level WebGPU NWP integration and live global telemetry.</div>
      `,this.clearZonalChart()),this.pauseBtn.disabled=!t,this.pauseBtn.textContent=n?"Resume":"Pause",this.spin10Btn.disabled=!t,this.flip45Btn.disabled=!t;for(const e of this.speedButtons)e.disabled=!t;for(const e of this.vizButtons)e.disabled=!t;for(const e of this.atmoLayerChecks)e.disabled=!t;this.updateStreamlineSliderState()}updateStreamlineSliderState(){const t=!this.renderOpts.showStreamlines;this.streamDensitySlider.disabled=t,this.streamLengthSlider.disabled=t}setJumpStatus(t){this.jumpStatusEl.textContent=t,this.jumpStatusEl.style.display=t?"block":"none"}updateTelemetry(t,n,e,s,a){if(!this.atmosphereActive)return;const i=t.dayOfYear/this.params.yearDays;let r="NH Spring";i>=.125&&i<.375?r="NH Summer / SH Winter":i>=.375&&i<.625?r="NH Autumn / SH Spring":i>=.625&&i<.875&&(r="NH Winter / SH Summer");const l=Math.floor(t.hourOfDay).toString().padStart(2,"0"),d=Math.floor(t.hourOfDay%1*60).toString().padStart(2,"0"),u=t.declDeg>=0?"+":"",h=t.itczLatDeg>=0?"N":"S";this.clockBannerEl.innerHTML=`
      <div class="clock-main">Day <strong>${t.dayOfYear.toFixed(1)}</strong> / ${this.params.yearDays} &nbsp;·&nbsp; ${l}:${d} UTC</div>
      <div class="clock-sub">${r} &nbsp;|&nbsp; Sun Decl: <strong>${u}${t.declDeg.toFixed(1)}°</strong> &nbsp;|&nbsp; ITCZ: <strong>${Math.abs(t.itczLatDeg).toFixed(1)}°${h}</strong></div>
    `,this.telemetryEl.innerHTML=`
      <div class="stat"><span>Min / Max MSLP</span><strong>${t.minMslpHpa.toFixed(0)} / ${t.maxMslpHpa.toFixed(0)} hPa</strong></div>
      <div class="stat"><span>Peak 10m Wind</span><strong>${t.maxWind10Kt.toFixed(1)} kn</strong></div>
      <div class="stat"><span>Global Mean T2m</span><strong>${t.meanTemp2mC.toFixed(1)} °C</strong></div>
      <div class="stat"><span>Peak CAPE</span><strong>${t.maxCape.toFixed(0)} J/kg</strong></div>
      <div class="stat"><span>Trades (6–26°)</span><strong class="${t.meanTradeU10Ms<0?"good":"warn"}">${t.meanTradeU10Ms.toFixed(1)} m/s</strong></div>
      <div class="stat"><span>Westerlies (36–58°)</span><strong class="${t.meanMidLatU10Ms>0?"good":"warn"}">${t.meanMidLatU10Ms>=0?"+":""}${t.meanMidLatU10Ms.toFixed(1)} m/s</strong></div>
      <div class="stat"><span>Mass Drift</span><strong>${n.toExponential(1)}</strong></div>
      <div class="stat"><span>GPU Perf (C${a}×12)</span><strong>${e.toFixed(0)} FPS · ${s.toFixed(0)} st/s</strong></div>
    `}updateProbe(t){if(!t){this.probeEl.innerHTML='<div class="probe-hint">Click anywhere on the 3D planet to inspect elevation or drop a live weather station probe.</div>';return}const n=`${Math.abs(t.latDeg).toFixed(1)}°${t.latDeg>=0?"N":"S"}`,e=`${Math.abs(t.lonDeg).toFixed(1)}°${t.lonDeg>=0?"E":"W"}`;if(!t.hasAtmosphere){const l=t.isLand?`Land (+${Math.max(0,t.elevM).toFixed(0)} m)`:`Ocean (${Math.abs(t.elevM).toFixed(0)} m depth)`;this.probeEl.innerHTML=`
        <div class="probe-hdr"><strong>${n}, ${e}</strong> <span>${l}</span></div>
        <div class="probe-hint">Landmass preview pin. Press <strong>Build Atmosphere &amp; Start Simulation</strong> for live wind, pressure, and storm telemetry.</div>
      `;return}const s=t.isLand?`Land (${Math.max(0,t.elevM).toFixed(0)} m)`:"Open Ocean",a=t.baroHpaHr>=0?"+":"",i=Math.floor(t.localSolarHr).toString().padStart(2,"0"),r=Math.floor(t.localSolarHr%1*60).toString().padStart(2,"0");this.probeEl.innerHTML=`
      <div class="probe-hdr"><strong>${n}, ${e}</strong> <span>${s} · LST ${i}:${r}</span></div>
      <div class="stat-grid">
        <div class="stat"><span>10m Wind</span><strong>${t.wind10Kt.toFixed(1)} kn ${t.windCompass} (${t.windFromDeg.toFixed(0)}°)</strong></div>
        <div class="stat"><span>Squall Gusts</span><strong>+${t.gustBoostKt.toFixed(0)} kn</strong></div>
        <div class="stat"><span>MSLP / Trend</span><strong>${t.mslpHpa.toFixed(1)} hPa (${a}${t.baroHpaHr.toFixed(1)}/hr)</strong></div>
        <div class="stat"><span>T2m / Surface</span><strong>${t.t2mC.toFixed(1)}° / ${t.tSfcC.toFixed(1)}°C</strong></div>
        <div class="stat"><span>CAPE / CIN</span><strong>${t.cape.toFixed(0)} / ${t.cin.toFixed(0)} J/kg</strong></div>
        <div class="stat"><span>T-Storm Index</span><strong class="${t.stormProbPct>35?"alert":""}">${t.stormProbPct.toFixed(0)}%</strong></div>
        <div class="stat"><span>Precip / Cloud</span><strong>${t.precipMmDay.toFixed(1)} mm/d · ${t.cloudPct.toFixed(0)}%</strong></div>
        <div class="stat"><span>Soil Wetness</span><strong>${t.isLand?t.soilWetPct.toFixed(0)+"%":"Ocean"}</strong></div>
      </div>
    `}clearZonalChart(){const t=this.zonalCanvas,n=t.getContext("2d");if(!n)return;const e=t.width,s=t.height;n.clearRect(0,0,e,s),n.fillStyle="rgba(7, 13, 28, 0.78)",n.fillRect(0,0,e,s),n.fillStyle="#64748b",n.font="11px Inter, system-ui, sans-serif",n.textAlign="center",n.fillText("Zonal Trades / Westerlies / ITCZ profile awaits atmosphere",e*.5,s*.52),n.textAlign="start"}drawZonalChart(t){if(!this.atmosphereActive)return;const n=this.zonalCanvas,e=n.getContext("2d");if(!e)return;const s=n.width,a=n.height;e.clearRect(0,0,s,a),e.fillStyle="rgba(7, 13, 28, 0.78)",e.fillRect(0,0,s,a);const i=28,r=10,l=16,d=18,u=s-i-r,h=a-l-d,g=M=>i+(M+90)/180*u,m=M=>l+(.5-Math.max(-14,Math.min(14,M))/28)*h;e.strokeStyle="rgba(148, 163, 184, 0.25)",e.lineWidth=1,e.beginPath(),e.moveTo(i,m(0)),e.lineTo(s-r,m(0));for(const M of[-60,-30,0,30,60]){const k=g(M);e.moveTo(k,l),e.lineTo(k,a-d)}e.stroke();const p=g(t.declDeg);e.save(),e.setLineDash([3,3]),e.strokeStyle="#fbbf24",e.lineWidth=1.4,e.beginPath(),e.moveTo(p,l),e.lineTo(p,a-d),e.stroke(),e.restore();const x=g(t.itczLatDeg);e.strokeStyle="#34d399",e.lineWidth=1.8,e.beginPath(),e.moveTo(x,l),e.lineTo(x,a-d),e.stroke(),e.beginPath();const c=Math.max(8,...Array.from(t.precipMmDay));e.moveTo(g(t.latDegs[0]),a-d);for(let M=0;M<t.latDegs.length;M++){const k=g(t.latDegs[M]),y=a-d-Math.min(c,t.precipMmDay[M])/c*(h*.62);e.lineTo(k,y)}e.lineTo(g(t.latDegs[t.latDegs.length-1]),a-d),e.closePath(),e.fillStyle="rgba(52, 211, 153, 0.24)",e.fill(),e.lineWidth=2;for(let M=1;M<t.latDegs.length;M++){const k=g(t.latDegs[M-1]),y=m(t.u10Ms[M-1]),B=g(t.latDegs[M]),b=m(t.u10Ms[M]),w=.5*(t.u10Ms[M-1]+t.u10Ms[M]);e.strokeStyle=w<0?"#38bdf8":"#fb923c",e.beginPath(),e.moveTo(k,y),e.lineTo(B,b),e.stroke()}e.fillStyle="#94a3b8",e.font="10px ui-monospace, SFMono-Regular, Menlo, monospace",e.fillText("+W",4,l+8),e.fillText("0",10,m(0)+3),e.fillText("-E",4,a-d-2),e.fillText("90S",i-4,a-5),e.fillText("EQ",g(0)-6,a-5),e.fillText("90N",s-r-18,a-5),e.fillStyle="#cbd5e1",e.fillText("Zonal u10 (Cyan=Trades, Org=West) · Green=ITCZ Rain · Gold=Sun",i,11)}buildDom(){const t=Math.round(this.params.oceanFraction*100),n=Math.round(this.renderOpts.streamlineCount/1e3),e=this.renderOpts.streamlineLength.toFixed(1);this.root.innerHTML=`
      <style>
        * { box-sizing: border-box; }
        body {
          margin: 0; overflow: hidden; background: #040814;
          font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
          color: #e2e8f0; user-select: none;
        }
        #gpu-canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; display: block; cursor: grab; }
        #gpu-canvas:active { cursor: grabbing; }
        .hud-col {
          position: fixed; top: 10px; bottom: 10px; width: 322px;
          display: flex; flex-direction: column; gap: 8px;
          pointer-events: none; overflow-y: auto; scrollbar-width: thin;
        }
        .hud-left { left: 10px; }
        .hud-right { right: 10px; width: 344px; }
        .card {
          pointer-events: auto;
          background: rgba(9, 15, 31, 0.80);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 11px;
          padding: 9px 11px;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
        }
        .title-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
        .card-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 6px; }
        .card-hdr h2 { margin: 0; }
        h1 { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: 0.02em; color: #f8fafc; }
        .sub { font-size: 11px; color: #94a3b8; margin-top: 2px; }
        .nav-link {
          font-size: 11px; color: #38bdf8; text-decoration: none;
          border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 6px; padding: 3px 7px;
        }
        .nav-link:hover { background: rgba(56, 189, 248, 0.15); }
        h2 {
          margin: 0 0 8px 0; font-size: 11px; text-transform: uppercase;
          letter-spacing: 0.08em; color: #94a3b8; font-weight: 600;
        }
        .mode-badge {
          font-size: 9.5px; font-weight: 700; letter-spacing: 0.06em;
          padding: 2px 6px; border-radius: 999px; white-space: nowrap;
        }
        .mode-badge.preview {
          background: rgba(245, 158, 11, 0.18); color: #fbbf24;
          border: 1px solid rgba(251, 191, 36, 0.45);
        }
        .mode-badge.live {
          background: rgba(16, 185, 129, 0.18); color: #34d399;
          border: 1px solid rgba(52, 211, 153, 0.45);
        }
        .preview-summary {
          font-size: 10.5px; color: #cbd5e1;
          background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(148, 163, 184, 0.18);
          border-radius: 7px; padding: 5px 8px; margin: 7px 0 8px 0;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .preview-summary strong { color: #f8fafc; }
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
          transition: background 0.12s, border-color 0.12s, opacity 0.12s, transform 0.08s;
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
        button.build-cta {
          width: 100%; padding: 8px 10px; font-size: 12.5px; font-weight: 700;
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.92), rgba(2, 132, 199, 0.94));
          border: 1px solid #34d399; color: #ffffff; letter-spacing: 0.01em;
        }
        button.build-cta:hover:not(:disabled) {
          background: linear-gradient(135deg, rgba(16, 185, 129, 1.0), rgba(14, 165, 233, 1.0));
          border-color: #6ee7b7;
        }
        button.build-cta.cta-glow {
          box-shadow: 0 0 18px rgba(16, 185, 129, 0.38);
        }
        .action-stack { display: flex; gap: 6px; margin-bottom: 8px; }
        .action-stack button { flex: 1; }
        .ctrl { margin-bottom: 7px; }
        .ctrl-lbl { display: flex; justify-content: space-between; font-size: 11.5px; color: #cbd5e1; margin-bottom: 2px; }
        .ctrl-lbl strong { color: #f8fafc; font-family: ui-monospace, monospace; }
        input[type="range"] { width: 100%; accent-color: #38bdf8; cursor: pointer; }
        input[type="range"]:disabled { opacity: 0.45; cursor: not-allowed; }
        input[type="number"] {
          width: 88px; background: rgba(15, 23, 42, 0.9); color: #f8fafc;
          border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px; padding: 3px 6px; font-size: 12px;
        }
        .divider {
          border-top: 1px solid rgba(148, 163, 184, 0.16);
          margin: 8px 0 7px 0; padding-top: 7px;
        }
        .stream-box {
          background: rgba(15, 23, 42, 0.56); border: 1px solid rgba(56, 189, 248, 0.18);
          border-radius: 8px; padding: 7px 8px 2px 8px; margin-top: 8px;
        }
        .chk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px; margin-top: 6px; }
        .chk { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: #cbd5e1; cursor: pointer; }
        .chk input { accent-color: #38bdf8; cursor: pointer; }
        .chk input:disabled { cursor: not-allowed; }
        .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .stat {
          background: rgba(15, 23, 42, 0.62); border: 1px solid rgba(148, 163, 184, 0.14);
          border-radius: 7px; padding: 5px 7px;
        }
        .stat span { display: block; font-size: 10px; color: #94a3b8; }
        .stat strong { font-size: 12px; color: #f1f5f9; font-family: ui-monospace, monospace; }
        .stat strong.good { color: #34d399; }
        .stat strong.warn { color: #fbbf24; }
        .stat strong.alert { color: #f472b6; }
        .standby-note {
          grid-column: 1 / -1; font-size: 11.5px; color: #94a3b8;
          background: rgba(15, 23, 42, 0.55); border: 1px dashed rgba(148, 163, 184, 0.25);
          border-radius: 7px; padding: 8px 9px; line-height: 1.4;
        }
        .viz-preview-hint {
          font-size: 10.5px; color: #fbbf24; margin-bottom: 6px;
          background: rgba(245, 158, 11, 0.10); border: 1px solid rgba(251, 191, 36, 0.28);
          border-radius: 6px; padding: 4px 7px;
        }
        .legend { font-size: 10.5px; color: #94a3b8; margin-top: 6px; line-height: 1.35; }
        .zonal-canvas { width: 100%; height: 118px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.2); display: block; margin-top: 6px; }
        .probe-hdr { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 6px; color: #38bdf8; }
        .probe-hdr span { color: #94a3b8; font-size: 11px; }
        .probe-hint { font-size: 11.5px; color: #94a3b8; line-height: 1.38; }
        .parity-out { font-size: 10.5px; font-family: ui-monospace, monospace; color: #cbd5e1; margin-top: 6px; white-space: pre-wrap; line-height: 1.35; }
        .jump-status {
          display: none; margin-top: 6px; font-size: 11px; color: #38bdf8;
          background: rgba(14, 116, 144, 0.22); border: 1px solid rgba(56, 189, 248, 0.35);
          border-radius: 6px; padding: 4px 7px;
        }
      </style>

      <div class="hud-col hud-left">
        <div class="card">
          <div class="title-row">
            <div>
              <h1>WindSim Global NWP</h1>
              <div class="sub">12-Level Cubed-Sphere HPE · WebGPU Compute</div>
            </div>
            <a class="nav-link" href="./index.html">Sail Sim →</a>
          </div>
        </div>

        <div class="card">
          <div class="card-hdr">
            <h2>Planet Setup &amp; Landmasses</h2>
            <span id="mode-badge" class="mode-badge preview">LANDMASS PREVIEW</span>
          </div>

          <div class="btn-row" style="align-items:center; margin-bottom:8px">
            <label style="font-size:11.5px; color:#cbd5e1">Seed:</label>
            <input id="inp-seed" type="number" value="${this.params.seed}" />
            <button id="btn-rand">Random Seed</button>
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Axial Tilt (Obliquity)</span><strong id="val-tilt">${this.params.axialTiltDeg.toFixed(1)}°</strong></div>
            <input id="sld-tilt" type="range" min="0" max="35" step="0.5" value="${this.params.axialTiltDeg}" />
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Cubed-Sphere Grid</span><strong id="res-lbl">C${this.resolution}</strong></div>
            <div id="res-btns" class="btn-row"></div>
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Ocean Coverage (Live Preview)</span><strong id="val-ocean">${t}%</strong></div>
            <input id="sld-ocean" type="range" min="0" max="100" step="1" value="${t}" />
            <div class="btn-row" style="margin-top:4px">
              <button id="btn-water95">95% Water</button>
              <button id="btn-aqua">100% Aqua</button>
              <button id="btn-earthlike">68% Earth</button>
              <button id="btn-pangaea">20% Dry</button>
            </div>
          </div>

          <div id="preview-summary" class="preview-summary">Generating landmass preview...</div>

          <div class="action-stack">
            <button id="btn-build-atmo" class="build-cta cta-glow">Build Atmosphere &amp; Start Simulation</button>
          </div>
          <div class="btn-row" style="margin-bottom:4px">
            <button id="btn-edit-land" style="display:none; width:100%">Stop Sim &amp; Preview Landmasses</button>
          </div>

          <div class="divider">
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Orbital Year Length</span><strong id="val-year">${this.params.yearDays} d</strong></div>
              <input id="sld-year" type="range" min="30" max="365" step="5" value="${this.params.yearDays}" />
            </div>

            <div class="ctrl">
              <div class="ctrl-lbl"><span>Ocean Mixed-Layer Depth</span><strong id="val-depth">${this.params.oceanMixedLayerM.toFixed(1)} m</strong></div>
              <input id="sld-depth" type="range" min="3" max="60" step="0.5" value="${this.params.oceanMixedLayerM.toFixed(1)}" ${this.params.autoScaleOceanDepth?"disabled":""} />
              <label class="chk" style="margin-top:3px">
                <input id="chk-autodepth" type="checkbox" ${this.params.autoScaleOceanDepth?"checked":""} />
                Auto-scale ocean depth for Earth-like ITCZ swing
              </label>
            </div>

            <label class="chk">
              <input id="chk-diurnal" type="checkbox" ${this.params.diurnalCycle?"checked":""} />
              24-Hour Rotating Sun (Diurnal Land/Sea Cycle)
            </label>
          </div>
        </div>

        <div class="card">
          <h2>Time &amp; Seasonal Controls</h2>
          <div id="clock-banner" class="clock-banner"></div>
          <div class="btn-row" style="margin-bottom:6px">
            <button id="btn-pause" class="primary">Pause</button>
            <span id="speed-btns" class="btn-row"></span>
          </div>
          <div class="btn-row">
            <button id="btn-spin10">Spin Up +10d</button>
            <button id="btn-flip45">Flip Season +45d</button>
            <button id="btn-parity">CPU vs GPU Parity</button>
          </div>
          <div id="jump-status" class="jump-status"></div>
          <div id="parity-out" class="parity-out"></div>
        </div>
      </div>

      <div class="hud-col hud-right">
        <div class="card">
          <h2>Weather Visualization</h2>
          <div id="viz-preview-hint" class="viz-preview-hint">Showing unobstructed landmass preview. Build the atmosphere to enable weather overlays &amp; streamlines.</div>
          <div id="viz-btns" class="btn-row"></div>
          <div id="viz-legend" class="legend"></div>
          <div class="chk-grid">
            <label class="chk"><input id="chk-stream" type="checkbox" ${this.renderOpts.showStreamlines?"checked":""} />Wind Streamlines</label>
            <label class="chk"><input id="chk-clouds" type="checkbox" ${this.renderOpts.showClouds?"checked":""} />Clouds</label>
            <label class="chk"><input id="chk-iso" type="checkbox" ${this.renderOpts.showIsobars?"checked":""} />Isobars (4 hPa)</label>
            <label class="chk"><input id="chk-daynight" type="checkbox" ${this.renderOpts.showDayNight?"checked":""} />24h Day / Night</label>
            <label class="chk"><input id="chk-storms" type="checkbox" ${this.renderOpts.showStormGlow?"checked":""} />Storm / CAPE Glow</label>
            <label class="chk"><input id="chk-grid" type="checkbox" ${this.renderOpts.showGraticule?"checked":""} />Lat / Tropics Grid</label>
          </div>
          <div class="stream-box">
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Streamline Density</span><strong id="val-stream-density">${n}k</strong></div>
              <input id="sld-stream-density" type="range" min="${ea}" max="${_e}" step="5000" value="${this.renderOpts.streamlineCount}" />
            </div>
            <div class="ctrl" style="margin-bottom:4px">
              <div class="ctrl-lbl"><span>Streamline Length</span><strong id="val-stream-length">${e}×</strong></div>
              <input id="sld-stream-length" type="range" min="0.5" max="4.0" step="0.1" value="${e}" />
            </div>
          </div>
        </div>

        <div class="card">
          <h2>Global Atmospheric Telemetry</h2>
          <div id="telemetry-grid" class="stat-grid"></div>
          <canvas id="zonal-canvas" class="zonal-canvas" width="316" height="118"></canvas>
        </div>

        <div class="card">
          <h2>Weather Station Probe (Click Globe)</h2>
          <div id="probe-box"></div>
        </div>
      </div>
    `,this.modeBadgeEl=this.root.querySelector("#mode-badge"),this.previewSummaryEl=this.root.querySelector("#preview-summary"),this.buildBtn=this.root.querySelector("#btn-build-atmo"),this.editLandBtn=this.root.querySelector("#btn-edit-land"),this.clockBannerEl=this.root.querySelector("#clock-banner"),this.telemetryEl=this.root.querySelector("#telemetry-grid"),this.probeEl=this.root.querySelector("#probe-box"),this.legendEl=this.root.querySelector("#viz-legend"),this.vizPreviewHintEl=this.root.querySelector("#viz-preview-hint"),this.zonalCanvas=this.root.querySelector("#zonal-canvas"),this.parityOutEl=this.root.querySelector("#parity-out"),this.pauseBtn=this.root.querySelector("#btn-pause"),this.spin10Btn=this.root.querySelector("#btn-spin10"),this.flip45Btn=this.root.querySelector("#btn-flip45"),this.jumpStatusEl=this.root.querySelector("#jump-status"),this.seedInput=this.root.querySelector("#inp-seed"),this.tiltSlider=this.root.querySelector("#sld-tilt"),this.tiltValEl=this.root.querySelector("#val-tilt"),this.yearSlider=this.root.querySelector("#sld-year"),this.yearValEl=this.root.querySelector("#val-year"),this.depthSlider=this.root.querySelector("#sld-depth"),this.depthValEl=this.root.querySelector("#val-depth"),this.autoDepthCheck=this.root.querySelector("#chk-autodepth"),this.oceanSlider=this.root.querySelector("#sld-ocean"),this.oceanValEl=this.root.querySelector("#val-ocean"),this.diurnalCheck=this.root.querySelector("#chk-diurnal"),this.streamDensitySlider=this.root.querySelector("#sld-stream-density"),this.streamDensityValEl=this.root.querySelector("#val-stream-density"),this.streamLengthSlider=this.root.querySelector("#sld-stream-length"),this.streamLengthValEl=this.root.querySelector("#val-stream-length"),this.updateProbe(null);const s=this.root.querySelector("#speed-btns");this.speedButtons=[];for(const p of wa){const x=document.createElement("button");x.textContent=p.label,p.hrsPerSec===this.speedHrsPerSec&&x.classList.add("active"),x.onclick=()=>{this.speedHrsPerSec=p.hrsPerSec,this.speedButtons.forEach(c=>c.classList.remove("active")),x.classList.add("active"),this.cb.onSpeedChange(p.hrsPerSec)},this.speedButtons.push(x),s.appendChild(x)}const a=this.root.querySelector("#res-btns"),i=this.root.querySelector("#res-lbl"),r=[{n:48,lbl:"C48 (~190km)"},{n:64,lbl:"C64 (~144km)"},{n:96,lbl:"C96 (~96km)"}],l=[];for(const p of r){const x=document.createElement("button");x.textContent=p.lbl,p.n===this.resolution&&x.classList.add("active"),x.onclick=()=>{this.resolution=p.n,i.textContent=`C${p.n}`,l.forEach(c=>c.classList.remove("active")),x.classList.add("active"),this.cb.onPreviewConfigChange({...this.params},this.resolution)},l.push(x),a.appendChild(x)}const d=this.root.querySelector("#viz-btns");this.vizButtons=[];const u=p=>{const x=$n.find(c=>c.id===p);this.legendEl.textContent=x?x.legend:""};u(this.renderOpts.vizMode);for(const p of $n){const x=document.createElement("button");x.textContent=p.label,p.id===this.renderOpts.vizMode&&x.classList.add("active"),x.onclick=()=>{this.renderOpts.vizMode=p.id,this.vizButtons.forEach(c=>c.classList.remove("active")),x.classList.add("active"),u(p.id),this.cb.onRenderOptionsChange({...this.renderOpts})},this.vizButtons.push(x),d.appendChild(x)}this.atmoLayerChecks=[];const h=(p,x,c)=>{const M=this.root.querySelector(p);c&&this.atmoLayerChecks.push(M),M.onchange=()=>{this.renderOpts[x]=M.checked,x==="showStreamlines"&&this.updateStreamlineSliderState(),this.cb.onRenderOptionsChange({...this.renderOpts})}};h("#chk-stream","showStreamlines",!0),h("#chk-clouds","showClouds",!0),h("#chk-iso","showIsobars",!0),h("#chk-daynight","showDayNight",!0),h("#chk-storms","showStormGlow",!0),h("#chk-grid","showGraticule",!1),this.streamDensitySlider.oninput=()=>{const p=parseInt(this.streamDensitySlider.value,10);this.renderOpts.streamlineCount=p,this.streamDensityValEl.textContent=`${Math.round(p/1e3)}k`,this.cb.onRenderOptionsChange({...this.renderOpts})},this.streamLengthSlider.oninput=()=>{const p=parseFloat(this.streamLengthSlider.value);this.renderOpts.streamlineLength=p,this.streamLengthValEl.textContent=`${p.toFixed(1)}×`,this.cb.onRenderOptionsChange({...this.renderOpts})},this.pauseBtn.onclick=()=>{const p=this.cb.onTogglePause();this.pauseBtn.textContent=p?"Resume":"Pause"},this.spin10Btn.onclick=()=>this.cb.onJumpDays(10),this.flip45Btn.onclick=()=>this.cb.onJumpDays(Math.round(this.params.yearDays*.5)),this.root.querySelector("#btn-parity").onclick=async()=>{this.parityOutEl.textContent="Running C16 CPU vs GPU parity benchmark...";try{const p=await this.cb.onRunParityCheck();this.parityOutEl.textContent=p}catch(p){this.parityOutEl.textContent=`Parity error: ${String(p)}`}};const g=()=>{const p=parseInt(this.seedInput.value,10);!Number.isFinite(p)||p<1||(this.params.seed=p,this.cb.onPreviewConfigChange({...this.params},this.resolution))};this.seedInput.onchange=g,this.seedInput.oninput=g,this.root.querySelector("#btn-rand").onclick=()=>{const p=Math.floor(Math.random()*999999)+1;this.params.seed=p,this.seedInput.value=String(p),this.cb.onPreviewConfigChange({...this.params},this.resolution)},this.buildBtn.onclick=()=>{const p=parseInt(this.seedInput.value,10);this.params.seed=Number.isFinite(p)&&p>=1?p:this.params.seed,this.seedInput.value=String(this.params.seed),this.cb.onBuildAtmosphere({...this.params},this.resolution)},this.editLandBtn.onclick=()=>{this.cb.onReturnToPreview()},this.tiltSlider.oninput=()=>{this.params.axialTiltDeg=parseFloat(this.tiltSlider.value),this.tiltValEl.textContent=`${this.params.axialTiltDeg.toFixed(1)}°`,this.cb.onParamsLiveUpdate({...this.params})},this.yearSlider.oninput=()=>{this.params.yearDays=parseInt(this.yearSlider.value,10),this.yearValEl.textContent=`${this.params.yearDays} d`,this.params.autoScaleOceanDepth&&(this.params.oceanMixedLayerM=En(this.params.yearDays),this.depthSlider.value=this.params.oceanMixedLayerM.toFixed(1),this.depthValEl.textContent=`${this.params.oceanMixedLayerM.toFixed(1)} m`),this.cb.onParamsLiveUpdate({...this.params})},this.depthSlider.oninput=()=>{this.params.oceanMixedLayerM=parseFloat(this.depthSlider.value),this.depthValEl.textContent=`${this.params.oceanMixedLayerM.toFixed(1)} m`,this.cb.onParamsLiveUpdate({...this.params})},this.autoDepthCheck.onchange=()=>{this.params.autoScaleOceanDepth=this.autoDepthCheck.checked,this.depthSlider.disabled=this.params.autoScaleOceanDepth,this.params.autoScaleOceanDepth&&(this.params.oceanMixedLayerM=En(this.params.yearDays),this.depthSlider.value=this.params.oceanMixedLayerM.toFixed(1),this.depthValEl.textContent=`${this.params.oceanMixedLayerM.toFixed(1)} m`),this.cb.onParamsLiveUpdate({...this.params})},this.oceanSlider.oninput=()=>{const p=parseInt(this.oceanSlider.value,10);this.params.oceanFraction=p/100,this.oceanValEl.textContent=`${p}%`,this.cb.onPreviewConfigChange({...this.params},this.resolution)};const m=p=>{this.params.oceanFraction=p/100,this.oceanSlider.value=String(p),this.oceanValEl.textContent=`${p}%`,this.cb.onPreviewConfigChange({...this.params},this.resolution)};this.root.querySelector("#btn-water95").onclick=()=>m(95),this.root.querySelector("#btn-aqua").onclick=()=>m(100),this.root.querySelector("#btn-earthlike").onclick=()=>m(68),this.root.querySelector("#btn-pangaea").onclick=()=>m(20),this.diurnalCheck.onchange=()=>{this.params.diurnalCycle=this.diurnalCheck.checked,this.cb.onParamsLiveUpdate({...this.params})}}}const Ca=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];function ka(v){const t=Math.round((v%360+360)%360/22.5)%16;return Ca[t]}function Ba(v,t,n,e){const a=new Float32Array(36),i=new Float64Array(36),r=new Float64Array(36),l=new Float64Array(36),d=new Float64Array(36);for(let m=0;m<36;m++)a[m]=-87.5+m*5;for(let m=0;m<v.numCells;m++){const p=v.latRad[m]*180/Math.PI,x=Math.max(0,Math.min(35,Math.floor((p+90)/5))),c=v.areaM2[m],M=m*Lt,k=m*me,y=t[k+0]*v.cellGeom[M+4]+t[k+1]*v.cellGeom[M+5]+t[k+2]*v.cellGeom[M+6];i[x]+=y*c,r[x]+=t[k+7]*c,l[x]+=t[k+4]*c,d[x]+=c}const u=new Float32Array(36),h=new Float32Array(36),g=new Float32Array(36);for(let m=0;m<36;m++)d[m]>0&&(u[m]=i[m]/d[m],h[m]=r[m]/d[m],g[m]=l[m]/d[m]);return{latDegs:a,u10Ms:u,precipMmDay:h,cape:g,declDeg:n,itczLatDeg:e}}function Qn(v,t,n){const e=Fn(v.x,v.y,v.z,t.N),s=t.latRad[e]*180/Math.PI,a=t.lonRad[e]*180/Math.PI,i=n.landFrac[e]>=.5,r=n.visualElevM[e];return{latDeg:s,lonDeg:a,isLand:i,elevM:r,hasAtmosphere:!1,wind10Kt:0,windFromDeg:0,windCompass:"N",gustBoostKt:0,mslpHpa:1013.25,baroHpaHr:0,t2mC:15,tSfcC:15,cape:0,cin:0,stormProbPct:0,precipMmDay:0,cloudPct:0,localSolarHr:12,soilWetPct:0}}function An(v,t,n,e,s,a,i){const r=Fn(v.x,v.y,v.z,t.N),l=r*Lt,d=r*st,u=r*me,h=t.latRad[r]*180/Math.PI,g=t.lonRad[r]*180/Math.PI,m=t.cellGeom[l+13]>=.5,p=Math.max(0,n.visualElevM[r]),x=s[u+0],c=s[u+1],M=s[u+2],k=Math.hypot(x,c,M),y=x*t.cellGeom[l+4]+c*t.cellGeom[l+5]+M*t.cellGeom[l+6],B=x*t.cellGeom[l+8]+c*t.cellGeom[l+9]+M*t.cellGeom[l+10],b=(Math.atan2(-y,-B)*180/Math.PI+360)%360,N=((Fe(a,i).hourOfDay+g/15)%24+24)%24;return{latDeg:h,lonDeg:g,isLand:m,elevM:p,hasAtmosphere:!0,wind10Kt:k*1.943844,windFromDeg:b,windCompass:ka(b),gustBoostKt:s[u+14]*1.943844,mslpHpa:s[u+3]/100,baroHpaHr:s[u+15]/100,t2mC:s[u+12]-273.15,tSfcC:e[d+1]-273.15,cape:s[u+4],cin:s[u+5],stormProbPct:s[u+6]*100,precipMmDay:s[u+7],cloudPct:s[u+8]*100,localSolarHr:N,soilWetPct:e[d+2]/150*100}}async function Ta(){const v=document.getElementById("gpu-canvas"),t=document.getElementById("hud-root");let n;try{n=await zn.create(v)}catch(U){t.innerHTML=`<div style="padding:24px;color:#fca5a5;font-family:sans-serif;">
      <h2>WebGPU Initialization Failed</h2>
      <p>${String(U)}</p>
      <p>Please open this demo in Chrome or Edge 113+ with WebGPU enabled.</p>
    </div>`;return}let e=On(1337),s=64,a={vizMode:0,showClouds:!0,showIsobars:!0,showDayNight:!0,showGraticule:!0,showStreamlines:!0,showStormGlow:!0,streamlineCount:va,streamlineLength:ga},i=24,r=!1,l=0,d=0,u=0;const h=new Map;function g(U,E){const z=h.get(U);if(z&&z.radiusM===E)return z;const q=Vn(U,E);return h.set(U,q),q}let m,p,x=null,c=1,M=null,k=null,y=null,B=!1,b=0,w=null,N=0;function K(){u++,l=0,d=0,r=!1,x&&(x.destroy(),x=null),M=null,k=null}function I(U,E){K(),e={...U},s=E,m=g(s,e.radiusM),p=Tn(m,e),n.bindPreview(m,p);let z=0;for(let q=0;q<p.visualElevM.length;q++)p.visualElevM[q]>z&&(z=p.visualElevM[q]);L.setAtmosphereActive(!1),L.updatePreviewSummary({actualOceanFraction:p.actualOceanFraction,maxVisualElevM:z,gridN:s,numCells:m.numCells}),y&&L.updateProbe(Qn(y,m,p))}function T(U,E){w={params:{...U},res:E},N===0&&(N=requestAnimationFrame(()=>{N=0;const z=w;w=null,z&&I(z.params,z.res)}))}async function A(U,E){N!==0&&(cancelAnimationFrame(N),N=0,w=null);const z=++u;l=0,d=0,r=!1,x&&(x.destroy(),x=null),e={...U},s=E,m=g(s,e.radiusM),p=Tn(m,e);let q=0;for(let Z=0;Z<p.visualElevM.length;Z++)p.visualElevM[Z]>q&&(q=p.visualElevM[Z]);L.updatePreviewSummary({actualOceanFraction:p.actualOceanFraction,maxVisualElevM:q,gridN:s,numCells:m.numCells});const S=new Nn(m,e,{enablePhysics:!0,enableHyperdiff:!0});c=S.computeSummary().totalMassKg;const D=await bn.create(n.device,m,e,{dtDyn:S.dtDyn,physicsInterval:S.physicsInterval,enablePhysics:!0,enableHyperdiff:!0});if(z!==u){D.destroy();return}x=D,x.uploadFromCpu(S),n.bindSolver(x,p.visualElevM),M=Float32Array.from(S.surf2d),k=Float32Array.from(S.diag2d),L.setAtmosphereActive(!0,r),y&&L.updateProbe(An(y,m,p,M,k,x.simTimeSec,e)),l=Math.round(86400/x.dtDyn)*6,d=l,L.setJumpStatus("Spinning up atmosphere (6 simulated days)...")}async function P(){const E=On(e.seed);E.oceanFraction=.68;const z=Vn(16,E.radiusM);Tn(z,E);const q=new Nn(z,E,{enablePhysics:!0,enableHyperdiff:!0}),S=await bn.create(n.device,z,E,{dtDyn:q.dtDyn,physicsInterval:q.physicsInterval,enablePhysics:!0,enableHyperdiff:!0});S.uploadFromCpu(q);const D=6,Y=performance.now();q.stepMany(D);const Z=performance.now()-Y,ot=performance.now();S.stepMany(D);const _=await S.readbackFullState(),tt=performance.now()-ot;let at=0,J=0,et=1,vt=0,gt=0;for(let ft=0;ft<z.numCells;ft++){const mt=q.surf2d[ft*st],Ft=_.surf2d[ft*st];at=Math.max(at,Math.abs(mt-Ft)/Math.max(1,mt));const Nt=q.diag2d[ft*me+4],Pt=_.diag2d[ft*me+4];gt=Math.max(gt,Math.abs(Nt-Pt));for(let ht=0;ht<C;ht++){const lt=(ft*C+ht)*St,bt=Math.hypot(q.state3d[lt]-_.state3d[lt],q.state3d[lt+1]-_.state3d[lt+1],q.state3d[lt+2]-_.state3d[lt+2]),Bt=Math.hypot(q.state3d[lt],q.state3d[lt+1],q.state3d[lt+2]);bt>J&&(J=bt),Bt>et&&(et=Bt);const Ct=q.state3d[lt+3],Et=_.state3d[lt+3];vt=Math.max(vt,Math.abs(Ct-Et)/Math.max(1,Ct))}}return S.destroy(),`C16×12 (${D} RK3+Phys steps):
CPU ${Z.toFixed(1)} ms · GPU ${tt.toFixed(1)} ms (${(Z/Math.max(.1,tt)).toFixed(1)}×)
ps rel diff: ${(at*100).toExponential(2)}%
θ  rel diff: ${(vt*100).toExponential(2)}%
v  max diff: ${J.toExponential(2)} m/s (${(J/et*100).toExponential(2)}%)
CAPE diff:   ${gt.toFixed(2)} J/kg`}const L=new Pa(t,e,s,a,i,{onPreviewConfigChange:(U,E)=>{T(U,E)},onParamsLiveUpdate:U=>{e={...U},x==null||x.updateParams(e)},onBuildAtmosphere:(U,E)=>{A(U,E)},onReturnToPreview:()=>{I(e,s)},onRenderOptionsChange:U=>{a=U},onSpeedChange:U=>{i=U},onTogglePause:()=>(r=!r,r),onJumpDays:U=>{if(!x)return;const E=Math.round(U*86400/x.dtDyn);l+=E,d=l,L.setJumpStatus(`Fast-forwarding +${U} simulated days...`)},onRunParityCheck:P});n.camera.setOnPick((U,E)=>{const z=n.camera.pickUnitSphere(U,E);if(y=z,!z){L.updateProbe(null);return}x&&M&&k?L.updateProbe(An(z,m,p,M,k,x.simTimeSec,e)):m&&p&&L.updateProbe(Qn(z,m,p))}),I(e,s);let R=performance.now(),V=60,W=0,O=0,j=R,nt=0;function X(U){const E=Math.min(.05,Math.max(.001,(U-R)*.001));if(R=U,V=V*.9+1/E*.1,x){let z=0;if(l>0){const S=s>=96?6:12;if(z=Math.min(S,l),l-=z,l===0)L.setJumpStatus("");else{const D=Math.round((d-l)/Math.max(1,d)*100);L.setJumpStatus(`Fast-forwarding atmosphere... ${D}%`)}}else if(!r){const S=i*3600*E;W+=S/x.dtDyn;const D=s>=96?6:12;z=Math.min(D,Math.floor(W)),W-=z,W>D&&(W=0)}z>0&&(x.stepMany(z),O+=z),U-j>=500&&(nt=O*1e3/(U-j),O=0,j=U);const q=Fe(x.simTimeSec,e);if(n.render(v,E,a,q,e.axialTiltDeg*Math.PI/180,y),!B&&U-b>=260){B=!0,b=U;const S=x,D=m,Y=p,Z=S.simTimeSec;S.readbackSurfaceAndDiag().then(({surf2d:ot,diag2d:_})=>{if(S!==x)return;M=ot,k=_;const tt=ta(D,ot,_,Z,e),at=Math.abs(tt.totalMassKg-c)/Math.max(1,c);L.updateTelemetry(tt,at,V,nt,D.N),L.drawZonalChart(Ba(D,_,tt.declDeg,tt.itczLatDeg)),y&&L.updateProbe(An(y,D,Y,ot,_,Z,e))}).catch(()=>{}).finally(()=>{B=!1})}}else{const z=Fe(0,e);n.render(v,E,a,z,e.axialTiltDeg*Math.PI/180,y)}requestAnimationFrame(X)}requestAnimationFrame(X)}Ta();
