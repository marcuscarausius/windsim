var Cn=Object.defineProperty;var Pn=(a,e,t)=>e in a?Cn(a,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):a[e]=t;var b=(a,e,t)=>Pn(a,typeof e!="symbol"?e+"":e,t);import{v as c,a as ze,b as re,c as Me,d as We,e as me,f as Ge,g as ae,m as Nt,h as ht,i as Vt,j as Dt,k as Pt,l as ye,n as Fn,o as An,p as Dn,q as Tn,r as Rn}from"./mat-BsJkWru6.js";function wn(a,e,t=42){const r=a.length/3,n=e.length/3,s=new Float32Array(a.length),l=c(1/0,1/0,1/0),o=c(-1/0,-1/0,-1/0);for(let m=0;m<r;m++){const h=a[m*3],w=a[m*3+1],y=a[m*3+2];h<l.x&&(l.x=h),w<l.y&&(l.y=w),y<l.z&&(l.z=y),h>o.x&&(o.x=h),w>o.y&&(o.y=w),y>o.z&&(o.z=y)}const i=new Float32Array(n*3),u=new Map;for(let m=0;m<n;m++){const h=e[m*3],w=e[m*3+1],y=e[m*3+2],M=c(a[h*3],a[h*3+1],a[h*3+2]),v=c(a[w*3],a[w*3+1],a[w*3+2]),B=c(a[y*3],a[y*3+1],a[y*3+2]),f=ze(re(v,M),re(B,M)),z=Me(f),S=z>1e-12?{x:f.x/z,y:f.y/z,z:f.z/z}:c(0,0,1);i[m*3]=S.x,i[m*3+1]=S.y,i[m*3+2]=S.z;for(const C of[h,w,y])s[C*3]+=f.x,s[C*3+1]+=f.y,s[C*3+2]+=f.z;const R=[[h,w,0],[w,y,1],[y,h,2]];for(const[C,L,q]of R){const _=C<L?`${C}_${L}`:`${L}_${C}`;let H=u.get(_);H||(H=[],u.set(_,H)),H.push({vA:C,vB:L,tri:m,localSlot:q})}}for(let m=0;m<r;m++){const h=We(c(s[m*3],s[m*3+1],s[m*3+2]));s[m*3]=h.x,s[m*3+1]=h.y,s[m*3+2]=h.z}const d=t*Math.PI/180,p=[],x=[],g=new Int32Array(n*3);g.fill(-1);for(const m of u.values())if(m.length===2){const h=m[0],w=m[1],y=h.tri,M=w.tri,v=Math.max(-1,Math.min(1,i[y*3]*i[M*3]+i[y*3+1]*i[M*3+1]+i[y*3+2]*i[M*3+2])),B=Math.acos(v),f=B>d;x.push({vA:h.vA,vB:h.vB,triL:y,triR:M,dihedralRad:B,isSharp:f}),f?p.push(h.vA,h.vB):(g[y*3+h.localSlot]=M,g[M*3+w.localSlot]=y)}return{positions:a,normals:s,indices:e,triangleCount:n,sharpEdges:new Uint32Array(p),edges:x,smoothNeighbors:g,bounds:{min:l,max:o}}}function jt(a,e,t){t.fill(0);const r=e.length/3;for(let s=0;s<r;s++){const l=e[s*3],o=e[s*3+1],i=e[s*3+2],u=a[l*3],d=a[l*3+1],p=a[l*3+2],x=a[o*3]-u,g=a[o*3+1]-d,m=a[o*3+2]-p,h=a[i*3]-u,w=a[i*3+1]-d,y=a[i*3+2]-p,M=g*y-m*w,v=m*h-x*y,B=x*w-g*h;t[l*3]+=M,t[l*3+1]+=v,t[l*3+2]+=B,t[o*3]+=M,t[o*3+1]+=v,t[o*3+2]+=B,t[i*3]+=M,t[i*3+1]+=v,t[i*3+2]+=B}const n=a.length/3;for(let s=0;s<n;s++){const l=t[s*3],o=t[s*3+1],i=t[s*3+2],u=Math.hypot(l,o,i);u>1e-12&&(t[s*3]=l/u,t[s*3+1]=o/u,t[s*3+2]=i/u)}}function Kt(a,e,t,r){if(e.positions.set(a),!t||Math.abs(r)<1e-6){jt(e.positions,e.indices,e.normals);return}const n=-r,s=Math.cos(n),l=Math.sin(n);for(let o=t.vertStart;o<t.vertEnd;o++){const i=a[o*3+0],u=a[o*3+1],d=a[o*3+2],p=i-t.hingeX;e.positions[o*3+0]=t.hingeX+p*s-u*l,e.positions[o*3+1]=p*l+u*s,e.positions[o*3+2]=d}jt(e.positions,e.indices,e.normals)}function _n(a){return Ft(a).mesh}function Ft(a){let e=0,t=0;for(const i of a)e+=i.positions.length/3,t+=i.indices.length;const r=new Float32Array(e*3),n=new Uint32Array(t),s=[];let l=0,o=0;for(const i of a){const u=i.positions.length/3,d=i.indices.length/3;r.set(i.positions,l*3);for(let p=0;p<i.indices.length;p++)n[o+p]=i.indices[p]+l;s.push({vertStart:l,vertEnd:l+u,triStart:o/3,triEnd:o/3+d}),l+=u,o+=i.indices.length}return{mesh:wn(r,n),ranges:s}}function wt(a){const e=a.length,t=a[0].length,r=[],n=[];for(let h=0;h<e;h++)for(let w=0;w<t;w++){const y=a[h][w];r.push(y.x,y.y,y.z)}const s=Math.floor(t/2);for(let h=0;h<e-1;h++){const w=h*t,y=(h+1)*t;for(let M=0;M<t;M++){const v=(M+1)%t,B=w+M,f=y+M,z=y+v,S=w+v;M<s?(n.push(B,f,z),n.push(B,z,S)):(n.push(B,f,S),n.push(f,z,S))}}const l=r.length/3;let o=0,i=0,u=0;for(const h of a[0])o+=h.x,i+=h.y,u+=h.z;r.push(o/t,i/t,u/t);for(let h=0;h<t;h++){const w=(h+1)%t;n.push(l,h,w)}const d=(e-1)*t,p=r.length/3;let x=0,g=0,m=0;for(const h of a[e-1])x+=h.x,g+=h.y,m+=h.z;r.push(x/t,g/t,m/t);for(let h=0;h<t;h++){const w=(h+1)%t;n.push(p,d+w,d+h)}return wn(new Float32Array(r),new Uint32Array(n))}function Rt(a){const e=a.length*.5,t=a.beam*.5,r=[];for(let n=0;n<=a.stations;n++){const s=n/a.stations,l=-e+s*a.length;let o;if(s>=.55){const R=(s-.55)/.45;o=Math.pow(Math.max(0,1-Math.pow(R,a.bowExponent)),.72)}else{const R=(.55-s)/.55;o=a.transomFraction+(1-a.transomFraction)*Math.pow(Math.max(0,1-R*R),.75)}const i=Math.min(a.keelHalfWidth*.65,.06),u=Math.max(i*1.4,t*o),d=Math.max(0,(s-.5)*2),p=Math.max(0,(.5-s)*2),x=a.freeboard+a.bowSheer*d*d+a.sternSheer*p*p,g=.04*u,m=.35*a.draft*Math.pow(p,2.2),h=.55*a.draft*Math.pow(d,2.6),w=-a.draft+m+h;let y=a.keelDepth;if(s>.86){const R=(s-.86)/.14;y*=Math.max(.05,1-R*R)}else s<.06&&(y*=1);const M=w-y,v=Math.min(a.keelHalfWidth,u*.7),B=.35+.65*Math.pow(Math.abs(s-.52)*2,1.4),f=a.wineglass*B,z=[];a.keelDepth>.02&&(z.push({y:v,z:M}),z.push({y:v,z:w}));for(let R=1;R<=a.profileSteps;R++){const C=R/a.profileSteps,L=w+C*(x-w);let q;if(C<.65){const H=C/.65,fe=Math.sin(H*Math.PI*.5),se=H*H*(3-2*H);q=fe*(1-f)+se*f}else{const H=(C-.65)/.35;q=1-a.tumblehome*(1-.65*d*d)*H*H}const _=v+(u-v)*q;z.push({y:Math.max(i,_),z:L})}const S=[];S.push(c(l,0,a.keelDepth>.02?M:w));for(let R=0;R<z.length;R++)S.push(c(l,-z[R].y,z[R].z));S.push(c(l,0,x+g));for(let R=z.length-1;R>=0;R--)S.push(c(l,z[R].y,z[R].z));r.push(S)}return wt(r)}function _t(a){const r=[];for(let n=0;n<=6;n++){const s=n/6,l=a.zBottom+s*(a.zTop-a.zBottom),o=a.xLeadingEdge,i=[];for(let u=0;u<10;u++){const d=u/10,p=o-d*a.chord,x=5*(.2969*Math.sqrt(Math.max(.002,d))-.126*d-.3516*d*d+.2843*d*d*d-.1015*d*d*d*d),g=-Math.max(.006,a.halfThickness*(x/.6));i.push(c(p,u===0?0:g,l))}i.push(c(o-a.chord,0,l));for(let u=9;u>=1;u--){const d=u/10,p=o-d*a.chord,x=5*(.2969*Math.sqrt(Math.max(.002,d))-.126*d-.3516*d*d+.2843*d*d*d-.1015*d*d*d*d),g=Math.max(.006,a.halfThickness*(x/.6));i.push(c(p,g,l))}r.push(i)}return wt(r)}function In(a){const r=[],n=[];for(let p=0;p<=8;p++){const x=p/8,g=a.zBottom+x*(a.zTop-a.zBottom),m=a.tipChord+x*(a.rootChord-a.tipChord),h=a.xCenter+m*.42,w=m*a.thicknessRatio*.5,y=[];for(let M=0;M<12;M++){const v=M/12,B=h-v*m,f=5*(.2969*Math.sqrt(Math.max(.002,v))-.126*v-.3516*v*v+.2843*v*v*v-.1015*v*v*v*v),z=-Math.max(.006,w*(f/.6));y.push(c(B,M===0?0:z,g))}y.push(c(h-m,0,g));for(let M=11;M>=1;M--){const v=M/12,B=h-v*m,f=5*(.2969*Math.sqrt(Math.max(.002,v))-.126*v-.3516*v*v+.2843*v*v*v-.1015*v*v*v*v),z=Math.max(.006,w*(f/.6));y.push(c(B,z,g))}n.push(y)}const s=wt(n),l=12,o=12,i=a.xCenter-a.bulbLength*.55,u=a.zBottom-a.bulbRadius*.85;for(let p=0;p<=l;p++){const x=p/l,g=i+x*a.bulbLength,m=Math.max(.02,Math.sin(Math.pow(x,.78)*Math.PI)),h=a.bulbRadius*m,w=a.bulbRadius*.78*m,y=[];for(let M=0;M<o;M++){const v=M/o*Math.PI*2,B=-Math.sin(v)*h,f=u-Math.cos(v)*w;y.push(c(g,B,f))}r.push(y)}const d=wt(r);return _n([s,d])}function Wn(a=16,e=1.6,t=1,r=.7,n=32,s=10){const l=a*.5,o=e*.5,i=[];for(let u=0;u<=n;u++){const d=u/n,p=-l+d*a,x=2*p/a,g=Math.max(.015,1-x*x),m=[];for(let w=1;w<=s;w++){const y=w/s,M=-t+y*(t+r),B=Math.min(0,M)/t,f=Math.max(.015,1-B*B),z=Math.max(.015,o*g*f);m.push({y:z,z:M})}const h=[];h.push(c(p,0,-t));for(let w=0;w<m.length;w++)h.push(c(p,-m[w].y,m[w].z));h.push(c(p,0,r+.03));for(let w=m.length-1;w>=0;w--)h.push(c(p,m[w].y,m[w].z));i.push(h)}return wt(i)}function Gn(){const a=Rt({length:36,beam:9.6,draft:3.1,freeboard:3.4,bowSheer:1.35,sternSheer:1.95,tumblehome:.22,transomFraction:.52,bowExponent:2.35,keelDepth:.65,keelHalfWidth:.22,wineglass:.68,stations:28,profileSteps:10}),e=_t({xLeadingEdge:-18.08,chord:1.35,zTop:1.2,zBottom:-3.45,halfThickness:.16}),t=Ft([a,e]),r=t.mesh,n={...t.ranges[1],hingeX:-18.08,hingeZ:-1.1},s=[{id:"hull",name:"Oak Hull & Decks",category:"hull",massKg:31e4,position:c(-.3,0,1.05),size:c(32,8.2,5.4),enabled:!0},{id:"ballast",name:"Iron Pig Ballast (Bilge)",category:"ballast",massKg:115e3,position:c(.4,0,-2.55),size:c(18,3,.9),enabled:!0},{id:"rig",name:"3 Masts, Yards & Standing Rig",category:"rig",massKg:32e3,position:c(.5,0,10.5),size:c(24,1.5,22),enabled:!0},{id:"cannons_port",name:"Port Broadside (14 × 12-pdr)",category:"cannons",massKg:24e3,position:c(0,3.6,1.55),size:c(22,1.4,1),enabled:!0},{id:"cannons_stbd",name:"Starboard Broadside (14 × 12-pdr)",category:"cannons",massKg:24e3,position:c(0,-3.6,1.55),size:c(22,1.4,1),enabled:!0},{id:"cargo_fwd",name:"Forward Cargo & Stores",category:"cargo",massKg:28e3,position:c(6.5,0,-1.1),size:c(8,4.5,2),enabled:!0},{id:"cargo_aft",name:"Aft Cargo & Powder Magazine",category:"cargo",massKg:28e3,position:c(-6.5,0,-1.1),size:c(8,4.5,2),enabled:!0}],l=Rt({length:11.5,beam:3.65,draft:.92,freeboard:1.05,bowSheer:.35,sternSheer:.25,tumblehome:.04,transomFraction:.38,bowExponent:2.1,keelDepth:1.05,keelHalfWidth:.18,wineglass:.45,stations:24,profileSteps:10}),o=_t({xLeadingEdge:-5.8,chord:.65,zTop:.35,zBottom:-1.8,halfThickness:.06}),i=Ft([l,o]),u=i.mesh,d={...i.ranges[1],hingeX:-5.8,hingeZ:-.7},p=[{id:"hull",name:"Timber Hull & Cabin",category:"hull",massKg:3800,position:c(-.15,0,-.15),size:c(10,3,1.5),enabled:!0},{id:"ballast",name:"Full-Keel Lead Ballast",category:"ballast",massKg:4800,position:c(.05,0,-1.62),size:c(5.6,.36,.6),enabled:!0},{id:"rig",name:"Spruce Mast & Gaff Rig",category:"rig",massKg:320,position:c(.6,0,4.4),size:c(1.5,.4,10.5),enabled:!0},{id:"cargo_fwd",name:"Cruising Stores & Anchor Chain",category:"cargo",massKg:500,position:c(2.2,0,-.35),size:c(2.2,1.4,.8),enabled:!0},{id:"cargo_aft",name:"Crew & Water Tanks",category:"cargo",massKg:500,position:c(-1.8,0,-.2),size:c(2,1.8,.7),enabled:!0}],x=Rt({length:12.2,beam:3.85,draft:.62,freeboard:1.18,bowSheer:.25,sternSheer:.12,tumblehome:0,transomFraction:.76,bowExponent:1.85,keelDepth:0,keelHalfWidth:.04,wineglass:.12,stations:24,profileSteps:9}),g=In({xCenter:.25,rootChord:1.65,tipChord:1.15,zTop:-.65,zBottom:-2.25,thicknessRatio:.13,bulbLength:2.1,bulbRadius:.24}),m=_t({xLeadingEdge:-4.75,chord:.55,zTop:-.54,zBottom:-1.85,halfThickness:.055}),h=Ft([x,g,m]),w=h.mesh,y={...h.ranges[2],hingeX:-4.85,hingeZ:-1},M=[{id:"hull",name:"Composite Canoe Hull & Deck",category:"hull",massKg:3500,position:c(-.35,0,.35),size:c(11.4,3.4,1.5),enabled:!0},{id:"ballast",name:"Deep Lead Keel Bulb",category:"ballast",massKg:2950,position:c(.25,0,-2.35),size:c(2.1,.48,.4),enabled:!0},{id:"rig",name:"Carbon Mast & Boom",category:"rig",massKg:280,position:c(.55,0,7.2),size:c(1.2,.3,16.5),enabled:!0},{id:"cargo_crew",name:"Crew on Rail (Movable)",category:"cargo",massKg:480,position:c(-1.4,0,1.15),size:c(2.5,.6,.9),enabled:!0}],v=Wn(16,1.6,1,.75,32,10),B=[{id:"hull",name:"Wigley Parabolic Hull (L/B=10)",category:"hull",massKg:5800,position:c(0,0,-.25),size:c(14,1.4,1.2),enabled:!0},{id:"ballast",name:"Keel Trim Ballast",category:"ballast",massKg:5860,position:c(0,0,-.86),size:c(10,.45,.25),enabled:!0}];return[{id:"frigate",name:"Age-of-Sail Frigate (36m)",subtitle:"Wineglass hull · Tumblehome · Timber bar keel · 28-gun broadside",mesh:r,basePositions:new Float32Array(r.positions),rudder:n,defaultMassItems:s,rigStyle:"frigate",dimensions:{length:36,beam:9.6,draftTotal:3.75,freeboard:3.4}},{id:"cutter",name:"Traditional Full-Keel Cutter (11.5m)",subtitle:"Deep S-frame wineglass · Integrated full keel · Gaff rig",mesh:u,basePositions:new Float32Array(u.positions),rudder:d,defaultMassItems:p,rigStyle:"cutter",dimensions:{length:11.5,beam:3.65,draftTotal:1.97,freeboard:1.05}},{id:"sloop",name:"Modern Fin-Keel Sloop (12.2m)",subtitle:"Wide canoe body · NACA fin keel + lead bulb · Spade rudder",mesh:w,basePositions:new Float32Array(w.positions),rudder:y,defaultMassItems:M,rigStyle:"sloop",dimensions:{length:12.2,beam:3.85,draftTotal:2.5,freeboard:1.18}},{id:"wigley",name:"Wigley Benchmark Hull (16m)",subtitle:"Canonical parabolic towing-tank hull (L/B=10, B/T=1.6) · Michell validation",mesh:v,basePositions:new Float32Array(v.positions),defaultMassItems:B,rigStyle:"none",dimensions:{length:16,beam:1.6,draftTotal:1,freeboard:.75}}]}function $t(){return{yardBraceDeg:0,mainSheetDeg:25,jibSheetDeg:22,reefFrac:0,camberSign:1}}function qe(a,e,t){const r=a.x-e,n=a.y,s=Math.cos(t),l=Math.sin(t);return c(e+r*s-n*l,r*l+n*s,a.z)}function Le(a,e,t,r,n,s,l,o=8){const i=re(n,r),u=Me(i);if(u<1e-5)return;const d={x:i.x/u,y:i.y/u,z:i.z/u},p=Math.abs(d.z)<.9?c(0,0,1):c(1,0,0),x=We(ze(p,d)),g=ze(d,x),m=a.length/3;for(let h=0;h<o;h++){const w=h/o*Math.PI*2,y=Math.cos(w),M=Math.sin(w),v=x.x*y+g.x*M,B=x.y*y+g.y*M,f=x.z*y+g.z*M;a.push(r.x+v*s,r.y+B*s,r.z+f*s),e.push(v,B,f),a.push(n.x+v*l,n.y+B*l,n.z+f*l),e.push(v,B,f)}for(let h=0;h<o;h++){const w=(h+1)%o,y=m+h*2,M=m+h*2+1,v=m+w*2,B=m+w*2+1;t.push(y,v,B,y,B,M)}}function lt(a,e,t,r,n,s,l,o){return{id:a,name:e,kind:"square",nu:4,nv:4,camberRatio:.13,draftPos:.48,twistRad:.05,evalCorners:i=>{const u=i.yardBraceDeg*Math.PI/180,d=s-(s-n)*(1-.65*i.reefFrac),p=t+r,g=u>=0?1:-1,m=-g,h=qe(c(p,g*l,d),t,-u),w=qe(c(p,m*l,d),t,-u),y=qe(c(p,m*o,s),t,-u),M=qe(c(p,g*o,s),t,-u);return{luffFoot:h,leechFoot:w,leechHead:y,luffHead:M}}}}function ct(a){return{id:a.id,name:a.name,kind:a.kind,nu:a.nu,nv:a.nv,camberRatio:a.camberRatio,draftPos:a.draftPos,twistRad:a.twistRad,evalCorners:e=>{const r=-((a.useJibSheet?e.jibSheetDeg:e.mainSheetDeg)*Math.PI)/180,n=1-.65*e.reefFrac,s=Ge(a.tack,a.head,n),l=Ge(a.tack,a.clewBase,.2+.8*n),o=qe(l,a.pivotX,r);let i;if(a.peakBase){const u=Ge(a.tack,a.peakBase,n),d=r+Math.sign(r||1)*-a.twistRad;i=qe(u,a.pivotX,d)}else{const u=me(re(o,a.tack),.06);i=ae(s,c(u.x,u.y,0))}return{luffFoot:a.tack,leechFoot:o,leechHead:i,luffHead:s}}}}function Xt(a){if(a==="frigate"){const e=[{name:"Fore",x:10.2,h:25.5,r:.34,yards:[9.5,16.5,22],yHalf:[7.2,5.4,3.6]},{name:"Main",x:-.4,h:29.5,r:.4,yards:[10.5,18.5,25],yHalf:[8.6,6.4,4.2]},{name:"Mizzen",x:-11,h:22,r:.28,yards:[9.5,15.5],yHalf:[5.5,3.9]}];return{rigStyle:"frigate",sails:[lt("fore_course","Fore Course",10.2,.55,5.2,9.5,6.6,6.8),lt("fore_top","Fore Topsail",10.2,.5,9.9,16.4,6.6,5.1),lt("fore_tgal","Fore Topgallant",10.2,.42,16.8,21.9,4.9,3.4),lt("main_course","Main Course",-.4,.6,5.4,10.5,8,8.2),lt("main_top","Main Topsail",-.4,.55,10.9,18.4,7.9,6),lt("main_tgal","Main Topgallant",-.4,.45,18.8,24.9,5.8,4),lt("mizzen_top","Mizzen Topsail",-11,.45,9.8,15.4,5.1,3.7),ct({id:"spanker",name:"Mizzen Spanker",kind:"gaff",nu:4,nv:5,camberRatio:.09,draftPos:.42,twistRad:.08,tack:c(-11.35,0,5.8),head:c(-11.35,0,11.2),clewBase:c(-19.2,0,6.3),peakBase:c(-17.6,0,14.6),pivotX:-11.2,useJibSheet:!1}),ct({id:"frigate_jib",name:"Bowsprit Jib",kind:"jib",nu:4,nv:5,camberRatio:.11,draftPos:.42,twistRad:.1,tack:c(24.8,0,7.5),head:c(10.5,0,21.5),clewBase:c(12.2,0,6.8),pivotX:24.8,useJibSheet:!0})],rigWindageArea:48,rigWindageZ:11.5,buildSpars:r=>{const n=[],s=[],l=[],o=r.yardBraceDeg*Math.PI/180,i=-(r.mainSheetDeg*Math.PI)/180;for(const p of e){Le(n,s,l,c(p.x,0,2.5),c(p.x,0,p.h),p.r,p.r*.38);for(let x=0;x<p.yards.length;x++){const g=p.yards[x],m=p.yHalf[x],h=qe(c(p.x+p.r*1.15,-m,g),p.x,-o),w=qe(c(p.x+p.r*1.15,m,g),p.x,-o);Le(n,s,l,h,w,.16,.16)}}Le(n,s,l,c(15.5,0,4.3),c(25.5,0,7.6),.32,.14);const u=qe(c(-19.5,0,6.3),-11.2,i),d=qe(c(-17.8,0,14.8),-11.2,i);return Le(n,s,l,c(-11.2,0,5.8),u,.14,.1),Le(n,s,l,c(-11.2,0,11.2),d,.12,.08),{positions:new Float32Array(n),normals:new Float32Array(s),indices:new Uint32Array(l)}}}}return a==="cutter"?{rigStyle:"cutter",sails:[ct({id:"cutter_main",name:"Gaff Mainsail",kind:"gaff",nu:6,nv:8,camberRatio:.11,draftPos:.42,twistRad:.1,tack:c(.42,0,2.15),head:c(.35,0,7.2),clewBase:c(-4.95,0,2.25),peakBase:c(-4.15,0,10.4),pivotX:.5,useJibSheet:!1}),ct({id:"cutter_staysail",name:"Forestaysail",kind:"jib",nu:4,nv:6,camberRatio:.11,draftPos:.4,twistRad:.08,tack:c(5.3,0,1.5),head:c(.45,0,9.2),clewBase:c(.95,0,2),pivotX:5.3,useJibSheet:!0}),ct({id:"cutter_jib",name:"Bowsprit Jib",kind:"jib",nu:4,nv:6,camberRatio:.1,draftPos:.4,twistRad:.1,tack:c(7.7,0,1.75),head:c(.35,0,11.4),clewBase:c(2.3,0,2.2),pivotX:7.7,useJibSheet:!0})],rigWindageArea:3.6,rigWindageZ:5.2,buildSpars:t=>{const r=[],n=[],s=[],l=-(t.mainSheetDeg*Math.PI)/180;Le(r,n,s,c(.6,0,.9),c(.3,0,12.2),.13,.06),Le(r,n,s,c(4.5,0,1.3),c(7.9,0,1.7),.09,.05);const o=qe(c(-5.1,0,2.25),.5,l),i=qe(c(-4.2,0,10.5),.4,l);return Le(r,n,s,c(.5,0,2.15),o,.08,.06),Le(r,n,s,c(.4,0,7.2),i,.07,.05),{positions:new Float32Array(r),normals:new Float32Array(n),indices:new Uint32Array(s)}}}:a==="sloop"?{rigStyle:"sloop",sails:[ct({id:"sloop_main",name:"Bermudan Mainsail",kind:"main",nu:6,nv:10,camberRatio:.1,draftPos:.4,twistRad:.12,tack:c(.42,0,2.2),head:c(.25,0,17.2),clewBase:c(-4.25,0,2.15),pivotX:.5,useJibSheet:!1}),ct({id:"sloop_jib",name:"110% Genoa Jib",kind:"jib",nu:5,nv:8,camberRatio:.11,draftPos:.38,twistRad:.11,tack:c(5.85,0,1.55),head:c(.32,0,16.6),clewBase:c(-.35,0,2.05),pivotX:5.85,useJibSheet:!0})],rigWindageArea:3.2,rigWindageZ:7.4,buildSpars:t=>{const r=[],n=[],s=[],l=-(t.mainSheetDeg*Math.PI)/180;Le(r,n,s,c(.55,0,1),c(.25,0,17.5),.11,.055);const o=qe(c(-4.35,0,2.15),.5,l);return Le(r,n,s,c(.5,0,2.2),o,.075,.055),Le(r,n,s,c(.45,-1.5,7.5),c(.45,1.5,7.5),.035,.035),Le(r,n,s,c(.38,-1.1,12.5),c(.38,1.1,12.5),.03,.03),{positions:new Float32Array(r),normals:new Float32Array(n),indices:new Uint32Array(s)}}}:{rigStyle:"none",sails:[],rigWindageArea:.5,rigWindageZ:.5,buildSpars:()=>({positions:new Float32Array(0),normals:new Float32Array(0),indices:new Uint32Array(0)})}}function It(a,e){const t=[],r=[],n=[],s=[];let l=0;for(let d=0;d<a.sails.length;d++){const p=a.sails[d],{luffFoot:x,leechFoot:g,leechHead:m,luffHead:h}=p.evalCorners(e),{nu:w,nv:y}=p,M=re(g,x),v=re(h,x),B=We(ze(M,v));let f=1;if(p.kind==="square")f=B.x>=0?1:-1;else{const L=e.camberSign>=0?1:-1;f=B.y*L>=0?1:-1}const z=me(B,f),S=t.length/3,R=w+1;for(let L=0;L<=y;L++){const q=L/y,_=Ge(x,h,q),H=Ge(g,m,q),fe=Me(re(H,_)),se=Math.sin(Math.PI*(.12+.76*q));for(let N=0;N<=w;N++){const K=N/w,xe=Ge(_,H,K);let D;const X=p.draftPos;if(K<=X){const I=K/X;D=2*I-I*I}else{const I=(1-K)/(1-X);D=2*I-I*I}const te=fe*p.camberRatio*D*se,F=ae(xe,me(z,te));t.push(F.x,F.y,F.z)}}const C=s.length;for(let L=0;L<y;L++)for(let q=0;q<w;q++){const _=S+L*R+q,H=S+L*R+(q+1),fe=S+(L+1)*R+(q+1),se=S+(L+1)*R+q,N=s.length,K=q>0?C+L*w+(q-1):-1;s.push({sailIndex:d,iu:q,iv:L,nu:w,nv:y,v00:_,v10:H,v11:fe,v01:se,upstreamPanel:K,isTrailingEdge:q===w-1}),r.push(_,H,fe,_,fe,se),n.push(N,N);const xe=c(t[_*3],t[_*3+1],t[_*3+2]),D=c(t[H*3],t[H*3+1],t[H*3+2]),X=c(t[fe*3],t[fe*3+1],t[fe*3+2]),te=c(t[se*3],t[se*3+1],t[se*3+2]);l+=.5*Me(ze(re(D,xe),re(X,xe)))+.5*Me(ze(re(X,xe),re(te,xe)))}}const o=new Float32Array(t),i=new Uint32Array(r),u=new Float32Array(o.length);for(let d=0;d<i.length;d+=3){const p=i[d],x=i[d+1],g=i[d+2],m=c(o[p*3],o[p*3+1],o[p*3+2]),h=c(o[x*3],o[x*3+1],o[x*3+2]),w=c(o[g*3],o[g*3+1],o[g*3+2]),y=ze(re(h,m),re(w,m));for(const M of[p,x,g])u[M*3]+=y.x,u[M*3+1]+=y.y,u[M*3+2]+=y.z}for(let d=0;d<o.length;d+=3){const p=We(c(u[d],u[d+1],u[d+2]));u[d]=p.x,u[d+1]=p.y,u[d+2]=p.z}return{positions:o,normals:u,indices:i,triToPanel:new Uint32Array(n),panels:s,totalArea:l,rigWindageArea:a.rigWindageArea,rigWindageZ:a.rigWindageZ}}function Yt(a,e,t){const r=Math.abs(a*180/Math.PI),n=a>=0?-1:1,s=Math.max(5,Math.min(78,(r-20)*.52)),l=Math.max(8,Math.min(68,(r-16)*.48)),o=Math.max(0,Math.min(52,(175-r)*.5)),i=(a>=0?1:-1)*o,u=n;return{yardBraceDeg:i,mainSheetDeg:n*s,jibSheetDeg:n*l,reefFrac:e,camberSign:u}}function En(){return{x:0,y:0,z:0,w:1}}function Sn(a){const e=Math.hypot(a.x,a.y,a.z,a.w);return e<1e-12?En():{x:a.x/e,y:a.y/e,z:a.z/e,w:a.w/e}}function At(a,e,t){const r=Math.cos(a*.5),n=Math.sin(a*.5),s=Math.cos(e*.5),l=Math.sin(e*.5),o=Math.cos(t*.5),i=Math.sin(t*.5);return Sn({x:n*s*o-r*l*i,y:r*l*o+n*s*i,z:r*s*i-n*l*o,w:r*s*o+n*l*i})}function vt(a){const e=2*(a.w*a.x+a.y*a.z),t=1-2*(a.x*a.x+a.y*a.y),r=Math.atan2(e,t),n=2*(a.w*a.y-a.z*a.x),s=Math.abs(n)>=1?Math.sign(n)*(Math.PI/2):Math.asin(n),l=2*(a.w*a.z+a.x*a.y),o=1-2*(a.y*a.y+a.z*a.z),i=Math.atan2(l,o);return{roll:r,pitch:s,yaw:i}}function Be(a,e){const t=2*(a.y*e.z-a.z*e.y),r=2*(a.z*e.x-a.x*e.z),n=2*(a.x*e.y-a.y*e.x);return{x:e.x+a.w*t+(a.y*n-a.z*r),y:e.y+a.w*r+(a.z*t-a.x*n),z:e.z+a.w*n+(a.x*r-a.y*t)}}function Un(a,e,t){const r=.5*t,n={x:r*(e.x*a.w+e.y*a.z-e.z*a.y),y:r*(e.y*a.w+e.z*a.x-e.x*a.z),z:r*(e.z*a.w+e.x*a.y-e.y*a.x),w:r*(-e.x*a.x-e.y*a.y-e.z*a.z)};return Sn({x:a.x+n.x,y:a.y+n.y,z:a.z+n.z,w:a.w+n.w})}function Ke(a){return Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.z)}function Nn(a){return Ke(a.posCG)&&Ke(a.velCG)&&Ke(a.angMom)&&Ke(a.omega)&&Number.isFinite(a.quat.x)&&Number.isFinite(a.quat.y)&&Number.isFinite(a.quat.z)&&Number.isFinite(a.quat.w)}const Ue=9.80665,$e=1025;function Tt(a,e,t){const r=Be(e,t.cgLocal);return{posCG:ae(a,r),quat:{...e},velCG:c(0,0,0),angMom:c(0,0,0),omega:c(0,0,0)}}function Xe(a,e){const t=Be(a.quat,e.cgLocal);return re(a.posCG,t)}function Wt(a,e,t){const r=Xe(a,e),n=Be(a.quat,t.cgLocal);a.posCG=ae(r,n);const s=Nt(a.quat),l=ht(ht(s,t.inertiaBody),Vt(s));a.angMom=Dt(l,a.omega)}function Mn(a,e){const t=Nt(a);return ht(ht(t,e.invInertiaBody),Vt(t))}function Vn(a,e,t,r,n){if(!Ke(t)||!Ke(r)||!Number.isFinite(n)||n<=0)return;const s=1/Math.max(1,e.totalMassKg),l=Mn(a.quat,e);let o=me(t,s*n);const i=Me(a.velCG);if(i>.25){const f=me(a.velCG,1/i),z=ye(o,f),S=-.75*i;z<S&&(o=Pt(o,f,S-z))}const u=6*Ue*n,d=Me(o);d>u&&d>1e-9&&(o=me(o,u/d));let p=ae(a.velCG,o);const x=Me(p);x>35&&(p=me(p,35/x)),a.velCG=p,a.posCG=Pt(a.posCG,a.velCG,n);let g=Dt(l,me(r,n));const m=Me(a.omega);if(m>.08){const f=me(a.omega,1/m),z=ye(g,f),S=-.75*m;z<S&&(g=Pt(g,f,S-z))}const h=12*n,w=Me(g);w>h&&w>1e-9&&(g=me(g,h/w));let y=ae(a.omega,g);const M=Me(y);M>5&&(y=me(y,5/M)),a.quat=Un(a.quat,y,n);const v=Nt(a.quat),B=ht(ht(v,e.inertiaBody),Vt(v));a.omega=y,a.angMom=Dt(B,y)}function On(a,e,t,r=c(0,0,0)){a.velCG=Pt(a.velCG,t,1/e.totalMassKg),a.angMom=ae(a.angMom,r);const n=Mn(a.quat,e);a.omega=Dt(n,a.angMom)}function Zt(a){return me(c(0,0,-1),a.totalMassKg*Ue)}function Ot(a=!0){return{freeSurfaceMirror:a,waterLevelZ:0,solverIterations:18,relaxation:.72,enableSharpEdgeSeparation:!0,sharpEdgeCd:1.35,wakeLengthFactor:4.5}}const pt=1/(4*Math.PI);function Qt(a,e,t,r){const n=e.x-a.x,s=e.y-a.y,l=e.z-a.z,o=t.x-a.x,i=t.y-a.y,u=t.z-a.z,d=r.x-a.x,p=r.y-a.y,x=r.z-a.z,g=Math.hypot(n,s,l),m=Math.hypot(o,i,u),h=Math.hypot(d,p,x);if(g<1e-9||m<1e-9||h<1e-9)return 0;const w=n*(i*x-u*p)+s*(u*d-o*x)+l*(o*p-i*d),y=n*o+s*i+l*u,M=o*d+i*p+u*x,v=d*n+p*s+x*l,B=g*m*h+y*h+M*g+v*m;return 2*Math.atan2(w,B)*pt}function Jt(a,e,t,r,n,s,l){if(l)return Math.sqrt(Math.max(0,s))/(2*Math.sqrt(Math.PI));const o=a.x-n.x,i=a.y-n.y,u=a.z-n.z,d=o*o+i*i+u*u;if(d>4.8*s)return s*pt/Math.sqrt(d);const p=.5*(e.x+t.x),x=.5*(e.y+t.y),g=.5*(e.z+t.z),m=.5*(t.x+r.x),h=.5*(t.y+r.y),w=.5*(t.z+r.z),y=.5*(r.x+e.x),M=.5*(r.y+e.y),v=.5*(r.z+e.z),B=1e-4*Math.sqrt(s)+1e-6,f=Math.hypot(a.x-p,a.y-x,a.z-g)+B,z=Math.hypot(a.x-m,a.y-h,a.z-w)+B,S=Math.hypot(a.x-y,a.y-M,a.z-v)+B;return s*pt/3*(1/f+1/z+1/S)}function en(a,e,t,r,n){const s=e.x-a.x,l=e.y-a.y,o=e.z-a.z,i=t.x-a.x,u=t.y-a.y,d=t.z-a.z,p=r.x-a.x,x=r.y-a.y,g=r.z-a.z,m=n*n,h=Math.sqrt(s*s+l*l+o*o+m),w=Math.sqrt(i*i+u*u+d*d+m),y=Math.sqrt(p*p+x*x+g*g+m),M=s*(u*g-d*x)+l*(d*p-i*g)+o*(i*x-u*p),v=s*i+l*u+o*d,B=i*p+u*x+d*g,f=p*s+x*l+g*o,z=h*w*y+v*y+B*h+f*w+m*n*.5;return 2*Math.atan2(M,z)*pt}function tn(a,e,t,r,n,s){return en(a,e,t,r,s)+en(a,e,r,n,s)}function Bn(a,e,t,r,n=24,s=1e-5){const l=new Float32Array(r);for(let S=0;S<r;S++){const R=a[S*r+S];l[S]=Math.abs(R)>1e-6?1/R:1}const o=(S,R)=>{for(let C=0;C<r;C++){const L=C*r;let q=0;for(let _=0;_<r;_++)q+=a[L+_]*S[_];R[C]=q}},i=(S,R)=>{let C=0;for(let L=0;L<r;L++)C+=S[L]*R[L];return C},u=new Float32Array(r),d=new Float32Array(r),p=new Float32Array(r),x=new Float32Array(r),g=new Float32Array(r),m=new Float32Array(r),h=new Float32Array(r),w=new Float32Array(r);o(t,x);let y=0,M=0;for(let S=0;S<r;S++)u[S]=e[S]-x[S],d[S]=u[S],y+=e[S]*e[S],M+=u[S]*u[S];const v=Math.max(1e-12,s*s*y);if(M<=v)return;let B=1,f=1,z=1;for(let S=0;S<n;S++){const R=i(d,u);if(Math.abs(R)<1e-24)break;if(S===0)p.set(u);else{const _=R/B*(f/z);for(let H=0;H<r;H++)p[H]=u[H]+_*(p[H]-z*x[H])}for(let _=0;_<r;_++)h[_]=l[_]*p[_];o(h,x);const C=i(d,x);if(Math.abs(C)<1e-24)break;f=R/C;let L=0;for(let _=0;_<r;_++)g[_]=u[_]-f*x[_],L+=g[_]*g[_];if(L<=v){for(let _=0;_<r;_++)t[_]+=f*h[_];break}for(let _=0;_<r;_++)w[_]=l[_]*g[_];o(w,m);const q=i(m,m);if(q<1e-24){for(let _=0;_<r;_++)t[_]+=f*h[_];break}z=i(m,g)/q,M=0;for(let _=0;_<r;_++)t[_]+=f*h[_]+z*w[_],u[_]=g[_]-z*m[_],M+=u[_]*u[_];if(M<=v||Math.abs(z)<1e-18)break;B=R}}class nn{constructor(){b(this,"prevPhi",new Float32Array(0));b(this,"prevMeshTriCount",0)}reset(){this.prevPhi.fill(0)}solve(e,t,r,n=Ot(!0),s=16){const l=e.triangleCount,o=new Float32Array(l);this.prevMeshTriCount!==l&&(this.prevPhi=new Float32Array(l),this.prevMeshTriCount=l);const i=Xe(t,r),u=Math.hypot(t.velCG.x,t.velCG.y,t.velCG.z),d=Math.hypot(t.omega.x,t.omega.y,t.omega.z),p=Math.max(u,d*s*.25);if(p<.04)return{forceWorld:c(0,0,0),torqueWorld:c(0,0,0),potentialForceWorld:c(0,0,0),separationForceWorld:c(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:o};const x=e.positions.length/3,g=new Array(x);for(let k=0;k<x;k++){const Y=c(e.positions[k*3],e.positions[k*3+1],e.positions[k*3+2]);g[k]=ae(i,Be(t.quat,Y))}const m=n.waterLevelZ,h=new Int32Array(l);h.fill(-1);const w=[];for(let k=0;k<l;k++){const Y=e.indices[k*3],P=e.indices[k*3+1],Q=e.indices[k*3+2];let E=g[Y],W=g[P],T=g[Q];if(n.freeSurfaceMirror){if((E.z+W.z+T.z)/3>=m-1e-4)continue;E.z>m&&(E=c(E.x,E.y,m)),W.z>m&&(W=c(W.x,W.y,m)),T.z>m&&(T=c(T.x,T.y,m))}const O=ze(re(W,E),re(T,E)),G=Me(O);if(G<1e-8)continue;const J=.5*G,$=c(O.x/G,O.y/G,O.z/G),j=c((E.x+W.x+T.x)/3,(E.y+W.y+T.y)/3,(E.z+W.z+T.z)/3),ne=re(j,t.posCG),U=ae(t.velCG,ze(t.omega,ne)),be=ye(U,$);h[k]=w.length,w.push({meshTri:k,v0:E,v1:W,v2:T,centroid:j,normal:$,area:J,vRel:U,sigma:be})}const y=w.length;if(y===0)return{forceWorld:c(0,0,0),torqueWorld:c(0,0,0),potentialForceWorld:c(0,0,0),separationForceWorld:c(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:o};const M=Be(t.quat,c(1,0,0)),v=u>.1?We(c(-t.velCG.x,-t.velCG.y,-t.velCG.z)):We(c(-M.x,-M.y,-M.z)),B=[],f=Math.max(8,s*n.wakeLengthFactor),z=Be(t.quat,c(0,1,0));let S=0,R=0,C=0,L=0,q=0,_=0;for(const k of e.edges){if(!k.isSharp)continue;const Y=h[k.triL],P=h[k.triR];if(Y<0||P<0)continue;const Q=w[Y],E=w[P];let W=g[k.vA],T=g[k.vB];if(n.freeSurfaceMirror){if(W.z>m&&T.z>m)continue;W.z>m&&(W=c(W.x,W.y,m)),T.z>m&&(T=c(T.x,T.y,m))}const O=re(T,W),G=Me(O);if(G<1e-4)continue;const J=c(O.x/G,O.y/G,O.z/G),$=We(ae(Q.normal,E.normal)),j=c(.5*(W.x+T.x),.5*(W.y+T.y),.5*(W.z+T.z)),ne=re(j,t.posCG),U=ae(t.velCG,ze(t.omega,ne)),be=c(-U.x,-U.y,-U.z),we=Me(be),ke=we>.05?me(be,1/we):v,pe=Math.abs(J.z)>.55,Ce=ye(Q.normal,E.normal)<-.15,Te=ye($,ke)>.15;if(pe&&Ce&&Te){let Se=Y,_e=P,Pe=We(re(Q.normal,E.normal));ye(Pe,z)<0&&(Se=P,_e=Y,Pe=c(-Pe.x,-Pe.y,-Pe.z));let Ae=W,Re=T;const Ie=We(c(ke.x,ke.y,0)),Ee=ze(re(Re,Ae),Ie);ye(Ee,Pe)<0&&(Ae=T,Re=W),B.push({pA:Ae,pB:Re,panelL:Se,panelR:_e,wakeNormal:Pe,wakeDir:Ie,gamma:0})}else if(n.enableSharpEdgeSeparation&&we>.05){const Se=We(ze(J,$)),_e=ye(U,Se),Pe=.5*(Q.area+E.area)/G,Ae=G*Math.min(Pe,1.2),Re=Math.sin(.5*k.dihedralRad),Ie=-.5*$e*n.sharpEdgeCd*Re*Math.abs(_e)*_e*Ae,Ee=Ie*Se.x,De=Ie*Se.y,Ne=Ie*Se.z;S+=Ee,R+=De,C+=Ne,L+=ne.y*Ne-ne.z*De,q+=ne.z*Ee-ne.x*Ne,_+=ne.x*De-ne.y*Ee}}const H=new Float32Array(y*y),fe=new Float32Array(y),se=k=>c(k.x,k.y,2*m-k.z),N=n.freeSurfaceMirror?w.map(k=>({v0:se(k.v0),v1:se(k.v2),v2:se(k.v1),centroid:se(k.centroid)})):null;for(let k=0;k<y;k++){const Y=w[k].centroid;let P=0;const Q=k*y;for(let E=0;E<y;E++){const W=w[E];let T=k===E?.5:Qt(Y,W.v0,W.v1,W.v2),O=Jt(Y,W.v0,W.v1,W.v2,W.centroid,W.area,k===E);if(N){const G=N[E];T+=Qt(Y,G.v0,G.v1,G.v2),O+=Jt(Y,G.v0,G.v1,G.v2,G.centroid,W.area,!1)}H[Q+E]=T,P-=O*W.sigma}fe[k]=P}for(const k of B){const P=.08*Me(re(k.pB,k.pA))+.035,Q=ae(k.pA,me(k.wakeDir,f)),E=ae(k.pB,me(k.wakeDir,f)),W=n.freeSurfaceMirror?se(k.pA):k.pA,T=n.freeSurfaceMirror?se(k.pB):k.pB,O=n.freeSurfaceMirror?se(Q):Q,G=n.freeSurfaceMirror?se(E):E;for(let J=0;J<y;J++){const $=w[J].centroid;let j=tn($,k.pA,k.pB,E,Q,P);n.freeSurfaceMirror&&(j+=tn($,T,W,O,G,P));const ne=J*y;H[ne+k.panelL]+=j,H[ne+k.panelR]-=j}}const K=new Float32Array(y);for(let k=0;k<y;k++)K[k]=this.prevPhi[w[k].meshTri];Bn(H,fe,K,y,n.solverIterations,1e-5);let xe=!0;this.prevPhi.fill(0);for(let k=0;k<y;k++)Number.isFinite(K[k])&&Math.abs(K[k])<1e4?this.prevPhi[w[k].meshTri]=K[k]:(xe=!1,K[k]=0);xe||this.prevPhi.fill(0);for(const k of B){const Y=xe?K[k.panelL]-K[k.panelR]:0;k.gamma=Number.isFinite(Y)?Math.max(-200,Math.min(200,Y)):0}let D=0,X=0,te=0,F=0,I=0,V=0,oe=0,ce=0;const Z=.5*$e*p*p;for(let k=0;k<y;k++){const Y=w[k],P=Y.normal,Q=Math.abs(P.z)<.85?c(0,0,1):c(1,0,0),E=We(ze(Q,P)),W=ze(P,E),T=c(-Y.vRel.x,-Y.vRel.y,-Y.vRel.z),O=ye(T,P),G=c(T.x-O*P.x,T.y-O*P.y,T.z-O*P.z);let J=1e-6,$=0,j=1e-6,ne=0,U=0;const be=K[k],we=(Ye,ot)=>{if(Ye<0||Ye===k)return;const Je=re(w[Ye].centroid,Y.centroid),Ve=ye(Je,E),Oe=ye(Je,W),nt=K[Ye]-be,gt=ot/(Ve*Ve+Oe*Oe+1e-6);J+=gt*Ve*Ve,$+=gt*Ve*Oe,j+=gt*Oe*Oe,ne+=gt*Ve*nt,U+=gt*Oe*nt},ke=Y.meshTri;for(let Ye=0;Ye<3;Ye++){const ot=e.smoothNeighbors[ke*3+Ye];if(ot<0)continue;const Je=h[ot];if(!(Je<0)){we(Je,1);for(let Ve=0;Ve<3;Ve++){const Oe=e.smoothNeighbors[ot*3+Ve];Oe>=0&&Oe!==ke&&we(h[Oe],.25)}}}const pe=J*j-$*$;let Ce=0,Te=0;pe>1e-10&&(Ce=(j*ne-$*U)/pe,Te=(-$*ne+J*U)/pe);const Se=G.x+Ce*E.x+Te*W.x,_e=G.y+Ce*E.y+Te*W.y,Pe=G.z+Ce*E.z+Te*W.z,Ae=Math.min(900,Y.vRel.x*Y.vRel.x+Y.vRel.y*Y.vRel.y+Y.vRel.z*Y.vRel.z),Re=Se*Se+_e*_e+Pe*Pe;let Ie=Ae>1e-6&&Number.isFinite(Re)?1-Re/Ae:0;const Ee=Math.max(-2.6,Math.min(1,Ie)),De=.5*$e*Ae*Ee;o[Y.meshTri]=Z>1e-4?Math.max(-2.5,Math.min(1,De/Z)):0;const Ne=-De*Y.area,He=Ne*P.x,Fe=Ne*P.y,tt=Ne*P.z,Qe=re(Y.centroid,t.posCG);D+=He,X+=Fe,te+=tt,F+=Qe.y*tt-Qe.z*Fe,I+=Qe.z*He-Qe.x*tt,V+=Qe.x*Fe-Qe.y*He;const mt=He*z.x+Fe*z.y+tt*z.z,St=ye(re(Y.centroid,i),M);oe+=mt,ce+=mt*St}if(B.length>0&&u>.1){let k=0;for(const P of B){const Q=Me(re(P.pB,P.pA)),E=c(.5*(P.pA.x+P.pB.x),.5*(P.pA.y+P.pB.y),.5*(P.pA.z+P.pB.z));let W=0;for(const T of B){const O=re(E,T.pA),G=re(E,T.pB),J=ze(T.wakeDir,O),$=ze(T.wakeDir,G),j=.08*Q+.03,ne=ye(J,J)+j*j,U=ye($,$)+j*j,be=me(J,T.gamma*pt/ne),we=me($,-T.gamma*pt/U);W+=ye(ae(be,we),P.wakeNormal)}k+=.5*$e*Math.abs(P.gamma*W)*Q}const Y=-(D*-v.x+X*-v.y+te*-v.z);if(k>Y){const P=k-Math.max(0,Y);D+=v.x*P,X+=v.y*P,te+=v.z*P}}const ue=D+S,ee=X+R,le=te+C,de=F+L,he=I+q,ge=V+_,A=S*z.x+R*z.y+C*z.z,ie=oe+A,ve=Math.abs(ie)>50?ce/ie:Number.NaN;return{forceWorld:c(ue,ee,le),torqueWorld:c(de,he,ge),potentialForceWorld:c(D,X,te),separationForceWorld:c(S,R,C),clrLocalX:ve,activePanelCount:y,kuttaEdges:B,triCp:o}}}const it=1.225,Ln=1/(4*Math.PI);function an(a=8.2,e=90){return{trueWindSpeed10:a,trueWindFromRad:e*Math.PI/180,shearExponent:.14}}function st(a,e){if(e.trueWindSpeed10<=1e-5)return c(0,0,0);const t=Math.max(.5,a),r=e.shearExponent>0?Math.pow(t/10,e.shearExponent):1,n=e.trueWindSpeed10*r;return c(-Math.cos(e.trueWindFromRad)*n,-Math.sin(e.trueWindFromRad)*n,0)}function Lt(a=!0){return{freeSurfaceMirror:a,enableStallSeparation:!0,enableWindShadow:!0,enableRigWindage:!0,wakeLength:80,solverIterations:20}}function ut(a,e,t,r=.04){const n=t.x-e.x,s=t.y-e.y,l=t.z-e.z,o=a.x-e.x,i=a.y-e.y,u=a.z-e.z,d=a.x-t.x,p=a.y-t.y,x=a.z-t.z,g=n*n+s*s+l*l;if(g<1e-10)return c(0,0,0);const m=Math.hypot(o,i,u),h=Math.hypot(d,p,x);if(m<1e-7||h<1e-7)return c(0,0,0);const w=i*x-u*p,y=u*d-o*x,M=o*p-i*d,v=w*w+y*y+M*M,B=r*r*g+1e-5,f=(n*o+s*i+l*u)/m-(n*d+s*p+l*x)/h,z=Ln*f/(v+B);return c(w*z,y*z,M*z)}function Mt(a,e,t,r,n){const s=ut(a,e,t),l=ut(a,t,r),o=ut(a,r,n),i=ut(a,n,e);return c(s.x+l.x+o.x+i.x,s.y+l.y+o.y+i.y,s.z+l.z+o.z+i.z)}function qn(a,e){const t=Math.atan2(a,Math.max(0,e)),r=15*Math.PI/180,n=36*Math.PI/180;if(t<=r)return 1;if(t>=n)return 0;const s=(t-r)/(n-r);return .5*(1+Math.cos(Math.PI*s))}class rn{constructor(){b(this,"prevGamma",new Float32Array(0))}reset(){this.prevGamma.fill(0)}solve(e,t,r,n,s=Lt(!0)){const l=e.panels.length,o=Xe(t,r),i=Be(t.quat,c(1,0,0)),u=Be(t.quat,c(0,1,0)),d=st(10,n),p=re(d,t.velCG),x=Math.hypot(p.x,p.y,p.z),g=-ye(p,i),m=-ye(p,u),h=x>.05?Math.atan2(m,g):0;if(l===0||x<.05)return{forceWorld:c(0,0,0),torqueWorld:c(0,0,0),sailForceWorld:c(0,0,0),rigWindageForceWorld:c(0,0,0),panelCp:new Float32Array(l),gammas:new Float32Array(l),apparentWindSpeed:x,apparentWindAngleRad:h,attachedFraction:1,panelCount:l};this.prevGamma.length!==l&&(this.prevGamma=new Float32Array(l));const w=e.positions.length/3,y=new Array(w);for(let I=0;I<w;I++){const V=c(e.positions[I*3],e.positions[I*3+1],e.positions[I*3+2]);y[I]=ae(o,Be(t.quat,V))}const M=We(c(p.x,p.y,0)),v=s.wakeLength,B=new Array(l);for(let I=0;I<l;I++){const V=e.panels[I],oe=y[V.v00],ce=y[V.v10],Z=y[V.v11],ue=y[V.v01],ee=c(.5*(ce.x-oe.x+Z.x-ue.x),.5*(ce.y-oe.y+Z.y-ue.y),.5*(ce.z-oe.z+Z.z-ue.z)),le=c(.5*(ue.x-oe.x+Z.x-ce.x),.5*(ue.y-oe.y+Z.y-ce.y),.5*(ue.z-oe.z+Z.z-ce.z)),de=ze(ee,le),he=Math.max(1e-6,Me(de)),ge=me(de,1/he),A=We(ee),ie=Ge(oe,ce,.25),ve=Ge(ue,Z,.25);let k,Y;V.isTrailingEdge?(k=ae(ce,me(M,v)),Y=ae(Z,me(M,v))):(k=ae(oe,me(re(ce,oe),1.25)),Y=ae(ue,me(re(Z,ue),1.25)));const P=Ge(oe,ce,.75),Q=Ge(ue,Z,.75),E=Ge(P,Q,.5),W=Ge(ie,ve,.5),T=re(ie,ve),O=G=>{const J=st(G.z,n),$=re(G,t.posCG),j=ae(t.velCG,ze(t.omega,$));return re(J,j)};B[I]={colloc:E,boundMid:W,boundVec:T,r0:ie,r1:k,r2:Y,r3:ve,normal:ge,chordDir:A,area:he,vAppColloc:O(E),vAppBound:O(W),sailIndex:V.sailIndex,upstreamPanel:V.upstreamPanel}}const f=new Float32Array(l);if(f.fill(1),s.enableWindShadow&&l>1)for(let I=0;I<l;I++){const V=B[I],oe=Me(V.vAppColloc);if(oe<.1)continue;const ce=me(V.vAppColloc,1/oe);let Z=0;for(let ue=0;ue<l;ue++){const ee=B[ue];if(ee.sailIndex===V.sailIndex)continue;const le=re(V.colloc,ee.colloc),de=ye(le,ce);if(de<=.4||de>38)continue;const he=re(le,me(ce,de)),ge=ye(he,he),A=Math.sqrt(ee.area)*1.15+.14*de;if(ge<A*A){const ie=Math.abs(ye(ee.normal,ce)),ve=1-ge/(A*A),k=1/(1+.08*de);Z+=.22*ie*ve*k}}f[I]=1-Math.min(.52,Z)}const z=new Float32Array(l*l),S=new Float32Array(l),R=I=>c(I.x,I.y,-I.z);for(let I=0;I<l;I++){const V=B[I];if(s.freeSurfaceMirror){const Z=Math.max(0,Math.min(1,(V.colloc.z-.05)/.35));f[I]*=Z}const oe=I*l,ce=me(V.vAppColloc,f[I]);S[I]=-ye(ce,V.normal);for(let Z=0;Z<l;Z++){const ue=B[Z];let ee=Mt(V.colloc,ue.r0,ue.r1,ue.r2,ue.r3);if(s.freeSurfaceMirror){const le=Mt(V.colloc,R(ue.r3),R(ue.r2),R(ue.r1),R(ue.r0));ee=ae(ee,le)}z[oe+Z]=ye(ee,V.normal)}}const C=new Float32Array(this.prevGamma);Bn(z,S,C,l,s.solverIterations,1e-5);let L=!0;for(let I=0;I<l;I++)(!Number.isFinite(C[I])||Math.abs(C[I])>1e5)&&(L=!1,C[I]=0);L?this.prevGamma.set(C):this.prevGamma.fill(0);const q=new Float32Array(l),_=.5*it*x*x;let H=0,fe=0,se=0,N=0,K=0,xe=0,D=0,X=0;for(let I=0;I<l;I++){const V=B[I],oe=f[I],ce=me(V.vAppBound,oe),Z=Me(ce),ue=V.upstreamPanel>=0?C[V.upstreamPanel]:0,ee=6*Z*Math.sqrt(Math.max(1e-4,V.area)),le=Math.max(-ee,Math.min(ee,C[I]-ue));let de=0,he=0,ge=0;for(let J=0;J<l;J++){const $=B[J],j=C[J];if(!(Math.abs(j)<1e-9)){if(J===I){const ne=ut(V.boundMid,$.r0,$.r1),U=ut(V.boundMid,$.r1,$.r2),be=ut(V.boundMid,$.r2,$.r3);de+=j*(ne.x+U.x+be.x),he+=j*(ne.y+U.y+be.y),ge+=j*(ne.z+U.z+be.z)}else{const ne=Mt(V.boundMid,$.r0,$.r1,$.r2,$.r3);de+=j*ne.x,he+=j*ne.y,ge+=j*ne.z}if(s.freeSurfaceMirror){const ne=Mt(V.boundMid,R($.r3),R($.r2),R($.r1),R($.r0));de+=j*ne.x,he+=j*ne.y,ge+=j*ne.z}}}const A=Math.hypot(de,he,ge),ie=Z*.9;if(A>ie&&A>1e-6){const J=ie/A;de*=J,he*=J,ge*=J}const ve=c(ce.x+de,ce.y+he,ce.z+ge),k=me(ze(ve,V.boundVec),it*le);let Y=1,P=c(0,0,0);if(s.enableStallSeparation&&Z>.05){const J=ye(ce,V.normal),$=ye(ce,V.chordDir),j=Math.abs(J)/Z,ne=$/Z;Y=qn(j,ne);const be=.5*it*1.38*Z*J*V.area;P=me(V.normal,be)}const Q=ye(ce,V.normal),E=re(ce,me(V.normal,Q)),W=Me(E),T=me(E,.5*it*.014*W*V.area),O=c(Y*k.x+(1-Y)*P.x+T.x,Y*k.y+(1-Y)*P.y+T.y,Y*k.z+(1-Y)*P.z+T.z);q[I]=_>1e-4?Math.max(-3,Math.min(3,ye(O,V.normal)/(_*V.area))):0;const G=re(V.boundMid,t.posCG);H+=O.x,fe+=O.y,se+=O.z,N+=G.y*O.z-G.z*O.y,K+=G.z*O.x-G.x*O.z,xe+=G.x*O.y-G.y*O.x,D+=Y*V.area,X+=V.area}let te=c(0,0,0),F=c(0,0,0);if(s.enableRigWindage&&e.rigWindageArea>0){const I=ae(o,Be(t.quat,c(0,0,e.rigWindageZ))),V=st(I.z,n),oe=re(I,t.posCG),ce=re(V,ae(t.velCG,ze(t.omega,oe))),Z=Me(ce);te=me(ce,.5*it*1.15*Z*e.rigWindageArea),F=ze(oe,te)}return{forceWorld:c(H+te.x,fe+te.y,se+te.z),torqueWorld:c(N+F.x,K+F.y,xe+F.z),sailForceWorld:c(H,fe,se),rigWindageForceWorld:te,panelCp:q,gammas:C,apparentWindSpeed:x,apparentWindAngleRad:h,attachedFraction:X>1e-5?D/X:1,panelCount:l}}}const Hn=`// GPU 3D Vortex-Ring Lattice (VLM) + Post-Stall/Downwind Bluff-Body Separation + Wind Shadow
// Strictly uses 6 storage buffers (<= WebGPU universal 8-buffer per-stage limit).

const INV_4PI: f32 = 0.07957747154594767;
const PI: f32 = 3.14159265358979323846;

const V_STRIDE: u32 = 256u;
const S_GAMMA: u32 = 0u * V_STRIDE;
const S_RHS: u32 = 1u * V_STRIDE;
const S_INVD: u32 = 2u * V_STRIDE;
const S_R: u32 = 3u * V_STRIDE;
const S_RHAT: u32 = 4u * V_STRIDE;
const S_P: u32 = 5u * V_STRIDE;
const S_V: u32 = 6u * V_STRIDE;
const S_S: u32 = 7u * V_STRIDE;
const S_T: u32 = 8u * V_STRIDE;
const S_SHADOW: u32 = 9u * V_STRIDE;

struct AeroUniforms {
  // x = panelCount, y = freeSurfaceMirror (0/1), z = enableStall (0/1), w = enableWindShadow (0/1)
  flags: vec4<f32>,
  // xyz = posCG, w = rhoAir
  cgRho: vec4<f32>,
  // x = qRef, y = 0, z = 0, w = 0
  misc: vec4<f32>,
};

// Packed sail panel geometry (160 bytes = 10 vec4)
struct SailPanelGPU {
  colloc_area: vec4<f32>,     // xyz = 3/4-chord collocation point, w = area
  boundMid_sail: vec4<f32>,   // xyz = 1/4-chord bound midpoint, w = sailIndex (f32)
  boundVec_up: vec4<f32>,     // xyz = r0 - r3 bound filament, w = upstreamPanel (f32, -1 if none)
  r0_pad: vec4<f32>,
  r1_pad: vec4<f32>,
  r2_pad: vec4<f32>,
  r3_pad: vec4<f32>,
  normal_pad: vec4<f32>,      // xyz = unit panel normal
  chordDir_pad: vec4<f32>,    // xyz = unit chord vector (luff -> leech)
  vAppColloc_pad: vec4<f32>,  // xyz = apparent wind at collocation point
  vAppBound_pad: vec4<f32>,   // xyz = apparent wind at bound midpoint
};

struct BiCGScalars {
  rhoPrev: f32,
  alpha: f32,
  omega: f32,
  rho: f32,
  tolSq: f32,
  tDotS: f32,
  tDotT: f32,
  iterFlag: f32, // 0 = first iter, 1 = running, -1 = converged/frozen
};

struct AeroWGReduce {
  force_attArea: vec4<f32>,   // xyz = sailForceWorld (N), w = attachedAreaSum
  torque_totArea: vec4<f32>,  // xyz = sailTorqueWorld (N*m), w = totalAreaSum
};

@group(0) @binding(0) var<uniform> u: AeroUniforms;
@group(0) @binding(1) var<storage, read> panels: array<SailPanelGPU>;
@group(0) @binding(2) var<storage, read_write> matA: array<f32>;
@group(0) @binding(3) var<storage, read_write> workVecs: array<f32>;
@group(0) @binding(4) var<storage, read_write> scalars: BiCGScalars;
@group(0) @binding(5) var<storage, read_write> panelCp: array<f32>;
@group(0) @binding(6) var<storage, read_write> wgOut: array<AeroWGReduce>;

fn biotSavartSegment(obs: vec3<f32>, p1: vec3<f32>, p2: vec3<f32>) -> vec3<f32> {
  let r0 = p2 - p1;
  let l0Sq = dot(r0, r0);
  if (l0Sq < 1e-10) { return vec3<f32>(0.0); }

  let r1 = obs - p1;
  let r2 = obs - p2;
  let l1 = length(r1);
  let l2 = length(r2);
  if (l1 < 1e-7 || l2 < 1e-7) { return vec3<f32>(0.0); }

  let c = cross(r1, r2);
  let cSq = dot(c, c);
  let coreSq = 0.04 * 0.04 * l0Sq + 1e-5;
  let dotTerm = dot(r0, r1) / l1 - dot(r0, r2) / l2;
  let sc = (INV_4PI * dotTerm) / (cSq + coreSq);
  return c * sc;
}

fn biotSavartRing(obs: vec3<f32>, r0: vec3<f32>, r1: vec3<f32>, r2: vec3<f32>, r3: vec3<f32>) -> vec3<f32> {
  return biotSavartSegment(obs, r0, r1)
       + biotSavartSegment(obs, r1, r2)
       + biotSavartSegment(obs, r2, r3)
       + biotSavartSegment(obs, r3, r0);
}

fn mirrorZ(v: vec3<f32>) -> vec3<f32> {
  return vec3<f32>(v.x, v.y, -v.z);
}

fn computeAttachedFrac(sinAbsAlpha: f32, cosAlpha: f32) -> f32 {
  let ang = atan2(sinAbsAlpha, max(0.0, cosAlpha));
  let aStart = 15.0 * PI / 180.0;
  let aEnd = 36.0 * PI / 180.0;
  if (ang <= aStart) { return 1.0; }
  if (ang >= aEnd) { return 0.0; }
  let t = (ang - aStart) / (aEnd - aStart);
  return 0.5 * (1.0 + cos(PI * t));
}

// ============================================================================
// Pass 1: Multi-mast downwind wind-shadow factor + RHS b_i = -dot(vApp * sf, n)
// ============================================================================
@compute @workgroup_size(64)
fn computeShadowAndRhs(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }

  let pi = panels[i];
  var sf: f32 = 1.0;

  if (u.flags.w > 0.5 && activeN > 1u) {
    let vApp = pi.vAppColloc_pad.xyz;
    let vLen = length(vApp);
    if (vLen > 0.1) {
      let wDir = vApp / vLen;
      let mySail = i32(pi.boundMid_sail.w + 0.5);
      let myPos = pi.colloc_area.xyz;
      var deficit: f32 = 0.0;

      for (var j: u32 = 0u; j < activeN; j = j + 1u) {
        let pj = panels[j];
        let otherSail = i32(pj.boundMid_sail.w + 0.5);
        if (otherSail == mySail) { continue; }
        let d = myPos - pj.colloc_area.xyz;
        let distDown = dot(d, wDir);
        if (distDown <= 0.4 || distDown > 38.0) { continue; }
        let perp = d - wDir * distDown;
        let perpSq = dot(perp, perp);
        let rad = sqrt(pj.colloc_area.w) * 1.15 + 0.14 * distDown;
        if (perpSq < rad * rad) {
          let align = abs(dot(pj.normal_pad.xyz, wDir));
          let spread = 1.0 - perpSq / (rad * rad);
          let decay = 1.0 / (1.0 + 0.08 * distDown);
          deficit = deficit + 0.22 * align * spread * decay;
        }
      }
      sf = 1.0 - min(0.52, deficit);
    }
  }

  let airFrac = select(1.0, clamp((pi.colloc_area.z - 0.05) / 0.35, 0.0, 1.0), u.flags.y > 0.5);
  workVecs[S_SHADOW + i] = sf * airFrac;
  let effV = pi.vAppColloc_pad.xyz * (sf * airFrac);
  workVecs[S_RHS + i] = -dot(effV, pi.normal_pad.xyz);
}

// ============================================================================
// Pass 2: 2D parallel Biot-Savart VLM matrix assembly (with sea-surface mirror)
// ============================================================================
@compute @workgroup_size(8, 8)
fn assembleVlmMatrix(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let j = gid.x;
  let i = gid.y;
  if (i >= activeN || j >= activeN) { return; }

  let colloc = panels[i].colloc_area.xyz;
  let ni = panels[i].normal_pad.xyz;
  let pj = panels[j];

  var vInd = biotSavartRing(colloc, pj.r0_pad.xyz, pj.r1_pad.xyz, pj.r2_pad.xyz, pj.r3_pad.xyz);
  if (u.flags.y > 0.5) {
    vInd = vInd + biotSavartRing(
      colloc,
      mirrorZ(pj.r3_pad.xyz),
      mirrorZ(pj.r2_pad.xyz),
      mirrorZ(pj.r1_pad.xyz),
      mirrorZ(pj.r0_pad.xyz),
    );
  }

  let aij = dot(vInd, ni);
  matA[i * activeN + j] = aij;
  if (i == j) {
    if (abs(aij) > 1e-5) {
      workVecs[S_INVD + i] = 1.0 / aij;
    } else {
      workVecs[S_INVD + i] = 0.0;
    }
  }
}

// ============================================================================
// Pass 3: GPU Diagonal-Preconditioned BiCGSTAB (with convergence/breakdown freeze!)
// ============================================================================
@compute @workgroup_size(64)
fn bicgInit(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let rowOff = i * activeN;
  var ax: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    ax = ax + matA[rowOff + j] * workVecs[S_GAMMA + j];
  }
  let ri = workVecs[S_RHS + i] - ax;
  workVecs[S_R + i] = ri;
  workVecs[S_RHAT + i] = ri;
  workVecs[S_P + i] = ri;
  workVecs[S_V + i] = 0.0;
}

var<workgroup> smemD0: array<f32, 64>;
var<workgroup> smemD1: array<f32, 64>;

@compute @workgroup_size(64)
fn bicgInitScalars(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let l = lid.x;
  var accR: f32 = 0.0;
  var accB: f32 = 0.0;
  var idx = l;
  while (idx < activeN) {
    let r = workVecs[S_R + idx];
    let b = workVecs[S_RHS + idx];
    accR = accR + r * r;
    accB = accB + b * b;
    idx = idx + 64u;
  }
  smemD0[l] = accR;
  smemD1[l] = accB;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemD0[l] = smemD0[l] + smemD0[l + stride];
      smemD1[l] = smemD1[l] + smemD1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u) {
    let rNormSq = smemD0[0];
    let bNormSq = smemD1[0];
    let tolSq = max(1e-8, 1e-7 * bNormSq);
    scalars.rho = rNormSq;
    scalars.rhoPrev = 1.0;
    scalars.alpha = 1.0;
    scalars.omega = 1.0;
    scalars.tolSq = tolSq;
    if (!(rNormSq < 1e24) || rNormSq <= tolSq) {
      scalars.iterFlag = -1.0;
    } else {
      scalars.iterFlag = 0.0;
    }
  }
}

@compute @workgroup_size(64)
fn bicgUpdateP(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  if (scalars.iterFlag > 0.5) {
    let denom = scalars.rhoPrev * scalars.omega;
    let numer = scalars.rho * scalars.alpha;
    var beta: f32 = 0.0;
    if (abs(denom) > 1e-12 * max(1.0, abs(numer))) {
      beta = clamp(numer / denom, -1e4, 1e4);
    }
    workVecs[S_P + i] = workVecs[S_R + i] + beta * (workVecs[S_P + i] - scalars.omega * workVecs[S_V + i]);
  }
}

@compute @workgroup_size(64)
fn bicgMatvecV(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let rowOff = i * activeN;
  var sum: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    sum = sum + matA[rowOff + j] * (workVecs[S_INVD + j] * workVecs[S_P + j]);
  }
  workVecs[S_V + i] = sum;
}

@compute @workgroup_size(64)
fn bicgReduceAlpha(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let l = lid.x;
  var acc: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      acc = acc + workVecs[S_RHAT + idx] * workVecs[S_V + idx];
      idx = idx + 64u;
    }
  }
  smemD0[l] = acc;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) { smemD0[l] = smemD0[l] + smemD0[l + stride]; }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let rv = smemD0[0];
    let rho = scalars.rho;
    if (!(rv == rv) || abs(rv) <= 1e-12 * max(1.0, abs(rho))) {
      scalars.alpha = 0.0;
      scalars.iterFlag = -1.0;
    } else {
      let a = rho / rv;
      if (!(a == a) || abs(a) > 1e5) {
        scalars.alpha = 0.0;
        scalars.iterFlag = -1.0;
      } else {
        scalars.alpha = a;
      }
    }
  }
}

@compute @workgroup_size(64)
fn bicgUpdateS(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  workVecs[S_S + i] = workVecs[S_R + i] - scalars.alpha * workVecs[S_V + i];
}

@compute @workgroup_size(64)
fn bicgMatvecT(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let rowOff = i * activeN;
  var sum: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    sum = sum + matA[rowOff + j] * (workVecs[S_INVD + j] * workVecs[S_S + j]);
  }
  workVecs[S_T + i] = sum;
}

@compute @workgroup_size(64)
fn bicgReduceOmega(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let l = lid.x;
  var accTS: f32 = 0.0;
  var accTT: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      let t = workVecs[S_T + idx];
      let s = workVecs[S_S + idx];
      accTS = accTS + t * s;
      accTT = accTT + t * t;
      idx = idx + 64u;
    }
  }
  smemD0[l] = accTS;
  smemD1[l] = accTT;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemD0[l] = smemD0[l] + smemD0[l + stride];
      smemD1[l] = smemD1[l] + smemD1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let ts = smemD0[0];
    let tt = smemD1[0];
    scalars.tDotS = ts;
    scalars.tDotT = tt;
    if (!(tt == tt) || tt <= 1e-12 * max(1.0, abs(ts))) {
      scalars.omega = 0.0;
    } else {
      let w = ts / tt;
      if (!(w == w) || abs(w) > 1e5) {
        scalars.omega = 0.0;
      } else {
        scalars.omega = w;
      }
    }
  }
}

@compute @workgroup_size(64)
fn bicgStepXR(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let invD = workVecs[S_INVD + i];
  workVecs[S_GAMMA + i] = workVecs[S_GAMMA + i]
    + scalars.alpha * (invD * workVecs[S_P + i])
    + scalars.omega * (invD * workVecs[S_S + i]);
  workVecs[S_R + i] = workVecs[S_S + i] - scalars.omega * workVecs[S_T + i];
}

@compute @workgroup_size(64)
fn bicgReduceRho(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let l = lid.x;
  var accRho: f32 = 0.0;
  var accRNorm: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      let r = workVecs[S_R + idx];
      accRho = accRho + workVecs[S_RHAT + idx] * r;
      accRNorm = accRNorm + r * r;
      idx = idx + 64u;
    }
  }
  smemD0[l] = accRho;
  smemD1[l] = accRNorm;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemD0[l] = smemD0[l] + smemD0[l + stride];
      smemD1[l] = smemD1[l] + smemD1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let rhoNew = smemD0[0];
    let rNormSq = smemD1[0];
    scalars.rhoPrev = scalars.rho;
    scalars.rho = rhoNew;
    if (
      !(rNormSq < 1e24) ||
      rNormSq <= scalars.tolSq ||
      abs(scalars.omega) <= 1e-10 ||
      abs(rhoNew) <= 1e-12 * max(1.0, scalars.tolSq)
    ) {
      scalars.iterFlag = -1.0;
    } else {
      scalars.iterFlag = 1.0;
    }
  }
}

// ============================================================================
// Pass 4: Kutta-Joukowski + Post-Stall/Downwind Separation + Zero-Copy panelCp
// ============================================================================
var<workgroup> smemForceAtt: array<vec4<f32>, 64>;
var<workgroup> smemTorqueTot: array<vec4<f32>, 64>;

@compute @workgroup_size(64)
fn computeSailForces(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
) {
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;

  var fPanel = vec3<f32>(0.0);
  var tPanel = vec3<f32>(0.0);
  var attArea: f32 = 0.0;
  var totArea: f32 = 0.0;

  if (i < activeN) {
    let pi = panels[i];
    let sf = workVecs[S_SHADOW + i];
    let vApp = pi.vAppBound_pad.xyz * sf;
    let vAppMag = length(vApp);
    let bMid = pi.boundMid_sail.xyz;
    let bVec = pi.boundVec_up.xyz;
    let n = pi.normal_pad.xyz;
    let area = pi.colloc_area.w;

    let upIdx = i32(round(pi.boundVec_up.w));
    let gCurRaw = workVecs[S_GAMMA + i];
    let gUpRaw = select(0.0, workVecs[S_GAMMA + u32(max(0, upIdx))], upIdx >= 0);
    let gCur = select(0.0, gCurRaw, gCurRaw == gCurRaw);
    let gUp = select(0.0, gUpRaw, gUpRaw == gUpRaw);
    let maxDGamma = 6.0 * vAppMag * sqrt(max(1e-4, area));
    let dGamma = clamp(gCur - gUp, -maxDGamma, maxDGamma);

    var vInd = vec3<f32>(0.0);
    let useMir = u.flags.y > 0.5;
    for (var j: u32 = 0u; j < activeN; j = j + 1u) {
      let gJ = workVecs[S_GAMMA + j];
      if (abs(gJ) < 1e-9) { continue; }
      let pj = panels[j];
      if (j == i) {
        let s0 = biotSavartSegment(bMid, pj.r0_pad.xyz, pj.r1_pad.xyz);
        let s1 = biotSavartSegment(bMid, pj.r1_pad.xyz, pj.r2_pad.xyz);
        let s2 = biotSavartSegment(bMid, pj.r2_pad.xyz, pj.r3_pad.xyz);
        vInd = vInd + (s0 + s1 + s2) * gJ;
      } else {
        vInd = vInd + biotSavartRing(bMid, pj.r0_pad.xyz, pj.r1_pad.xyz, pj.r2_pad.xyz, pj.r3_pad.xyz) * gJ;
      }
      if (useMir) {
        vInd = vInd + biotSavartRing(
          bMid,
          mirrorZ(pj.r3_pad.xyz),
          mirrorZ(pj.r2_pad.xyz),
          mirrorZ(pj.r1_pad.xyz),
          mirrorZ(pj.r0_pad.xyz),
        ) * gJ;
      }
    }

    let vIndMag = length(vInd);
    let maxInd = vAppMag * 0.9;
    if (vIndMag > maxInd && vIndMag > 1e-6) {
      vInd = vInd * (maxInd / vIndMag);
    }

    let rhoAir = u.cgRho.w;
    let vLoc = vApp + vInd;
    let fKj = cross(vLoc, bVec) * (rhoAir * dGamma);

    var fAtt: f32 = 1.0;
    var fSep = vec3<f32>(0.0);
    if (u.flags.z > 0.5 && vAppMag > 0.05) {
      let vn = dot(vApp, n);
      let vc = dot(vApp, pi.chordDir_pad.xyz);
      fAtt = computeAttachedFrac(abs(vn) / vAppMag, vc / vAppMag);
      fSep = n * (0.5 * rhoAir * 1.38 * vAppMag * vn * area);
    }

    let vnApp = dot(vApp, n);
    let vtApp = vApp - n * vnApp;
    let fFric = vtApp * (0.5 * rhoAir * 0.014 * length(vtApp) * area);

    fPanel = fKj * fAtt + fSep * (1.0 - fAtt) + fFric;
    tPanel = cross(bMid - u.cgRho.xyz, fPanel);

    let qRef = u.misc.x;
    if (qRef > 1e-4 && area > 1e-6) {
      panelCp[i] = clamp(dot(fPanel, n) / (qRef * area), -3.0, 3.0);
    } else {
      panelCp[i] = 0.0;
    }

    attArea = fAtt * area;
    totArea = area;
  }

  let l = lid.x;
  smemForceAtt[l] = vec4<f32>(fPanel, attArea);
  smemTorqueTot[l] = vec4<f32>(tPanel, totArea);
  workgroupBarrier();

  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemForceAtt[l] = smemForceAtt[l] + smemForceAtt[l + stride];
      smemTorqueTot[l] = smemTorqueTot[l] + smemTorqueTot[l + stride];
    }
    workgroupBarrier();
  }

  if (l == 0u) {
    wgOut[wid.x].force_attArea = smemForceAtt[0];
    wgOut[wid.x].torque_totArea = smemTorqueTot[0];
  }
}
`,je=256,sn=Math.ceil(je/64),Bt=44,on=12;class jn{constructor(e){b(this,"panelCpBuffer");b(this,"device");b(this,"uniformBuffer");b(this,"uniformData",new Float32Array(on));b(this,"panelsBuffer");b(this,"matABuffer");b(this,"workVecsBuffer");b(this,"scalarsBuffer");b(this,"wgOutBuffer");b(this,"wgReadbackBuffer");b(this,"gammaReadbackBuffer");b(this,"bg0");b(this,"pShadowRhs");b(this,"pAssemble");b(this,"pBicgInit");b(this,"pBicgInitScalars");b(this,"pBicgUpdateP");b(this,"pBicgMatvecV");b(this,"pBicgReduceAlpha");b(this,"pBicgUpdateS");b(this,"pBicgMatvecT");b(this,"pBicgReduceOmega");b(this,"pBicgStepXR");b(this,"pBicgReduceRho");b(this,"pComputeForces");b(this,"panelUpload",new Float32Array(je*Bt));b(this,"prevGamma",new Float32Array(je));b(this,"prevPanelCount",0);b(this,"solveQueue",Promise.resolve());this.device=e;const t=e.createShaderModule({label:"AeroVLM 3D Sail Shaders",code:Hn});t.getCompilationInfo().then(o=>{for(const i of o.messages)i.type==="error"&&console.error(`[WGSL aeroVlm.wgsl:${i.lineNum}:${i.linePos}] ${i.message}`)});const r=(o,i,u)=>e.createBuffer({label:o,size:i,usage:u});this.uniformBuffer=r("Aero Uniforms",on*4,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),this.panelsBuffer=r("Aero Panels",je*Bt*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.matABuffer=r("Aero MatA",je*je*4,GPUBufferUsage.STORAGE),this.workVecsBuffer=r("Aero WorkVecs (10xN)",10*je*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.scalarsBuffer=r("Aero Scalars",32,GPUBufferUsage.STORAGE),this.panelCpBuffer=r("Aero PanelCp",je*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.wgOutBuffer=r("Aero WG Out",sn*8*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),this.wgReadbackBuffer=r("Aero WG Readback",sn*8*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.gammaReadbackBuffer=r("Aero Gamma Readback",je*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const n=e.createBindGroupLayout({label:"AeroVLM Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});this.bg0=e.createBindGroup({layout:n,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.matABuffer}},{binding:3,resource:{buffer:this.workVecsBuffer}},{binding:4,resource:{buffer:this.scalarsBuffer}},{binding:5,resource:{buffer:this.panelCpBuffer}},{binding:6,resource:{buffer:this.wgOutBuffer}}]});const s=e.createPipelineLayout({bindGroupLayouts:[n]}),l=o=>e.createComputePipeline({label:`Aero:${o}`,layout:s,compute:{module:t,entryPoint:o}});this.pShadowRhs=l("computeShadowAndRhs"),this.pAssemble=l("assembleVlmMatrix"),this.pBicgInit=l("bicgInit"),this.pBicgInitScalars=l("bicgInitScalars"),this.pBicgUpdateP=l("bicgUpdateP"),this.pBicgMatvecV=l("bicgMatvecV"),this.pBicgReduceAlpha=l("bicgReduceAlpha"),this.pBicgUpdateS=l("bicgUpdateS"),this.pBicgMatvecT=l("bicgMatvecT"),this.pBicgReduceOmega=l("bicgReduceOmega"),this.pBicgStepXR=l("bicgStepXR"),this.pBicgReduceRho=l("bicgReduceRho"),this.pComputeForces=l("computeSailForces")}reset(){this.prevGamma.fill(0),this.device.queue.writeBuffer(this.panelCpBuffer,0,new Float32Array(je))}uploadCpuCp(e){const t=Math.min(je,e.length);this.device.queue.writeBuffer(this.panelCpBuffer,0,e.subarray(0,t))}solve(e,t,r,n,s=Lt(!0)){const l=async()=>{const i=Math.min(je,e.panels.length),u=Xe(t,r),d=Be(t.quat,c(1,0,0)),p=Be(t.quat,c(0,1,0)),x=st(10,n),g=re(x,t.velCG),m=Math.hypot(g.x,g.y,g.z),h=m>.05?Math.atan2(-ye(g,p),-ye(g,d)):0;if(i===0||m<.05)return{forceWorld:c(0,0,0),torqueWorld:c(0,0,0),sailForceWorld:c(0,0,0),rigWindageForceWorld:c(0,0,0),panelCp:new Float32Array(i),gammas:new Float32Array(i),apparentWindSpeed:m,apparentWindAngleRad:h,attachedFraction:1,panelCount:i};this.prevPanelCount!==i&&(this.prevGamma.fill(0),this.prevPanelCount=i);const w=e.positions.length/3,y=new Array(w);for(let ee=0;ee<w;ee++){const le=c(e.positions[ee*3],e.positions[ee*3+1],e.positions[ee*3+2]);y[ee]=ae(u,Be(t.quat,le))}const M=We(c(g.x,g.y,0)),v=s.wakeLength,B=ee=>{const le=st(ee.z,n),de=re(ee,t.posCG),he=ae(t.velCG,ze(t.omega,de));return re(le,he)},f=this.panelUpload;for(let ee=0;ee<i;ee++){const le=e.panels[ee],de=y[le.v00],he=y[le.v10],ge=y[le.v11],A=y[le.v01],ie=c(.5*(he.x-de.x+ge.x-A.x),.5*(he.y-de.y+ge.y-A.y),.5*(he.z-de.z+ge.z-A.z)),ve=c(.5*(A.x-de.x+ge.x-he.x),.5*(A.y-de.y+ge.y-he.y),.5*(A.z-de.z+ge.z-he.z)),k=ze(ie,ve),Y=Math.max(1e-6,Me(k)),P=me(k,1/Y),Q=We(ie),E=Ge(de,he,.25),W=Ge(A,ge,.25),T=le.isTrailingEdge?ae(he,me(M,v)):ae(de,me(re(he,de),1.25)),O=le.isTrailingEdge?ae(ge,me(M,v)):ae(A,me(re(ge,A),1.25)),G=Ge(Ge(de,he,.75),Ge(A,ge,.75),.5),J=Ge(E,W,.5),$=re(E,W),j=B(G),ne=B(J),U=ee*Bt;f[U+0]=G.x,f[U+1]=G.y,f[U+2]=G.z,f[U+3]=Y,f[U+4]=J.x,f[U+5]=J.y,f[U+6]=J.z,f[U+7]=le.sailIndex,f[U+8]=$.x,f[U+9]=$.y,f[U+10]=$.z,f[U+11]=le.upstreamPanel,f[U+12]=E.x,f[U+13]=E.y,f[U+14]=E.z,f[U+15]=0,f[U+16]=T.x,f[U+17]=T.y,f[U+18]=T.z,f[U+19]=0,f[U+20]=O.x,f[U+21]=O.y,f[U+22]=O.z,f[U+23]=0,f[U+24]=W.x,f[U+25]=W.y,f[U+26]=W.z,f[U+27]=0,f[U+28]=P.x,f[U+29]=P.y,f[U+30]=P.z,f[U+31]=0,f[U+32]=Q.x,f[U+33]=Q.y,f[U+34]=Q.z,f[U+35]=0,f[U+36]=j.x,f[U+37]=j.y,f[U+38]=j.z,f[U+39]=0,f[U+40]=ne.x,f[U+41]=ne.y,f[U+42]=ne.z,f[U+43]=0}const z=.5*it*m*m,S=this.uniformData;S[0]=i,S[1]=s.freeSurfaceMirror?1:0,S[2]=s.enableStallSeparation?1:0,S[3]=s.enableWindShadow?1:0,S[4]=t.posCG.x,S[5]=t.posCG.y,S[6]=t.posCG.z,S[7]=it,S[8]=z,S[9]=0,S[10]=0,S[11]=0,this.device.queue.writeBuffer(this.uniformBuffer,0,S),this.device.queue.writeBuffer(this.panelsBuffer,0,f.subarray(0,i*Bt)),this.device.queue.writeBuffer(this.workVecsBuffer,0,this.prevGamma.subarray(0,i));const R=this.device.createCommandEncoder({label:"AeroVLM 3D Sail Solve"}),C=R.beginComputePass();C.setBindGroup(0,this.bg0);const L=Math.ceil(i/64),q=Math.ceil(i/8);C.setPipeline(this.pShadowRhs),C.dispatchWorkgroups(L),C.setPipeline(this.pAssemble),C.dispatchWorkgroups(q,q),C.setPipeline(this.pBicgInit),C.dispatchWorkgroups(L),C.setPipeline(this.pBicgInitScalars),C.dispatchWorkgroups(1);const _=Math.min(20,Math.max(10,s.solverIterations));for(let ee=0;ee<_;ee++)C.setPipeline(this.pBicgUpdateP),C.dispatchWorkgroups(L),C.setPipeline(this.pBicgMatvecV),C.dispatchWorkgroups(L),C.setPipeline(this.pBicgReduceAlpha),C.dispatchWorkgroups(1),C.setPipeline(this.pBicgUpdateS),C.dispatchWorkgroups(L),C.setPipeline(this.pBicgMatvecT),C.dispatchWorkgroups(L),C.setPipeline(this.pBicgReduceOmega),C.dispatchWorkgroups(1),C.setPipeline(this.pBicgStepXR),C.dispatchWorkgroups(L),C.setPipeline(this.pBicgReduceRho),C.dispatchWorkgroups(1);C.setPipeline(this.pComputeForces),C.dispatchWorkgroups(L),C.end();const H=L*8*4,fe=i*4;R.copyBufferToBuffer(this.wgOutBuffer,0,this.wgReadbackBuffer,0,H),R.copyBufferToBuffer(this.workVecsBuffer,0,this.gammaReadbackBuffer,0,fe),this.device.queue.submit([R.finish()]),await Promise.all([this.wgReadbackBuffer.mapAsync(GPUMapMode.READ,0,H),this.gammaReadbackBuffer.mapAsync(GPUMapMode.READ,0,fe)]);const se=new Float32Array(this.wgReadbackBuffer.getMappedRange(0,H)),N=new Float32Array(this.gammaReadbackBuffer.getMappedRange(0,fe));let K=0,xe=0,D=0,X=0,te=0,F=0,I=0,V=0;for(let ee=0;ee<L;ee++){const le=ee*8;K+=se[le+0],xe+=se[le+1],D+=se[le+2],X+=se[le+3],te+=se[le+4],F+=se[le+5],I+=se[le+6],V+=se[le+7]}const oe=new Float32Array(i);let ce=Number.isFinite(K)&&Number.isFinite(xe)&&Number.isFinite(D)&&Number.isFinite(te)&&Number.isFinite(F)&&Number.isFinite(I);for(let ee=0;ee<i;ee++){const le=N[ee];Number.isFinite(le)&&Math.abs(le)<1e5?oe[ee]=le:(ce=!1,oe[ee]=0)}ce?this.prevGamma.set(oe,0):(this.prevGamma.fill(0),K=0,xe=0,D=0,te=0,F=0,I=0),this.wgReadbackBuffer.unmap(),this.gammaReadbackBuffer.unmap();let Z=c(0,0,0),ue=c(0,0,0);if(s.enableRigWindage&&e.rigWindageArea>0){const ee=ae(u,Be(t.quat,c(0,0,e.rigWindageZ))),le=st(ee.z,n),de=re(ee,t.posCG),he=re(le,ae(t.velCG,ze(t.omega,de))),ge=Me(he);Z=me(he,.5*it*1.15*ge*e.rigWindageArea),ue=ze(de,Z)}return{forceWorld:c(K+Z.x,xe+Z.y,D+Z.z),torqueWorld:c(te+ue.x,F+ue.y,I+ue.z),sailForceWorld:c(K,xe,D),rigWindageForceWorld:Z,panelCp:new Float32Array(0),gammas:oe,apparentWindSpeed:m,apparentWindAngleRad:h,attachedFraction:V>1e-5?X/V:1,panelCount:i}},o=this.solveQueue.then(l,l);return this.solveQueue=o.catch(()=>{}),o}}function zn(a=0){const e=(t,r,n,s)=>{const l=t*Math.PI/180;return{dirX:Math.cos(l),dirY:Math.sin(l),amplitude:r,wavelength:n,phase:s}};return{waveScale:a,waves:[e(65,.55,42,0),e(105,.3,24,1.3),e(30,.18,15,2.7),e(145,.1,9.5,4.1)]}}function et(a,e,t,r){if(r.waveScale<=1e-6)return 0;let n=0;for(let s=0;s<r.waves.length;s++){const l=r.waves[s],o=l.amplitude*r.waveScale;if(o<=1e-6)continue;const i=2*Math.PI/l.wavelength,u=Math.sqrt(Ue*i),d=i*(l.dirX*a+l.dirY*e)-u*t+l.phase;n+=o*Math.cos(d)}return n}function kn(a,e,t,r){if(r.waveScale<=1e-6)return c(0,0,0);let n=0,s=0,l=0;for(let o=0;o<r.waves.length;o++){const i=r.waves[o],u=i.amplitude*r.waveScale;if(u<=1e-6)continue;const d=2*Math.PI/i.wavelength,p=Math.sqrt(Ue*d),x=d*(i.dirX*a+i.dirY*e)-p*t+i.phase,g=Math.cos(x),m=Math.sin(x),h=u*p;n+=h*i.dirX*g,s+=h*i.dirY*g,l+=h*m}return c(n,s,l)}function qt(a,e=new Float32Array(32)){e.fill(0);const t=Math.min(4,a.waves.length);for(let r=0;r<t;r++){const n=a.waves[r],s=n.amplitude*a.waveScale,l=2*Math.PI/n.wavelength,o=Math.sqrt(Ue*l);e[r*8+0]=n.dirX,e[r*8+1]=n.dirY,e[r*8+2]=s,e[r*8+3]=l,e[r*8+4]=o,e[r*8+5]=n.phase,e[r*8+6]=0,e[r*8+7]=0}return e}const Kn=119e-8;function $n(a,e,t=.15){const r=Math.max(2e5,Math.abs(a)*Math.max(1,e)/Kn),n=Math.log10(r),s=Math.max(1,n-2);return .075/(s*s)*(1+t)}function Ht(a=!0,e=!1){return{enabled:a,cnPush:.75,cnPull:.35,cLinNormal:240,cfTangent:.0035,cLinTangent:16,wakeEnabled:e,longitudinalFormScale:e?.08:1}}function ft(a,e,t,r,n,s=Ht(!0,!1),l=!1,o){const i=Xe(e,t),u=$e,d=u*Ue,{positions:p,indices:x,triangleCount:g}=a,m=Be(e.quat,c(1,0,0)),h=l?new Float32Array(g*4):void 0;let w=0,y=0,M=0,v=0,B=0,f=0,z=0,S=0,R=0,C=0,L=0,q=0,_=0,H=0,fe=0,se=0,N=0;const K=(D,X,te,F,I,V,oe,ce,Z)=>{const ue=re(X,D),ee=re(te,D),le=ze(ue,ee),de=Me(le);if(de<1e-10)return{area:0,meanP:0,dragMag:0};const he=.5*de,ge=1/de,A=le.x*ge,ie=le.y*ge,ve=le.z*ge,k=F+I+V,Y=k/3,P=d*Y,Q=-P*he,E=Q*A,W=Q*ie,T=Q*ve;let O,G,J;if(k>1e-9){const pe=2*F+I+V,Ce=F+2*I+V,Te=F+I+2*V,Se=1/(4*k);O=(pe*D.x+Ce*X.x+Te*te.x)*Se,G=(pe*D.y+Ce*X.y+Te*te.y)*Se,J=(pe*D.z+Ce*X.z+Te*te.z)*Se}else O=(D.x+X.x+te.x)/3,G=(D.y+X.y+te.y)/3,J=(D.z+X.z+te.z)/3;const $=O-e.posCG.x,j=G-e.posCG.y,ne=J-e.posCG.z;w+=E,y+=W,M+=T,v+=j*T-ne*W,B+=ne*E-$*T,f+=$*W-j*E,L+=T,_+=he;const U=-he*Y*ve;q+=U,H+=O*U,fe+=G*U;const be=(F*F+I*I+V*V+F*I+I*V+V*F)/6,we=(oe+ce+Z)/3;se+=he*ve*(-we*Y+.5*be);let ke=0;if(s.enabled){const pe=(D.x+X.x+te.x)/3,Ce=(D.y+X.y+te.y)/3,Te=(D.z+X.z+te.z)/3,Se=pe-e.posCG.x,_e=Ce-e.posCG.y,Pe=Te-e.posCG.z,Ae=kn(pe,Ce,n,r),Re=e.velCG.x+(e.omega.y*Pe-e.omega.z*_e)-Ae.x,Ie=e.velCG.y+(e.omega.z*Se-e.omega.x*Pe)-Ae.y,Ee=e.velCG.z+(e.omega.x*_e-e.omega.y*Se)-Ae.z,De=Re*A+Ie*ie+Ee*ve,Ne=A*m.x+ie*m.y+ve*m.z,He=1-(1-s.longitudinalFormScale)*(Ne*Ne),Fe=(De>=0?s.cnPush:s.cnPull)*He,tt=s.cLinNormal*He,Qe=-(.5*u*Fe*Math.abs(De)*De+tt*De)*he,mt=Re-De*A,St=Ie-De*ie,Ye=Ee-De*ve,ot=Math.hypot(mt,St,Ye),Je=-(.5*u*s.cfTangent*ot+s.cLinTangent)*he,Ve=Qe*A+Je*mt,Oe=Qe*ie+Je*St,nt=Qe*ve+Je*Ye;ke=Math.hypot(Ve,Oe,nt),C+=-(Ve*m.x+Oe*m.y+nt*m.z),w+=Ve,y+=Oe,M+=nt,v+=_e*nt-Pe*Oe,B+=Pe*Ve-Se*nt,f+=Se*Oe-_e*Ve}return{area:he,meanP:P,dragMag:ke}};for(let D=0;D<g;D++){const X=x[D*3],te=x[D*3+1],F=x[D*3+2],I=ae(i,Be(e.quat,c(p[X*3],p[X*3+1],p[X*3+2]))),V=ae(i,Be(e.quat,c(p[te*3],p[te*3+1],p[te*3+2]))),oe=ae(i,Be(e.quat,c(p[F*3],p[F*3+1],p[F*3+2]))),ce=et(I.x,I.y,n,r),Z=et(V.x,V.y,n,r),ue=et(oe.x,oe.y,n,r),ee=ce-I.z,le=Z-V.z,de=ue-oe.z,he=ee>0?1:0,ge=le>0?1:0,A=de>0?1:0,ie=he+ge+A;if(ie===0)continue;N++;const ve=ze(re(V,I),re(oe,I)),k=Me(ve),Y=.5*k;let P=0,Q=0,E=0;if(ie===3){const W=K(I,V,oe,ee,le,de,ce,Z,ue);P=W.area,Q=W.meanP*W.area,E=W.dragMag}else if(ie===1){let W=I,T=V,O=oe,G=ee,J=le,$=de,j=ce,ne=Z,U=ue;ge===1?(W=V,T=oe,O=I,G=le,J=de,$=ee,j=Z,ne=ue,U=ce):A===1&&(W=oe,T=I,O=V,G=de,J=ee,$=le,j=ue,ne=ce,U=Z);const be=G/(G-J),we=G/(G-$),ke=Ge(W,T,be),pe=Ge(W,O,we),Ce=j+(ne-j)*be,Te=j+(U-j)*we,Se=K(W,ke,pe,G,0,0,j,Ce,Te);P=Se.area,Q=Se.meanP*Se.area,E=Se.dragMag}else{let W=I,T=V,O=oe,G=ee,J=le,$=de,j=ce,ne=Z,U=ue;ge===0?(W=V,T=oe,O=I,G=le,J=de,$=ee,j=Z,ne=ue,U=ce):A===0&&(W=oe,T=I,O=V,G=de,J=ee,$=le,j=ue,ne=ce,U=Z);const be=G/(G-J),we=G/(G-$),ke=Ge(W,T,be),pe=Ge(W,O,we),Ce=j+(ne-j)*be,Te=j+(U-j)*we,Se=K(ke,T,O,0,J,$,Ce,ne,U),_e=K(ke,O,pe,0,$,0,Ce,U,Te);P=Se.area+_e.area,Q=Se.meanP*Se.area+_e.meanP*_e.area,E=Se.dragMag+_e.dragMag}if(s.wakeEnabled&&o&&k>1e-10){const W=ve.x/k,T=ve.y/k,O=ve.z/k,G=(I.x+V.x+oe.x)/3,J=(I.y+V.y+oe.y)/3,$=(I.z+V.z+oe.z)/3,j=(ce+Z+ue)/3,ne=Math.max(0,j-$),U=o.sampleWakeAtDepth(G,J,ne),be=-d*U*P,we=be*W,ke=be*T,pe=be*O,Ce=G-e.posCG.x,Te=J-e.posCG.y,Se=$-e.posCG.z;z+=we,S+=ke,R+=pe,w+=we,y+=ke,M+=pe,v+=Te*pe-Se*ke,B+=Se*we-Ce*pe,f+=Ce*ke-Te*we}h&&(h[D*4+0]=Y>1e-10?Math.min(1,P/Y):0,h[D*4+1]=P>1e-10?Q/P:0,h[D*4+2]=P,h[D*4+3]=E)}const xe=q>1e-6?c(H/q,fe/q,se/q):{...e.posCG};return{forceWorld:c(w,y,M),torqueWorld:c(v,B,f),buoyancyForceZ:L,waveForceWorld:c(z,S,R),viscousDragN:C,submergedVolume:q,wettedArea:_,centerOfBuoyancyWorld:xe,submergedTriCount:N,triMetrics:h}}const Xn=`// Exact clipped-triangle 3D hydrostatics + ITTC-57 viscous friction + zero-copy
// 3-depth-band Kelvin-wake pressure feedback compute shader.

const WAKE_N: u32 = 128u;
const WAKE_MASK: u32 = 127u;

struct WaveUniform {
  params0: vec4<f32>, // (dirX, dirY, ampScaled, k)
  params1: vec4<f32>, // (omega, phase, 0, 0)
};

struct HydroUniforms {
  hullOrigin: vec4<f32>,    // xyz = hull origin world (m), w = time (s)
  bodyQuat: vec4<f32>,      // (x, y, z, w)
  posCG: vec4<f32>,         // xyz = CG world (m), w = rho (kg/m^3)
  velCG: vec4<f32>,         // xyz = CG vel world (m/s), w = gravity (m/s^2)
  omega: vec4<f32>,         // xyz = omega world (rad/s), w = triangleCount (as f32)
  damp0: vec4<f32>,         // (enableDamp, cnPush, cnPull, cLinNormal)
  damp1: vec4<f32>,         // (cfTangent, cLinTangent, wakeEnabled, longitudinalFormScale)
  wakeParams: vec4<f32>,    // (d0, d1, d2, wakeDx)
  waves: array<WaveUniform, 4>,
};

// 16 f32 scalars per workgroup partial sum (aligned to 64 bytes = 4 vec4)
struct WorkgroupSum {
  force_vol: vec4<f32>,       // xyz = total force (N), w = submerged volume (m^3)
  torque_area: vec4<f32>,     // xyz = total torque (N*m), w = wetted area (m^2)
  buoyM_bfz: vec4<f32>,       // xyz = buoyancy centroid moment (m^4), w = buoyancy Fz (N)
  waveF_viscDrag: vec4<f32>,  // xyz = pure Kelvin-wake force (N), w = forward viscous/form drag (N)
};

@group(0) @binding(0) var<uniform> u: HydroUniforms;
@group(0) @binding(1) var<storage, read> vertices: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> triangles: array<vec4<u32>>;
@group(0) @binding(3) var<storage, read_write> wgSums: array<WorkgroupSum>;
@group(0) @binding(4) var<storage, read_write> triMetrics: array<vec4<f32>>;
// Zero-copy read from KelvinWakeGPU: vec4(etaBand0, etaBand1, etaBand2, etaSurface)
@group(0) @binding(5) var<storage, read> wakeEtaBands: array<vec4<f32>>;

var<workgroup> sharedForceVol: array<vec4<f32>, 64>;
var<workgroup> sharedTorqueArea: array<vec4<f32>, 64>;
var<workgroup> sharedBuoyBfz: array<vec4<f32>, 64>;
var<workgroup> sharedWaveVisc: array<vec4<f32>, 64>;

fn quatRotate(q: vec4<f32>, v: vec3<f32>) -> vec3<f32> {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

fn evalWaterHeight(x: f32, y: f32, time: f32) -> f32 {
  var eta: f32 = 0.0;
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = u.waves[i].params0;
    let p1 = u.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let theta = p0.w * (p0.x * x + p0.y * y) - p1.x * time + p1.y;
      eta = eta + amp * cos(theta);
    }
  }
  return eta;
}

fn evalWaterVelocity(x: f32, y: f32, time: f32) -> vec3<f32> {
  var vel = vec3<f32>(0.0, 0.0, 0.0);
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = u.waves[i].params0;
    let p1 = u.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let omega = p1.x;
      let theta = p0.w * (p0.x * x + p0.y * y) - omega * time + p1.y;
      let c = cos(theta);
      let s = sin(theta);
      let aw = amp * omega;
      vel.x = vel.x + aw * p0.x * c;
      vel.y = vel.y + aw * p0.y * c;
      vel.z = vel.z + aw * s;
    }
  }
  return vel;
}

fn computeDepthWeights(depth: f32) -> vec3<f32> {
  let d0 = u.wakeParams.x;
  let d1 = u.wakeParams.y;
  let d2 = u.wakeParams.z;
  if (depth <= d0) {
    return vec3<f32>(1.0, 0.0, 0.0);
  } else if (depth < d1) {
    let t = (depth - d0) / max(1e-5, d1 - d0);
    return vec3<f32>(1.0 - t, t, 0.0);
  } else if (depth < d2) {
    let t = (depth - d1) / max(1e-5, d2 - d1);
    return vec3<f32>(0.0, 1.0 - t, t);
  }
  let tail = exp(-(depth - d2) / max(0.5, d2));
  return vec3<f32>(0.0, 0.0, tail);
}

fn sampleWakeAtDepth(wx: f32, wy: f32, depth: f32) -> f32 {
  let invDx = 1.0 / max(1e-4, u.wakeParams.w);
  let nF = f32(WAKE_N);
  var gx = (wx * invDx) % nF;
  var gy = (wy * invDx) % nF;
  if (gx < 0.0) { gx = gx + nF; }
  if (gy < 0.0) { gy = gy + nF; }

  let fxFloor = floor(gx);
  let fyFloor = floor(gy);
  let ix0 = u32(fxFloor) & WAKE_MASK;
  let iy0 = u32(fyFloor) & WAKE_MASK;
  let ix1 = (ix0 + 1u) & WAKE_MASK;
  let iy1 = (iy0 + 1u) & WAKE_MASK;
  let fx = gx - fxFloor;
  let fy = gy - fyFloor;

  let v00 = wakeEtaBands[iy0 * WAKE_N + ix0].xyz;
  let v10 = wakeEtaBands[iy0 * WAKE_N + ix1].xyz;
  let v01 = wakeEtaBands[iy1 * WAKE_N + ix0].xyz;
  let v11 = wakeEtaBands[iy1 * WAKE_N + ix1].xyz;
  let bands = mix(mix(v00, v10, fx), mix(v01, v11, fx), fy);

  let bw = computeDepthWeights(depth);
  return dot(bands, bw);
}

struct SubTriAccum {
  force: vec3<f32>,
  torque: vec3<f32>,
  buoyM: vec3<f32>,
  vol: f32,
  area: f32,
  buoyFz: f32,
  pressureArea: f32,
  dragMag: f32,
  viscDrag: f32,
};

fn evalSubTri(
  a: vec3<f32>, b: vec3<f32>, c: vec3<f32>,
  ha: f32, hb: f32, hc: f32,
  ea: f32, eb: f32, ec: f32,
  fwdWorld: vec3<f32>,
) -> SubTriAccum {
  var res: SubTriAccum;
  let crossVec = cross(b - a, c - a);
  let area2 = length(crossVec);
  if (area2 < 1e-10) {
    return res;
  }

  let area = 0.5 * area2;
  let n = crossVec / area2;
  let rho = u.posCG.w;
  let rhoG = rho * u.velCG.w;

  let hSum = ha + hb + hc;
  let hMean = hSum / 3.0;
  let meanP = rhoG * hMean;

  let fh = (-meanP * area) * n;

  var cp: vec3<f32>;
  if (hSum > 1e-9) {
    let wa = 2.0 * ha + hb + hc;
    let wb = ha + 2.0 * hb + hc;
    let wc = ha + hb + 2.0 * hc;
    cp = (wa * a + wb * b + wc * c) / (4.0 * hSum);
  } else {
    cp = (a + b + c) / 3.0;
  }

  let rHydro = cp - u.posCG.xyz;
  let th = cross(rHydro, fh);

  let dV = -area * hMean * n.z;
  let h2Mean = (ha * ha + hb * hb + hc * hc + ha * hb + hb * hc + hc * ha) / 6.0;
  let etaMean = (ea + eb + ec) / 3.0;
  let dMz = area * n.z * (-etaMean * hMean + 0.5 * h2Mean);

  res.force = fh;
  res.torque = th;
  res.vol = dV;
  res.area = area;
  res.buoyFz = fh.z;
  res.buoyM = vec3<f32>(cp.x * dV, cp.y * dV, dMz);
  res.pressureArea = meanP * area;
  res.dragMag = 0.0;
  res.viscDrag = 0.0;

  if (u.damp0.x > 0.5) {
    let cen = (a + b + c) / 3.0;
    let rDamp = cen - u.posCG.xyz;
    let vWater = evalWaterVelocity(cen.x, cen.y, u.hullOrigin.w);
    let vRel = u.velCG.xyz + cross(u.omega.xyz, rDamp) - vWater;

    let vn = dot(vRel, n);
    let nDotFwd = dot(n, fwdWorld);
    let formWeight = 1.0 - (1.0 - u.damp1.w) * (nDotFwd * nDotFwd);

    let cn = select(u.damp0.z, u.damp0.y, vn >= 0.0) * formWeight;
    let linN = u.damp0.w * formWeight;
    let fnMag = -(0.5 * rho * cn * abs(vn) * vn + linN * vn) * area;

    let vt = vRel - vn * n;
    let vtSpeed = length(vt);
    let ftCoeff = -(0.5 * rho * u.damp1.x * vtSpeed + u.damp1.y) * area;

    let fd = fnMag * n + ftCoeff * vt;
    res.force = res.force + fd;
    res.torque = res.torque + cross(rDamp, fd);
    res.dragMag = length(fd);
    res.viscDrag = -dot(fd, fwdWorld);
  }

  return res;
}

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
) {
  let triIdx = gid.x;
  let triCount = u32(u.omega.w + 0.5);
  let fwdWorld = quatRotate(u.bodyQuat, vec3<f32>(1.0, 0.0, 0.0));

  var accForce = vec3<f32>(0.0);
  var accTorque = vec3<f32>(0.0);
  var accBuoyM = vec3<f32>(0.0);
  var accWaveF = vec3<f32>(0.0);
  var accVol: f32 = 0.0;
  var accArea: f32 = 0.0;
  var accBuoyFz: f32 = 0.0;
  var accViscDrag: f32 = 0.0;

  if (triIdx < triCount) {
    let idx = triangles[triIdx];
    let hullOrigin = u.hullOrigin.xyz;
    let time = u.hullOrigin.w;

    let w0 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.x].xyz);
    let w1 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.y].xyz);
    let w2 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.z].xyz);

    let e0 = evalWaterHeight(w0.x, w0.y, time);
    let e1 = evalWaterHeight(w1.x, w1.y, time);
    let e2 = evalWaterHeight(w2.x, w2.y, time);

    let h0 = e0 - w0.z;
    let h1 = e1 - w1.z;
    let h2 = e2 - w2.z;

    let s0 = select(0u, 1u, h0 > 0.0);
    let s1 = select(0u, 1u, h1 > 0.0);
    let s2 = select(0u, 1u, h2 > 0.0);
    let subCount = s0 + s1 + s2;

    var metric = vec4<f32>(0.0, 0.0, 0.0, 0.0);

    if (subCount > 0u) {
      let fullCross = cross(w1 - w0, w2 - w0);
      let fullArea2 = length(fullCross);
      let fullArea = 0.5 * fullArea2;
      var triP: f32 = 0.0;
      var triDrag: f32 = 0.0;

      if (subCount == 3u) {
        let r = evalSubTri(w0, w1, w2, h0, h1, h2, e0, e1, e2, fwdWorld);
        accForce = r.force;
        accTorque = r.torque;
        accBuoyM = r.buoyM;
        accVol = r.vol;
        accArea = r.area;
        accBuoyFz = r.buoyFz;
        accViscDrag = r.viscDrag;
        triP = r.pressureArea;
        triDrag = r.dragMag;
      } else if (subCount == 1u) {
        var a = w0; var b = w1; var c = w2;
        var ha = h0; var hb = h1; var hc = h2;
        var ea = e0; var eb = e1; var ec = e2;
        if (s1 == 1u) {
          a = w1; b = w2; c = w0;
          ha = h1; hb = h2; hc = h0;
          ea = e1; eb = e2; ec = e0;
        } else if (s2 == 1u) {
          a = w2; b = w0; c = w1;
          ha = h2; hb = h0; hc = h1;
          ea = e2; eb = e0; ec = e1;
        }
        let tab = ha / (ha - hb);
        let tac = ha / (ha - hc);
        let pab = mix(a, b, tab);
        let pac = mix(a, c, tac);
        let eab = mix(ea, eb, tab);
        let eac = mix(ea, ec, tac);
        let r = evalSubTri(a, pab, pac, ha, 0.0, 0.0, ea, eab, eac, fwdWorld);
        accForce = r.force;
        accTorque = r.torque;
        accBuoyM = r.buoyM;
        accVol = r.vol;
        accArea = r.area;
        accBuoyFz = r.buoyFz;
        accViscDrag = r.viscDrag;
        triP = r.pressureArea;
        triDrag = r.dragMag;
      } else {
        var a = w0; var b = w1; var c = w2;
        var ha = h0; var hb = h1; var hc = h2;
        var ea = e0; var eb = e1; var ec = e2;
        if (s1 == 0u) {
          a = w1; b = w2; c = w0;
          ha = h1; hb = h2; hc = h0;
          ea = e1; eb = e2; ec = e0;
        } else if (s2 == 0u) {
          a = w2; b = w0; c = w1;
          ha = h2; hb = h0; hc = h1;
          ea = e2; eb = e0; ec = e1;
        }
        let tab = ha / (ha - hb);
        let tac = ha / (ha - hc);
        let pab = mix(a, b, tab);
        let pac = mix(a, c, tac);
        let eab = mix(ea, eb, tab);
        let eac = mix(ea, ec, tac);
        let r1 = evalSubTri(pab, b, c, 0.0, hb, hc, eab, eb, ec, fwdWorld);
        let r2 = evalSubTri(pab, c, pac, 0.0, hc, 0.0, eab, ec, eac, fwdWorld);
        accForce = r1.force + r2.force;
        accTorque = r1.torque + r2.torque;
        accBuoyM = r1.buoyM + r2.buoyM;
        accVol = r1.vol + r2.vol;
        accArea = r1.area + r2.area;
        accBuoyFz = r1.buoyFz + r2.buoyFz;
        accViscDrag = r1.viscDrag + r2.viscDrag;
        triP = r1.pressureArea + r2.pressureArea;
        triDrag = r1.dragMag + r2.dragMag;
      }

      // Zero-copy 3-band Kelvin-wake dynamic pressure feedback
      if (u.damp1.z > 0.5 && fullArea2 > 1e-10) {
        let n = fullCross / fullArea2;
        let cen = (w0 + w1 + w2) / 3.0;
        let etaC = (e0 + e1 + e2) / 3.0;
        let depth = max(0.0, etaC - cen.z);
        let etaAtt = sampleWakeAtDepth(cen.x, cen.y, depth);
        let rhoG = u.posCG.w * u.velCG.w;
        let fw = (-rhoG * etaAtt * accArea) * n;
        accWaveF = fw;
        accForce = accForce + fw;
        accTorque = accTorque + cross(cen - u.posCG.xyz, fw);
        // Include wake pressure perturbation in visual pressure heatmap!
        triP = triP + (rhoG * etaAtt) * accArea;
      }

      let subFrac = select(0.0, min(1.0, accArea / fullArea), fullArea > 1e-10);
      let meanP = select(0.0, triP / accArea, accArea > 1e-10);
      metric = vec4<f32>(subFrac, meanP, accArea, triDrag);
    }

    triMetrics[triIdx] = metric;
  }

  let l = lid.x;
  sharedForceVol[l] = vec4<f32>(accForce, accVol);
  sharedTorqueArea[l] = vec4<f32>(accTorque, accArea);
  sharedBuoyBfz[l] = vec4<f32>(accBuoyM, accBuoyFz);
  sharedWaveVisc[l] = vec4<f32>(accWaveF, accViscDrag);
  workgroupBarrier();

  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      sharedForceVol[l] = sharedForceVol[l] + sharedForceVol[l + stride];
      sharedTorqueArea[l] = sharedTorqueArea[l] + sharedTorqueArea[l + stride];
      sharedBuoyBfz[l] = sharedBuoyBfz[l] + sharedBuoyBfz[l + stride];
      sharedWaveVisc[l] = sharedWaveVisc[l] + sharedWaveVisc[l + stride];
    }
    workgroupBarrier();
  }

  if (l == 0u) {
    wgSums[wid.x].force_vol = sharedForceVol[0];
    wgSums[wid.x].torque_area = sharedTorqueArea[0];
    wgSums[wid.x].buoyM_bfz = sharedBuoyBfz[0];
    wgSums[wid.x].waveF_viscDrag = sharedWaveVisc[0];
  }
}
`,Yn=64,ln=64,Gt=16;class Zn{constructor(e,t){b(this,"device");b(this,"pipeline");b(this,"bindGroupLayout");b(this,"uniformBuffer");b(this,"uniformData",new Float32Array(ln));b(this,"waveScratch",new Float32Array(32));b(this,"vertexBuffer");b(this,"triIndexBuffer");b(this,"wgSumsBuffer");b(this,"readbackBuffer");b(this,"triMetricsBuffer");b(this,"wakeEtaBandsBuffer");b(this,"bindGroup");b(this,"triangleCount",0);b(this,"numWorkgroups",0);b(this,"computeQueue",Promise.resolve());this.device=e,this.wakeEtaBandsBuffer=t;const r=e.createShaderModule({label:"Hydrostatics Compute Shader",code:Xn});this.bindGroupLayout=e.createBindGroupLayout({label:"Hydrostatics BindGroupLayout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}}]}),this.pipeline=e.createComputePipeline({label:"Hydrostatics Compute Pipeline",layout:e.createPipelineLayout({bindGroupLayouts:[this.bindGroupLayout]}),compute:{module:r,entryPoint:"main"}}),this.uniformBuffer=e.createBuffer({label:"Hydrostatics Uniforms",size:ln*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})}updateVertexPositions(e){if(!this.vertexBuffer)return;const t=e.positions.length/3,r=new Float32Array(t*4);for(let n=0;n<t;n++)r[n*4+0]=e.positions[n*3+0],r[n*4+1]=e.positions[n*3+1],r[n*4+2]=e.positions[n*3+2];this.device.queue.writeBuffer(this.vertexBuffer,0,r)}uploadMesh(e){const t=[this.vertexBuffer,this.triIndexBuffer,this.wgSumsBuffer,this.readbackBuffer,this.triMetricsBuffer].filter(o=>!!o);t.length>0&&this.computeQueue.finally(()=>{for(const o of t)o.destroy()});const r=e.positions.length/3;this.triangleCount=e.triangleCount,this.numWorkgroups=Math.max(1,Math.ceil(this.triangleCount/Yn));const n=new Float32Array(r*4);for(let o=0;o<r;o++)n[o*4+0]=e.positions[o*3+0],n[o*4+1]=e.positions[o*3+1],n[o*4+2]=e.positions[o*3+2];const s=new Uint32Array(this.triangleCount*4);for(let o=0;o<this.triangleCount;o++)s[o*4+0]=e.indices[o*3+0],s[o*4+1]=e.indices[o*3+1],s[o*4+2]=e.indices[o*3+2];this.vertexBuffer=this.device.createBuffer({label:"Hydro Vertices",size:n.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.vertexBuffer,0,n),this.triIndexBuffer=this.device.createBuffer({label:"Hydro Triangles",size:s.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.triIndexBuffer,0,s);const l=this.numWorkgroups*Gt*4;this.wgSumsBuffer=this.device.createBuffer({label:"Hydro Workgroup Sums",size:l,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),this.readbackBuffer=this.device.createBuffer({label:"Hydro Readback",size:l,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),this.triMetricsBuffer=this.device.createBuffer({label:"Hydro Per-Triangle Metrics",size:Math.max(16,this.triangleCount*4*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.bindGroup=this.device.createBindGroup({label:"Hydrostatics BindGroup",layout:this.bindGroupLayout,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertexBuffer}},{binding:2,resource:{buffer:this.triIndexBuffer}},{binding:3,resource:{buffer:this.wgSumsBuffer}},{binding:4,resource:{buffer:this.triMetricsBuffer}},{binding:5,resource:{buffer:this.wakeEtaBandsBuffer}}]})}writeUniforms(e,t,r,n,s,l){const o=Xe(e,t),i=this.uniformData;i[0]=o.x,i[1]=o.y,i[2]=o.z,i[3]=n,i[4]=e.quat.x,i[5]=e.quat.y,i[6]=e.quat.z,i[7]=e.quat.w,i[8]=e.posCG.x,i[9]=e.posCG.y,i[10]=e.posCG.z,i[11]=$e,i[12]=e.velCG.x,i[13]=e.velCG.y,i[14]=e.velCG.z,i[15]=Ue,i[16]=e.omega.x,i[17]=e.omega.y,i[18]=e.omega.z,i[19]=this.triangleCount,i[20]=s.enabled?1:0,i[21]=s.cnPush,i[22]=s.cnPull,i[23]=s.cLinNormal,i[24]=s.cfTangent,i[25]=s.cLinTangent,i[26]=s.wakeEnabled?1:0,i[27]=s.longitudinalFormScale,i[28]=l.depthBands[0],i[29]=l.depthBands[1],i[30]=l.depthBands[2],i[31]=l.domainSize/l.gridSize,qt(r,this.waveScratch),i.set(this.waveScratch,32),this.device.queue.writeBuffer(this.uniformBuffer,0,i)}dispatchMetricsOnly(e,t,r,n,s,l){this.writeUniforms(e,t,r,n,s,l);const o=this.device.createCommandEncoder({label:"Hydro Metrics Dispatch"}),i=o.beginComputePass();i.setPipeline(this.pipeline),i.setBindGroup(0,this.bindGroup),i.dispatchWorkgroups(this.numWorkgroups),i.end(),this.device.queue.submit([o.finish()])}compute(e,t,r,n,s,l){const o=async()=>{const u=this.numWorkgroups,d=this.wgSumsBuffer,p=this.readbackBuffer,x=this.bindGroup;this.writeUniforms(e,t,r,n,s,l);const g=u*Gt*4,m=this.device.createCommandEncoder({label:"Hydro Compute + Readback"}),h=m.beginComputePass();h.setPipeline(this.pipeline),h.setBindGroup(0,x),h.dispatchWorkgroups(u),h.end(),m.copyBufferToBuffer(d,0,p,0,g),this.device.queue.submit([m.finish()]),await p.mapAsync(GPUMapMode.READ);const w=new Float32Array(p.getMappedRange());let y=0,M=0,v=0,B=0,f=0,z=0,S=0,R=0,C=0,L=0,q=0,_=0,H=0,fe=0,se=0,N=0;for(let xe=0;xe<u;xe++){const D=xe*Gt;y+=w[D+0],M+=w[D+1],v+=w[D+2],S+=w[D+3],B+=w[D+4],f+=w[D+5],z+=w[D+6],R+=w[D+7],L+=w[D+8],q+=w[D+9],_+=w[D+10],C+=w[D+11],H+=w[D+12],fe+=w[D+13],se+=w[D+14],N+=w[D+15]}p.unmap();const K=S>1e-6?c(L/S,q/S,_/S):{...e.posCG};return{forceWorld:c(y,M,v),torqueWorld:c(B,f,z),buoyancyForceZ:C,waveForceWorld:c(H,fe,se),viscousDragN:N,submergedVolume:S,wettedArea:R,centerOfBuoyancyWorld:K,submergedTriCount:0}},i=this.computeQueue.then(o,o);return this.computeQueue=i.catch(()=>{}),i}}function Qn(a,e){let t=0;for(let r=0;r<e;r++)t=t<<1|a&1,a>>>=1;return t}function cn(a,e,t,r=0,n=1){const s=Math.round(Math.log2(e));for(let o=0;o<e;o++){const i=Qn(o,s);if(i>o){const u=(r+o*n)*2,d=(r+i*n)*2,p=a[u],x=a[u+1];a[u]=a[d],a[u+1]=a[d+1],a[d]=p,a[d+1]=x}}const l=t?1:-1;for(let o=2;o<=e;o<<=1){const i=o>>1,u=l*2*Math.PI/o,d=Math.cos(u),p=Math.sin(u);for(let x=0;x<e;x+=o){let g=1,m=0;for(let h=0;h<i;h++){const w=(r+(x+h)*n)*2,y=(r+(x+h+i)*n)*2,M=a[y],v=a[y+1],B=g*M-m*v,f=g*v+m*M,z=a[w],S=a[w+1];a[w]=z+B,a[w+1]=S+f,a[y]=z-B,a[y+1]=S-f;const R=g*d-m*p;m=g*p+m*d,g=R}}}if(t){const o=1/e;for(let i=0;i<e;i++){const u=(r+i*n)*2;a[u]*=o,a[u+1]*=o}}}function dt(a,e,t){for(let r=0;r<e;r++)cn(a,e,t,r*e,1);for(let r=0;r<e;r++)cn(a,e,t,r,e)}function un(a,e,t=128){const r=Math.max(48,Math.round(a*5.2)),n=r/t,s=Math.max(.08,Math.min(.25*e,.35*n)),l=Math.max(s+.15,.45*e),o=Math.max(l+.25,1.05*e);return{gridSize:t,domainSize:r,depthBands:[s,l,o],viscosity:.015*n,spongeStrength:2.8,spongeStartFrac:.72,kCutoffFrac:.78}}function dn(a,e){const[t,r,n]=e;if(a<=t)return[1,0,0];if(a<r){const l=(a-t)/Math.max(1e-5,r-t);return[1-l,l,0]}else if(a<n){const l=(a-r)/Math.max(1e-5,n-r);return[0,1-l,l]}return[0,0,Math.exp(-(a-n)/Math.max(.5,n))]}class fn{constructor(e){b(this,"config");b(this,"N");b(this,"dx");b(this,"etaHat");b(this,"phiHat");b(this,"sourceBands");b(this,"etaSurface");b(this,"etaBands");b(this,"tmpC0");b(this,"tmpC1");this.config=e,this.N=e.gridSize,this.dx=e.domainSize/this.N;const t=this.N*this.N;this.etaHat=new Float32Array(t*2),this.phiHat=new Float32Array(t*2),this.sourceBands=[new Float32Array(t),new Float32Array(t),new Float32Array(t)],this.etaSurface=new Float32Array(t),this.etaBands=[new Float32Array(t),new Float32Array(t),new Float32Array(t)],this.tmpC0=new Float32Array(t*2),this.tmpC1=new Float32Array(t*2)}reset(){this.etaHat.fill(0),this.phiHat.fill(0),this.etaSurface.fill(0);for(let e=0;e<3;e++)this.sourceBands[e].fill(0),this.etaBands[e].fill(0)}splatFlux(e,t,r,n){const s=this.N,l=1/this.dx,o=n*l*l;let i=t*l%s,u=r*l%s;i<0&&(i+=s),u<0&&(u+=s);const d=Math.floor(i)&s-1,p=Math.floor(u)&s-1,x=d+1&s-1,g=p+1&s-1,m=i-Math.floor(i),h=u-Math.floor(u);e[p*s+d]+=o*(1-m)*(1-h),e[p*s+x]+=o*m*(1-h),e[g*s+d]+=o*(1-m)*h,e[g*s+x]+=o*m*h}sampleGrid(e,t,r){const n=this.N,s=1/this.dx;let l=t*s%n,o=r*s%n;l<0&&(l+=n),o<0&&(o+=n);const i=Math.floor(l)&n-1,u=Math.floor(o)&n-1,d=i+1&n-1,p=u+1&n-1,x=l-Math.floor(l),g=o-Math.floor(o),m=e[u*n+i],h=e[u*n+d],w=e[p*n+i],y=e[p*n+d];return(m*(1-x)+h*x)*(1-g)+(w*(1-x)+y*x)*g}sampleWakeAtDepth(e,t,r){const[n,s,l]=dn(r,this.config.depthBands);let o=0;return n>1e-6&&(o+=n*this.sampleGrid(this.etaBands[0],e,t)),s>1e-6&&(o+=s*this.sampleGrid(this.etaBands[1],e,t)),l>1e-6&&(o+=l*this.sampleGrid(this.etaBands[2],e,t)),o}scatterHullSources(e,t,r,n,s){this.sourceBands[0].fill(0),this.sourceBands[1].fill(0),this.sourceBands[2].fill(0);const l=Xe(t,r),{positions:o,indices:i,triangleCount:u}=e,d=this.config.depthBands;for(let p=0;p<u;p++){const x=i[p*3],g=i[p*3+1],m=i[p*3+2],h=ae(l,Be(t.quat,c(o[x*3],o[x*3+1],o[x*3+2]))),w=ae(l,Be(t.quat,c(o[g*3],o[g*3+1],o[g*3+2]))),y=ae(l,Be(t.quat,c(o[m*3],o[m*3+1],o[m*3+2]))),M=et(h.x,h.y,s,n),v=et(w.x,w.y,s,n),B=et(y.x,y.y,s,n),f=M-h.z,z=v-w.z,S=B-y.z;if(f<=0&&z<=0&&S<=0)continue;const R=f>0&&z>0&&S>0?1:Math.max(0,Math.min(1,(Math.max(0,f)+Math.max(0,z)+Math.max(0,S))/(Math.abs(f)+Math.abs(z)+Math.abs(S)+1e-9))),C=ze(re(w,h),re(y,h)),L=Me(C);if(L<1e-10)continue;const q=.5*L*R,_=C.x/L,H=C.y/L,fe=C.z/L,se=(h.x+w.x+y.x)/3,N=(h.y+w.y+y.y)/3,K=(h.z+w.z+y.z)/3,xe=(M+v+B)/3,D=Math.max(0,xe-K),X=re(c(se,N,K),t.posCG),te=kn(se,N,s,n),F=t.velCG.x+(t.omega.y*X.z-t.omega.z*X.y)-te.x,I=t.velCG.y+(t.omega.z*X.x-t.omega.x*X.z)-te.y,V=t.velCG.z+(t.omega.x*X.y-t.omega.y*X.x)-te.z,ce=(F*_+I*H+V*fe)*q,[Z,ue,ee]=dn(D,d);Z>1e-6&&this.splatFlux(this.sourceBands[0],se,N,ce*Z),ue>1e-6&&this.splatFlux(this.sourceBands[1],se,N,ce*ue),ee>1e-6&&this.splatFlux(this.sourceBands[2],se,N,ce*ee)}}stepSpectral(e,t,r){const n=this.N,s=n*n,l=this.config.domainSize,o=2*Math.PI/l,i=Math.PI/this.dx,u=i*this.config.kCutoffFrac,[d,p,x]=this.config.depthBands;for(let v=0;v<s;v++)this.tmpC0[v*2]=this.sourceBands[0][v],this.tmpC0[v*2+1]=this.sourceBands[1][v],this.tmpC1[v*2]=this.sourceBands[2][v],this.tmpC1[v*2+1]=0;dt(this.tmpC0,n,!1),dt(this.tmpC1,n,!1);const g=n>>1,m=this.config.viscosity;for(let v=0;v<n;v++){const f=(v<=g?v:v-n)*o,z=n-v&n-1;for(let S=0;S<n;S++){const C=(S<=g?S:S-n)*o,L=n-S&n-1,q=v*n+S,_=z*n+L;if(S===0&&v===0){this.etaHat[0]=0,this.etaHat[1]=0,this.phiHat[0]=0,this.phiHat[1]=0;continue}const H=Math.hypot(C,f),fe=Math.sqrt(Ue*H),se=this.tmpC0[q*2],N=this.tmpC0[q*2+1],K=this.tmpC0[_*2],xe=this.tmpC0[_*2+1],D=.5*(se+K),X=.5*(N-xe),te=.5*(N+xe),F=.5*(K-se),I=this.tmpC1[q*2],V=this.tmpC1[q*2+1];let oe=1;if(H>u){const J=Math.min(1,(H-u)/Math.max(1e-5,i-u));oe=.5*(1+Math.cos(Math.PI*J))}const ce=Math.exp(-H*d)*oe,Z=Math.exp(-H*p)*oe,ue=Math.exp(-H*x)*oe,ee=D*ce+te*Z+I*ue,le=X*ce+F*Z+V*ue,de=Math.cos(fe*e),he=Math.sin(fe*e),ge=Math.exp(-2*m*H*H*e),A=this.etaHat[q*2],ie=this.etaHat[q*2+1],ve=this.phiHat[q*2],k=this.phiHat[q*2+1],Y=H/fe,P=Ue/fe,Q=he/fe,E=Ue*(1-de)/(fe*fe),W=(A*de+Y*ve*he+ee*Q)*ge,T=(ie*de+Y*k*he+le*Q)*ge,O=(ve*de-P*A*he-ee*E)*ge,G=(k*de-P*ie*he-le*E)*ge;this.etaHat[q*2]=W,this.etaHat[q*2+1]=T,this.phiHat[q*2]=O,this.phiHat[q*2+1]=G}}for(let v=0;v<s;v++){const B=this.etaHat[v*2],f=this.etaHat[v*2+1],z=this.phiHat[v*2],S=this.phiHat[v*2+1];this.tmpC0[v*2]=B-S,this.tmpC0[v*2+1]=f+z}dt(this.tmpC0,n,!0);const h=l*.5,w=h*this.config.spongeStartFrac,y=1/Math.max(1e-5,h-w),M=this.config.spongeStrength;for(let v=0;v<n;v++){let f=(v*this.dx-r)%l;f>h&&(f-=l),f<-h&&(f+=l);const z=Math.abs(f);for(let S=0;S<n;S++){let C=(S*this.dx-t)%l;C>h&&(C-=l),C<-h&&(C+=l);const L=Math.abs(C),q=Math.max(L,z),_=v*n+S,H=this.tmpC0[_*2],fe=this.tmpC0[_*2+1];let se=Number.isFinite(H)?Math.max(-8,Math.min(8,H)):0,N=Number.isFinite(fe)?Math.max(-40,Math.min(40,fe)):0;if(q>w){const K=Math.min(1,(q-w)*y),xe=M*K*K,D=Math.exp(-xe*e);se*=D,N*=D}this.tmpC0[_*2]=se,this.tmpC0[_*2+1]=N,this.etaSurface[_]=se}}dt(this.tmpC0,n,!1);for(let v=0;v<n;v++){const B=n-v&n-1;for(let f=0;f<n;f++){const z=n-f&n-1,S=v*n+f,R=B*n+z,C=this.tmpC0[S*2],L=this.tmpC0[S*2+1],q=this.tmpC0[R*2],_=this.tmpC0[R*2+1];this.etaHat[S*2]=.5*(C+q),this.etaHat[S*2+1]=.5*(L-_),this.phiHat[S*2]=.5*(L+_),this.phiHat[S*2+1]=.5*(q-C)}}for(let v=0;v<n;v++){const f=(v<=g?v:v-n)*o;for(let z=0;z<n;z++){const R=(z<=g?z:z-n)*o,C=v*n+z,L=Math.hypot(R,f);let q=1;if(L>u){const K=Math.min(1,(L-u)/Math.max(1e-5,i-u));q=.5*(1+Math.cos(Math.PI*K))}const _=Math.exp(-L*d)*q,H=Math.exp(-L*p)*q,fe=Math.exp(-L*x)*q,se=this.etaHat[C*2],N=this.etaHat[C*2+1];this.tmpC0[C*2]=_*se-H*N,this.tmpC0[C*2+1]=_*N+H*se,this.tmpC1[C*2]=fe*se,this.tmpC1[C*2+1]=fe*N}}dt(this.tmpC0,n,!0),dt(this.tmpC1,n,!0);for(let v=0;v<s;v++)this.etaBands[0][v]=this.tmpC0[v*2],this.etaBands[1][v]=this.tmpC0[v*2+1],this.etaBands[2][v]=this.tmpC1[v*2]}gatherWakeForces(e,t,r,n,s){const l=Xe(t,r),{positions:o,indices:i,triangleCount:u}=e;let d=0,p=0,x=0,g=0,m=0,h=0;for(let y=0;y<u;y++){const M=i[y*3],v=i[y*3+1],B=i[y*3+2],f=ae(l,Be(t.quat,c(o[M*3],o[M*3+1],o[M*3+2]))),z=ae(l,Be(t.quat,c(o[v*3],o[v*3+1],o[v*3+2]))),S=ae(l,Be(t.quat,c(o[B*3],o[B*3+1],o[B*3+2]))),R=et(f.x,f.y,s,n),C=et(z.x,z.y,s,n),L=et(S.x,S.y,s,n),q=R-f.z,_=C-z.z,H=L-S.z;if(q<=0&&_<=0&&H<=0)continue;const fe=q>0&&_>0&&H>0?1:Math.max(0,Math.min(1,(Math.max(0,q)+Math.max(0,_)+Math.max(0,H))/(Math.abs(q)+Math.abs(_)+Math.abs(H)+1e-9))),se=ze(re(z,f),re(S,f)),N=Me(se);if(N<1e-10)continue;const K=.5*N*fe,xe=se.x/N,D=se.y/N,X=se.z/N,te=(f.x+z.x+S.x)/3,F=(f.y+z.y+S.y)/3,I=(f.z+z.z+S.z)/3,V=(R+C+L)/3,oe=Math.max(0,V-I),Z=-10051.81625*this.sampleWakeAtDepth(te,F,oe)*K,ue=Z*xe,ee=Z*D,le=Z*X,de=te-t.posCG.x,he=F-t.posCG.y,ge=I-t.posCG.z;d+=ue,p+=ee,x+=le,g+=he*le-ge*ee,m+=ge*ue-de*le,h+=de*ee-he*ue}let w=0;for(let y=0;y<this.etaSurface.length;y++){const M=Math.abs(this.etaSurface[y]);M>w&&(w=M)}return{waveForceWorld:c(d,p,x),waveTorqueWorld:c(g,m,h),maxWakeHeight:w}}}const Jn=`// GPU 2D Spectral Deep-Water Kelvin Wake Compute Shaders (N = 128 x 128).
// Implements:
//  1. Clear atomic fixed-point source grids (3 depth bands)
//  2. Scatter submerged hull triangle normal volume fluxes into 3 depth bands
//  3. Pack fixed-point sources into 2 complex FFT buffers
//  4. In-workgroup 128-point radix-2 FFT (rows & columns, forward & inverse)
//  5. Spectral deep-water dispersion step (omega = sqrt(g * |k|)) + depth-band source injection
//  6. Ship-centered toroidal absorbing sponge layer
//  7. Spectral depth-band attenuation & unpack into unified etaBands (band0, band1, band2, surface)

const N: u32 = 128u;
const N_MASK: u32 = 127u;
const LOG2_N: u32 = 7u;
const PI: f32 = 3.14159265358979323846;
const FIXED_SCALE: f32 = 16384.0;
const INV_FIXED_SCALE: f32 = 1.0 / 16384.0;

struct WaveUniform {
  params0: vec4<f32>, // (dirX, dirY, ampScaled, k)
  params1: vec4<f32>, // (omega, phase, 0, 0)
};

struct WakeUniforms {
  hullOrigin: vec4<f32>,  // xyz = hull origin world, w = time
  bodyQuat: vec4<f32>,    // (x, y, z, w)
  posCG: vec4<f32>,       // xyz = CG world, w = dt
  velCG: vec4<f32>,       // xyz = CG vel world, w = gravity
  omega: vec4<f32>,       // xyz = omega world, w = triangleCount
  domain: vec4<f32>,      // x = domainSize, y = dx, z = viscosity, w = kCutoffFrac
  depthBands: vec4<f32>,  // x = d0, y = d1, z = d2, w = spongeStrength
  spongeShip: vec4<f32>,  // x = shipWorldX, y = shipWorldY, z = spongeStartFrac, w = 0
  waves: array<WaveUniform, 4>,
};

struct FFTParams {
  axis: u32,      // 0 = horizontal (rows), 1 = vertical (cols)
  inverse: u32,   // 0 = forward (-1), 1 = inverse (+1, /N)
  pad0: u32,
  pad1: u32,
};

@group(0) @binding(0) var<uniform> u: WakeUniforms;
@group(0) @binding(1) var<storage, read> vertices: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> triangles: array<vec4<u32>>;
// 3 * N * N atomic i32 accumulators (band * N * N + iy * N + ix)
@group(0) @binding(3) var<storage, read_write> sourceAtomic: array<atomic<i32>>;
@group(0) @binding(4) var<storage, read_write> etaHat: array<vec2<f32>>;
@group(0) @binding(5) var<storage, read_write> phiHat: array<vec2<f32>>;
@group(0) @binding(6) var<storage, read_write> fftBuf0: array<vec2<f32>>;
@group(0) @binding(7) var<storage, read_write> fftBuf1: array<vec2<f32>>;
// Unified physical wake output: vec4(etaBand0, etaBand1, etaBand2, etaSurface)
@group(0) @binding(8) var<storage, read_write> etaBands: array<vec4<f32>>;

fn quatRotate(q: vec4<f32>, v: vec3<f32>) -> vec3<f32> {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

fn evalAmbientHeight(x: f32, y: f32, time: f32) -> f32 {
  var eta: f32 = 0.0;
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = u.waves[i].params0;
    let p1 = u.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let theta = p0.w * (p0.x * x + p0.y * y) - p1.x * time + p1.y;
      eta = eta + amp * cos(theta);
    }
  }
  return eta;
}

fn evalAmbientVelocity(x: f32, y: f32, time: f32) -> vec3<f32> {
  var vel = vec3<f32>(0.0);
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = u.waves[i].params0;
    let p1 = u.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let omega = p1.x;
      let theta = p0.w * (p0.x * x + p0.y * y) - omega * time + p1.y;
      let aw = amp * omega;
      let c = cos(theta);
      vel.x = vel.x + aw * p0.x * c;
      vel.y = vel.y + aw * p0.y * c;
      vel.z = vel.z + aw * sin(theta);
    }
  }
  return vel;
}

fn computeDepthWeights(depth: f32) -> vec3<f32> {
  let d0 = u.depthBands.x;
  let d1 = u.depthBands.y;
  let d2 = u.depthBands.z;
  if (depth <= d0) {
    return vec3<f32>(1.0, 0.0, 0.0);
  } else if (depth < d1) {
    let t = (depth - d0) / max(1e-5, d1 - d0);
    return vec3<f32>(1.0 - t, t, 0.0);
  } else if (depth < d2) {
    let t = (depth - d1) / max(1e-5, d2 - d1);
    return vec3<f32>(0.0, 1.0 - t, t);
  }
  let tail = exp(-(depth - d2) / max(0.5, d2));
  return vec3<f32>(0.0, 0.0, tail);
}

fn splatBand(band: u32, wx: f32, wy: f32, fluxM3s: f32) {
  let invDx = 1.0 / u.domain.y;
  let densityRaw = fluxM3s * invDx * invDx;
  if (!(densityRaw == densityRaw)) { return; }
  let density = clamp(densityRaw, -30.0, 30.0);
  let nF = f32(N);
  // Periodic wrap into [0, N)
  var gx = (wx * invDx) % nF;
  var gy = (wy * invDx) % nF;
  if (gx < 0.0) { gx = gx + nF; }
  if (gy < 0.0) { gy = gy + nF; }

  let fxFloor = floor(gx);
  let fyFloor = floor(gy);
  let ix0 = u32(fxFloor) & N_MASK;
  let iy0 = u32(fyFloor) & N_MASK;
  let ix1 = (ix0 + 1u) & N_MASK;
  let iy1 = (iy0 + 1u) & N_MASK;
  let fx = gx - fxFloor;
  let fy = gy - fyFloor;

  let base = band * (N * N);
  let d00 = i32(round(density * (1.0 - fx) * (1.0 - fy) * FIXED_SCALE));
  let d10 = i32(round(density * fx * (1.0 - fy) * FIXED_SCALE));
  let d01 = i32(round(density * (1.0 - fx) * fy * FIXED_SCALE));
  let d11 = i32(round(density * fx * fy * FIXED_SCALE));

  if (d00 != 0) { atomicAdd(&sourceAtomic[base + iy0 * N + ix0], d00); }
  if (d10 != 0) { atomicAdd(&sourceAtomic[base + iy0 * N + ix1], d10); }
  if (d01 != 0) { atomicAdd(&sourceAtomic[base + iy1 * N + ix0], d01); }
  if (d11 != 0) { atomicAdd(&sourceAtomic[base + iy1 * N + ix1], d11); }
}

// ============================================================================
// Pass 1: Clear 3*N*N source atomic accumulators
// ============================================================================
@compute @workgroup_size(64)
fn clearSources(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let total = 3u * N * N;
  if (idx < total) {
    atomicStore(&sourceAtomic[idx], 0);
  }
}

// ============================================================================
// Pass 2: Scatter hull triangle normal volume fluxes into 3 depth bands
// ============================================================================
@compute @workgroup_size(64)
fn scatterHullSources(@builtin(global_invocation_id) gid: vec3<u32>) {
  let triIdx = gid.x;
  let triCount = u32(u.omega.w + 0.5);
  if (triIdx >= triCount) { return; }

  let idx = triangles[triIdx];
  let hullOrigin = u.hullOrigin.xyz;
  let time = u.hullOrigin.w;

  let w0 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.x].xyz);
  let w1 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.y].xyz);
  let w2 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.z].xyz);

  let e0 = evalAmbientHeight(w0.x, w0.y, time);
  let e1 = evalAmbientHeight(w1.x, w1.y, time);
  let e2 = evalAmbientHeight(w2.x, w2.y, time);

  let h0 = e0 - w0.z;
  let h1 = e1 - w1.z;
  let h2 = e2 - w2.z;
  if (h0 <= 0.0 && h1 <= 0.0 && h2 <= 0.0) { return; }

  var subFrac: f32 = 1.0;
  if (!(h0 > 0.0 && h1 > 0.0 && h2 > 0.0)) {
    let posSum = max(0.0, h0) + max(0.0, h1) + max(0.0, h2);
    let absSum = abs(h0) + abs(h1) + abs(h2) + 1e-9;
    subFrac = clamp(posSum / absSum, 0.0, 1.0);
  }

  let crossVec = cross(w1 - w0, w2 - w0);
  let area2 = length(crossVec);
  if (area2 < 1e-10) { return; }
  let wetArea = 0.5 * area2 * subFrac;
  let n = crossVec / area2;

  let cen = (w0 + w1 + w2) / 3.0;
  let etaC = (e0 + e1 + e2) / 3.0;
  let depth = max(0.0, etaC - cen.z);

  let r = cen - u.posCG.xyz;
  let vWater = evalAmbientVelocity(cen.x, cen.y, time);
  let vRel = u.velCG.xyz + cross(u.omega.xyz, r) - vWater;
  let vn = dot(vRel, n);
  let flux = vn * wetArea;

  let bw = computeDepthWeights(depth);
  if (bw.x > 1e-6) { splatBand(0u, cen.x, cen.y, flux * bw.x); }
  if (bw.y > 1e-6) { splatBand(1u, cen.x, cen.y, flux * bw.y); }
  if (bw.z > 1e-6) { splatBand(2u, cen.x, cen.y, flux * bw.z); }
}

// ============================================================================
// Pass 3: Pack fixed-point source bands into fftBuf0 (b0 + i*b1) & fftBuf1 (b2)
// ============================================================================
@compute @workgroup_size(64)
fn packSourcesToFFT(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let s0 = f32(atomicLoad(&sourceAtomic[idx])) * INV_FIXED_SCALE;
  let s1 = f32(atomicLoad(&sourceAtomic[cells + idx])) * INV_FIXED_SCALE;
  let s2 = f32(atomicLoad(&sourceAtomic[2u * cells + idx])) * INV_FIXED_SCALE;

  fftBuf0[idx] = vec2<f32>(s0, s1);
  fftBuf1[idx] = vec2<f32>(s2, 0.0);
}

// ============================================================================
// Pass 5a: Exact deep-water spectral step (reads fftBuf0/fftBuf1, writes etaHat/phiHat)
// ============================================================================
@compute @workgroup_size(64)
fn spectralStep(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let kxIdx = idx & N_MASK;
  let kyIdx = idx >> LOG2_N;
  let halfN = N >> 1u;

  if (kxIdx == 0u && kyIdx == 0u) {
    etaHat[0] = vec2<f32>(0.0);
    phiHat[0] = vec2<f32>(0.0);
    return;
  }

  let negKxIdx = (N - kxIdx) & N_MASK;
  let negKyIdx = (N - kyIdx) & N_MASK;
  let negIdx = negKyIdx * N + negKxIdx;

  let kxInt = select(i32(kxIdx) - i32(N), i32(kxIdx), kxIdx <= halfN);
  let kyInt = select(i32(kyIdx) - i32(N), i32(kyIdx), kyIdx <= halfN);
  let dk = 2.0 * PI / u.domain.x;
  let kx = f32(kxInt) * dk;
  let ky = f32(kyInt) * dk;
  let k = sqrt(kx * kx + ky * ky);

  let g = u.velCG.w;
  let dt = u.posCG.w;
  let omega = sqrt(g * k);

  let z = fftBuf0[idx];
  let zn = fftBuf0[negIdx];
  let s0 = vec2<f32>(0.5 * (z.x + zn.x), 0.5 * (z.y - zn.y));
  let s1 = vec2<f32>(0.5 * (z.y + zn.y), 0.5 * (zn.x - z.x));
  let s2 = fftBuf1[idx];

  let kNyq = PI / u.domain.y;
  let kCut = kNyq * u.domain.w;
  var kFilter: f32 = 1.0;
  if (k > kCut) {
    let t = min(1.0, (k - kCut) / max(1e-5, kNyq - kCut));
    kFilter = 0.5 * (1.0 + cos(PI * t));
  }

  let att0 = exp(-k * u.depthBands.x) * kFilter;
  let att1 = exp(-k * u.depthBands.y) * kFilter;
  let att2 = exp(-k * u.depthBands.z) * kFilter;
  let src = s0 * att0 + s1 * att1 + s2 * att2;

  let c = cos(omega * dt);
  let s = sin(omega * dt);
  let damp = exp(-2.0 * u.domain.z * k * k * dt);

  let e0 = etaHat[idx];
  let p0 = phiHat[idx];

  let kOverW = k / omega;
  let gOverW = g / omega;
  let sEtaC = s / omega;
  let sPhiC = g * (1.0 - c) / (omega * omega);

  etaHat[idx] = (e0 * c + p0 * (kOverW * s) + src * sEtaC) * damp;
  phiHat[idx] = (p0 * c - e0 * (gOverW * s) - src * sPhiC) * damp;
}

// ============================================================================
// Pass 5b: Pack Z_hat = etaHat + i * phiHat into fftBuf0 (race-free)
// ============================================================================
@compute @workgroup_size(64)
fn packEtaPhi(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }
  let e1 = etaHat[idx];
  let p1 = phiHat[idx];
  fftBuf0[idx] = vec2<f32>(e1.x - p1.y, e1.y + p1.x);
}

// ============================================================================
// Pass 6: Apply ship-centered toroidal absorbing sponge layer in physical space
// ============================================================================
@compute @workgroup_size(64)
fn applySponge(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let ix = idx & N_MASK;
  let iy = idx >> LOG2_N;
  let L = u.domain.x;
  let dxCell = u.domain.y;
  let halfL = L * 0.5;

  let wx = f32(ix) * dxCell;
  let wy = f32(iy) * dxCell;

  var dxRel = (wx - u.spongeShip.x) % L;
  if (dxRel > halfL) { dxRel = dxRel - L; }
  if (dxRel < -halfL) { dxRel = dxRel + L; }

  var dyRel = (wy - u.spongeShip.y) % L;
  if (dyRel > halfL) { dyRel = dyRel - L; }
  if (dyRel < -halfL) { dyRel = dyRel + L; }

  let dist = max(abs(dxRel), abs(dyRel));
  let rStart = halfL * u.spongeShip.z;
  let invSpan = 1.0 / max(1e-5, halfL - rStart);

  var ep = fftBuf0[idx];
  // Sanitize & bound physical wake elevation/potential against extreme impacts
  let ex = select(0.0, clamp(ep.x, -8.0, 8.0), ep.x == ep.x);
  let ey = select(0.0, clamp(ep.y, -40.0, 40.0), ep.y == ep.y);
  ep = vec2<f32>(ex, ey);
  if (dist > rStart) {
    let uu = min(1.0, (dist - rStart) * invSpan);
    let gamma = u.depthBands.w * uu * uu;
    let decay = exp(-gamma * u.posCG.w);
    ep = ep * decay;
  }
  fftBuf0[idx] = ep;

  // Save physical free-surface Kelvin wake elevation into etaBands.w
  etaBands[idx].w = ep.x;
}

// ============================================================================
// Pass 7: Unpack sponge-damped (etaHat, phiHat) and pack 3 depth-attenuated bands
// ============================================================================
@compute @workgroup_size(64)
fn unpackSponge(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let kxIdx = idx & N_MASK;
  let kyIdx = idx >> LOG2_N;
  let negKxIdx = (N - kxIdx) & N_MASK;
  let negKyIdx = (N - kyIdx) & N_MASK;
  let negIdx = negKyIdx * N + negKxIdx;

  let z = fftBuf0[idx];
  let zn = fftBuf0[negIdx];
  etaHat[idx] = vec2<f32>(0.5 * (z.x + zn.x), 0.5 * (z.y - zn.y));
  phiHat[idx] = vec2<f32>(0.5 * (z.y + zn.y), 0.5 * (zn.x - z.x));
}

@compute @workgroup_size(64)
fn packDepthBands(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let kxIdx = idx & N_MASK;
  let kyIdx = idx >> LOG2_N;
  let halfN = N >> 1u;

  let kxInt = select(i32(kxIdx) - i32(N), i32(kxIdx), kxIdx <= halfN);
  let kyInt = select(i32(kyIdx) - i32(N), i32(kyIdx), kyIdx <= halfN);
  let dk = 2.0 * PI / u.domain.x;
  let k = sqrt(f32(kxInt * kxInt + kyInt * kyInt)) * dk;

  let kNyq = PI / u.domain.y;
  let kCut = kNyq * u.domain.w;
  var kFilter: f32 = 1.0;
  if (k > kCut) {
    let t = min(1.0, (k - kCut) / max(1e-5, kNyq - kCut));
    kFilter = 0.5 * (1.0 + cos(PI * t));
  }

  let a0 = exp(-k * u.depthBands.x) * kFilter;
  let a1 = exp(-k * u.depthBands.y) * kFilter;
  let a2 = exp(-k * u.depthBands.z) * kFilter;

  let e = etaHat[idx];
  fftBuf0[idx] = vec2<f32>(a0 * e.x - a1 * e.y, a0 * e.y + a1 * e.x);
  fftBuf1[idx] = vec2<f32>(a2 * e.x, a2 * e.y);
}

// ============================================================================
// Pass 8: Store physical depth-attenuated bands into etaBands.xyz
// ============================================================================
@compute @workgroup_size(64)
fn storeDepthBands(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let b01 = fftBuf0[idx];
  let b2 = fftBuf1[idx];
  let surf = etaBands[idx].w;
  etaBands[idx] = vec4<f32>(b01.x, b01.y, b2.x, surf);
}
`,rt=128,at=rt*rt,hn=64,ea=`
const N: u32 = 128u;
const LOG2_N: u32 = 7u;
const PI: f32 = 3.14159265358979323846;

struct FFTParams {
  axis: u32,
  inverse: u32,
  pad0: u32,
  pad1: u32,
};

@group(0) @binding(0) var<uniform> fftP: FFTParams;
@group(0) @binding(1) var<storage, read_write> fftTarget: array<vec2<f32>>;

var<workgroup> smem: array<vec2<f32>, 128>;

@compute @workgroup_size(128)
fn fftPass128(
  @builtin(workgroup_id) wid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
) {
  let line = wid.x;
  let i = lid.x;
  let rev = reverseBits(i) >> (32u - LOG2_N);

  let loadIdx = select(rev * N + line, line * N + rev, fftP.axis == 0u);
  smem[i] = fftTarget[loadIdx];
  workgroupBarrier();

  let dir = select(-1.0, 1.0, fftP.inverse != 0u);

  for (var stage: u32 = 0u; stage < LOG2_N; stage = stage + 1u) {
    let halfSize = 1u << stage;
    let blockSize = halfSize << 1u;
    let blockStart = i & ~(blockSize - 1u);
    let k = i & (halfSize - 1u);
    let isOdd = (i & halfSize) != 0u;

    let evenIdx = blockStart + k;
    let oddIdx = evenIdx + halfSize;

    let a = smem[evenIdx];
    let b = smem[oddIdx];

    let angle = dir * 2.0 * PI * f32(k) / f32(blockSize);
    let c = cos(angle);
    let s = sin(angle);
    let t = vec2<f32>(c * b.x - s * b.y, s * b.x + c * b.y);

    let outVal = select(a + t, a - t, isOdd);
    workgroupBarrier();
    smem[i] = outVal;
    workgroupBarrier();
  }

  let scale = select(1.0, 1.0 / f32(N), fftP.inverse != 0u);
  let storeIdx = select(i * N + line, line * N + i, fftP.axis == 0u);
  fftTarget[storeIdx] = smem[i] * scale;
}
`;class ta{constructor(e,t){b(this,"gridSize",rt);b(this,"config");b(this,"etaBandsBuffer");b(this,"device");b(this,"uniformBuffer");b(this,"uniformData",new Float32Array(hn));b(this,"waveScratch",new Float32Array(32));b(this,"sourceAtomicBuffer");b(this,"etaHatBuffer");b(this,"phiHatBuffer");b(this,"fftBuf0");b(this,"fftBuf1");b(this,"vertexBuffer");b(this,"triIndexBuffer");b(this,"triangleCount",0);b(this,"mainLayout");b(this,"fftLayout");b(this,"mainBindGroup");b(this,"fftBGs",{});b(this,"pClear");b(this,"pScatter");b(this,"pPackSrc");b(this,"pFFT");b(this,"pSpectralStep");b(this,"pPackEtaPhi");b(this,"pSponge");b(this,"pUnpackSponge");b(this,"pPackBands");b(this,"pStoreBands");this.device=e,this.config={...t,gridSize:rt};const r=e.createShaderModule({label:"Kelvin Wake Compute Shaders",code:Jn});r.getCompilationInfo().then(u=>{for(const d of u.messages)d.type==="error"&&console.error(`[WGSL kelvinWake.wgsl:${d.lineNum}:${d.linePos}] ${d.message}`)});const n=e.createShaderModule({label:"Radix-2 128-pt FFT Compute Shader",code:ea});n.getCompilationInfo().then(u=>{for(const d of u.messages)d.type==="error"&&console.error(`[WGSL FFT128:${d.lineNum}:${d.linePos}] ${d.message}`)}),this.uniformBuffer=e.createBuffer({label:"Wake Uniforms",size:hn*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.sourceAtomicBuffer=e.createBuffer({label:"Wake Source Atomics",size:3*at*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});const s=at*2*4;this.etaHatBuffer=e.createBuffer({label:"Wake etaHat",size:s,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.phiHatBuffer=e.createBuffer({label:"Wake phiHat",size:s,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.fftBuf0=e.createBuffer({label:"Wake FFT Buf0",size:s,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.fftBuf1=e.createBuffer({label:"Wake FFT Buf1",size:s,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.etaBandsBuffer=e.createBuffer({label:"Wake etaBands (band0, band1, band2, surface)",size:at*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.mainLayout=e.createBindGroupLayout({label:"Wake Main Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:8,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.fftLayout=e.createBindGroupLayout({label:"Wake FFT Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});const l=e.createPipelineLayout({bindGroupLayouts:[this.mainLayout]}),o=e.createPipelineLayout({bindGroupLayouts:[this.fftLayout]}),i=(u,d=r,p=l)=>e.createComputePipeline({label:`Wake:${u}`,layout:p,compute:{module:d,entryPoint:u}});this.pClear=i("clearSources"),this.pScatter=i("scatterHullSources"),this.pPackSrc=i("packSourcesToFFT"),this.pFFT=i("fftPass128",n,o),this.pSpectralStep=i("spectralStep"),this.pPackEtaPhi=i("packEtaPhi"),this.pSponge=i("applySponge"),this.pUnpackSponge=i("unpackSponge"),this.pPackBands=i("packDepthBands"),this.pStoreBands=i("storeDepthBands");for(const[u,d]of[["b0",this.fftBuf0],["b1",this.fftBuf1]])for(const p of[0,1])for(const x of[0,1]){const g=e.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});e.queue.writeBuffer(g,0,new Uint32Array([p,x,0,0]));const m=`${u}_${p}_${x}`;this.fftBGs[m]=e.createBindGroup({label:`FFT_${m}`,layout:this.fftLayout,entries:[{binding:0,resource:{buffer:g}},{binding:1,resource:{buffer:d}}]})}}setConfig(e){this.config={...e,gridSize:rt},this.reset()}reset(){const e=new Float32Array(at*2),t=new Float32Array(at*4);this.device.queue.writeBuffer(this.etaHatBuffer,0,e),this.device.queue.writeBuffer(this.phiHatBuffer,0,e),this.device.queue.writeBuffer(this.etaBandsBuffer,0,t)}updateVertexPositions(e){if(!this.vertexBuffer)return;const t=e.positions.length/3,r=new Float32Array(t*4);for(let n=0;n<t;n++)r[n*4+0]=e.positions[n*3+0],r[n*4+1]=e.positions[n*3+1],r[n*4+2]=e.positions[n*3+2];this.device.queue.writeBuffer(this.vertexBuffer,0,r)}uploadMesh(e){var s,l;(s=this.vertexBuffer)==null||s.destroy(),(l=this.triIndexBuffer)==null||l.destroy();const t=e.positions.length/3;this.triangleCount=e.triangleCount;const r=new Float32Array(t*4);for(let o=0;o<t;o++)r[o*4+0]=e.positions[o*3+0],r[o*4+1]=e.positions[o*3+1],r[o*4+2]=e.positions[o*3+2];const n=new Uint32Array(this.triangleCount*4);for(let o=0;o<this.triangleCount;o++)n[o*4+0]=e.indices[o*3+0],n[o*4+1]=e.indices[o*3+1],n[o*4+2]=e.indices[o*3+2];this.vertexBuffer=this.device.createBuffer({label:"Wake Hull Vertices",size:r.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.vertexBuffer,0,r),this.triIndexBuffer=this.device.createBuffer({label:"Wake Hull Tris",size:n.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.triIndexBuffer,0,n),this.mainBindGroup=this.device.createBindGroup({label:"Wake Main BindGroup",layout:this.mainLayout,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertexBuffer}},{binding:2,resource:{buffer:this.triIndexBuffer}},{binding:3,resource:{buffer:this.sourceAtomicBuffer}},{binding:4,resource:{buffer:this.etaHatBuffer}},{binding:5,resource:{buffer:this.phiHatBuffer}},{binding:6,resource:{buffer:this.fftBuf0}},{binding:7,resource:{buffer:this.fftBuf1}},{binding:8,resource:{buffer:this.etaBandsBuffer}}]})}uploadBandsFromCPU(e,t,r,n){const s=new Float32Array(at*4);for(let l=0;l<at;l++)s[l*4+0]=e[l],s[l*4+1]=t[l],s[l*4+2]=r[l],s[l*4+3]=n[l];this.device.queue.writeBuffer(this.etaBandsBuffer,0,s)}step(e,t,r,n,s){if(!this.mainBindGroup)return;const l=Xe(e,t),o=this.config.domainSize/rt,i=this.uniformData;i[0]=l.x,i[1]=l.y,i[2]=l.z,i[3]=n,i[4]=e.quat.x,i[5]=e.quat.y,i[6]=e.quat.z,i[7]=e.quat.w,i[8]=e.posCG.x,i[9]=e.posCG.y,i[10]=e.posCG.z,i[11]=s,i[12]=e.velCG.x,i[13]=e.velCG.y,i[14]=e.velCG.z,i[15]=Ue,i[16]=e.omega.x,i[17]=e.omega.y,i[18]=e.omega.z,i[19]=this.triangleCount,i[20]=this.config.domainSize,i[21]=o,i[22]=this.config.viscosity,i[23]=this.config.kCutoffFrac,i[24]=this.config.depthBands[0],i[25]=this.config.depthBands[1],i[26]=this.config.depthBands[2],i[27]=this.config.spongeStrength,i[28]=e.posCG.x,i[29]=e.posCG.y,i[30]=this.config.spongeStartFrac,i[31]=0,qt(r,this.waveScratch),i.set(this.waveScratch,32),this.device.queue.writeBuffer(this.uniformBuffer,0,i);const u=this.device.createCommandEncoder({label:"Kelvin Wake Step"}),d=u.beginComputePass();d.setBindGroup(0,this.mainBindGroup);const p=at/64,x=Math.max(1,Math.ceil(this.triangleCount/64)),g=(m,h)=>{d.setPipeline(this.pFFT),d.setBindGroup(0,this.fftBGs[`${m}_0_${h}`]),d.dispatchWorkgroups(rt),d.setBindGroup(0,this.fftBGs[`${m}_1_${h}`]),d.dispatchWorkgroups(rt)};d.setPipeline(this.pClear),d.dispatchWorkgroups(p*3),d.setPipeline(this.pScatter),d.dispatchWorkgroups(x),d.setPipeline(this.pPackSrc),d.dispatchWorkgroups(p),g("b0",0),g("b1",0),d.setBindGroup(0,this.mainBindGroup),d.setPipeline(this.pSpectralStep),d.dispatchWorkgroups(p),d.setPipeline(this.pPackEtaPhi),d.dispatchWorkgroups(p),g("b0",1),d.setBindGroup(0,this.mainBindGroup),d.setPipeline(this.pSponge),d.dispatchWorkgroups(p),g("b0",0),d.setBindGroup(0,this.mainBindGroup),d.setPipeline(this.pUnpackSponge),d.dispatchWorkgroups(p),d.setPipeline(this.pPackBands),d.dispatchWorkgroups(p),g("b0",1),g("b1",1),d.setBindGroup(0,this.mainBindGroup),d.setPipeline(this.pStoreBands),d.dispatchWorkgroups(p),d.end(),this.device.queue.submit([u.finish()])}}function xt(a){let e=0,t=0,r=0,n=0;for(const m of a)!m.enabled||m.massKg<=0||(e+=m.massKg,t+=m.massKg*m.position.x,r+=m.massKg*m.position.y,n+=m.massKg*m.position.z);if(e<=1e-6){const m=new Float32Array([1,0,0,0,1,0,0,0,1]);return{totalMassKg:1,cgLocal:c(0,0,0),inertiaBody:m,invInertiaBody:new Float32Array(m)}}const s=c(t/e,r/e,n/e);let l=0,o=0,i=0,u=0,d=0,p=0;for(const m of a){if(!m.enabled||m.massKg<=0)continue;const h=m.massKg,w=Math.max(m.size.x,.05),y=Math.max(m.size.y,.05),M=Math.max(m.size.z,.05),v=h*(y*y+M*M)/12,B=h*(w*w+M*M)/12,f=h*(w*w+y*y)/12,z=m.position.x-s.x,S=m.position.y-s.y,R=m.position.z-s.z;l+=v+h*(S*S+R*R),o+=B+h*(z*z+R*R),i+=f+h*(z*z+S*S),u-=h*z*S,d-=h*z*R,p-=h*S*R}const x=new Float32Array([l,u,d,u,o,p,d,p,i]),g=Fn(x);return{totalMassKg:e,cgLocal:s,inertiaBody:x,invInertiaBody:g}}const na=`// GPU 3D Morino Source-Doublet Boundary Element Method (Panel Hydrodynamics)
// Uses 6 storage buffers total (strictly <= WebGPU's universal 8-buffer per-stage limit)
// by packing all 9 length-N solver vectors into one contiguous \`workVecs\` storage buffer.

const INV_4PI: f32 = 0.07957747154594767;
const INV_2SQRTPI: f32 = 0.28209479177387814;

// Vector slot offsets inside workVecs (stride = MAX_PANELS = 1600)
const V_STRIDE: u32 = 1600u;
const S_PHI: u32 = 0u * V_STRIDE;
const S_RHS: u32 = 1u * V_STRIDE;
const S_INVD: u32 = 2u * V_STRIDE;
const S_R: u32 = 3u * V_STRIDE;
const S_RHAT: u32 = 4u * V_STRIDE;
const S_P: u32 = 5u * V_STRIDE;
const S_V: u32 = 6u * V_STRIDE;
const S_S: u32 = 7u * V_STRIDE;
const S_T: u32 = 8u * V_STRIDE;

struct PanelUniforms {
  counts: vec4<f32>,      // x = activeN, y = kuttaCount, z = freeSurfaceMirror (0/1), w = waterLevelZ
  cgRho: vec4<f32>,       // xyz = posCG, w = rho
  originWake: vec4<f32>,  // xyz = hullOrigin, w = wakeLen
  fwdQRef: vec4<f32>,     // xyz = fwdWorld, w = qRef
  portMisc: vec4<f32>,    // xyz = portWorld, w = totalMeshTris
};

struct ActivePanelGPU {
  v0_area: vec4<f32>,     // xyz = v0, w = area
  v1_sigma: vec4<f32>,    // xyz = v1, w = sigma
  v2_meshTri: vec4<f32>,  // xyz = v2, w = meshTri
  cen_pad: vec4<f32>,     // xyz = centroid, w = 0
  norm_pad: vec4<f32>,    // xyz = outward unit normal, w = 0
  vRel_pad: vec4<f32>,    // xyz = local body velocity relative to water, w = 0
  nb0: vec4<i32>,         // 3 one-ring neighbors + 1st two-ring neighbor
  nb1: vec4<i32>,         // 4 more two-ring neighbors
};

struct KuttaEdgeGPU {
  pA_core: vec4<f32>,     // xyz = pA, w = wakeCore
  pB_pad: vec4<f32>,      // xyz = pB, w = 0
  wakeDir_pad: vec4<f32>, // xyz = wakeDir, w = 0
  panels_pad: vec4<u32>,  // x = panelL, y = panelR
};

struct BiCGScalars {
  rhoPrev: f32,
  alpha: f32,
  omega: f32,
  rho: f32,
  tolSq: f32,
  tDotS: f32,
  tDotT: f32,
  iterFlag: f32, // 0 = first iter, 1 = running, -1 = converged/frozen
};

@group(0) @binding(0) var<uniform> u: PanelUniforms;
@group(0) @binding(1) var<storage, read> panels: array<ActivePanelGPU>;
@group(0) @binding(2) var<storage, read> kuttaEdges: array<KuttaEdgeGPU>;
@group(0) @binding(3) var<storage, read_write> matA: array<f32>;
@group(0) @binding(4) var<storage, read_write> matBSigma: array<f32>;
@group(0) @binding(5) var<storage, read_write> workVecs: array<f32>;
@group(0) @binding(6) var<storage, read_write> scalars: BiCGScalars;

fn triSolidAngleOver4Pi(p: vec3<f32>, v0: vec3<f32>, v1: vec3<f32>, v2: vec3<f32>) -> f32 {
  let a = v0 - p;
  let b = v1 - p;
  let c = v2 - p;
  let la = length(a);
  let lb = length(b);
  let lc = length(c);
  if (la < 1e-8 || lb < 1e-8 || lc < 1e-8) { return 0.0; }
  let num = dot(a, cross(b, c));
  let den = la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(c, a) * lb;
  return 2.0 * atan2(num, den) * INV_4PI;
}

fn wakeTriSolidAngleOver4Pi(p: vec3<f32>, v0: vec3<f32>, v1: vec3<f32>, v2: vec3<f32>, core: f32) -> f32 {
  let a = v0 - p;
  let b = v1 - p;
  let c = v2 - p;
  let c2 = core * core;
  let la = sqrt(dot(a, a) + c2);
  let lb = sqrt(dot(b, b) + c2);
  let lc = sqrt(dot(c, c) + c2);
  let num = dot(a, cross(b, c));
  let den = la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(c, a) * lb + c2 * core * 0.5;
  return 2.0 * atan2(num, den) * INV_4PI;
}

fn wakeQuadSolidAngleOver4Pi(
  obs: vec3<f32>,
  pA: vec3<f32>,
  pB: vec3<f32>,
  pBFar: vec3<f32>,
  pAFar: vec3<f32>,
  core: f32,
) -> f32 {
  return wakeTriSolidAngleOver4Pi(obs, pA, pB, pBFar, core)
       + wakeTriSolidAngleOver4Pi(obs, pA, pBFar, pAFar, core);
}

fn triSourcePotential(
  p: vec3<f32>,
  v0: vec3<f32>,
  v1: vec3<f32>,
  v2: vec3<f32>,
  cen: vec3<f32>,
  area: f32,
  isSelf: bool,
) -> f32 {
  if (isSelf) {
    return sqrt(max(0.0, area)) * INV_2SQRTPI;
  }
  let d = p - cen;
  let d2 = dot(d, d);
  if (d2 > 4.8 * area) {
    return (area * INV_4PI) / sqrt(d2);
  }
  let m0 = 0.5 * (v0 + v1);
  let m1 = 0.5 * (v1 + v2);
  let m2 = 0.5 * (v2 + v0);
  let eps = 1e-4 * sqrt(area) + 1e-6;
  let r0 = length(p - m0) + eps;
  let r1 = length(p - m1) + eps;
  let r2 = length(p - m2) + eps;
  return (area * INV_4PI / 3.0) * (1.0 / r0 + 1.0 / r1 + 1.0 / r2);
}

fn mirrorPt(p: vec3<f32>, waterZ: f32) -> vec3<f32> {
  return vec3<f32>(p.x, p.y, 2.0 * waterZ - p.z);
}

@compute @workgroup_size(8, 8)
fn assembleMatrix(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let j = gid.x;
  let i = gid.y;
  if (i >= activeN || j >= activeN) { return; }

  let pi = panels[i].cen_pad.xyz;
  let pj = panels[j];
  let v0 = pj.v0_area.xyz;
  let v1 = pj.v1_sigma.xyz;
  let v2 = pj.v2_meshTri.xyz;
  let area = pj.v0_area.w;
  let sigma = pj.v1_sigma.w;
  let cenj = pj.cen_pad.xyz;

  let isSelf = (i == j);
  var cij: f32 = select(triSolidAngleOver4Pi(pi, v0, v1, v2), 0.5, isSelf);
  var bij: f32 = triSourcePotential(pi, v0, v1, v2, cenj, area, isSelf);

  if (u.counts.z > 0.5) {
    let wz = u.counts.w;
    let mv0 = mirrorPt(v0, wz);
    let mv1 = mirrorPt(v2, wz);
    let mv2 = mirrorPt(v1, wz);
    let mcen = mirrorPt(cenj, wz);
    cij = cij + triSolidAngleOver4Pi(pi, mv0, mv1, mv2);
    bij = bij + triSourcePotential(pi, mv0, mv1, mv2, mcen, area, false);
  }

  let flatIdx = i * activeN + j;
  matA[flatIdx] = cij;
  matBSigma[flatIdx] = -bij * sigma;
}

@compute @workgroup_size(64)
fn finalizeRows(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }

  let rowOff = i * activeN;
  var bi: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    bi = bi + matBSigma[rowOff + j];
  }
  workVecs[S_RHS + i] = bi;

  let kuttaCount = u32(u.counts.y + 0.5);
  let pi = panels[i].cen_pad.xyz;
  let wakeLen = u.originWake.w;
  let useMirror = u.counts.z > 0.5;
  let wz = u.counts.w;

  for (var w: u32 = 0u; w < kuttaCount; w = w + 1u) {
    let ke = kuttaEdges[w];
    let pA = ke.pA_core.xyz;
    let core = ke.pA_core.w;
    let pB = ke.pB_pad.xyz;
    let wDir = ke.wakeDir_pad.xyz;
    let pAFar = pA + wDir * wakeLen;
    let pBFar = pB + wDir * wakeLen;

    var ciw = wakeQuadSolidAngleOver4Pi(pi, pA, pB, pBFar, pAFar, core);
    if (useMirror) {
      let mPA = mirrorPt(pA, wz);
      let mPB = mirrorPt(pB, wz);
      let mPAFar = mirrorPt(pAFar, wz);
      let mPBFar = mirrorPt(pBFar, wz);
      ciw = ciw + wakeQuadSolidAngleOver4Pi(pi, mPB, mPA, mPAFar, mPBFar, core);
    }

    let pL = ke.panels_pad.x;
    let pR = ke.panels_pad.y;
    matA[rowOff + pL] = matA[rowOff + pL] + ciw;
    matA[rowOff + pR] = matA[rowOff + pR] - ciw;
  }

  let diag = matA[rowOff + i];
  if (abs(diag) > 1e-5) {
    workVecs[S_INVD + i] = 1.0 / diag;
  } else {
    workVecs[S_INVD + i] = 0.0;
  }
}

@compute @workgroup_size(64)
fn bicgInit(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }

  let rowOff = i * activeN;
  var ax: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    ax = ax + matA[rowOff + j] * workVecs[S_PHI + j];
  }
  let ri = workVecs[S_RHS + i] - ax;
  workVecs[S_R + i] = ri;
  workVecs[S_RHAT + i] = ri;
  workVecs[S_P + i] = ri;
  workVecs[S_V + i] = 0.0;
}

var<workgroup> smemDot0: array<f32, 64>;
var<workgroup> smemDot1: array<f32, 64>;

@compute @workgroup_size(64)
fn bicgInitScalars(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let l = lid.x;
  var accR: f32 = 0.0;
  var accB: f32 = 0.0;
  var idx = l;
  while (idx < activeN) {
    let r = workVecs[S_R + idx];
    let b = workVecs[S_RHS + idx];
    accR = accR + r * r;
    accB = accB + b * b;
    idx = idx + 64u;
  }
  smemDot0[l] = accR;
  smemDot1[l] = accB;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemDot0[l] = smemDot0[l] + smemDot0[l + stride];
      smemDot1[l] = smemDot1[l] + smemDot1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u) {
    let rNormSq = smemDot0[0];
    let bNormSq = smemDot1[0];
    let tolSq = max(1e-8, 1e-7 * bNormSq);
    scalars.rho = rNormSq;
    scalars.rhoPrev = 1.0;
    scalars.alpha = 1.0;
    scalars.omega = 1.0;
    scalars.tolSq = tolSq;
    if (!(rNormSq < 1e24) || rNormSq <= tolSq) {
      scalars.iterFlag = -1.0;
    } else {
      scalars.iterFlag = 0.0;
    }
  }
}

@compute @workgroup_size(64)
fn bicgUpdateP(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  if (scalars.iterFlag > 0.5) {
    let denom = scalars.rhoPrev * scalars.omega;
    let numer = scalars.rho * scalars.alpha;
    var beta: f32 = 0.0;
    if (abs(denom) > 1e-12 * max(1.0, abs(numer))) {
      beta = clamp(numer / denom, -1e4, 1e4);
    }
    workVecs[S_P + i] = workVecs[S_R + i] + beta * (workVecs[S_P + i] - scalars.omega * workVecs[S_V + i]);
  }
}

@compute @workgroup_size(64)
fn bicgMatvecV(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let rowOff = i * activeN;
  var sum: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    sum = sum + matA[rowOff + j] * (workVecs[S_INVD + j] * workVecs[S_P + j]);
  }
  workVecs[S_V + i] = sum;
}

@compute @workgroup_size(64)
fn bicgReduceAlpha(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let l = lid.x;
  var acc: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      acc = acc + workVecs[S_RHAT + idx] * workVecs[S_V + idx];
      idx = idx + 64u;
    }
  }
  smemDot0[l] = acc;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) { smemDot0[l] = smemDot0[l] + smemDot0[l + stride]; }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let rv = smemDot0[0];
    let rho = scalars.rho;
    if (!(rv == rv) || abs(rv) <= 1e-12 * max(1.0, abs(rho))) {
      scalars.alpha = 0.0;
      scalars.iterFlag = -1.0;
    } else {
      let a = rho / rv;
      if (!(a == a) || abs(a) > 1e5) {
        scalars.alpha = 0.0;
        scalars.iterFlag = -1.0;
      } else {
        scalars.alpha = a;
      }
    }
  }
}

@compute @workgroup_size(64)
fn bicgUpdateS(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  workVecs[S_S + i] = workVecs[S_R + i] - scalars.alpha * workVecs[S_V + i];
}

@compute @workgroup_size(64)
fn bicgMatvecT(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let rowOff = i * activeN;
  var sum: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    sum = sum + matA[rowOff + j] * (workVecs[S_INVD + j] * workVecs[S_S + j]);
  }
  workVecs[S_T + i] = sum;
}

@compute @workgroup_size(64)
fn bicgReduceOmega(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let l = lid.x;
  var accTS: f32 = 0.0;
  var accTT: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      let t = workVecs[S_T + idx];
      let s = workVecs[S_S + idx];
      accTS = accTS + t * s;
      accTT = accTT + t * t;
      idx = idx + 64u;
    }
  }
  smemDot0[l] = accTS;
  smemDot1[l] = accTT;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemDot0[l] = smemDot0[l] + smemDot0[l + stride];
      smemDot1[l] = smemDot1[l] + smemDot1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let ts = smemDot0[0];
    let tt = smemDot1[0];
    scalars.tDotS = ts;
    scalars.tDotT = tt;
    if (!(tt == tt) || tt <= 1e-12 * max(1.0, abs(ts))) {
      scalars.omega = 0.0;
    } else {
      let w = ts / tt;
      if (!(w == w) || abs(w) > 1e5) {
        scalars.omega = 0.0;
      } else {
        scalars.omega = w;
      }
    }
  }
}

@compute @workgroup_size(64)
fn bicgStepXR(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let invD = workVecs[S_INVD + i];
  workVecs[S_PHI + i] = workVecs[S_PHI + i]
    + scalars.alpha * (invD * workVecs[S_P + i])
    + scalars.omega * (invD * workVecs[S_S + i]);
  workVecs[S_R + i] = workVecs[S_S + i] - scalars.omega * workVecs[S_T + i];
}

@compute @workgroup_size(64)
fn bicgReduceRho(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let l = lid.x;
  var accRho: f32 = 0.0;
  var accRNorm: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      let r = workVecs[S_R + idx];
      accRho = accRho + workVecs[S_RHAT + idx] * r;
      accRNorm = accRNorm + r * r;
      idx = idx + 64u;
    }
  }
  smemDot0[l] = accRho;
  smemDot1[l] = accRNorm;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemDot0[l] = smemDot0[l] + smemDot0[l + stride];
      smemDot1[l] = smemDot1[l] + smemDot1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let rhoNew = smemDot0[0];
    let rNormSq = smemDot1[0];
    scalars.rhoPrev = scalars.rho;
    scalars.rho = rhoNew;
    if (
      !(rNormSq < 1e24) ||
      rNormSq <= scalars.tolSq ||
      abs(scalars.omega) <= 1e-10 ||
      abs(rhoNew) <= 1e-12 * max(1.0, scalars.tolSq)
    ) {
      scalars.iterFlag = -1.0;
    } else {
      scalars.iterFlag = 1.0;
    }
  }
}
`,aa=`
struct PanelUniforms {
  counts: vec4<f32>,
  cgRho: vec4<f32>,
  originWake: vec4<f32>,
  fwdQRef: vec4<f32>,
  portMisc: vec4<f32>,
};

struct ActivePanelGPU {
  v0_area: vec4<f32>,
  v1_sigma: vec4<f32>,
  v2_meshTri: vec4<f32>,
  cen_pad: vec4<f32>,
  norm_pad: vec4<f32>,
  vRel_pad: vec4<f32>,
  nb0: vec4<i32>,
  nb1: vec4<i32>,
};

struct PanelWGReduce {
  force_side: vec4<f32>,
  torque_mX: vec4<f32>,
};

@group(0) @binding(0) var<uniform> u: PanelUniforms;
@group(0) @binding(1) var<storage, read> panels: array<ActivePanelGPU>;
@group(0) @binding(2) var<storage, read> phiX: array<f32>;
@group(0) @binding(3) var<storage, read_write> triCp: array<f32>;
@group(0) @binding(4) var<storage, read_write> wgOut: array<PanelWGReduce>;

var<workgroup> smemForceSide: array<vec4<f32>, 64>;
var<workgroup> smemTorqueMx: array<vec4<f32>, 64>;

@compute @workgroup_size(64)
fn clearTriCp(@builtin(global_invocation_id) gid: vec3<u32>) {
  let totalTris = u32(u.portMisc.w + 0.5);
  if (gid.x < totalTris) {
    triCp[gid.x] = 0.0;
  }
}

@compute @workgroup_size(64)
fn computeForces(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
) {
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;

  var fVec = vec3<f32>(0.0);
  var tVec = vec3<f32>(0.0);
  var sideAcc: f32 = 0.0;
  var mXAcc: f32 = 0.0;

  if (i < activeN) {
    let pan = panels[i];
    let n = pan.norm_pad.xyz;
    let cen = pan.cen_pad.xyz;
    let vRel = pan.vRel_pad.xyz;
    let area = pan.v0_area.w;
    let phiI = phiX[i];

    let refVec = select(vec3<f32>(1.0, 0.0, 0.0), vec3<f32>(0.0, 0.0, 1.0), abs(n.z) < 0.85);
    let e1 = normalize(cross(refVec, n));
    let e2 = cross(n, e1);

    let vInf = -vRel;
    let vInfT = vInf - dot(vInf, n) * n;

    var m00: f32 = 1e-6;
    var m01: f32 = 0.0;
    var m11: f32 = 1e-6;
    var r0: f32 = 0.0;
    var r1: f32 = 0.0;

    let nbArr = array<i32, 8>(
      pan.nb0.x, pan.nb0.y, pan.nb0.z, pan.nb0.w,
      pan.nb1.x, pan.nb1.y, pan.nb1.z, pan.nb1.w,
    );
    let nbWeights = array<f32, 8>(1.0, 1.0, 1.0, 0.25, 0.25, 0.25, 0.25, 0.25);

    for (var k: u32 = 0u; k < 8u; k = k + 1u) {
      let nb = nbArr[k];
      if (nb >= 0 && u32(nb) != i) {
        let dPos = panels[u32(nb)].cen_pad.xyz - cen;
        let du = dot(dPos, e1);
        let dv = dot(dPos, e2);
        let dPhi = phiX[u32(nb)] - phiI;
        let w = nbWeights[k] / (du * du + dv * dv + 1e-6);
        m00 = m00 + w * du * du;
        m01 = m01 + w * du * dv;
        m11 = m11 + w * dv * dv;
        r0 = r0 + w * du * dPhi;
        r1 = r1 + w * dv * dPhi;
      }
    }

    let det = m00 * m11 - m01 * m01;
    var gu: f32 = 0.0;
    var gv: f32 = 0.0;
    if (det > 1e-10) {
      gu = (m11 * r0 - m01 * r1) / det;
      gv = (-m01 * r0 + m00 * r1) / det;
    }

    let vTot = vInfT + gu * e1 + gv * e2;
    let vInfSq = min(dot(vRel, vRel), 900.0);
    let vTotSq = dot(vTot, vTot);
    var cpRaw: f32 = 0.0;
    if (vInfSq > 1e-6 && vTotSq == vTotSq) {
      cpRaw = 1.0 - vTotSq / vInfSq;
    }
    let cpClamped = clamp(cpRaw, -2.6, 1.0);
    let rho = u.cgRho.w;
    let pDyn = 0.5 * rho * vInfSq * cpClamped;

    let qRef = u.fwdQRef.w;
    let meshTri = u32(pan.v2_meshTri.w + 0.5);
    if (qRef > 1e-4) {
      triCp[meshTri] = clamp(pDyn / qRef, -2.5, 1.0);
    } else {
      triCp[meshTri] = 0.0;
    }

    fVec = (-pDyn * area) * n;
    tVec = cross(cen - u.cgRho.xyz, fVec);

    let sideF = dot(fVec, u.portMisc.xyz);
    let localX = dot(cen - u.originWake.xyz, u.fwdQRef.xyz);
    sideAcc = sideF;
    mXAcc = sideF * localX;
  }

  let l = lid.x;
  smemForceSide[l] = vec4<f32>(fVec, sideAcc);
  smemTorqueMx[l] = vec4<f32>(tVec, mXAcc);
  workgroupBarrier();

  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemForceSide[l] = smemForceSide[l] + smemForceSide[l + stride];
      smemTorqueMx[l] = smemTorqueMx[l] + smemTorqueMx[l + stride];
    }
    workgroupBarrier();
  }

  if (l == 0u) {
    wgOut[wid.x].force_side = smemForceSide[0];
    wgOut[wid.x].torque_mX = smemTorqueMx[0];
  }
}
`,Ze=1600,Et=128,pn=Math.ceil(Ze/64),yt=32,zt=16,mn=20,gn=1/(4*Math.PI);class ra{constructor(e){b(this,"triCpBuffer");b(this,"device");b(this,"uniformBuffer");b(this,"uniformData",new Float32Array(mn));b(this,"panelsBuffer");b(this,"kuttaBuffer");b(this,"matABuffer");b(this,"matBSigmaBuffer");b(this,"workVecsBuffer");b(this,"scalarsBuffer");b(this,"wgOutBuffer");b(this,"wgReadbackBuffer");b(this,"phiReadbackBuffer");b(this,"bg0");b(this,"bgForce");b(this,"pAssemble");b(this,"pFinalizeRows");b(this,"pBicgInit");b(this,"pBicgInitScalars");b(this,"pBicgUpdateP");b(this,"pBicgMatvecV");b(this,"pBicgReduceAlpha");b(this,"pBicgUpdateS");b(this,"pBicgMatvecT");b(this,"pBicgReduceOmega");b(this,"pBicgStepXR");b(this,"pBicgReduceRho");b(this,"pClearCp");b(this,"pComputeForces");b(this,"panelUploadF32",new Float32Array(Ze*yt));b(this,"panelUploadI32",new Int32Array(this.panelUploadF32.buffer));b(this,"kuttaUploadF32",new Float32Array(Et*zt));b(this,"kuttaUploadU32",new Uint32Array(this.kuttaUploadF32.buffer));b(this,"prevPhiByMeshTri",new Float32Array(0));b(this,"phiSeedScratch",new Float32Array(Ze));b(this,"maxMeshTris",4096);b(this,"solveQueue",Promise.resolve());this.device=e;const t=e.createShaderModule({label:"PanelHydro BEM Shaders",code:na}),r=e.createShaderModule({label:"PanelHydro Force Shader",code:aa});for(const[d,p]of[["panelHydro.wgsl",t],["PANEL_FORCE_WGSL",r]])p.getCompilationInfo().then(x=>{for(const g of x.messages)g.type==="error"&&console.error(`[WGSL ${d}:${g.lineNum}:${g.linePos}] ${g.message}`)});const n=(d,p,x)=>e.createBuffer({label:d,size:p,usage:x});this.uniformBuffer=n("Panel Uniforms",mn*4,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),this.panelsBuffer=n("Panel Active",Ze*yt*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.kuttaBuffer=n("Panel Kutta",Et*zt*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.matABuffer=n("Panel MatA",Ze*Ze*4,GPUBufferUsage.STORAGE),this.matBSigmaBuffer=n("Panel MatBSigma",Ze*Ze*4,GPUBufferUsage.STORAGE),this.workVecsBuffer=n("Panel WorkVecs (9xN)",9*Ze*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.scalarsBuffer=n("Panel BiCG Scalars",32,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.triCpBuffer=n("Panel triCp",this.maxMeshTris*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.wgOutBuffer=n("Panel WG Out",pn*8*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),this.wgReadbackBuffer=n("Panel WG Readback",pn*8*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.phiReadbackBuffer=n("Panel phi Readback",Ze*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const s=e.createBindGroupLayout({label:"Panel BG0 Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),l=e.createBindGroupLayout({label:"Panel Force Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});this.bg0=e.createBindGroup({layout:s,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.kuttaBuffer}},{binding:3,resource:{buffer:this.matABuffer}},{binding:4,resource:{buffer:this.matBSigmaBuffer}},{binding:5,resource:{buffer:this.workVecsBuffer}},{binding:6,resource:{buffer:this.scalarsBuffer}}]}),this.bgForce=e.createBindGroup({layout:l,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.workVecsBuffer}},{binding:3,resource:{buffer:this.triCpBuffer}},{binding:4,resource:{buffer:this.wgOutBuffer}}]});const o=e.createPipelineLayout({bindGroupLayouts:[s]}),i=e.createPipelineLayout({bindGroupLayouts:[l]}),u=(d,p,x)=>e.createComputePipeline({label:`Panel:${p}`,layout:x,compute:{module:d,entryPoint:p}});this.pAssemble=u(t,"assembleMatrix",o),this.pFinalizeRows=u(t,"finalizeRows",o),this.pBicgInit=u(t,"bicgInit",o),this.pBicgInitScalars=u(t,"bicgInitScalars",o),this.pBicgUpdateP=u(t,"bicgUpdateP",o),this.pBicgMatvecV=u(t,"bicgMatvecV",o),this.pBicgReduceAlpha=u(t,"bicgReduceAlpha",o),this.pBicgUpdateS=u(t,"bicgUpdateS",o),this.pBicgMatvecT=u(t,"bicgMatvecT",o),this.pBicgReduceOmega=u(t,"bicgReduceOmega",o),this.pBicgStepXR=u(t,"bicgStepXR",o),this.pBicgReduceRho=u(t,"bicgReduceRho",o),this.pClearCp=u(r,"clearTriCp",i),this.pComputeForces=u(r,"computeForces",i)}reset(){this.prevPhiByMeshTri.fill(0),this.device.queue.writeBuffer(this.triCpBuffer,0,new Float32Array(this.maxMeshTris))}uploadCpuCp(e){const t=Math.min(this.maxMeshTris,e.length);this.device.queue.writeBuffer(this.triCpBuffer,0,e.subarray(0,t))}solve(e,t,r,n=Ot(!0),s=16){const l=async()=>{const i=e.triangleCount;this.prevPhiByMeshTri.length!==i&&(this.prevPhiByMeshTri=new Float32Array(i));const u=Xe(t,r),d=Math.hypot(t.velCG.x,t.velCG.y,t.velCG.z),p=Math.hypot(t.omega.x,t.omega.y,t.omega.z),x=Math.max(d,p*s*.25);if(x<.04)return{forceWorld:c(0,0,0),torqueWorld:c(0,0,0),potentialForceWorld:c(0,0,0),separationForceWorld:c(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:new Float32Array(0)};const g=e.positions.length/3,m=new Array(g);for(let P=0;P<g;P++){const Q=c(e.positions[P*3],e.positions[P*3+1],e.positions[P*3+2]);m[P]=ae(u,Be(t.quat,Q))}const h=n.waterLevelZ,w=new Int32Array(i);w.fill(-1);const y=[],M=[],v=[];let B=0;for(let P=0;P<i&&B<Ze;P++){const Q=e.indices[P*3],E=e.indices[P*3+1],W=e.indices[P*3+2];let T=m[Q],O=m[E],G=m[W];if(n.freeSurfaceMirror){if((T.z+O.z+G.z)/3>=h-1e-4)continue;T.z>h&&(T=c(T.x,T.y,h)),O.z>h&&(O=c(O.x,O.y,h)),G.z>h&&(G=c(G.x,G.y,h))}const J=ze(re(O,T),re(G,T)),$=Me(J);if($<1e-8)continue;const j=.5*$,ne=c(J.x/$,J.y/$,J.z/$),U=c((T.x+O.x+G.x)/3,(T.y+O.y+G.y)/3,(T.z+O.z+G.z)/3),be=re(U,t.posCG),we=ae(t.velCG,ze(t.omega,be)),ke=ye(we,ne),pe=B*yt;this.panelUploadF32[pe+0]=T.x,this.panelUploadF32[pe+1]=T.y,this.panelUploadF32[pe+2]=T.z,this.panelUploadF32[pe+3]=j,this.panelUploadF32[pe+4]=O.x,this.panelUploadF32[pe+5]=O.y,this.panelUploadF32[pe+6]=O.z,this.panelUploadF32[pe+7]=ke,this.panelUploadF32[pe+8]=G.x,this.panelUploadF32[pe+9]=G.y,this.panelUploadF32[pe+10]=G.z,this.panelUploadF32[pe+11]=P,this.panelUploadF32[pe+12]=U.x,this.panelUploadF32[pe+13]=U.y,this.panelUploadF32[pe+14]=U.z,this.panelUploadF32[pe+15]=0,this.panelUploadF32[pe+16]=ne.x,this.panelUploadF32[pe+17]=ne.y,this.panelUploadF32[pe+18]=ne.z,this.panelUploadF32[pe+19]=0,this.panelUploadF32[pe+20]=we.x,this.panelUploadF32[pe+21]=we.y,this.panelUploadF32[pe+22]=we.z,this.panelUploadF32[pe+23]=0,this.phiSeedScratch[B]=this.prevPhiByMeshTri[P],w[P]=B,y.push(P),M.push(ne),v.push(j),B++}if(B===0)return{forceWorld:c(0,0,0),torqueWorld:c(0,0,0),potentialForceWorld:c(0,0,0),separationForceWorld:c(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:new Float32Array(0)};for(let P=0;P<B;P++){const Q=y[P],E=P*yt;let W=3;for(let T=0;T<8;T++)this.panelUploadI32[E+24+T]=-1;for(let T=0;T<3;T++){const O=e.smoothNeighbors[Q*3+T],G=O>=0?w[O]:-1;if(this.panelUploadI32[E+24+T]=G,G>=0)for(let J=0;J<3&&W<8;J++){const $=e.smoothNeighbors[O*3+J];if($>=0&&$!==Q){const j=w[$];j>=0&&j!==P&&(this.panelUploadI32[E+24+W]=j,W++)}}}}const f=Be(t.quat,c(1,0,0)),z=Be(t.quat,c(0,1,0)),S=d>.1?We(c(-t.velCG.x,-t.velCG.y,-t.velCG.z)):We(c(-f.x,-f.y,-f.z)),R=[];let C=0,L=0,q=0,_=0,H=0,fe=0;for(const P of e.edges){if(!P.isSharp)continue;const Q=w[P.triL],E=w[P.triR];if(Q<0||E<0)continue;let W=m[P.vA],T=m[P.vB];if(n.freeSurfaceMirror){if(W.z>h&&T.z>h)continue;W.z>h&&(W=c(W.x,W.y,h)),T.z>h&&(T=c(T.x,T.y,h))}const O=re(T,W),G=Me(O);if(G<1e-4)continue;const J=c(O.x/G,O.y/G,O.z/G),$=M[Q],j=M[E],ne=We(ae($,j)),U=c(.5*(W.x+T.x),.5*(W.y+T.y),.5*(W.z+T.z)),be=re(U,t.posCG),we=ae(t.velCG,ze(t.omega,be)),ke=c(-we.x,-we.y,-we.z),pe=Me(ke),Ce=pe>.05?me(ke,1/pe):S,Te=Math.abs(J.z)>.55,Se=ye($,j)<-.15,_e=ye(ne,Ce)>.15;if(Te&&Se&&_e&&R.length<Et){let Pe=Q,Ae=E,Re=We(re($,j));ye(Re,z)<0&&(Pe=E,Ae=Q,Re=c(-Re.x,-Re.y,-Re.z));let Ie=W,Ee=T;const De=We(c(Ce.x,Ce.y,0)),Ne=ze(re(Ee,Ie),De);ye(Ne,Re)<0&&(Ie=T,Ee=W);const Fe=R.length*zt,tt=.08*G+.035;this.kuttaUploadF32[Fe+0]=Ie.x,this.kuttaUploadF32[Fe+1]=Ie.y,this.kuttaUploadF32[Fe+2]=Ie.z,this.kuttaUploadF32[Fe+3]=tt,this.kuttaUploadF32[Fe+4]=Ee.x,this.kuttaUploadF32[Fe+5]=Ee.y,this.kuttaUploadF32[Fe+6]=Ee.z,this.kuttaUploadF32[Fe+7]=0,this.kuttaUploadF32[Fe+8]=De.x,this.kuttaUploadF32[Fe+9]=De.y,this.kuttaUploadF32[Fe+10]=De.z,this.kuttaUploadF32[Fe+11]=0,this.kuttaUploadU32[Fe+12]=Pe,this.kuttaUploadU32[Fe+13]=Ae,this.kuttaUploadU32[Fe+14]=0,this.kuttaUploadU32[Fe+15]=0,R.push({pA:Ie,pB:Ee,panelL:Pe,panelR:Ae,wakeNormal:Re,wakeDir:De,gamma:0})}else if(n.enableSharpEdgeSeparation&&pe>.05){const Pe=We(ze(J,ne)),Ae=ye(we,Pe),Re=.5*(v[Q]+v[E])/G,Ie=G*Math.min(Re,1.2),Ee=Math.sin(.5*P.dihedralRad),De=-.5*$e*n.sharpEdgeCd*Ee*Math.abs(Ae)*Ae*Ie,Ne=De*Pe.x,He=De*Pe.y,Fe=De*Pe.z;C+=Ne,L+=He,q+=Fe,_+=be.y*Fe-be.z*He,H+=be.z*Ne-be.x*Fe,fe+=be.x*He-be.y*Ne}}const se=Math.max(8,s*n.wakeLengthFactor),N=.5*$e*x*x,K=this.uniformData;K[0]=B,K[1]=R.length,K[2]=n.freeSurfaceMirror?1:0,K[3]=h,K[4]=t.posCG.x,K[5]=t.posCG.y,K[6]=t.posCG.z,K[7]=$e,K[8]=u.x,K[9]=u.y,K[10]=u.z,K[11]=se,K[12]=f.x,K[13]=f.y,K[14]=f.z,K[15]=N,K[16]=z.x,K[17]=z.y,K[18]=z.z,K[19]=Math.min(this.maxMeshTris,i),this.device.queue.writeBuffer(this.uniformBuffer,0,K),this.device.queue.writeBuffer(this.panelsBuffer,0,this.panelUploadF32.subarray(0,B*yt)),R.length>0&&this.device.queue.writeBuffer(this.kuttaBuffer,0,this.kuttaUploadF32.subarray(0,R.length*zt)),this.device.queue.writeBuffer(this.workVecsBuffer,0,this.phiSeedScratch.subarray(0,B));const xe=this.device.createCommandEncoder({label:"PanelHydro 3D BEM"}),D=xe.beginComputePass(),X=Math.ceil(B/64),te=Math.ceil(B/8);D.setBindGroup(0,this.bg0),D.setPipeline(this.pAssemble),D.dispatchWorkgroups(te,te),D.setPipeline(this.pFinalizeRows),D.dispatchWorkgroups(X),D.setPipeline(this.pBicgInit),D.dispatchWorkgroups(X),D.setPipeline(this.pBicgInitScalars),D.dispatchWorkgroups(1);const F=Math.min(18,Math.max(8,n.solverIterations));for(let P=0;P<F;P++)D.setPipeline(this.pBicgUpdateP),D.dispatchWorkgroups(X),D.setPipeline(this.pBicgMatvecV),D.dispatchWorkgroups(X),D.setPipeline(this.pBicgReduceAlpha),D.dispatchWorkgroups(1),D.setPipeline(this.pBicgUpdateS),D.dispatchWorkgroups(X),D.setPipeline(this.pBicgMatvecT),D.dispatchWorkgroups(X),D.setPipeline(this.pBicgReduceOmega),D.dispatchWorkgroups(1),D.setPipeline(this.pBicgStepXR),D.dispatchWorkgroups(X),D.setPipeline(this.pBicgReduceRho),D.dispatchWorkgroups(1);D.setBindGroup(0,this.bgForce),D.setPipeline(this.pClearCp),D.dispatchWorkgroups(Math.ceil(Math.min(this.maxMeshTris,i)/64)),D.setPipeline(this.pComputeForces),D.dispatchWorkgroups(X),D.end();const I=X*8*4,V=B*4;xe.copyBufferToBuffer(this.wgOutBuffer,0,this.wgReadbackBuffer,0,I),xe.copyBufferToBuffer(this.workVecsBuffer,0,this.phiReadbackBuffer,0,V),this.device.queue.submit([xe.finish()]),await Promise.all([this.wgReadbackBuffer.mapAsync(GPUMapMode.READ,0,I),this.phiReadbackBuffer.mapAsync(GPUMapMode.READ,0,V)]);const oe=new Float32Array(this.wgReadbackBuffer.getMappedRange(0,I)),ce=new Float32Array(this.phiReadbackBuffer.getMappedRange(0,V));let Z=0,ue=0,ee=0,le=0,de=0,he=0,ge=0,A=0;for(let P=0;P<X;P++){const Q=P*8;Z+=oe[Q+0],ue+=oe[Q+1],ee+=oe[Q+2],le+=oe[Q+3],de+=oe[Q+4],he+=oe[Q+5],ge+=oe[Q+6],A+=oe[Q+7]}let ie=Number.isFinite(Z)&&Number.isFinite(ue)&&Number.isFinite(ee)&&Number.isFinite(de)&&Number.isFinite(he)&&Number.isFinite(ge);this.prevPhiByMeshTri.fill(0);for(let P=0;P<B;P++){const Q=ce[P];Number.isFinite(Q)&&Math.abs(Q)<1e4?this.prevPhiByMeshTri[y[P]]=Q:ie=!1}ie||(this.prevPhiByMeshTri.fill(0),Z=0,ue=0,ee=0,le=0,de=0,he=0,ge=0,A=0);for(const P of R){const Q=ie?ce[P.panelL]-ce[P.panelR]:0;P.gamma=Number.isFinite(Q)?Math.max(-200,Math.min(200,Q)):0}if(this.wgReadbackBuffer.unmap(),this.phiReadbackBuffer.unmap(),R.length>0&&d>.1){let P=0;for(const E of R){const W=Me(re(E.pB,E.pA)),T=c(.5*(E.pA.x+E.pB.x),.5*(E.pA.y+E.pB.y),.5*(E.pA.z+E.pB.z));let O=0;for(const G of R){const J=re(T,G.pA),$=re(T,G.pB),j=ze(G.wakeDir,J),ne=ze(G.wakeDir,$),U=.08*W+.03,be=ye(j,j)+U*U,we=ye(ne,ne)+U*U,ke=me(j,G.gamma*gn/be),pe=me(ne,-G.gamma*gn/we);O+=ye(ae(ke,pe),E.wakeNormal)}P+=.5*$e*Math.abs(E.gamma*O)*W}const Q=-(Z*-S.x+ue*-S.y+ee*-S.z);if(P>Q){const E=P-Math.max(0,Q);Z+=S.x*E,ue+=S.y*E,ee+=S.z*E}}const ve=C*z.x+L*z.y+q*z.z,k=le+ve,Y=Math.abs(k)>50?A/k:Number.NaN;return{forceWorld:c(Z+C,ue+L,ee+q),torqueWorld:c(de+_,he+H,ge+fe),potentialForceWorld:c(Z,ue,ee),separationForceWorld:c(C,L,q),clrLocalX:Y,activePanelCount:B,kuttaEdges:R,triCp:new Float32Array(0)}},o=this.solveQueue.then(l,l);return this.solveQueue=o.catch(()=>{}),o}}const vn=zn(0),xn=Ht(!1);function Ut(a,e,t,r=0){const n=e.totalMassKg*Ue,s=At(t,r,0),l=Math.max(4,a.bounds.max.z-a.bounds.min.z+4);let o=-l,i=l;for(let x=0;x<34;x++){const g=.5*(o+i),m=Tt(c(0,0,g),s,e);ft(a,m,e,vn,0,xn).buoyancyForceZ>n?o=g:i=g}const u=.5*(o+i),d=Tt(c(0,0,u),s,e),p=ft(a,d,e,vn,0,xn);return{zEq:u,hydro:p}}function bt(a,e,t=160,r=5){var w;const n=e.totalMassKg*Ue,s=[];for(let y=0;y<=t;y+=r){const M=y*Math.PI/180,{zEq:v,hydro:B}=Ut(a,e,M,0),f=-B.torqueWorld.x/n;s.push({heelDeg:y,gzMeters:f,eqZOffset:v,submergedVolume:B.submergedVolume})}const l=1.5*Math.PI/180,o=Ut(a,e,l,0),i=Ut(a,e,-l,0),u=-o.hydro.torqueWorld.x/n,d=-i.hydro.torqueWorld.x/n,p=(u-d)/(2*l);let x=-1/0,g=0,m=t,h=!1;for(let y=0;y<s.length;y++){const M=s[y];if(M.gzMeters>x&&(x=M.gzMeters,g=M.heelDeg),!h&&y>0&&M.gzMeters<=0&&s[y-1].gzMeters>0){const v=s[y-1],B=v.gzMeters/(v.gzMeters-M.gzMeters);m=v.heelDeg+B*(M.heelDeg-v.heelDeg),h=!0}}return{equilibriumZ:((w=s[0])==null?void 0:w.eqZOffset)??0,gmMeters:p,maxGZ:x,angleOfMaxGZDeg:g,vanishingAngleDeg:m,curve:s}}class ia{constructor(e){b(this,"yaw",-.65);b(this,"pitch",.28);b(this,"distance",45);b(this,"targetOffset",c(0,0,1.5));b(this,"followTarget",c(0,0,0));b(this,"isDragging",!1);b(this,"isPanning",!1);b(this,"lastX",0);b(this,"lastY",0);b(this,"onPointerDown",e=>{this.isDragging=!0,this.isPanning=e.button===2||e.shiftKey,this.lastX=e.clientX,this.lastY=e.clientY,this.canvas.setPointerCapture(e.pointerId)});b(this,"onPointerMove",e=>{if(!this.isDragging)return;const t=e.clientX-this.lastX,r=e.clientY-this.lastY;if(this.lastX=e.clientX,this.lastY=e.clientY,this.isPanning){const n=this.distance*.0014,s=Math.sin(this.yaw),l=Math.cos(this.yaw);this.targetOffset.x+=s*t*n,this.targetOffset.y-=l*t*n,this.targetOffset.z+=r*n}else this.yaw-=t*.0065,this.pitch=Math.max(-1.25,Math.min(1.45,this.pitch+r*.0065))});b(this,"onPointerUp",()=>{this.isDragging=!1});b(this,"onWheel",e=>{e.preventDefault();const t=Math.exp(e.deltaY*.0011);this.distance=Math.max(4,Math.min(220,this.distance*t))});this.canvas=e,e.addEventListener("pointerdown",this.onPointerDown),window.addEventListener("pointermove",this.onPointerMove),window.addEventListener("pointerup",this.onPointerUp),e.addEventListener("wheel",this.onWheel,{passive:!1}),e.addEventListener("contextmenu",t=>t.preventDefault())}setFrameForVessel(e){this.distance=Math.max(14,e*1.45),this.yaw=-.68,this.pitch=.26,this.targetOffset=c(0,0,e*.05)}getEye(){const e=Math.cos(this.pitch),t=Math.sin(this.pitch),r=Math.cos(this.yaw),n=Math.sin(this.yaw),s=this.followTarget.x+this.targetOffset.x,l=this.followTarget.y+this.targetOffset.y,o=this.followTarget.z+this.targetOffset.z;return c(s+this.distance*e*r,l+this.distance*e*n,o+this.distance*t)}getViewProj(e){const t=this.getEye(),r=c(this.followTarget.x+this.targetOffset.x,this.followTarget.y+this.targetOffset.y,this.followTarget.z+this.targetOffset.z),n=An(t,r,c(0,0,1)),s=Dn(48*Math.PI/180,e,.2,800);return{viewProj:Tn(s,n),eye:t}}}const sa=`// Minimal raw WebGPU render shaders (Z-up right-handed coordinates):
// 1. Hull shader (zero-copy triMetricsBuffer for hydrostatic + wake pressure / submergence / wireframe)
// 2. Rig (masts & spars) shader
// 3. Ocean wave surface shader (ambient 4-wave swell + zero-copy 128x128 GPU Kelvin wake!)
// 4. Debug 3D line-list shader (CG/CB markers, force vectors, mass boxes, sharp edges)

const WAKE_N: u32 = 128u;
const WAKE_MASK: u32 = 127u;

struct WaveUniform {
  params0: vec4<f32>, // (dirX, dirY, ampScaled, k)
  params1: vec4<f32>, // (omega, phase, 0, 0)
};

struct SceneUniforms {
  viewProj: mat4x4<f32>,
  hullModel: mat4x4<f32>,
  cameraPos: vec4<f32>,   // xyz = eye, w = time
  sunDir: vec4<f32>,      // xyz = normalized sun dir, w = vizMode (0=natural, 1=pressure, 2=submergence+wire)
  waterParams: vec4<f32>, // x = waterAlpha, y = maxPressureScalePa, z = gridOriginX, w = gridOriginY
  wakeRender: vec4<f32>,  // x = wakeDomainSize, y = wakeDx, z = wakeHeatmap (0/1), w = wakeEnabled (0/1)
  shipPos: vec4<f32>,     // x = shipWorldX, y = shipWorldY, z = wakeColorScaleM, w = 0
  waves: array<WaveUniform, 4>,
};

@group(0) @binding(0) var<uniform> scene: SceneUniforms;
@group(0) @binding(1) var<storage, read> triMetrics: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> wakeEtaBands: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read> triCp: array<f32>;
@group(0) @binding(4) var<storage, read> sailPanelCp: array<f32>;

// ============================================================================
// 1. Hull Shader
// ============================================================================
struct HullVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) bary: vec3<f32>,
};

struct HullVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) bary: vec3<f32>,
  @location(3) @interpolate(flat) triIdx: u32,
};

@vertex
fn vsHull(in: HullVertIn, @builtin(vertex_index) vIdx: u32) -> HullVertOut {
  var out: HullVertOut;
  let wp = scene.hullModel * vec4<f32>(in.pos, 1.0);
  out.clipPos = scene.viewProj * wp;
  out.worldPos = wp.xyz;
  out.worldNormal = normalize((scene.hullModel * vec4<f32>(in.normal, 0.0)).xyz);
  out.bary = in.bary;
  out.triIdx = vIdx / 3u;
  return out;
}

fn pressureHeatmap(tIn: f32) -> vec3<f32> {
  let t = clamp(tIn, 0.0, 1.0);
  let c0 = vec3<f32>(0.08, 0.28, 0.65);
  let c1 = vec3<f32>(0.06, 0.72, 0.78);
  let c2 = vec3<f32>(0.96, 0.85, 0.22);
  let c3 = vec3<f32>(0.92, 0.20, 0.16);
  if (t < 0.33) {
    return mix(c0, c1, t / 0.33);
  } else if (t < 0.66) {
    return mix(c1, c2, (t - 0.33) / 0.33);
  }
  return mix(c2, c3, (t - 0.66) / 0.34);
}

@fragment
fn fsHull(in: HullVertOut) -> @location(0) vec4<f32> {
  let n = normalize(in.worldNormal);
  let sun = normalize(scene.sunDir.xyz);
  let viewDir = normalize(scene.cameraPos.xyz - in.worldPos);

  let ndl = max(dot(n, sun), 0.0);
  let hemi = 0.5 + 0.5 * n.z;
  let lighting = 0.28 + 0.22 * hemi + 0.65 * ndl;
  let halfVec = normalize(sun + viewDir);
  let spec = pow(max(dot(n, halfVec), 0.0), 32.0) * 0.18;

  let metric = triMetrics[in.triIdx];
  let subFrac = metric.x;
  let meanP = metric.y;
  let vizMode = u32(scene.sunDir.w + 0.5);

  var baseColor = vec3<f32>(0.62, 0.45, 0.29);

  if (vizMode == 0u) {
    let dryCol = vec3<f32>(0.68, 0.52, 0.34);
    let wetCol = vec3<f32>(0.45, 0.19, 0.15);
    baseColor = mix(dryCol, wetCol, smoothstep(0.05, 0.65, subFrac));
    let deckMask = smoothstep(0.72, 0.92, n.z);
    baseColor = mix(baseColor, vec3<f32>(0.76, 0.67, 0.52), deckMask * (1.0 - subFrac));
  } else if (vizMode == 1u) {
    let pNorm = meanP / max(1000.0, scene.waterParams.y);
    let pCol = pressureHeatmap(pNorm);
    let dryCol = vec3<f32>(0.24, 0.27, 0.32);
    baseColor = mix(dryCol, pCol, smoothstep(0.0, 0.08, subFrac));
  } else if (vizMode == 2u) {
    let dryCol = vec3<f32>(0.24, 0.27, 0.32);
    let fullWetCol = vec3<f32>(0.10, 0.48, 0.72);
    let partialCol = vec3<f32>(0.15, 0.92, 0.85);
    if (subFrac <= 0.001) {
      baseColor = dryCol;
    } else if (subFrac < 0.995) {
      baseColor = partialCol;
    } else {
      baseColor = fullWetCol;
    }
  } else {
    // vizMode == 3: 3D Panel BEM Dynamic Pressure Coefficient Cp (blue suction <-> slate 0 <-> red stagnation)
    let cp = clamp(triCp[in.triIdx], -1.6, 1.0);
    let dryCol = vec3<f32>(0.20, 0.23, 0.28);
    let neutralCol = vec3<f32>(0.42, 0.47, 0.54);
    let suctionCol = vec3<f32>(0.04, 0.62, 0.98);
    let deepSuctionCol = vec3<f32>(0.10, 0.22, 0.96);
    let highPCol = vec3<f32>(0.98, 0.58, 0.12);
    let stagCol = vec3<f32>(0.95, 0.16, 0.14);
    var cpCol = neutralCol;
    if (cp >= 0.0) {
      cpCol = select(mix(neutralCol, highPCol, cp * 2.0), mix(highPCol, stagCol, (cp - 0.5) * 2.0), cp > 0.5);
    } else {
      let mag = min(1.0, -cp / 1.4);
      cpCol = select(mix(neutralCol, suctionCol, mag * 2.0), mix(suctionCol, deepSuctionCol, (mag - 0.5) * 2.0), mag > 0.5);
    }
    baseColor = mix(dryCol, cpCol, smoothstep(0.0, 0.08, subFrac));
  }

  var color = baseColor * lighting + vec3<f32>(spec);

  if (vizMode >= 1u) {
    let minBary = min(in.bary.x, min(in.bary.y, in.bary.z));
    let fw = fwidth(minBary);
    let edge = 1.0 - smoothstep(0.0, fw * 1.45, minBary);
    let wireCol = select(vec3<f32>(0.05, 0.08, 0.12), vec3<f32>(0.92, 0.96, 1.0), vizMode == 2u);
    let wireAlpha = select(0.24, 0.45, vizMode == 2u);
    color = mix(color, wireCol, edge * wireAlpha);
  }

  return vec4<f32>(color, 1.0);
}

// ============================================================================
// 2. Rig (Masts & Spars) Shader
// ============================================================================
struct RigVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
};

struct RigVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldNormal: vec3<f32>,
};

@vertex
fn vsRig(in: RigVertIn) -> RigVertOut {
  var out: RigVertOut;
  let wp = scene.hullModel * vec4<f32>(in.pos, 1.0);
  out.clipPos = scene.viewProj * wp;
  out.worldNormal = normalize((scene.hullModel * vec4<f32>(in.normal, 0.0)).xyz);
  return out;
}

@fragment
fn fsRig(in: RigVertOut) -> @location(0) vec4<f32> {
  let n = normalize(in.worldNormal);
  let sun = normalize(scene.sunDir.xyz);
  let lit = 0.35 + 0.65 * max(dot(n, sun), 0.0);
  return vec4<f32>(vec3<f32>(0.74, 0.60, 0.40) * lit, 1.0);
}

// ============================================================================
// 2b. 3D Sail Cloth Shader (Double-Sided Canvas + Zero-Copy Aero deltaCp Heatmap)
// ============================================================================
struct SailVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) panelAndUv: vec3<f32>, // x = panelIdx (f32), yz = local quad uv for subtle cloth seams
};

struct SailVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldNormal: vec3<f32>,
  @location(1) @interpolate(flat) panelIdx: u32,
  @location(2) quadUv: vec2<f32>,
};

@vertex
fn vsSail(in: SailVertIn) -> SailVertOut {
  var out: SailVertOut;
  let wp = scene.hullModel * vec4<f32>(in.pos, 1.0);
  out.clipPos = scene.viewProj * wp;
  out.worldNormal = normalize((scene.hullModel * vec4<f32>(in.normal, 0.0)).xyz);
  out.panelIdx = u32(in.panelAndUv.x + 0.5);
  out.quadUv = in.panelAndUv.yz;
  return out;
}

@fragment
fn fsSail(in: SailVertOut, @builtin(front_facing) isFront: bool) -> @location(0) vec4<f32> {
  let nRaw = normalize(in.worldNormal);
  let n = select(-nRaw, nRaw, isFront);
  let sun = normalize(scene.sunDir.xyz);
  // Translucent backlit cloth illumination (sun transmits warmly through thin canvas)
  let ndlFront = max(dot(n, sun), 0.0);
  let ndlBack = max(dot(-n, sun), 0.0) * 0.45;
  let lighting = 0.40 + 0.58 * ndlFront + ndlBack;

  let vizMode = u32(scene.sunDir.w + 0.5);
  var baseCol = vec3<f32>(0.93, 0.89, 0.79);

  if (vizMode == 3u) {
    // Coupled Aero + Hydro Cp visualization: color each sail panel by |deltaCp| load intensity!
    let cp = sailPanelCp[in.panelIdx];
    let mag = clamp(abs(cp) / 1.8, 0.0, 1.0);
    let lowCol = vec3<f32>(0.34, 0.40, 0.48);
    let midCol = vec3<f32>(0.10, 0.76, 0.86);
    let hiCol = vec3<f32>(0.98, 0.62, 0.14);
    let maxCol = vec3<f32>(0.95, 0.18, 0.18);
    if (mag < 0.35) {
      baseCol = mix(lowCol, midCol, mag / 0.35);
    } else if (mag < 0.70) {
      baseCol = mix(midCol, hiCol, (mag - 0.35) / 0.35);
    } else {
      baseCol = mix(hiCol, maxCol, (mag - 0.70) / 0.30);
    }
  } else {
    // Subtle sailcloth panel seams
    let seamX = min(in.quadUv.x, 1.0 - in.quadUv.x);
    let seamY = min(in.quadUv.y, 1.0 - in.quadUv.y);
    let seam = 1.0 - smoothstep(0.0, 0.045, min(seamX, seamY));
    baseCol = mix(baseCol, vec3<f32>(0.76, 0.71, 0.62), seam * 0.25);
  }

  return vec4<f32>(baseCol * lighting, 1.0);
}

// ============================================================================
// 3. Ocean Surface Shader (Ambient Swell + Zero-Copy 128x128 GPU Kelvin Wake)
// ============================================================================
fn sampleWakeSurface(wx: f32, wy: f32) -> f32 {
  if (scene.wakeRender.w < 0.5) { return 0.0; }
  let L = scene.wakeRender.x;
  let halfL = L * 0.5;
  let dxRel = abs(wx - scene.shipPos.x);
  let dyRel = abs(wy - scene.shipPos.y);
  let boxDist = max(dxRel, dyRel);
  if (boxDist >= halfL) { return 0.0; }

  // Smooth fade near outer edge of the Kelvin wake box
  let fade = 1.0 - smoothstep(halfL * 0.78, halfL * 0.98, boxDist);

  let invDx = 1.0 / max(1e-4, scene.wakeRender.y);
  let nF = f32(WAKE_N);
  var gx = (wx * invDx) % nF;
  var gy = (wy * invDx) % nF;
  if (gx < 0.0) { gx = gx + nF; }
  if (gy < 0.0) { gy = gy + nF; }

  let fxFloor = floor(gx);
  let fyFloor = floor(gy);
  let ix0 = u32(fxFloor) & WAKE_MASK;
  let iy0 = u32(fyFloor) & WAKE_MASK;
  let ix1 = (ix0 + 1u) & WAKE_MASK;
  let iy1 = (iy0 + 1u) & WAKE_MASK;
  let fx = gx - fxFloor;
  let fy = gy - fyFloor;

  let v00 = wakeEtaBands[iy0 * WAKE_N + ix0].w;
  let v10 = wakeEtaBands[iy0 * WAKE_N + ix1].w;
  let v01 = wakeEtaBands[iy1 * WAKE_N + ix0].w;
  let v11 = wakeEtaBands[iy1 * WAKE_N + ix1].w;
  let h = mix(mix(v00, v10, fx), mix(v01, v11, fx), fy);
  return h * fade;
}

struct WaterVertIn {
  @location(0) localXY: vec2<f32>,
};

struct WaterVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) distFromCenter: f32,
  @location(3) wakeEta: f32,
};

@vertex
fn vsWater(in: WaterVertIn) -> WaterVertOut {
  var out: WaterVertOut;
  let wx = in.localXY.x + scene.waterParams.z;
  let wy = in.localXY.y + scene.waterParams.w;
  let time = scene.cameraPos.w;

  var eta: f32 = 0.0;
  var dEtaDx: f32 = 0.0;
  var dEtaDy: f32 = 0.0;
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = scene.waves[i].params0;
    let p1 = scene.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let k = p0.w;
      let theta = k * (p0.x * wx + p0.y * wy) - p1.x * time + p1.y;
      eta = eta + amp * cos(theta);
      let ds = -amp * k * sin(theta);
      dEtaDx = dEtaDx + ds * p0.x;
      dEtaDy = dEtaDy + ds * p0.y;
    }
  }

  let wakeH = sampleWakeSurface(wx, wy);
  let eps = max(0.25, scene.wakeRender.y * 0.8);
  if (scene.wakeRender.w > 0.5) {
    let wPx = sampleWakeSurface(wx + eps, wy);
    let wMx = sampleWakeSurface(wx - eps, wy);
    let wPy = sampleWakeSurface(wx, wy + eps);
    let wMy = sampleWakeSurface(wx, wy - eps);
    dEtaDx = dEtaDx + (wPx - wMx) / (2.0 * eps);
    dEtaDy = dEtaDy + (wPy - wMy) / (2.0 * eps);
  }

  let wp = vec3<f32>(wx, wy, eta + wakeH);
  out.clipPos = scene.viewProj * vec4<f32>(wp, 1.0);
  out.worldPos = wp;
  out.worldNormal = normalize(vec3<f32>(-dEtaDx, -dEtaDy, 1.0));
  out.distFromCenter = length(in.localXY);
  out.wakeEta = wakeH;
  return out;
}

@fragment
fn fsWater(in: WaterVertOut) -> @location(0) vec4<f32> {
  // Sample high-res per-pixel wake height & gradient for razor-sharp Kelvin V-crests!
  let wx = in.worldPos.x;
  let wy = in.worldPos.y;
  var wakeH = in.wakeEta;
  var n = normalize(in.worldNormal);

  if (scene.wakeRender.w > 0.5) {
    wakeH = sampleWakeSurface(wx, wy);
    let eps = max(0.18, scene.wakeRender.y * 0.65);
    let wPx = sampleWakeSurface(wx + eps, wy);
    let wMx = sampleWakeSurface(wx - eps, wy);
    let wPy = sampleWakeSurface(wx, wy + eps);
    let wMy = sampleWakeSurface(wx, wy - eps);
    let gWake = vec2<f32>((wPx - wMx) / (2.0 * eps), (wPy - wMy) / (2.0 * eps));
    n = normalize(vec3<f32>(in.worldNormal.x - gWake.x * 0.9, in.worldNormal.y - gWake.y * 0.9, in.worldNormal.z));
  }

  let sun = normalize(scene.sunDir.xyz);
  let viewDir = normalize(scene.cameraPos.xyz - in.worldPos);

  let fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  let deepCol = vec3<f32>(0.03, 0.14, 0.25);
  let skyCol = vec3<f32>(0.36, 0.56, 0.74);

  let halfVec = normalize(sun + viewDir);
  let sunSpec = pow(max(dot(n, halfVec), 0.0), 80.0) * 0.85;

  // Subtle metric grid lines on the waterplane (every 5 meters)
  let gx = abs(fract(wx * 0.2 + 0.5) - 0.5);
  let gy = abs(fract(wy * 0.2 + 0.5) - 0.5);
  let gridLine = 1.0 - smoothstep(0.0, 0.018, min(gx, gy));
  let gridFade = 1.0 - smoothstep(35.0, 125.0, in.distFromCenter);

  var col = mix(deepCol, skyCol, 0.18 + 0.65 * fresnel) + vec3<f32>(sunSpec);
  col = mix(col, vec3<f32>(0.45, 0.75, 0.90), gridLine * gridFade * 0.14);

  let scaleM = max(0.08, scene.shipPos.z);
  let normWake = clamp(wakeH / scaleM, -1.0, 1.0);

  if (scene.wakeRender.z > 0.5) {
    // High-contrast Kelvin wake elevation overlay: deep cyan/blue troughs, bright amber/red crests
    let troughCol = vec3<f32>(0.05, 0.35, 0.95);
    let crestCol = vec3<f32>(0.98, 0.55, 0.14);
    let tint = select(troughCol, crestCol, normWake >= 0.0);
    let mag = smoothstep(0.04, 0.85, abs(normWake));
    col = mix(col, tint, mag * 0.82);
  } else if (scene.wakeRender.w > 0.5) {
    // Natural crest foam / bright cyan-white Kelvin wake glint
    let crestFoam = smoothstep(0.18, 0.95, normWake);
    let troughShade = smoothstep(0.18, 0.95, -normWake);
    col = mix(col, vec3<f32>(0.82, 0.93, 0.98), crestFoam * 0.58);
    col = mix(col, vec3<f32>(0.01, 0.08, 0.18), troughShade * 0.38);
  }

  let edgeFade = 1.0 - smoothstep(105.0, 160.0, in.distFromCenter);
  let alpha = clamp(scene.waterParams.x * (0.74 + 0.26 * fresnel) + abs(normWake) * 0.15, 0.10, 0.97) * edgeFade;
  return vec4<f32>(col, alpha);
}

// ============================================================================
// 4. Debug 3D Line-List Shader
// ============================================================================
struct LineVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) color: vec3<f32>,
};

struct LineVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) color: vec3<f32>,
};

@vertex
fn vsLines(in: LineVertIn) -> LineVertOut {
  var out: LineVertOut;
  out.clipPos = scene.viewProj * vec4<f32>(in.pos, 1.0);
  out.color = in.color;
  return out;
}

@fragment
fn fsLines(in: LineVertOut) -> @location(0) vec4<f32> {
  return vec4<f32>(in.color, 1.0);
}
`,yn=84,bn=24e3;class oa{constructor(e){b(this,"device");b(this,"context");b(this,"format");b(this,"msaaTexture");b(this,"depthTexture");b(this,"width",1);b(this,"height",1);b(this,"sceneUniformBuffer");b(this,"sceneData",new Float32Array(yn));b(this,"waveScratch",new Float32Array(32));b(this,"bindGroupLayout");b(this,"sceneBindGroup");b(this,"hullPipeline");b(this,"rigPipeline");b(this,"sailPipeline");b(this,"waterPipeline");b(this,"linePipeline");b(this,"hullVertexBuffer");b(this,"hullVertexCount",0);b(this,"rigVertexBuffer");b(this,"rigIndexBuffer");b(this,"rigIndexCount",0);b(this,"sailVertexBuffer");b(this,"sailVertexCount",0);b(this,"waterVertexBuffer");b(this,"waterIndexBuffer");b(this,"waterIndexCount",0);b(this,"lineVertexBuffer");b(this,"lineData",new Float32Array(bn*6));b(this,"lineVertCount",0);b(this,"currentHullMesh");this.canvas=e}async init(){if(!navigator.gpu)throw new Error("WebGPU is not supported in this browser. Please use Chrome or Edge with WebGPU enabled.");const e=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!e)throw new Error("Failed to acquire a WebGPU GPUAdapter.");this.device=await e.requestDevice(),this.device.addEventListener("uncapturederror",l=>{console.error("[WebGPU Uncaptured Error]",l.error.message)});const t=this.canvas.getContext("webgpu");if(!t)throw new Error("Failed to create WebGPU canvas context.");this.context=t,this.format=navigator.gpu.getPreferredCanvasFormat(),this.context.configure({device:this.device,format:this.format,alphaMode:"premultiplied"}),this.sceneUniformBuffer=this.device.createBuffer({label:"Scene Uniforms",size:yn*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.bindGroupLayout=this.device.createBindGroupLayout({label:"Scene BindGroupLayout",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]});const r=this.device.createShaderModule({label:"WindSim Render Shaders",code:sa}),n=this.device.createPipelineLayout({bindGroupLayouts:[this.bindGroupLayout]}),s=4;this.hullPipeline=this.device.createRenderPipeline({label:"Hull Pipeline",layout:n,vertex:{module:r,entryPoint:"vsHull",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},fragment:{module:r,entryPoint:"fsHull",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:s}}),this.rigPipeline=this.device.createRenderPipeline({label:"Rig Pipeline",layout:n,vertex:{module:r,entryPoint:"vsRig",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:r,entryPoint:"fsRig",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:s}}),this.sailPipeline=this.device.createRenderPipeline({label:"Sail Cloth Pipeline",layout:n,vertex:{module:r,entryPoint:"vsSail",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},fragment:{module:r,entryPoint:"fsSail",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:s}}),this.waterPipeline=this.device.createRenderPipeline({label:"Ocean Pipeline",layout:n,vertex:{module:r,entryPoint:"vsWater",buffers:[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}]},fragment:{module:r,entryPoint:"fsWater",targets:[{format:this.format,blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less"},multisample:{count:s}}),this.linePipeline=this.device.createRenderPipeline({label:"Debug Lines Pipeline",layout:n,vertex:{module:r,entryPoint:"vsLines",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:r,entryPoint:"fsLines",targets:[{format:this.format}]},primitive:{topology:"line-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less-equal"},multisample:{count:s}}),this.lineVertexBuffer=this.device.createBuffer({label:"Debug Lines VB",size:this.lineData.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.buildWaterGrid(160,340),this.resizeIfNeeded()}buildWaterGrid(e,t){const r=[],n=[],s=t*.5;for(let u=0;u<=e;u++)for(let d=0;d<=e;d++){const p=d/e*2-1,x=u/e*2-1,g=Math.sign(p)*Math.pow(Math.abs(p),1.55)*s,m=Math.sign(x)*Math.pow(Math.abs(x),1.55)*s;r.push(g,m)}const l=e+1;for(let u=0;u<e;u++)for(let d=0;d<e;d++){const p=u*l+d,x=p+1,g=p+l+1,m=p+l;n.push(p,x,g,p,g,m)}const o=new Float32Array(r),i=new Uint32Array(n);this.waterIndexCount=i.length,this.waterVertexBuffer=this.device.createBuffer({label:"Water Grid VB",size:o.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.waterVertexBuffer,0,o),this.waterIndexBuffer=this.device.createBuffer({label:"Water Grid IB",size:i.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.waterIndexBuffer,0,i)}updateHullVertices(e){if(!this.hullVertexBuffer)return;const t=e.triangleCount,r=new Float32Array(t*3*9),n=[[1,0,0],[0,1,0],[0,0,1]];for(let s=0;s<t;s++)for(let l=0;l<3;l++){const o=e.indices[s*3+l],i=(s*3+l)*9;r[i+0]=e.positions[o*3+0],r[i+1]=e.positions[o*3+1],r[i+2]=e.positions[o*3+2],r[i+3]=e.normals[o*3+0],r[i+4]=e.normals[o*3+1],r[i+5]=e.normals[o*3+2],r[i+6]=n[l][0],r[i+7]=n[l][1],r[i+8]=n[l][2]}this.device.queue.writeBuffer(this.hullVertexBuffer,0,r)}updateRigAndSailMeshes(e,t){var s,l,o;const r=e.positions.length/3;if(this.rigIndexCount=e.indices.length,r>0&&this.rigIndexCount>0){const i=new Float32Array(r*6);for(let u=0;u<r;u++)i[u*6+0]=e.positions[u*3+0],i[u*6+1]=e.positions[u*3+1],i[u*6+2]=e.positions[u*3+2],i[u*6+3]=e.normals[u*3+0],i[u*6+4]=e.normals[u*3+1],i[u*6+5]=e.normals[u*3+2];(!this.rigVertexBuffer||this.rigVertexBuffer.size!==i.byteLength)&&((s=this.rigVertexBuffer)==null||s.destroy(),this.rigVertexBuffer=this.device.createBuffer({label:"Rig VB",size:i.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.rigVertexBuffer,0,i),(!this.rigIndexBuffer||this.rigIndexBuffer.size!==e.indices.byteLength)&&((l=this.rigIndexBuffer)==null||l.destroy(),this.rigIndexBuffer=this.device.createBuffer({label:"Rig IB",size:e.indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.rigIndexBuffer,0,e.indices)}else this.rigIndexCount=0;const n=t.panels.length;if(this.sailVertexCount=n*6,n>0){const i=new Float32Array(this.sailVertexCount*9),u=[[0,0,0],[1,1,0],[2,1,1],[0,0,0],[2,1,1],[3,0,1]];for(let d=0;d<n;d++){const p=t.panels[d],x=[p.v00,p.v10,p.v11,p.v01];for(let g=0;g<6;g++){const[m,h,w]=u[g],y=x[m],M=(d*6+g)*9;i[M+0]=t.positions[y*3+0],i[M+1]=t.positions[y*3+1],i[M+2]=t.positions[y*3+2],i[M+3]=t.normals[y*3+0],i[M+4]=t.normals[y*3+1],i[M+5]=t.normals[y*3+2],i[M+6]=d,i[M+7]=h,i[M+8]=w}}(!this.sailVertexBuffer||this.sailVertexBuffer.size!==i.byteLength)&&((o=this.sailVertexBuffer)==null||o.destroy(),this.sailVertexBuffer=this.device.createBuffer({label:"Sail Cloth VB",size:i.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.sailVertexBuffer,0,i)}}setVesselMeshes(e,t,r,n,s,l,o){var u;this.currentHullMesh=e,(u=this.hullVertexBuffer)==null||u.destroy();const i=e.triangleCount;this.hullVertexCount=i*3,this.hullVertexBuffer=this.device.createBuffer({label:"Hull Expanded VB",size:this.hullVertexCount*9*4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.updateHullVertices(e),this.updateRigAndSailMeshes(t,r),this.sceneBindGroup=this.device.createBindGroup({label:"Scene BindGroup",layout:this.bindGroupLayout,entries:[{binding:0,resource:{buffer:this.sceneUniformBuffer}},{binding:1,resource:{buffer:n}},{binding:2,resource:{buffer:s}},{binding:3,resource:{buffer:l}},{binding:4,resource:{buffer:o}}]})}resizeIfNeeded(){var n,s;const e=Math.min(window.devicePixelRatio||1,2),t=Math.max(1,Math.floor(this.canvas.clientWidth*e)),r=Math.max(1,Math.floor(this.canvas.clientHeight*e));t===this.width&&r===this.height&&this.depthTexture&&this.msaaTexture||(this.width=t,this.height=r,this.canvas.width=t,this.canvas.height=r,(n=this.msaaTexture)==null||n.destroy(),(s=this.depthTexture)==null||s.destroy(),this.msaaTexture=this.device.createTexture({label:"MSAA Color",size:[t,r],sampleCount:4,format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),this.depthTexture=this.device.createTexture({label:"Depth Texture",size:[t,r],sampleCount:4,format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT}))}pushLine(e,t,r,n,s){if(this.lineVertCount+2>bn)return;const l=this.lineVertCount*6;this.lineData[l+0]=e.x,this.lineData[l+1]=e.y,this.lineData[l+2]=e.z,this.lineData[l+3]=r,this.lineData[l+4]=n,this.lineData[l+5]=s,this.lineData[l+6]=t.x,this.lineData[l+7]=t.y,this.lineData[l+8]=t.z,this.lineData[l+9]=r,this.lineData[l+10]=n,this.lineData[l+11]=s,this.lineVertCount+=2}pushCross(e,t,r,n,s){this.pushLine(c(e.x-t,e.y,e.z),c(e.x+t,e.y,e.z),r,n,s),this.pushLine(c(e.x,e.y-t,e.z),c(e.x,e.y+t,e.z),r,n,s),this.pushLine(c(e.x,e.y,e.z-t),c(e.x,e.y,e.z+t),r,n,s)}pushOrientedBox(e,t,r,n,s,l,o){const i=n.x*.5,u=n.y*.5,d=n.z*.5,x=[c(r.x-i,r.y-u,r.z-d),c(r.x+i,r.y-u,r.z-d),c(r.x+i,r.y+u,r.z-d),c(r.x-i,r.y+u,r.z-d),c(r.x-i,r.y-u,r.z+d),c(r.x+i,r.y-u,r.z+d),c(r.x+i,r.y+u,r.z+d),c(r.x-i,r.y+u,r.z+d)].map(m=>ae(e,Be(t,m))),g=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];for(const[m,h]of g)this.pushLine(x[m],x[h],s,l,o)}buildDebugLines(e,t,r,n,s,l,o,i,u){this.lineVertCount=0;const d=Xe(e,t),p=Math.max(2,u*.16);if(i.showVectors){this.pushCross(e.posCG,u*.035,1,.78,.15);const x=ae(e.posCG,c(0,0,-p));this.pushLine(e.posCG,x,.98,.25,.22);const g=n.centerOfBuoyancyWorld;this.pushCross(g,u*.035,.12,.92,.98);const m=Math.min(2.2,n.buoyancyForceZ/Math.max(1,t.totalMassKg*9.80665)),h=ae(g,c(0,0,p*m));this.pushLine(g,h,.12,.92,.98),this.pushLine(e.posCG,c(g.x,g.y,e.posCG.z),.95,.95,.4);const w=ae(d,Be(e.quat,c(u*.55,0,0))),y=ae(d,Be(e.quat,c(0,u*.2,0)));if(this.pushLine(d,w,1,.35,.35),this.pushLine(d,y,.3,.95,.45),s&&Number.isFinite(s.clrLocalX)){const M=ae(d,Be(e.quat,c(s.clrLocalX,0,-u*.04)));this.pushCross(M,u*.03,.95,.42,.98);const v=Math.hypot(s.forceWorld.x,s.forceWorld.y);if(v>50){const B=p*1.4/Math.max(v,t.totalMassKg*.5),f=ae(M,c(s.forceWorld.x*B,s.forceWorld.y*B,0));this.pushLine(M,f,.95,.42,.98)}}if(o&&o.trueWindSpeed10>.2){const M=Math.max(8,u*.62),v=c(d.x,d.y,M),B=st(10,o),f=We(B),z=Math.max(3.5,u*.28),S=ae(v,me(f,z));this.pushLine(v,S,.35,.78,1);const R=c(-f.y,f.x,0),C=me(f,-z*.22);this.pushLine(S,ae(ae(S,C),me(R,z*.12)),.35,.78,1),this.pushLine(S,ae(ae(S,C),me(R,-z*.12)),.35,.78,1);const L=re(B,e.velCG),q=Math.hypot(L.x,L.y,L.z);if(q>.2){const _=me(L,1/q),H=z*Math.min(1.5,q/Math.max(1,o.trueWindSpeed10)),fe=ae(v,me(_,H));this.pushLine(v,fe,1,.84,.22)}}if(l&&l.panelCount>0){const M=Math.hypot(l.sailForceWorld.x,l.sailForceWorld.y);if(M>20){const v=ae(d,Be(e.quat,c(0,0,Math.max(4.5,u*.3)))),B=p*1.6/Math.max(M,t.totalMassKg*.25),f=ae(v,c(l.sailForceWorld.x*B,l.sailForceWorld.y*B,l.sailForceWorld.z*B));this.pushLine(v,f,.18,.94,.52)}}}if(i.showWakeRibbons&&s&&s.kuttaEdges.length>0){const x=Math.max(4,u*.65);for(const g of s.kuttaEdges){const m=Math.abs(g.gamma),h=Math.min(1,m/1.5),w=g.gamma>=0?.15+.85*h:.08+.12*h,y=g.gamma>=0?.65+.1*h:.65+.3*h,M=g.gamma>=0?.7-.55*h:.85+.15*h,v=ae(g.pA,me(g.wakeDir,x)),B=ae(g.pB,me(g.wakeDir,x));this.pushLine(g.pA,g.pB,w,y,M),this.pushLine(g.pA,v,w,y,M),this.pushLine(g.pB,B,w,y,M);const f=ae(g.pA,me(g.wakeDir,x*.45)),z=ae(g.pB,me(g.wakeDir,x*.45));this.pushLine(f,z,w*.75,y*.75,M*.75)}}if(i.showMassBoxes)for(const x of r){if(!x.enabled||x.massKg<=0||x.category==="hull"||x.category==="rig")continue;let g=.95,m=.78,h=.2;x.category==="cannons"?(g=.98,m=.26,h=.24):x.category==="ballast"&&(g=.45,m=.75,h=1),this.pushOrientedBox(d,e.quat,x.position,x.size,g,m,h)}if(i.showSharpEdges&&this.currentHullMesh){const{positions:x,sharpEdges:g}=this.currentHullMesh;for(let m=0;m<g.length;m+=2){const h=g[m],w=g[m+1],y=ae(d,Be(e.quat,c(x[h*3],x[h*3+1],x[h*3+2]))),M=ae(d,Be(e.quat,c(x[w*3],x[w*3+1],x[w*3+2])));this.pushLine(y,M,1,.85,.12)}}this.lineVertCount>0&&this.device.queue.writeBuffer(this.lineVertexBuffer,0,this.lineData.subarray(0,this.lineVertCount*6))}render(e,t,r,n,s,l,o,i,u,d,p,x,g){if(this.resizeIfNeeded(),!this.hullVertexBuffer||!this.sceneBindGroup)return;const m=Xe(t,r);e.followTarget=c(m.x,m.y,0);const h=this.width/this.height,{viewProj:w,eye:y}=e.getViewProj(h),M=Rn(t.quat,m),v=this.sceneData;v.set(w,0),v.set(M,16),v[32]=y.x,v[33]=y.y,v[34]=y.z,v[35]=p,v[36]=.55,v[37]=.35,v[38]=.76,v[39]=x.vizMode,v[40]=x.waterAlpha,v[41]=x.maxPressureScalePa,v[42]=Math.round(m.x/5)*5,v[43]=Math.round(m.y/5)*5,v[44]=d.domainSize,v[45]=d.domainSize/d.gridSize,v[46]=x.wakeHeatmap?1:0,v[47]=x.wakeEnabled?1:0,v[48]=t.posCG.x,v[49]=t.posCG.y,v[50]=Math.max(.18,g*.016),v[51]=0,qt(u,this.waveScratch),v.set(this.waveScratch,52),this.device.queue.writeBuffer(this.sceneUniformBuffer,0,v),this.buildDebugLines(t,r,n,s,l,o,i,x,g);const B=this.device.createCommandEncoder({label:"Frame Render"}),f=B.beginRenderPass({colorAttachments:[{view:this.msaaTexture.createView(),resolveTarget:this.context.getCurrentTexture().createView(),clearValue:{r:.06,g:.11,b:.18,a:1},loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:this.depthTexture.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}});f.setBindGroup(0,this.sceneBindGroup),f.setPipeline(this.hullPipeline),f.setVertexBuffer(0,this.hullVertexBuffer),f.draw(this.hullVertexCount),this.rigVertexBuffer&&this.rigIndexBuffer&&this.rigIndexCount>0&&(f.setPipeline(this.rigPipeline),f.setVertexBuffer(0,this.rigVertexBuffer),f.setIndexBuffer(this.rigIndexBuffer,"uint32"),f.drawIndexed(this.rigIndexCount)),this.sailVertexBuffer&&this.sailVertexCount>0&&(f.setPipeline(this.sailPipeline),f.setVertexBuffer(0,this.sailVertexBuffer),f.draw(this.sailVertexCount)),f.setPipeline(this.waterPipeline),f.setVertexBuffer(0,this.waterVertexBuffer),f.setIndexBuffer(this.waterIndexBuffer,"uint32"),f.drawIndexed(this.waterIndexCount),this.lineVertCount>0&&(f.setPipeline(this.linePipeline),f.setVertexBuffer(0,this.lineVertexBuffer),f.draw(this.lineVertCount)),f.end(),this.device.queue.submit([B.finish()])}}const la={hull:"#94a3b8",ballast:"#60a5fa",rig:"#d4a373",cannons:"#f87171",cargo:"#fbbf24"};class ca{constructor(e,t,r,n,s,l){b(this,"root");b(this,"presetSubtitleEl");b(this,"telemetryEl");b(this,"gzCanvas");b(this,"massListEl");b(this,"parityEl");b(this,"pauseBtn");b(this,"gpuBtn");b(this,"cpuBtn");b(this,"addDeckBtn");b(this,"sailModeBtn");b(this,"thrustModeBtn");b(this,"towModeBtn");b(this,"sailControlsBox");b(this,"tankControlsBox");b(this,"thrustSliderWrap");b(this,"froudeSliderWrap");b(this,"windSpdInput");b(this,"windSpdValEl");b(this,"windDirInput");b(this,"windDirValEl");b(this,"braceOrMainInput");b(this,"braceOrMainLabelEl");b(this,"braceOrMainValEl");b(this,"jibSheetInput");b(this,"jibSheetValEl");b(this,"reefInput");b(this,"reefValEl");b(this,"autoTrimInput");b(this,"thrustInput");b(this,"thrustValEl");b(this,"froudeInput");b(this,"froudeValEl");b(this,"rudderInput");b(this,"rudderValEl");b(this,"sideWindInput");b(this,"sideWindValEl");b(this,"vizBtns",[]);b(this,"currentStability");b(this,"currentMassItems",[]);b(this,"renderOpts");b(this,"ctrl");b(this,"vesselBeam",9.6);b(this,"rigStyle","frigate");this.cb=l,this.root=e,this.renderOpts={...n},this.ctrl={...s,sailTrim:{...s.sailTrim}},this.rigStyle=r.rigStyle,this.buildLayout(t,r)}buildLayout(e,t){this.root.innerHTML="";const r=document.createElement("div");r.className="panel",r.innerHTML=`
      <div class="title-row">
        <h1>WINDSIM</h1>
        <span class="badge">M4 · 3D Sail VLM + Hydro</span>
      </div>
    `;const n=document.createElement("div");n.className="section",n.innerHTML='<div class="section-title">Vessel Preset</div>';const s=document.createElement("select");for(const F of e){const I=document.createElement("option");I.value=F.id,I.textContent=F.name,F.id===t.id&&(I.selected=!0),s.appendChild(I)}s.addEventListener("change",()=>this.cb.onSelectPreset(s.value)),this.presetSubtitleEl=document.createElement("div"),this.presetSubtitleEl.className="subtitle",this.presetSubtitleEl.textContent=t.subtitle,n.append(s,this.presetSubtitleEl),r.appendChild(n);const l=document.createElement("div");l.className="section",l.innerHTML='<div class="section-title">Sailing Wind, Rig Trim & 3D Helm</div>';const o=document.createElement("div");o.className="btn-row",this.sailModeBtn=document.createElement("button"),this.sailModeBtn.textContent="Sail (Wind)",this.thrustModeBtn=document.createElement("button"),this.thrustModeBtn.textContent="Thrust",this.towModeBtn=document.createElement("button"),this.towModeBtn.textContent="Tow (Fr)";const i=F=>{this.ctrl.mode=F,this.syncModeUI(),this.cb.onDriveControlsChange(this.cloneCtrl())};this.sailModeBtn.addEventListener("click",()=>i("sail")),this.thrustModeBtn.addEventListener("click",()=>i("thrust")),this.towModeBtn.addEventListener("click",()=>i("tow")),o.append(this.sailModeBtn,this.thrustModeBtn,this.towModeBtn),this.sailControlsBox=document.createElement("div"),this.sailControlsBox.style.display="flex",this.sailControlsBox.style.flexDirection="column",this.sailControlsBox.style.gap="5px";const u=this.makeSliderWithRefs("True Wind Speed (TWS)",0,35,1,this.ctrl.windSpeedKnots,F=>{this.ctrl.windSpeedKnots=F,this.cb.onDriveControlsChange(this.cloneCtrl())},F=>`${F.toFixed(0)} kn`);this.windSpdInput=u.input,this.windSpdValEl=u.valEl;const d=this.makeSliderWithRefs("Wind From Dir (World)",0,360,5,this.ctrl.windFromDeg,F=>{this.ctrl.windFromDeg=F,this.cb.onDriveControlsChange(this.cloneCtrl())},F=>`${F.toFixed(0)}°`);this.windDirInput=d.input,this.windDirValEl=d.valEl;const p=document.createElement("div");p.className="btn-row";for(const[F,I]of[["Close 48°",48],["Beam 90°",90],["Broad 140°",140],["Run 180°",180]])p.appendChild(this.makeBtn(F,()=>{this.cb.onSetRelativeWindAngle(I)}));const x=document.createElement("label");x.className="check-item",this.autoTrimInput=document.createElement("input"),this.autoTrimInput.type="checkbox",this.autoTrimInput.checked=this.ctrl.autoTrim,this.autoTrimInput.addEventListener("change",()=>{this.ctrl.autoTrim=this.autoTrimInput.checked,this.cb.onDriveControlsChange(this.cloneCtrl())}),x.append(this.autoTrimInput,document.createTextNode("Auto-Trim Sails & Yards for AWA"));const g=this.makeSliderWithRefs("Yard Brace",-55,55,1,this.ctrl.sailTrim.yardBraceDeg,F=>{this.ctrl.autoTrim=!1,this.autoTrimInput.checked=!1,this.rigStyle==="frigate"?this.ctrl.sailTrim.yardBraceDeg=F:(this.ctrl.sailTrim.mainSheetDeg=F,this.ctrl.sailTrim.camberSign=F>=0?1:-1),this.cb.onDriveControlsChange(this.cloneCtrl())},F=>`${F>=0?"+":""}${F.toFixed(0)}°`);this.braceOrMainInput=g.input,this.braceOrMainLabelEl=g.labelEl,this.braceOrMainValEl=g.valEl;const m=this.makeSliderWithRefs("Jib Sheet",-70,70,1,this.ctrl.sailTrim.jibSheetDeg,F=>{this.ctrl.autoTrim=!1,this.autoTrimInput.checked=!1,this.ctrl.sailTrim.jibSheetDeg=F,this.cb.onDriveControlsChange(this.cloneCtrl())},F=>`${F>=0?"+":""}${F.toFixed(0)}°`);this.jibSheetInput=m.input,this.jibSheetValEl=m.valEl;const h=this.makeSliderWithRefs("Sail Reefing",0,.7,.05,this.ctrl.sailTrim.reefFrac,F=>{this.ctrl.sailTrim.reefFrac=F,this.cb.onDriveControlsChange(this.cloneCtrl())},F=>F<.02?"Full Sail":`${Math.round((1-F)*100)}% Area`);this.reefInput=h.input,this.reefValEl=h.valEl,this.sailControlsBox.append(u.wrap,d.wrap,p,x,g.wrap,m.wrap,h.wrap),this.tankControlsBox=document.createElement("div"),this.tankControlsBox.style.display="flex",this.tankControlsBox.style.flexDirection="column",this.tankControlsBox.style.gap="5px";const w=this.makeSliderWithRefs("Forward Thrust",0,2e5,2e3,this.ctrl.thrustN,F=>{this.ctrl.thrustN=F,this.cb.onDriveControlsChange(this.cloneCtrl())},F=>`${(F/1e3).toFixed(1)} kN`);this.thrustSliderWrap=w.wrap,this.thrustInput=w.input,this.thrustValEl=w.valEl;const y=this.makeSliderWithRefs("Target Froude Number (Fr)",0,.55,.01,this.ctrl.targetFroude,F=>{this.ctrl.targetFroude=F,this.cb.onDriveControlsChange(this.cloneCtrl())},F=>F<.01?"0.00 (Stop)":`Fr ${F.toFixed(2)}`);this.froudeSliderWrap=y.wrap,this.froudeInput=y.input,this.froudeValEl=y.valEl;const M=this.makeSliderWithRefs("Test Side-Wind (Leeway)",0,1,.05,this.ctrl.sideWindFrac,F=>{this.ctrl.sideWindFrac=F,this.cb.onDriveControlsChange(this.cloneCtrl())},F=>F<.01?"None":`${Math.round(F*100)}%`);this.sideWindInput=M.input,this.sideWindValEl=M.valEl,this.tankControlsBox.append(this.thrustSliderWrap,this.froudeSliderWrap,M.wrap);const v=this.makeSliderWithRefs("3D Rudder Angle (A/D · Space=0°)",-32,32,1,this.ctrl.rudderDeg,F=>{this.ctrl.rudderDeg=F,this.cb.onDriveControlsChange(this.cloneCtrl())},F=>Math.abs(F)<.5?"0° Center":F>0?`+${F.toFixed(0)}° Port`:`${F.toFixed(0)}° Stbd`);this.rudderInput=v.input,this.rudderValEl=v.valEl;const B=document.createElement("div");B.className="check-grid",B.append(this.makeCheckbox("3D Hull BEM",!0,F=>this.cb.onPanelBemEnabledChange(F)),this.makeCheckbox("Kelvin Wake (FFT)",this.renderOpts.wakeEnabled,F=>{this.renderOpts.wakeEnabled=F,this.cb.onWakeEnabledChange(F),this.cb.onRenderOptionsChange({...this.renderOpts})}),this.makeCheckbox("Wake Elevation",this.renderOpts.wakeHeatmap,F=>{this.renderOpts.wakeHeatmap=F,this.cb.onRenderOptionsChange({...this.renderOpts})}),this.makeCheckbox("Kutta Ribbons",this.renderOpts.showWakeRibbons,F=>{this.renderOpts.showWakeRibbons=F,this.cb.onRenderOptionsChange({...this.renderOpts})})),l.append(o,this.sailControlsBox,this.tankControlsBox,v.wrap,B),r.appendChild(l),this.syncModeUI();const f=document.createElement("div");f.className="section",f.innerHTML='<div class="section-title">GPU / CPU Compute Solvers</div>';const z=document.createElement("div");z.className="btn-row",this.gpuBtn=document.createElement("button"),this.gpuBtn.textContent="GPU Compute (WGSL)",this.gpuBtn.className="active",this.cpuBtn=document.createElement("button"),this.cpuBtn.textContent="CPU Reference",this.gpuBtn.addEventListener("click",()=>{this.gpuBtn.classList.add("active"),this.cpuBtn.classList.remove("active"),this.cb.onSolverModeChange("gpu")}),this.cpuBtn.addEventListener("click",()=>{this.cpuBtn.classList.add("active"),this.gpuBtn.classList.remove("active"),this.cb.onSolverModeChange("cpu")}),z.append(this.gpuBtn,this.cpuBtn);const S=document.createElement("button");S.textContent="Run 3-Solver CPU vs GPU Parity",this.parityEl=document.createElement("div"),this.parityEl.className="parity-box",this.parityEl.textContent="Verifies Hydrostatics + 3D Hull BEM + 3D Sail VLM.",S.addEventListener("click",async()=>{this.parityEl.textContent="Running 3-solver parity check...",this.parityEl.textContent=await this.cb.onRunParityCheck()}),f.append(z,S,this.parityEl),r.appendChild(f);const R=document.createElement("div");R.className="section",R.innerHTML='<div class="section-title">Hull, Sail & Water Visualization</div>';const C=document.createElement("div");C.className="btn-row";const L=[[0,"Natural"],[1,"Hydro P"],[3,"Aero+Hydro Cp"],[2,"Wet+Wire"]];for(const[F,I]of L){const V=document.createElement("button");V.textContent=I,F===this.renderOpts.vizMode&&V.classList.add("active"),V.addEventListener("click",()=>{this.vizBtns.forEach(oe=>oe.classList.remove("active")),V.classList.add("active"),this.renderOpts.vizMode=F,this.cb.onRenderOptionsChange({...this.renderOpts})}),this.vizBtns.push(V),C.appendChild(V)}const q=this.makeSlider("Water Opacity",.1,.95,.05,this.renderOpts.waterAlpha,F=>{this.renderOpts.waterAlpha=F,this.cb.onRenderOptionsChange({...this.renderOpts})},F=>`${Math.round(F*100)}%`),_=document.createElement("div");_.className="check-grid",_.append(this.makeCheckbox("Wind & Force Vecs",this.renderOpts.showVectors,F=>{this.renderOpts.showVectors=F,this.cb.onRenderOptionsChange({...this.renderOpts})}),this.makeCheckbox("Cargo Boxes",this.renderOpts.showMassBoxes,F=>{this.renderOpts.showMassBoxes=F,this.cb.onRenderOptionsChange({...this.renderOpts})}),this.makeCheckbox("Sharp Edges",this.renderOpts.showSharpEdges,F=>{this.renderOpts.showSharpEdges=F,this.cb.onRenderOptionsChange({...this.renderOpts})})),R.append(C,q,_),r.appendChild(R);const H=document.createElement("div");H.className="section",H.innerHTML='<div class="section-title">Sea State & Controls</div>';const fe=this.makeSlider("Ambient Ocean Swell",0,2.5,.1,0,F=>this.cb.onWaveScaleChange(F),F=>F<=.01?"Calm Sea":`${F.toFixed(1)}×`),se=document.createElement("div");se.className="btn-row",this.pauseBtn=this.makeBtn("Pause",()=>{const F=this.cb.onTogglePause();this.pauseBtn.textContent=F?"Resume":"Pause",this.pauseBtn.classList.toggle("active",F)}),se.append(this.pauseBtn,this.makeBtn("Step",()=>this.cb.onStepOnce()),this.makeBtn("Heel 25°",()=>this.cb.onHeelTest(25)),this.makeBtn("Reset",()=>this.cb.onResetEquilibrium())),H.append(fe,se),r.appendChild(H);const N=document.createElement("div");N.className="panel panel-right";const K=document.createElement("div");K.innerHTML='<div class="section-title" style="margin-bottom:6px">Sailing, Aero & Hydro Telemetry</div>',this.telemetryEl=document.createElement("div"),this.telemetryEl.className="telemetry-grid",K.appendChild(this.telemetryEl),N.appendChild(K);const xe=document.createElement("div");xe.className="section",xe.innerHTML='<div class="section-title">Static Righting Arm Curve GZ(φ)</div>',this.gzCanvas=document.createElement("canvas"),this.gzCanvas.className="gz-canvas",this.gzCanvas.width=310,this.gzCanvas.height=96,xe.appendChild(this.gzCanvas),N.appendChild(xe);const D=document.createElement("div");D.className="section",D.innerHTML='<div class="section-title">Mass, Ballast, Cannons & Cargo</div>';const X=document.createElement("div");X.className="btn-row",this.addDeckBtn=this.makeBtn("+ Upper-Deck Guns",()=>this.cb.onAddDeckCannons()),X.append(this.addDeckBtn,this.makeBtn("Reset Load",()=>this.cb.onResetMassItems())),this.massListEl=document.createElement("div"),this.massListEl.className="mass-list",D.append(X,this.massListEl),N.appendChild(D);const te=document.createElement("div");te.className="hint-bar",te.textContent="A/D or ←/→: Rudder · Space: Center Rudder · Left-drag: Orbit · Scroll: Zoom",this.root.append(r,N,te)}cloneCtrl(){return{...this.ctrl,sailTrim:{...this.ctrl.sailTrim}}}syncModeUI(){this.sailModeBtn.classList.toggle("active",this.ctrl.mode==="sail"),this.thrustModeBtn.classList.toggle("active",this.ctrl.mode==="thrust"),this.towModeBtn.classList.toggle("active",this.ctrl.mode==="tow"),this.sailControlsBox.style.display=this.ctrl.mode==="sail"?"flex":"none",this.tankControlsBox.style.display=this.ctrl.mode==="sail"?"none":"flex",this.thrustSliderWrap.style.display=this.ctrl.mode==="thrust"?"flex":"none",this.froudeSliderWrap.style.display=this.ctrl.mode==="tow"?"flex":"none"}syncLiveTrimAndRudder(e){this.ctrl={...e,sailTrim:{...e.sailTrim}},this.windDirInput.value=String(Math.round((e.windFromDeg%360+360)%360)),this.windDirValEl.textContent=`${Math.round((e.windFromDeg%360+360)%360)}°`;const t=this.rigStyle==="frigate"?e.sailTrim.yardBraceDeg:e.sailTrim.mainSheetDeg;this.braceOrMainInput.value=String(Math.round(t)),this.braceOrMainValEl.textContent=`${t>=0?"+":""}${t.toFixed(0)}°`,this.jibSheetInput.value=String(Math.round(e.sailTrim.jibSheetDeg)),this.jibSheetValEl.textContent=`${e.sailTrim.jibSheetDeg>=0?"+":""}${e.sailTrim.jibSheetDeg.toFixed(0)}°`,this.rudderInput.value=String(Math.round(e.rudderDeg)),this.rudderValEl.textContent=Math.abs(e.rudderDeg)<.5?"0° Center":e.rudderDeg>0?`+${e.rudderDeg.toFixed(0)}° Port`:`${e.rudderDeg.toFixed(0)}° Stbd`}makeBtn(e,t){const r=document.createElement("button");return r.textContent=e,r.addEventListener("click",t),r}makeCheckbox(e,t,r){const n=document.createElement("label");n.className="check-item";const s=document.createElement("input");return s.type="checkbox",s.checked=t,s.addEventListener("change",()=>r(s.checked)),n.append(s,document.createTextNode(e)),n}makeSliderWithRefs(e,t,r,n,s,l,o){const i=document.createElement("div");i.className="slider-row";const u=document.createElement("div");u.className="slider-header";const d=document.createElement("span");d.textContent=e;const p=document.createElement("strong");p.textContent=o(s),u.append(d,p);const x=document.createElement("input");return x.type="range",x.min=String(t),x.max=String(r),x.step=String(n),x.value=String(s),x.addEventListener("input",()=>{const g=Number(x.value);p.textContent=o(g),l(g)}),i.append(u,x),{wrap:i,input:x,valEl:p,labelEl:d}}makeSlider(e,t,r,n,s,l,o){return this.makeSliderWithRefs(e,t,r,n,s,l,o).wrap}setVesselInfo(e,t,r,n,s){this.presetSubtitleEl.textContent=e.subtitle,this.addDeckBtn.textContent=e.id==="frigate"?"+ Upper-Deck Guns":"+ Deck Cargo",this.vesselBeam=e.dimensions.beam,this.rigStyle=e.rigStyle,this.currentStability=r,this.ctrl={...n,sailTrim:{...n.sailTrim}},e.rigStyle==="frigate"?(this.braceOrMainLabelEl.textContent="Yard Brace (Square Rig)",this.braceOrMainInput.min="-55",this.braceOrMainInput.max="55"):(this.braceOrMainLabelEl.textContent="Main Sheet (Boom Angle)",this.braceOrMainInput.min="-80",this.braceOrMainInput.max="80"),this.windSpdInput.value=String(n.windSpeedKnots),this.windSpdValEl.textContent=`${n.windSpeedKnots.toFixed(0)} kn`,this.autoTrimInput.checked=n.autoTrim,this.reefInput.value=String(n.sailTrim.reefFrac),this.reefValEl.textContent=n.sailTrim.reefFrac<.02?"Full Sail":`${Math.round((1-n.sailTrim.reefFrac)*100)}% Area`,this.thrustInput.max=String(s),this.thrustInput.step=String(Math.max(100,Math.round(s/100))),this.thrustInput.value=String(n.thrustN),this.thrustValEl.textContent=`${(n.thrustN/1e3).toFixed(1)} kN`,this.froudeInput.value=String(n.targetFroude),this.froudeValEl.textContent=n.targetFroude<.01?"0.00 (Stop)":`Fr ${n.targetFroude.toFixed(2)}`,this.sideWindInput.value=String(n.sideWindFrac),this.sideWindValEl.textContent=n.sideWindFrac<.01?"None":`${Math.round(n.sideWindFrac*100)}%`,this.syncModeUI(),this.syncLiveTrimAndRudder(n),this.setMassItems(t),this.drawGZCurve(0)}updateStability(e,t){this.currentStability=e,this.drawGZCurve(t)}setMassItems(e){this.currentMassItems=e.map(t=>({...t,position:{...t.position},size:{...t.size}})),this.renderMassList()}renderMassList(){this.massListEl.innerHTML="";const e=Number((this.vesselBeam*.48).toFixed(1));for(let t=0;t<this.currentMassItems.length;t++){const r=this.currentMassItems[t],n=document.createElement("div");n.className=`mass-card${r.enabled?"":" disabled"}`;const s=document.createElement("div");s.className="mass-header";const l=document.createElement("label");l.className="mass-name";const o=document.createElement("input");o.type="checkbox",o.checked=r.enabled,o.addEventListener("change",()=>{this.currentMassItems[t].enabled=o.checked,n.classList.toggle("disabled",!o.checked),this.cb.onMassItemsChanged(this.currentMassItems)});const i=document.createElement("span");i.className="cat-dot",i.style.background=la[r.category],l.append(o,i,document.createTextNode(r.name));const u=r.massKg>=1e3?`${(r.massKg/1e3).toFixed(1)} t`:`${Math.round(r.massKg)} kg`,d=document.createElement("strong");if(d.style.fontSize="11px",d.textContent=u,s.append(l,d),n.appendChild(s),r.category!=="hull"&&r.category!=="rig"){const p=this.makeSlider("Lateral Y (+Port / −Stbd)",-e,e,.1,r.position.y,h=>{this.currentMassItems[t].position.y=h,this.cb.onMassItemsChanged(this.currentMassItems)},h=>`${h>=0?"+":""}${h.toFixed(1)} m`),x=Math.max(r.massKg*2.5,1e3),g=x>2e4?1e3:50,m=this.makeSlider("Mass",0,x,g,r.massKg,h=>{this.currentMassItems[t].massKg=h,d.textContent=h>=1e3?`${(h/1e3).toFixed(1)} t`:`${Math.round(h)} kg`,this.cb.onMassItemsChanged(this.currentMassItems)},h=>h>=1e3?`${(h/1e3).toFixed(1)} t`:`${Math.round(h)} kg`);n.append(m,p)}this.massListEl.appendChild(n)}}updateTelemetry(e,t){const r=e.speedMs*1.943844,n=e.vmgMs*1.943844,s=e.froude>=.44?"danger":e.froude>=.36?"warn":"ok",l=Math.abs(e.heelDeg)<.05?"":e.heelDeg>0?" Stbd":" Port",o=Math.abs(e.trimDeg)<.05?"":e.trimDeg>0?" Dn":" Up",i=e.gmMeters<.05?"danger":e.gmMeters<.35?"warn":"ok",u=Math.abs(e.leewayDeg)<.1?"":e.leewayDeg>0?" P":" S",d=Math.abs(e.awaDeg)<1?"":e.awaDeg>0?" P":" S";this.telemetryEl.innerHTML=`
      <div class="stat-card">
        <div class="stat-label">Speed / VMG / Fr</div>
        <div class="stat-val ${s}">${r.toFixed(1)} kn · ${n.toFixed(1)} · ${e.froude.toFixed(2)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Apparent Wind (AWS / AWA)</div>
        <div class="stat-val">${e.awsKnots.toFixed(1)} kn · ${Math.abs(e.awaDeg).toFixed(0)}°${d}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Sail Drive / Heel Force</div>
        <div class="stat-val">${(e.aeroDriveN/1e3).toFixed(1)} / ${(e.aeroHeelN/1e3).toFixed(1)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Leeway β / Rudder δ</div>
        <div class="stat-val">${Math.abs(e.leewayDeg).toFixed(1)}°${u} · ${e.rudderDeg.toFixed(0)}°</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Wave Rw / Viscous Rv</div>
        <div class="stat-val">${(e.waveDragN/1e3).toFixed(1)} / ${(e.viscousDragN/1e3).toFixed(1)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">3D Side Lift / Keel Sep</div>
        <div class="stat-val">${(e.panelSideLiftN/1e3).toFixed(1)} / ${(e.barKeelSepN/1e3).toFixed(1)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Heel / Trim / GM₀</div>
        <div class="stat-val ${i}">${Math.abs(e.heelDeg).toFixed(1)}°${l} · ${Math.abs(e.trimDeg).toFixed(1)}°${o} · ${e.gmMeters.toFixed(2)}m</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">${e.solverMode.toUpperCase()} (${e.sailPanels}s+${e.activePanels}h) / FPS</div>
        <div class="stat-val">${e.computeMs.toFixed(1)} ms · ${Math.round(e.fps)}</div>
      </div>
    `,this.drawGZCurve(Math.abs(e.heelDeg))}drawGZCurve(e){var B;const t=this.gzCanvas.getContext("2d");if(!t||!this.currentStability)return;const r=this.gzCanvas.width,n=this.gzCanvas.height;t.clearRect(0,0,r,n);const s=30,l=10,o=10,i=20,u=r-s-l,d=n-o-i,p=this.currentStability.curve,x=((B=p[p.length-1])==null?void 0:B.heelDeg)||160;let g=.5,m=-.3;for(const f of p)f.gzMeters>g&&(g=f.gzMeters),f.gzMeters<m&&(m=f.gzMeters);g*=1.15,m=Math.min(-.2*g,m*1.1);const h=f=>s+f/x*u,w=f=>o+(1-(f-m)/(g-m))*d,y=w(0);t.strokeStyle="rgba(148, 163, 184, 0.35)",t.lineWidth=1,t.beginPath(),t.moveTo(s,y),t.lineTo(r-l,y),t.stroke(),t.fillStyle="#8ea6be",t.font="9px ui-monospace, monospace";for(const f of[0,30,60,90,120,150]){if(f>x)continue;const z=h(f);t.strokeStyle="rgba(148, 163, 184, 0.12)",t.beginPath(),t.moveTo(z,o),t.lineTo(z,n-i),t.stroke(),t.fillText(`${f}°`,z-8,n-6)}t.fillText(`${g.toFixed(1)}m`,2,o+7),t.fillText("0",14,y+3),t.beginPath();for(let f=0;f<p.length;f++){const z=h(p[f].heelDeg),S=w(p[f].gzMeters);f===0?t.moveTo(z,S):t.lineTo(z,S)}t.strokeStyle="#38bdf8",t.lineWidth=2,t.stroke();const M=Math.min(x,Math.max(0,e)),v=h(M);t.strokeStyle="#f59e0b",t.lineWidth=1.5,t.setLineDash([3,3]),t.beginPath(),t.moveTo(v,o),t.lineTo(v,n-i),t.stroke(),t.setLineDash([])}}const kt=.514444;async function ua(){const a=document.getElementById("gpu-canvas"),e=document.getElementById("hud-root"),t=new oa(a);try{await t.init()}catch(A){const ie=A instanceof Error?A.message:String(A);document.body.innerHTML=`
      <div class="error-overlay">
        <div class="error-box">
          <h2 style="margin-top:0;color:#f87171">WebGPU Initialization Error</h2>
          <p>${ie}</p>
          <p style="color:#94a3b8;font-size:13px">
            WindSim uses WebGPU compute shaders for real-time hydrodynamic and aerodynamic simulations.
            Open this page in Chrome 113+ or Edge 113+ with hardware acceleration enabled.
          </p>
        </div>
      </div>
    `;return}const r=Gn();let n=r[0],s=un(n.dimensions.length,n.dimensions.draftTotal,128);const l=new ta(t.device,s);let o=new fn(s);const i=new Zn(t.device,l.etaBandsBuffer),u=new ra(t.device),d=new nn,p=new jn(t.device),x=new rn,g=Ot(!0);g.solverIterations=14;const m=Lt(!0);m.solverIterations=16;const h=new ia(a),w=zn(0),y=Ht(!0,!0);let M=!0;function v(){y.cnPush=M?.28:.75,y.cnPull=M?.16:.35,y.longitudinalFormScale=y.wakeEnabled?.08:1}v();let B=Ct(n.defaultMassItems),f=xt(B),z=bt(n.mesh,f,160,5),S=Tt(c(0,0,z.equilibriumZ),At(0,0,0),f),R=Xt(n.rigStyle),C=It(R,$t()),L="gpu",q=!1,_=!1,H=0,fe=0,se="",N={mode:"sail",windSpeedKnots:16,windFromDeg:90,autoTrim:!0,sailTrim:$t(),thrustN:0,targetFroude:.35,rudderDeg:0,sideWindFrac:0},K=an(N.windSpeedKnots*kt,N.windFromDeg),xe={vizMode:0,waterAlpha:.72,showVectors:!0,showMassBoxes:!1,showSharpEdges:!1,showWakeRibbons:!0,wakeHeatmap:!1,wakeEnabled:!0,maxPressureScalePa:$e*Ue*n.dimensions.draftTotal*1.15},D=ft(n.mesh,S,f,w,0,y),X=null,te=null;function F(A){const ie=A.defaultMassItems.reduce((ve,k)=>ve+(k.enabled?k.massKg:0),0);return Math.round(ie*Ue*.045/500)*500}function I(){Math.abs(N.rudderDeg-fe)<1e-4||(fe=N.rudderDeg,Kt(n.basePositions,n.mesh,n.rudder,fe*Math.PI/180),t.updateHullVertices(n.mesh),i.updateVertexPositions(n.mesh),l.updateVertexPositions(n.mesh))}function V(A=!1){const ie=N.sailTrim,ve=`${ie.yardBraceDeg.toFixed(1)}_${ie.mainSheetDeg.toFixed(1)}_${ie.jibSheetDeg.toFixed(1)}_${ie.reefFrac.toFixed(2)}_${ie.camberSign}`;if(!A&&ve===se)return;se=ve,C=It(R,ie);const k=R.buildSpars(ie);t.updateRigAndSailMeshes(k,C)}function oe(A){n=A,fe=0,Kt(A.basePositions,A.mesh,A.rudder,0),B=Ct(A.defaultMassItems),f=xt(B),z=bt(A.mesh,f,160,5);const ie=A.rigStyle!=="none",k=(ie?.22:.34)*Math.sqrt(Ue*A.dimensions.length);S=Tt(c(0,0,z.equilibriumZ),At(0,0,0),f),S.velCG=c(k,0,0);const Y=F(A),P=A.rigStyle==="frigate"?115:85,Q=Yt(P*Math.PI/180,0,A.rigStyle);N={mode:ie?"sail":"tow",windSpeedKnots:16,windFromDeg:P,autoTrim:!0,sailTrim:Q,thrustN:Math.round(Y*.35),targetFroude:.36,rudderDeg:0,sideWindFrac:0},K=an(N.windSpeedKnots*kt,N.windFromDeg),R=Xt(A.rigStyle),C=It(R,N.sailTrim);const E=R.buildSpars(N.sailTrim);se="",s=un(A.dimensions.length,A.dimensions.draftTotal,128),l.setConfig(s),l.uploadMesh(A.mesh),o=new fn(s),u.reset(),d.reset(),p.reset(),x.reset(),X=null,te=null,xe.maxPressureScalePa=$e*Ue*A.dimensions.draftTotal*1.15,i.uploadMesh(A.mesh),t.setVesselMeshes(A.mesh,E,C,i.triMetricsBuffer,l.etaBandsBuffer,u.triCpBuffer,p.panelCpBuffer),h.setFrameForVessel(A.dimensions.length),h.yaw=-2.28,h.pitch=.28,h.targetOffset=c(0,0,A.dimensions.length*(ie?.16:.05)),i.dispatchMetricsOnly(S,f,w,H,y,s),D=ft(A.mesh,S,f,w,H,y,!1,o),Z.setVesselInfo(A,B,z,N,Y)}let ce=0;const Z=new ca(e,r,n,xe,N,{onSelectPreset:A=>{const ie=r.find(ve=>ve.id===A);ie&&(ce=0,oe(ie))},onSolverModeChange:A=>{L=A,l.reset(),o.reset(),u.reset(),d.reset(),p.reset(),x.reset()},onRunParityCheck:async()=>{const A=n.mesh,ie=f,ve=H,k={posCG:{...S.posCG},quat:{...S.quat},velCG:{...S.velCG},angMom:{...S.angMom},omega:{...S.omega}},Y={...y,wakeEnabled:!1},P=performance.now(),Q=ft(A,k,ie,w,ve,Y),E=performance.now()-P,W=performance.now(),T=await i.compute(k,ie,w,ve,Y,s),O=performance.now()-W,G=Me(re(T.forceWorld,Q.forceWorld))/Math.max(1,Me(Q.forceWorld)),J={...g,solverIterations:18},$=performance.now(),j=new nn().solve(A,k,ie,J,n.dimensions.length),ne=performance.now()-$;u.reset();const U=performance.now(),be=await u.solve(A,k,ie,J,n.dimensions.length),we=performance.now()-U,ke=Me(re(be.forceWorld,j.forceWorld))/Math.max(10,Me(j.forceWorld));let pe="3D Sail VLM: (no sails on preset)";if(C.panels.length>0&&K.trueWindSpeed10>.1){const Ce={...m,solverIterations:18},Te=performance.now(),Se=new rn().solve(C,k,ie,K,Ce),_e=performance.now()-Te;p.reset();const Pe=performance.now(),Ae=await p.solve(C,k,ie,K,Ce),Re=performance.now()-Pe,Ie=Me(re(Ae.forceWorld,Se.forceWorld))/Math.max(1,Me(Se.forceWorld)),Ee=Me(re(Ae.torqueWorld,Se.torqueWorld))/Math.max(1,Me(Se.torqueWorld));pe=`3D VLM (${Ae.panelCount}s): CPU ${_e.toFixed(1)}ms · GPU ${Re.toFixed(1)}ms | F ${(Ie*100).toExponential(1)}% T ${(Ee*100).toExponential(1)}%`}return[`Hydro (${A.triangleCount}t): CPU ${E.toFixed(1)}ms · GPU ${O.toFixed(1)}ms | F ${(G*100).toExponential(1)}%`,`3D BEM (${be.activePanelCount}p): CPU ${ne.toFixed(0)}ms · GPU ${we.toFixed(1)}ms | F ${(ke*100).toExponential(1)}%`,pe].join(`
`)},onRenderOptionsChange:A=>{xe=A},onWaveScaleChange:A=>{w.waveScale=A},onDriveControlsChange:A=>{N=A,K.trueWindSpeed10=A.windSpeedKnots*kt,K.trueWindFromRad=A.windFromDeg*Math.PI/180,I(),A.autoTrim||V()},onSetRelativeWindAngle:A=>{const ve=((vt(S.quat).yaw*180/Math.PI+A)%360+360)%360;N.windFromDeg=ve,K.trueWindFromRad=ve*Math.PI/180,Z.syncLiveTrimAndRudder(N)},onWakeEnabledChange:A=>{y.wakeEnabled=A,v(),A||(l.reset(),o.reset())},onPanelBemEnabledChange:A=>{M=A,v(),A||(X=null,u.reset(),d.reset())},onHeelTest:A=>{const ie=A*Math.PI/180,ve=vt(S.quat).yaw;S.quat=At(ie,0,ve),S.omega=c(0,0,0),S.angMom=c(0,0,0)},onDropTest:()=>{S.posCG.z+=2},onRollImpulse:()=>{const A=f.inertiaBody[0]*.42;On(S,f,c(0,0,0),c(A,0,0))},onResetEquilibrium:()=>{oe(n)},onTogglePause:()=>(q=!q,q),onStepOnce:()=>{q=!0,_=!0},onMassItemsChanged:A=>{const ie=f;B=Ct(A),f=xt(B),Wt(S,ie,f),z=bt(n.mesh,f,160,5);const{roll:ve}=vt(S.quat);Z.updateStability(z,Math.abs(ve*180/Math.PI))},onResetMassItems:()=>{ce=0;const A=f;B=Ct(n.defaultMassItems),f=xt(B),Wt(S,A,f),z=bt(n.mesh,f,160,5),Z.setMassItems(B),Z.updateStability(z,0)},onAddDeckCannons:()=>{ce++;const A=f,ie=n.id==="frigate",ve=ie?35e3:850,k=n.dimensions.freeboard*.95,Y={id:`extra_deck_${ce}`,name:ie?`Upper Deck Guns #${ce}`:`Deck Cargo #${ce}`,category:"cannons",massKg:ve,position:c(0,0,k),size:ie?c(18,5.5,1.1):c(3.5,1.8,.7),enabled:!0};B=[...B,Y],f=xt(B),Wt(S,A,f),z=bt(n.mesh,f,160,5),Z.setMassItems(B);const{roll:P}=vt(S.quat);Z.updateStability(z,Math.abs(P*180/Math.PI))}});window.addEventListener("keydown",A=>{A.target instanceof HTMLInputElement||A.target instanceof HTMLSelectElement||(A.key==="a"||A.key==="A"||A.key==="ArrowLeft"?(N.rudderDeg=Math.min(32,N.rudderDeg+3),I(),Z.syncLiveTrimAndRudder(N)):A.key==="d"||A.key==="D"||A.key==="ArrowRight"?(N.rudderDeg=Math.max(-32,N.rudderDeg-3),I(),Z.syncLiveTrimAndRudder(N)):A.key===" "&&(A.preventDefault(),N.rudderDeg=0,I(),Z.syncLiveTrimAndRudder(N)))}),oe(n);let ue=performance.now(),ee=60,le=2,de=0,he=!1;async function ge(A){if(he){requestAnimationFrame(ge);return}he=!0;try{const ie=Math.min(.05,Math.max(.001,(A-ue)/1e3));if(ue=A,ee=ee*.9+1/ie*.1,!q||_){_=!1;const k=L==="gpu"?2:1,Y=Math.min(ie,1/45)/k,P=performance.now();if(N.mode==="sail"&&R.sails.length>0&&N.autoTrim){const E=Be(S.quat,c(1,0,0)),W=Be(S.quat,c(0,1,0)),T=st(10,K),O=re(T,S.velCG),G=Math.atan2(-ye(O,W),-ye(O,E)),J=Yt(G,N.sailTrim.reefFrac,n.rigStyle),$=Math.min(1,ie*3.5);N.sailTrim.yardBraceDeg+=(J.yardBraceDeg-N.sailTrim.yardBraceDeg)*$,N.sailTrim.mainSheetDeg+=(J.mainSheetDeg-N.sailTrim.mainSheetDeg)*$,N.sailTrim.jibSheetDeg+=(J.jibSheetDeg-N.sailTrim.jibSheetDeg)*$,N.sailTrim.camberSign=J.camberSign,V()}M?L==="gpu"?X=await u.solve(n.mesh,S,f,g,n.dimensions.length):(X=d.solve(n.mesh,S,f,g,n.dimensions.length),u.uploadCpuCp(X.triCp)):X=null,N.mode==="sail"&&C.panels.length>0?L==="gpu"?te=await p.solve(C,S,f,K,m):(te=x.solve(C,S,f,K,m),p.uploadCpuCp(te.panelCp)):te=null;for(let E=0;E<k;E++){H+=Y;const W=Be(S.quat,c(1,0,0)),T=Math.hypot(W.x,W.y),O=T>1e-4?c(W.x/T,W.y/T,0):c(1,0,0),G=c(-O.y,O.x,0),J=ye(S.velCG,O);y.cfTangent=$n(J,n.dimensions.length),L==="gpu"?(y.wakeEnabled&&l.step(S,f,w,H,Y),D=await i.compute(S,f,w,H,y,s)):(y.wakeEnabled&&(o.scatterHullSources(n.mesh,S,f,w,H),o.stepSpectral(Y,S.posCG.x,S.posCG.y),l.uploadBandsFromCPU(o.etaBands[0],o.etaBands[1],o.etaBands[2],o.etaSurface)),D=ft(n.mesh,S,f,w,H,y,!1,y.wakeEnabled?o:void 0));const $=Ke(D.forceWorld)&&Ke(D.torqueWorld);$||(console.warn("[WindSim] Non-finite hydro result detected; resetting wake buffers."),l.reset(),o.reset());let j=$?ae(D.forceWorld,Zt(f)):c(0,0,0),ne=$?D.torqueWorld:c(0,0,0);if(X&&(Ke(X.forceWorld)&&Ke(X.torqueWorld)?(j=ae(j,X.forceWorld),ne=ae(ne,X.torqueWorld)):(console.warn("[WindSim] Non-finite 3D BEM result detected; resetting BEM warm-start."),u.reset(),d.reset(),X=null)),N.mode==="sail")te&&(Ke(te.forceWorld)&&Ke(te.torqueWorld)?(j=ae(j,te.forceWorld),ne=ae(ne,te.torqueWorld)):(console.warn("[WindSim] Non-finite 3D Aero VLM result detected; resetting VLM warm-start."),p.reset(),x.reset(),te=null));else{let U=0;if(N.mode==="thrust")U=N.thrustN;else{const we=N.targetFroude*Math.sqrt(Ue*n.dimensions.length)-J,ke=-ye(re(j,Zt(f)),O),pe=f.totalMassKg*1.4;U=Math.max(-f.totalMassKg*2,ke+pe*we)}if(j=ae(j,me(O,U)),N.sideWindFrac>.005){const be=f.totalMassKg*Ue*.042*N.sideWindFrac,we=me(G,be),ke=Be(S.quat,c(0,0,n.dimensions.freeboard*1.65));j=ae(j,we),ne=ae(ne,ze(ke,we))}}if(Vn(S,f,j,ne,Y),!Nn(S)){console.warn("[WindSim] Non-finite rigid body state recovered to equilibrium."),oe(n);break}}L==="cpu"&&i.dispatchMetricsOnly(S,f,w,H,y,s);const Q=performance.now()-P;le=le*.85+Q*.15}else i.dispatchMetricsOnly(S,f,w,H,y,s);if(t.render(h,S,f,B,D,X,te,N.mode==="sail"?K:null,w,s,H,xe,n.dimensions.length),de+=ie,de>=.08){de=0;const k=vt(S.quat),Y=Be(S.quat,c(1,0,0)),P=Math.hypot(Y.x,Y.y)||1,Q=c(Y.x/P,Y.y/P,0),E=c(-Q.y,Q.x,0),W=ye(S.velCG,Q),T=ye(S.velCG,E),O=Math.hypot(W,T),G=O/Math.sqrt(Ue*n.dimensions.length),J=O>.2?Math.atan2(T,Math.max(.1,Math.abs(W)))*180/Math.PI:0,$=c(Math.cos(K.trueWindFromRad),Math.sin(K.trueWindFromRad),0),j=ye(S.velCG,$),ne=-ye(D.waveForceWorld,Q),U=X?Math.abs(ye(X.potentialForceWorld,E)):0,be=X?Math.abs(ye(X.separationForceWorld,E)):0,we=te?ye(te.forceWorld,Q):0,ke=te?Math.abs(ye(te.forceWorld,E)):0;N.autoTrim&&N.mode==="sail"&&Z.syncLiveTrimAndRudder(N),Z.updateTelemetry({heelDeg:k.roll*180/Math.PI,trimDeg:k.pitch*180/Math.PI,heaveZ:S.posCG.z-f.cgLocal.z,speedMs:O,vmgMs:j,froude:G,leewayDeg:J,rudderDeg:N.rudderDeg,awsKnots:te?te.apparentWindSpeed/kt:N.windSpeedKnots,awaDeg:te?te.apparentWindAngleRad*180/Math.PI:0,aeroDriveN:we,aeroHeelN:ke,sailAreaM2:C.totalArea,attachedPct:te?Math.round(te.attachedFraction*100):0,waveDragN:ne,viscousDragN:D.viscousDragN,panelSideLiftN:U,barKeelSepN:be,clrLocalX:X?X.clrLocalX:Number.NaN,activePanels:X?X.activePanelCount:0,kuttaEdges:X?X.kuttaEdges.length:0,sailPanels:C.panels.length,totalMassTonnes:f.totalMassKg/1e3,submergedVol:D.submergedVolume,wettedArea:D.wettedArea,gmMeters:z.gmMeters,maxGZ:z.maxGZ,avsDeg:z.vanishingAngleDeg,cgLocalZ:f.cgLocal.z,fps:ee,computeMs:le,solverMode:L,triCount:n.mesh.triangleCount},f)}}catch(ie){console.error("WindSim frame error:",ie)}finally{he=!1,requestAnimationFrame(ge)}}requestAnimationFrame(ge)}function Ct(a){return a.map(e=>({...e,position:{...e.position},size:{...e.size}}))}ua();
