var Nn=Object.defineProperty;var On=(a,e,n)=>e in a?Nn(a,e,{enumerable:!0,configurable:!0,writable:!0,value:n}):a[e]=n;var S=(a,e,n)=>On(a,typeof e!="symbol"?e+"":e,n);import{c as g,v as ze,d as Ne,a as le,g as Re,e as je,f as Pe,b as Ge,h as ye,m as jt,i as Ct,j as Kt,k as Nt,l as Lt,n as Wn,o as En,p as qn,q as Hn,r as jn}from"./mat-CrpzGUsU.js";function Xt(a,e,n=42){const t=a.length/3,r=e.length/3,o=new Float32Array(a.length),c=g(1/0,1/0,1/0),i=g(-1/0,-1/0,-1/0);for(let d=0;d<t;d++){const m=a[d*3],p=a[d*3+1],f=a[d*3+2];m<c.x&&(c.x=m),p<c.y&&(c.y=p),f<c.z&&(c.z=f),m>i.x&&(i.x=m),p>i.y&&(i.y=p),f>i.z&&(i.z=f)}const s=new Float32Array(r*3),h=new Map;for(let d=0;d<r;d++){const m=e[d*3],p=e[d*3+1],f=e[d*3+2],x=g(a[m*3],a[m*3+1],a[m*3+2]),u=g(a[p*3],a[p*3+1],a[p*3+2]),z=g(a[f*3],a[f*3+1],a[f*3+2]),w=Ne(le(u,x),le(z,x)),M=ze(w),b=M>1e-12?{x:w.x/M,y:w.y/M,z:w.z/M}:g(0,0,1);s[d*3]=b.x,s[d*3+1]=b.y,s[d*3+2]=b.z;for(const D of[m,p,f])o[D*3]+=w.x,o[D*3+1]+=w.y,o[D*3+2]+=w.z;const A=[[m,p,0],[p,f,1],[f,m,2]];for(const[D,E,J]of A){const k=D<E?`${D}_${E}`:`${E}_${D}`;let T=h.get(k);T||(T=[],h.set(k,T)),T.push({vA:D,vB:E,tri:d,localSlot:J})}}for(let d=0;d<t;d++){const m=je(g(o[d*3],o[d*3+1],o[d*3+2]));o[d*3]=m.x,o[d*3+1]=m.y,o[d*3+2]=m.z}const l=n*Math.PI/180,y=[],v=[],C=new Int32Array(r*3);C.fill(-1);for(const d of h.values())if(d.length===2){const m=d[0],p=d[1],f=m.tri,x=p.tri,u=Math.max(-1,Math.min(1,s[f*3]*s[x*3]+s[f*3+1]*s[x*3+1]+s[f*3+2]*s[x*3+2])),z=Math.acos(u),w=z>l;v.push({vA:m.vA,vB:m.vB,triL:f,triR:x,dihedralRad:z,isSharp:w}),w?y.push(m.vA,m.vB):(C[f*3+m.localSlot]=x,C[x*3+p.localSlot]=f)}return{positions:a,normals:o,indices:e,triangleCount:r,sharpEdges:new Uint32Array(y),edges:v,smoothNeighbors:C,bounds:{min:c,max:i}}}function $t(a,e,n){n.fill(0);const t=e.length/3;for(let o=0;o<t;o++){const c=e[o*3],i=e[o*3+1],s=e[o*3+2],h=a[c*3],l=a[c*3+1],y=a[c*3+2],v=a[i*3]-h,C=a[i*3+1]-l,d=a[i*3+2]-y,m=a[s*3]-h,p=a[s*3+1]-l,f=a[s*3+2]-y,x=C*f-d*p,u=d*m-v*f,z=v*p-C*m;n[c*3]+=x,n[c*3+1]+=u,n[c*3+2]+=z,n[i*3]+=x,n[i*3+1]+=u,n[i*3+2]+=z,n[s*3]+=x,n[s*3+1]+=u,n[s*3+2]+=z}const r=a.length/3;for(let o=0;o<r;o++){const c=n[o*3],i=n[o*3+1],s=n[o*3+2],h=Math.hypot(c,i,s);h>1e-12&&(n[o*3]=c/h,n[o*3+1]=i/h,n[o*3+2]=s/h)}}function Kn(a,e,n,t){if(e.positions.set(a),n.length===0||Math.abs(t)<1e-6){$t(e.positions,e.indices,e.normals);return}const r=-t,o=Math.cos(r),c=Math.sin(r);for(const i of n){const s=i.hingeY??0;for(let h=i.vertStart;h<i.vertEnd;h++){const l=a[h*3+0],y=a[h*3+1],v=a[h*3+2],C=l-i.hingeX,d=y-s;e.positions[h*3+0]=i.hingeX+C*o-d*c,e.positions[h*3+1]=s+C*c+d*o,e.positions[h*3+2]=v}}$t(e.positions,e.indices,e.normals)}function Ma(a,e,n,t){Kn(a,e,n?[n]:[],t)}function Xn(a){return Vt(a).mesh}function Vt(a){let e=0,n=0;for(const s of a)e+=s.positions.length/3,n+=s.indices.length;const t=new Float32Array(e*3),r=new Uint32Array(n),o=[];let c=0,i=0;for(const s of a){const h=s.positions.length/3,l=s.indices.length/3;t.set(s.positions,c*3);for(let y=0;y<s.indices.length;y++)r[i+y]=s.indices[y]+c;o.push({vertStart:c,vertEnd:c+h,triStart:i/3,triEnd:i/3+l}),c+=h,i+=s.indices.length}return{mesh:Xt(t,r),ranges:o}}function za(a){const{positions:e,indices:n,triangleCount:t}=a,r=new Map;let o=0,c=0,i=0,s=0,h=0,l=0;for(let m=0;m<t;m++){const p=n[m*3],f=n[m*3+1],x=n[m*3+2],u=g(e[p*3],e[p*3+1],e[p*3+2]),z=g(e[f*3],e[f*3+1],e[f*3+2]),w=g(e[x*3],e[x*3+1],e[x*3+2]),M=ze(Ne(le(z,u),le(w,u)));M<1e-10&&l++,c+=.5*M;const b=Re(u,Ne(z,w));o+=b,i+=b*(u.x+z.x+w.x),s+=b*(u.y+z.y+w.y),h+=b*(u.z+z.z+w.z);const A=[[p,f],[f,x],[x,p]];for(const[D,E]of A){const J=`${D}->${E}`;r.set(J,(r.get(J)??0)+1)}}let y=0,v=0;for(const[m,p]of r.entries()){p>1&&v++;const[f,x]=m.split("->");(r.get(`${x}->${f}`)??0)!==1&&y++}const C=o/6,d=Math.abs(o)>1e-12?g(i/(4*o),s/(4*o),h/(4*o)):g(0,0,0);return{watertight:y===0&&v===0&&C>0,openEdgeCount:y,nonManifoldEdgeCount:v,signedVolume:C,surfaceArea:c,centroid:d,degenerateTriCount:l}}const Mn=.99,_t=[{id:"full",label:"Full",shortLabel:"Full",value:0},{id:"reef1",label:"First Reef",shortLabel:"1st Reef",value:.35},{id:"reef2",label:"Second Reef",shortLabel:"2nd Reef",value:.68},{id:"doused",label:"Doused",shortLabel:"Doused",value:1}];function Yn(a,e){return e.sailReefFrac&&a.id in e.sailReefFrac?Math.max(0,Math.min(1,e.sailReefFrac[a.id])):a.trimGroupId&&e.groupReefFrac&&a.trimGroupId in e.groupReefFrac?Math.max(0,Math.min(1,e.groupReefFrac[a.trimGroupId])):Math.max(0,Math.min(1,e.reefFrac))}function Zn(a,e){return Yn(a,e)>=Mn}function Pa(a){return a>=Mn?_t[3]:a>=.52?_t[2]:a>=.18?_t[1]:_t[0]}function Ba(){return{yardBraceDeg:0,mainSheetDeg:25,jibSheetDeg:22,reefFrac:0,camberSign:1,vangFrac:.75,jibCarFrac:0}}function $n(a,e,n,t){const r=a.x-e,o=a.y-n,c=Math.cos(t),i=Math.sin(t);return g(e+r*c-o*i,n+r*i+o*c,a.z)}function dt(a,e,n,t){const r=a.x-e.x,o=a.y-e.y,c=a.z-e.z,i=n.x,s=n.y,h=n.z,l=Math.cos(t),y=Math.sin(t),v=i*r+s*o+h*c,C=s*c-h*o,d=h*r-i*c,m=i*o-s*r,p=1-l;return g(e.x+r*l+C*y+i*v*p,e.y+o*l+d*y+s*v*p,e.z+c*l+m*y+h*v*p)}function Qt(a,e,n){const t=n<0?-1:1,r=Math.min(Math.PI*.49,Math.abs(n));if(r<1e-6)return 0;const o=Re(a,e),c=e.x*o,i=a.x-c,s=a.y-e.y*o,h=a.z-e.z*o,l=Math.hypot(i,s,h);if(l<1e-5)return n;const y=-c,v=-i,C=Math.sin(r),d=Math.cos(r),m=l*d,p=v*C,f=Math.hypot(m,p);if(f<1e-6)return n;const x=Math.atan2(p,m),u=Math.max(-.995,Math.min(.995,y*C/f)),z=Math.min(Math.PI*.82,Math.max(0,x+Math.asin(u)));return t*z}function Qn(a,e,n,t,r){const o=Math.max(0,Math.min(1,r)),c=Math.max(.65,a.z-t),i=le(a,Pe(n,c)),s=le(e,a),h=Re(s,n),l=Math.max(.3,ze(le(s,Pe(n,h)))),v=(11*(1-o)-2.4*o)*Math.PI/180,C=h*Math.cos(v)+l*Math.sin(v),d=Math.max(.2,l*Math.cos(v)-h*Math.sin(v)),m=Math.max(.5,Math.hypot(d,C+c));return{corner:"leechFoot",anchor:i,restLen:m,bilateral:!1,compliance:1e-6,visualBoomFrac:.34}}function tt(a,e,n){return $n(a,e,0,n)}function Je(a,e,n,t,r,o,c,i=8){const s=le(r,t),h=ze(s);if(h<1e-5)return;const l={x:s.x/h,y:s.y/h,z:s.z/h},y=Math.abs(l.z)<.9?g(0,0,1):g(1,0,0),v=je(Ne(y,l)),C=Ne(l,v),d=a.length/3;for(let m=0;m<i;m++){const p=m/i*Math.PI*2,f=Math.cos(p),x=Math.sin(p),u=v.x*f+C.x*x,z=v.y*f+C.y*x,w=v.z*f+C.z*x;a.push(t.x+u*o,t.y+z*o,t.z+w*o),e.push(u,z,w),a.push(r.x+u*c,r.y+z*c,r.z+w*c),e.push(u,z,w)}for(let m=0;m<i;m++){const p=(m+1)%i,f=d+m*2,x=d+m*2+1,u=d+p*2,z=d+p*2+1;n.push(f,u,z,f,z,x)}}function it(a,e,n,t,r,o,c,i,s=4,h=4){return{id:a,name:e,kind:"square",nu:s,nv:h,camberRatio:.135,draftPos:.48,twistRad:.04,arealDensityKgM2:.65,evalCorners:l=>{const y=l.yardBraceDeg*Math.PI/180,v=o-(o-r)*(1-.62*l.reefFrac),C=n+t,d=tt(g(C,c,v),n,-y),m=tt(g(C,-c,v),n,-y),p=tt(g(C,-i,o),n,-y),f=tt(g(C,i,o),n,-y);return{luffFoot:d,leechFoot:m,leechHead:p,luffHead:f}},evalRigging:l=>{const y=l.yardBraceDeg*Math.PI/180,v=o-(o-r)*(1-.62*l.reefFrac),C=n+t,d=.55,m=.35,p=tt(g(C+.15,c+m,v-d),n,-y),f=tt(g(C+.15,-(c+m),v-d),n,-y),x=Math.hypot(m,d)+.25;return{cables:[{corner:"luffFoot",anchor:p,restLen:x,bilateral:!1,compliance:2e-6},{corner:"leechFoot",anchor:f,restLen:x,bilateral:!1,compliance:2e-6}]}}}}function ft(a){return{id:a.id,name:a.name,kind:a.kind,nu:a.nu,nv:a.nv,camberRatio:a.camberRatio,draftPos:a.draftPos,twistRad:a.twistRad,arealDensityKgM2:a.arealDensityKgM2??.42,battenFracs:a.battenFracs,evalCorners:e=>{const t=-((a.useJibSheet?e.jibSheetDeg:e.mainSheetDeg)*Math.PI)/180,r=1-.62*e.reefFrac,o=Ge(a.tack,a.head,r),c=Ge(a.tack,a.clewBase,.25+.75*r),i=je(le(o,a.tack)),s=le(c,a.tack),h=Qt(s,i,t),l=dt(c,a.tack,i,h);let y;if(a.peakBase){const v=Ge(a.tack,a.peakBase,r),C=Math.abs(t)>1e-6?Math.sign(t):e.camberSign>=0?-1:1,d=h+C*a.twistRad;y=dt(v,a.tack,i,d)}else{const v=ye(o,g((c.x-a.tack.x)*.06,0,0));y=dt(v,a.tack,i,h)}return{luffFoot:a.tack,leechFoot:l,leechHead:y,luffHead:o}},evalRigging:e=>{var v;const n=a.useJibSheet?e.jibSheetDeg:e.mainSheetDeg,t=1-.62*e.reefFrac,r=Ge(a.tack,a.head,t),o=Ge(a.tack,a.clewBase,.25+.75*t),c=je(le(r,a.tack)),i=le(o,a.tack),s=-(n*Math.PI)/180,h=Qt(i,c,s),l=dt(o,a.tack,c,h),y=[];if(a.kind==="main"||a.kind==="gaff"){const C=ze(le(o,a.tack));y.push({corner:"leechFoot",anchor:a.tack,restLen:C,bilateral:!0,compliance:2e-7});const d=g(a.head.x,0,Math.max(a.head.z,(((v=a.peakBase)==null?void 0:v.z)??a.head.z)+1.5)),m=a.kind==="main"?Math.max(.32,C*.065):.08,p=ze(le(o,d))+m;y.push({corner:"leechFoot",anchor:d,restLen:p,bilateral:!1,compliance:6e-7});const f=a.sheetAnchorX??o.x-.35,x=a.sheetAnchorZ??Math.max(.6,a.tack.z-1.1),u=g(f,0,x),z=Math.max(.4,ze(le(l,u)));if(y.push({corner:"leechFoot",anchor:u,restLen:z,bilateral:!1,compliance:12e-7}),a.kind==="main"){const w=e.vangFrac??.75;y.push(Qn(a.tack,o,c,x,w))}if(a.kind==="gaff"&&a.peakBase){const w=Ge(a.tack,a.peakBase,t),M=ze(le(w,r));y.push({corner:"leechHead",anchor:r,restLen:M,bilateral:!0,compliance:2e-7});const b=g(a.head.x,0,w.z+3.2),A=ze(le(w,b))+.08;y.push({corner:"leechHead",anchor:b,restLen:A,bilateral:!1,compliance:6e-7});const D=Math.abs(h),E=Math.min(Math.PI*.48,D+a.twistRad),J=dt(w,a.tack,c,-E),k=g(f-.3,0,x),T=Math.max(.5,ze(le(J,k)));y.push({corner:"leechHead",anchor:k,restLen:T,bilateral:!1,compliance:15e-7})}}else{const C=Math.max(.5,ze(i)),d=Math.max(-1,Math.min(1,e.jibCarFrac??0)),m=d*Math.max(.5,Math.min(1.25,C*.16)),p=a.sheetAnchorX??o.x-1.2,f=Math.min(o.x+.15,p+m),x=a.sheetAnchorY??.95,u=a.sheetAnchorZ??Math.max(.8,a.tack.z-.6),z=g(f,x,u),w=g(f,-x,u),M=Math.abs(n)>1e-4?n>0:e.camberSign>=0,b=M?z:w,A=le(i,Pe(c,Re(i,c))),D=Math.max(.5,ze(A)),E=Math.asin(Math.min(.92,x/D)),J=Math.max(Math.abs(h),E),k=M?-J:J,T=dt(o,a.tack,c,k),de=-d*Math.min(.26,C*.032),K=g(T.x,T.y,Math.max(u+.32,T.z+de)),be=Math.max(.4,ze(le(K,b))),U=be+3.2*x+3;y.push({corner:"leechFoot",anchor:z,restLen:M?be:U,bilateral:!1,compliance:12e-7},{corner:"leechFoot",anchor:w,restLen:M?U:be,bilateral:!1,compliance:12e-7})}return{cables:y}}}}function ka(a){if(a==="frigate"){const e=[{name:"Fore",x:10.6,h:30.5,r:.36,yards:[11,19.8,26.8],yHalf:[8.8,6.8,4.6]},{name:"Main",x:-.4,h:34.5,r:.42,yards:[12.2,22.2,30.2],yHalf:[10.4,8,5.4]},{name:"Mizzen",x:-11.4,h:26.5,r:.3,yards:[10.6,18.2,23.6],yHalf:[6.8,5.2,3.5]}];return{rigStyle:"frigate",sails:[it("fore_course","Fore Course",10.6,.58,5.4,11,8.2,8.5,4,4),it("fore_top","Fore Topsail",10.6,.52,11.4,19.7,8.3,6.4,4,4),it("fore_tgal","Fore Topgallant",10.6,.44,20.1,26.7,6.2,4.3,3,3),it("main_course","Main Course",-.4,.62,5.6,12.2,9.8,10.1,4,4),it("main_top","Main Topsail",-.4,.56,12.6,22.1,9.8,7.6,4,4),it("main_tgal","Main Topgallant",-.4,.46,22.5,30.1,7.3,5.1,3,3),it("mizzen_course","Mizzen Course",-11.4,.48,6.2,10.6,6.2,6.5,3,3),it("mizzen_top","Mizzen Topsail",-11.4,.45,11,18.1,6.3,4.9,4,4),it("mizzen_tgal","Mizzen Topgallant",-11.4,.38,18.5,23.5,4.7,3.3,3,3),ft({id:"spanker",name:"Mizzen Spanker",kind:"gaff",nu:4,nv:5,camberRatio:.1,draftPos:.42,twistRad:.08,tack:g(-11.8,0,6),head:g(-11.8,0,12.6),clewBase:g(-21.2,0,6.5),peakBase:g(-19.4,0,16.5),useJibSheet:!1,arealDensityKgM2:.58,sheetAnchorX:-18.2,sheetAnchorZ:4.8}),ft({id:"frigate_staysail",name:"Forestaysail",kind:"jib",nu:3,nv:4,camberRatio:.11,draftPos:.4,twistRad:.08,tack:g(20.8,0,6.3),head:g(10.9,0,20.5),clewBase:g(12.2,0,5.8),useJibSheet:!0,arealDensityKgM2:.52,sheetAnchorX:11.5,sheetAnchorY:1.95,sheetAnchorZ:4.2}),ft({id:"frigate_jib",name:"Bowsprit Jib",kind:"jib",nu:4,nv:5,camberRatio:.11,draftPos:.42,twistRad:.1,tack:g(27.2,0,8.3),head:g(10.9,0,26.8),clewBase:g(13.4,0,6.8),useJibSheet:!0,arealDensityKgM2:.5,sheetAnchorX:12.5,sheetAnchorY:2.55,sheetAnchorZ:4.3})],rigWindageArea:52,rigWindageZ:13.5,buildCapsules:r=>{const o=[];for(const c of e)o.push({p0:g(c.x,0,3),p1:g(c.x,0,c.h),radius:c.r+.04});return o.push({p0:g(15.5,0,4.3),p1:g(27.8,0,8.5),radius:.3}),o},buildSpars:(r,o,c)=>{const i=[],s=[],h=[],l=r.yardBraceDeg*Math.PI/180,y=-(r.mainSheetDeg*Math.PI)/180;for(const p of e){Je(i,s,h,g(p.x,0,2.5),g(p.x,0,p.h),p.r,p.r*.36);for(let f=0;f<p.yards.length;f++){const x=p.yards[f],u=p.yHalf[f],z=tt(g(p.x+p.r*1.15,-u,x),p.x,-l),w=tt(g(p.x+p.r*1.15,u,x),p.x,-l);Je(i,s,h,z,w,.17,.17)}}Je(i,s,h,g(15.5,0,4.3),g(27.8,0,8.5),.34,.14);let v=tt(g(-21.5,0,6.5),-11.6,y),C=tt(g(-19.6,0,16.7),-11.6,y);const d=1-.62*r.reefFrac,m=g(-11.6,0,6+(12.6-6)*d);if(o&&c){const p=c.sails.find(f=>f.kind==="gaff");if(p){const f=p.vLeechFoot*3,x=p.vLeechHead*3;v=g(o[f],o[f+1],o[f+2]),C=g(o[x],o[x+1],o[x+2])}}return Je(i,s,h,g(-11.6,0,6),v,.14,.1),Je(i,s,h,m,C,.12,.08),{positions:new Float32Array(i),normals:new Float32Array(s),indices:new Uint32Array(h)}}}}return a==="cutter"?{rigStyle:"cutter",sails:[ft({id:"cutter_main",name:"Gaff Mainsail",kind:"gaff",nu:5,nv:7,camberRatio:.11,draftPos:.42,twistRad:.1,tack:g(.42,0,2.15),head:g(.35,0,7.6),clewBase:g(-5.15,0,2.25),peakBase:g(-4.35,0,10.9),useJibSheet:!1,arealDensityKgM2:.46,battenFracs:[.32,.64],sheetAnchorX:-4.9,sheetAnchorZ:1.05}),ft({id:"cutter_staysail",name:"Forestaysail",kind:"jib",nu:4,nv:5,camberRatio:.11,draftPos:.4,twistRad:.08,tack:g(5.3,0,1.5),head:g(.45,0,9.4),clewBase:g(.95,0,2),useJibSheet:!0,arealDensityKgM2:.42,sheetAnchorX:.25,sheetAnchorY:.72,sheetAnchorZ:1.15}),ft({id:"cutter_jib",name:"Bowsprit Jib",kind:"jib",nu:4,nv:5,camberRatio:.1,draftPos:.4,twistRad:.1,tack:g(7.7,0,1.75),head:g(.35,0,11.6),clewBase:g(2.3,0,2.2),useJibSheet:!0,arealDensityKgM2:.38,sheetAnchorX:1.2,sheetAnchorY:.95,sheetAnchorZ:1.15})],rigWindageArea:3.6,rigWindageZ:5.2,buildCapsules:()=>[{p0:g(.6,0,.9),p1:g(.3,0,12.6),radius:.18},{p0:g(4.5,0,1.3),p1:g(7.9,0,1.7),radius:.12}],buildSpars:(t,r,o)=>{const c=[],i=[],s=[],h=-(t.mainSheetDeg*Math.PI)/180;Je(c,i,s,g(.6,0,.9),g(.3,0,12.6),.13,.06),Je(c,i,s,g(4.5,0,1.3),g(7.9,0,1.7),.09,.05);let l=tt(g(-5.25,0,2.25),.5,h),y=tt(g(-4.4,0,11),.4,h);const v=1-.62*t.reefFrac,C=g(.4,0,2.15+(7.6-2.15)*v);if(r&&o){const d=o.sails.find(m=>m.kind==="gaff");if(d){const m=d.vLeechFoot*3,p=d.vLeechHead*3;l=g(r[m],r[m+1],r[m+2]),y=g(r[p],r[p+1],r[p+2])}}return Je(c,i,s,g(.5,0,2.15),l,.08,.06),Je(c,i,s,C,y,.07,.05),{positions:new Float32Array(c),normals:new Float32Array(i),indices:new Uint32Array(s)}}}:a==="sloop"?{rigStyle:"sloop",sails:[ft({id:"sloop_main",name:"Bermudan Mainsail",kind:"main",nu:6,nv:10,camberRatio:.1,draftPos:.4,twistRad:.12,tack:g(.42,0,2.2),head:g(.25,0,17.4),clewBase:g(-4.35,0,2.15),useJibSheet:!1,arealDensityKgM2:.36,battenFracs:[.2,.4,.6,.8],sheetAnchorX:-4.2,sheetAnchorZ:1.15}),ft({id:"sloop_jib",name:"115% Genoa Jib",kind:"jib",nu:5,nv:8,camberRatio:.11,draftPos:.38,twistRad:.11,tack:g(5.85,0,1.55),head:g(.32,0,16.8),clewBase:g(-.45,0,2.05),useJibSheet:!0,arealDensityKgM2:.34,sheetAnchorX:-1.45,sheetAnchorY:1.05,sheetAnchorZ:1.2})],rigWindageArea:3.2,rigWindageZ:7.4,buildCapsules:()=>[{p0:g(.55,0,1),p1:g(.25,0,17.7),radius:.16},{p0:g(.45,-1.5,7.5),p1:g(.45,1.5,7.5),radius:.06},{p0:g(.38,-1.1,12.5),p1:g(.38,1.1,12.5),radius:.05}],buildSpars:(t,r,o)=>{const c=[],i=[],s=[],h=-(t.mainSheetDeg*Math.PI)/180;Je(c,i,s,g(.55,0,1),g(.25,0,17.7),.11,.055);let l=tt(g(-4.45,0,2.15),.5,h);if(r&&o){const y=o.sails.find(v=>v.kind==="main");if(y){const v=y.vLeechFoot*3;l=g(r[v],r[v+1],r[v+2])}}return Je(c,i,s,g(.5,0,2.2),l,.075,.055),Je(c,i,s,g(.45,-1.5,7.5),g(.45,1.5,7.5),.035,.035),Je(c,i,s,g(.38,-1.1,12.5),g(.38,1.1,12.5),.03,.03),{positions:new Float32Array(c),normals:new Float32Array(i),indices:new Uint32Array(s)}}}:{rigStyle:"none",sails:[],rigWindageArea:.5,rigWindageZ:.5,buildCapsules:()=>[],buildSpars:()=>({positions:new Float32Array(0),normals:new Float32Array(0),indices:new Uint32Array(0)})}}function Jn(a,e,n,t,r,o,c,i){var f;const s=Ge(e.luffFoot,e.luffHead,o);let h;e.leechClew&&c>1e-4&&c<1-1e-4?r<=c?h=Ge(e.leechFoot,e.leechClew,r/c):h=Ge(e.leechClew,e.leechHead,(r-c)/(1-c)):h=Ge(e.leechFoot,e.leechHead,r);let l=n;if(a.twistRad>1e-4&&o>i+1e-4&&i<.99&&((f=a.attachment)==null?void 0:f.headboardEdge)!=="leech"&&(a.kind==="main"||a.kind==="jib"||a.kind==="lateen")){const x=le(e.luffHead,e.luffFoot),u=ze(x);if(u>1e-4){const z=Pe(x,1/u),w=le(h,s),M=Re(Ne(z,w),n)>=0?1:-1,b=(o-i)/Math.max(1e-4,1-i),A=M*a.twistRad*Math.pow(b,1.5);h=dt(h,s,z,A),l=le(dt(ye(s,n),s,z,A),s)}}const y=ze(le(h,s)),v=Math.sin(Math.PI*(.12+.76*o)),C=a.draftPos;let d;if(t<=C){const x=t/C;d=2*x-x*x}else{const x=(1-t)/(1-C);d=2*x-x*x}const m=y*a.camberRatio*d*v,p=Ge(s,h,t);return ye(p,Pe(l,m))}function ea(a){const{positions:e,indices:n,normals:t}=a;t.fill(0);for(let r=0;r<n.length;r+=3){const o=n[r],c=n[r+1],i=n[r+2],s=e[o*3],h=e[o*3+1],l=e[o*3+2],y=e[c*3],v=e[c*3+1],C=e[c*3+2],d=e[i*3],m=e[i*3+1],p=e[i*3+2],f=y-s,x=v-h,u=C-l,z=d-s,w=m-h,M=p-l,b=x*M-u*w,A=u*z-f*M,D=f*w-x*z;t[o*3]+=b,t[o*3+1]+=A,t[o*3+2]+=D,t[c*3]+=b,t[c*3+1]+=A,t[c*3+2]+=D,t[i*3]+=b,t[i*3+1]+=A,t[i*3+2]+=D}for(let r=0;r<t.length;r+=3){const o=Math.hypot(t[r],t[r+1],t[r+2]);o>1e-8?(t[r]/=o,t[r+1]/=o,t[r+2]/=o):(t[r]=0,t[r+1]=1,t[r+2]=0)}}const ta={luffFoot:1,leechFoot:2,leechHead:4,luffHead:8,clew:16};function Jt(a,e){const n=a.attachment,t=a.kind,r=t==="square"||t==="junk"?["head"]:t==="spinnaker"?[]:["luff"],o=t==="spinnaker"?["luffHead","luffFoot"]:t==="junk"?["luffFoot"]:[],c=[];t==="gaff"&&c.push({edge:"head",looseMaxSag:0}),t==="main"||t==="gaff"?c.push({edge:"foot",looseMaxSag:Math.max(.14,e*.065)}):t==="junk"&&c.push({edge:"foot",looseMaxSag:Math.max(.06,e*.03)});const i=t==="square"||t==="junk"?"fromHead":t==="spinnaker"?"fromPinnedCorners":"fromLuff",s=t==="square"?"none":t==="gaff"||t==="sprit"?"clewAndPeak":"clew",h=t==="square"?[]:t==="gaff"||t==="sprit"?["leechFoot","leechHead"]:["leechFoot"],l=(n==null?void 0:n.riggedCorners)??h;let y=0;for(const v of l)y|=ta[v];return{pinnedEdges:new Set((n==null?void 0:n.pinnedEdges)??r),pinnedCorners:new Set((n==null?void 0:n.pinnedCorners)??o),sparTracks:(n==null?void 0:n.sparTracks)??c,lraMode:(n==null?void 0:n.lraMode)??i,loadRouteMode:(n==null?void 0:n.loadRouteMode)??s,cornerMassKg:(n==null?void 0:n.cornerMassKg)??{},riggedCornerMask:y,reversibleEdges:(n==null?void 0:n.reversibleEdges)??t==="square",bellyMode:(n==null?void 0:n.bellyMode)??(t==="square"?"forward":"lateral"),stretchCompliance:(n==null?void 0:n.stretchCompliance)??(t==="square"?65e-7:42e-7),headboardEdge:(n==null?void 0:n.headboardEdge)??(t==="main"||t==="jib"?"head":"none"),clewVFrac:n==null?void 0:n.clewVFrac}}function Aa(a,e,n=1){var Z;const t=Math.max(1,Math.min(2,Math.round(n))),r=[],o=[],c=[],i=[],s=[];let h=0;const l=[],y=[],v=[],C=[],d=[],m=[],p=Array.from({length:8},()=>[]),f=Array.from({length:6},()=>[]),x=[],u=[];for(let W=0;W<a.sails.length;W++){const oe=a.sails[W];if(Zn(oe,e)){const L=Jt(oe,1);y.push(L),l.push({sailIndex:W,kind:oe.kind,vertStart:r.length/3,vertCount:0,cNu:0,cNv:0,vLuffFoot:-1,vLeechFoot:-1,vLeechHead:-1,vLuffHead:-1,vClew:-1,charLength:0,arealDensity:oe.arealDensityKgM2??.45,loadRouteMode:L.loadRouteMode,riggedCornerMask:L.riggedCornerMask});continue}const _=oe.evalCorners(e),{luffFoot:pe,leechFoot:se,leechHead:ve,luffHead:F,leechClew:R}=_,{nu:ne,nv:ee}=oe,q=ne*t,H=ee*t,ce=(Z=oe.attachment)==null?void 0:Z.clewVFrac,fe=ce===void 0?0:ce>=.9?ee:Math.max(0,Math.min(ee,Math.round(ce*ee))),I=fe*t,G=fe/ee,P=fe>0&&fe<ee&&ce!==void 0?Math.max(.12,Math.min(.88,ce)):G,V=le(R??(fe===ee?ve:se),pe),ie=ze(V),Y=Jt(oe,ie);y.push(Y);const N=le(F,pe),O=je(Ne(V,N));let ue=1;if(Y.bellyMode==="forward")ue=O.x>=0?1:-1;else{const L=e.camberSign>=0?1:-1;ue=O.y*L>=0?1:-1}const te=Pe(O,ue),xe=r.length/3,we=q+1;for(let L=0;L<=H;L++){const re=L/H;let $=re;fe>0&&fe<ee&&(re<=G?$=re/G*P:$=P+(re-G)/(1-G)*(1-P));for(let he=0;he<=q;he++){const Q=he/q,Ae=Jn(oe,_,te,Q,re,$,G,P);r.push(Ae.x,Ae.y,Ae.z),o.push(Q,$),C.push(W),d.push(Q),m.push($);let We=0;(he===0&&Y.pinnedEdges.has("luff")||he===q&&Y.pinnedEdges.has("leech")||L===H&&Y.pinnedEdges.has("head")||L===0&&Y.pinnedEdges.has("foot"))&&(We=1),(he===0&&L===0&&Y.pinnedCorners.has("luffFoot")||he===q&&L===0&&Y.pinnedCorners.has("leechFoot")||he===q&&L===H&&Y.pinnedCorners.has("leechHead")||he===0&&L===H&&Y.pinnedCorners.has("luffHead")||he===q&&L===I&&Y.pinnedCorners.has("clew"))&&(We=1),v.push(We)}}const j=(L,re)=>xe+re*we+L,ae=L=>g(r[L*3],r[L*3+1],r[L*3+2]),Me=s.length;for(let L=0;L<ee;L++)for(let re=0;re<ne;re++){const $=re*t,he=(re+1)*t,Q=L*t,Ae=(L+1)*t,We=j($,Q),Ve=j(he,Q),Ke=j(he,Ae),Ye=j($,Ae),He=t===2?j($+1,Q):-1,Xe=t===2?j(he,Q+1):-1,ot=t===2?j($+1,Ae):-1,$e=t===2?j($,Q+1):-1,gt=t===2?j($+1,Q+1):-1,vt=re>0?Me+L*ne+(re-1):-1;s.push({sailIndex:W,iu:re,iv:L,nu:ne,nv:ee,v00:We,v10:Ve,v11:Ke,v01:Ye,vMidFoot:He,vMidLeech:Xe,vMidHead:ot,vMidLuff:$e,vCenter:gt,upstreamPanel:vt,isTrailingEdge:re===ne-1,isSquare:Y.reversibleEdges})}let Ce=0;const Se=Y.stretchCompliance,ke=Se*6,me=(L,re,$,he)=>{const Q=ae(L),Ae=ae(re),We=ae($),Ve=le(Ae,Q),Ke=le(We,Q),Ye=Ne(Ve,Ke),He=ze(Ye);if(He<1e-7)return;const Xe=.5*He;Ce+=Xe;const ot=Pe(Ye,1/He),$e=je(Ve),gt=Ne(ot,$e),vt=Re(Ve,$e),Ft=Re(Ve,gt),Rt=Re(Ke,$e),xt=Re(Ke,gt),yt=vt*xt-Rt*Ft;if(Math.abs(yt)<1e-8)return;const lt=1/yt;p[he].push({i0:L,i1:re,i2:$,invDm00:xt*lt,invDm01:-Rt*lt,invDm10:-Ft*lt,invDm11:vt*lt,restArea:Xe,stretchCompliance:Se,shearCompliance:ke,color:he})};for(let L=0;L<H;L++)for(let re=0;re<q;re++){const $=j(re,L),he=j(re+1,L),Q=j(re+1,L+1),Ae=j(re,L+1),We=Me+Math.floor(L/t)*ne+Math.floor(re/t);c.push($,he,Q,$,Q,Ae),i.push(We,We);const Ve=re&1|(L&1)<<1;me($,he,Q,Ve*2),me($,Q,Ae,Ve*2+1)}h+=Ce;const Be=new Set;if(oe.battenFracs)for(const L of oe.battenFracs){const re=Math.max(1,Math.min(H-1,Math.round(L*H)));Be.add(re)}const Te=(L,re,$,he,Q)=>{if(v[L]&&v[re])return;const Ae=ze(le(ae(re),ae(L)));Ae<1e-4||f[Q].push({i0:L,i1:re,restLen:Ae,compliance:$,unilateral:he,color:Q})},_e=12e-7,qe=75e-8,Ue=Y.headboardEdge==="head"||Y.headboardEdge==="both",Oe=Y.headboardEdge==="foot"||Y.headboardEdge==="both",Le=Y.headboardEdge==="leech";for(let L=0;L<q;L++)Te(j(L,0),j(L+1,0),_e,Oe?0:1,L&1),Te(j(L,H),j(L+1,H),_e,Ue?0:1,L&1);for(let L=0;L<H;L++)Te(j(0,L),j(0,L+1),_e,1,2+(L&1)),Te(j(q,L),j(q,L+1),qe,Le?0:1,2+(L&1));for(let L=0;L<=H;L++){const re=Be.has(L),$=Ue&&L===H||Oe&&L===0,he=$?2e-5:re?3e-5:.0016,Q=re||$?0:1;for(let Ae=0;Ae+2<=q;Ae++)Te(j(Ae,L),j(Ae+2,L),he,Q,Ae>>1&1)}for(let L=0;L<=q;L++){const re=Le&&L===q,$=re?2e-5:.0022,he=re?0:1;for(let Q=0;Q+2<=H;Q++)L===q&&fe>0&&fe<ee&&Q+1===I||Te(j(L,Q),j(L,Q+2),$,he,2+(Q>>1&1))}const Ie=2e-6;if(Y.lraMode==="fromHead"){for(let Q=0;Q<H;Q++)for(let Ae=0;Ae<=q;Ae++){const We=j(Ae,H),Ve=j(Ae,Q);if(!v[We]||v[Ve])continue;const Ke=ze(le(ae(Ve),ae(We)))*1.008;Ke>1e-4&&f[4].push({i0:We,i1:Ve,restLen:Ke,compliance:Ie,unilateral:1,color:4})}const L=j(0,H),re=j(q,0);if(v[L]&&!v[re]){const Q=ze(le(ae(re),ae(L)))*1.015;Q>1e-4&&f[5].push({i0:L,i1:re,restLen:Q,compliance:Ie,unilateral:1,color:5})}const $=j(q,H),he=j(0,0);if(v[$]&&!v[he]){const Q=ze(le(ae(he),ae($)))*1.015;Q>1e-4&&f[5].push({i0:$,i1:he,restLen:Q,compliance:Ie,unilateral:1,color:5})}}else if(Y.lraMode==="fromPinnedCorners"){const L=j(0,H),re=j(0,0);for(let $=0;$<=H;$++)for(let he=0;he<=q;he++){const Q=j(he,$);if(!v[Q]){if(v[L]){const Ae=ze(le(ae(Q),ae(L)))*1.03;Ae>1e-4&&f[4].push({i0:L,i1:Q,restLen:Ae,compliance:Ie,unilateral:1,color:4})}if(v[re]){const Ae=ze(le(ae(Q),ae(re)))*1.03;Ae>1e-4&&f[5].push({i0:re,i1:Q,restLen:Ae,compliance:Ie,unilateral:1,color:5})}}}}else{for(let $=0;$<=H;$++){const he=j(0,$);if(v[he])for(let Q=1;Q<=q;Q++){const Ae=j(Q,$);if(v[Ae])continue;const We=ze(le(ae(Ae),ae(he)))*1.012;We>1e-4&&f[4].push({i0:he,i1:Ae,restLen:We,compliance:Ie,unilateral:1,color:4})}}const L=j(0,H),re=j(0,0);if(fe===0){if(v[L])for(let $=0;$<H;$++){const he=j(q,$);if(v[he])continue;const Q=ze(le(ae(he),ae(L)))*1.002;Q>1e-4&&f[5].push({i0:L,i1:he,restLen:Q,compliance:Ie,unilateral:1,color:5})}}else if(fe===ee){if(v[re])for(let $=1;$<=H;$++){const he=j(q,$);if(v[he])continue;const Q=ze(le(ae(he),ae(re)))*1.002;Q>1e-4&&f[5].push({i0:re,i1:he,restLen:Q,compliance:Ie,unilateral:1,color:5})}}else{if(v[re])for(let $=1;$<I;$++){const he=j(q,$);if(v[he])continue;const Q=ze(le(ae(he),ae(re)))*1.004;Q>1e-4&&f[5].push({i0:re,i1:he,restLen:Q,compliance:Ie,unilateral:1,color:5})}if(v[L])for(let $=I;$<H;$++){const he=j(q,$);if(v[he])continue;const Q=ze(le(ae(he),ae(L)))*1.004;Q>1e-4&&f[5].push({i0:L,i1:he,restLen:Q,compliance:Ie,unilateral:1,color:5})}}}const Ee=j(q,I),Fe={luffFoot:j(0,0),leechFoot:j(q,0),leechHead:j(q,H),luffHead:j(0,H),clew:Ee};if(oe.evalRigging){const L=oe.evalRigging(e);for(const re of L.cables)x.push({vertIdx:Fe[re.corner],sailIndex:W,corner:re.corner,anchor:{...re.anchor},restLen:re.restLen,bilateral:!!re.bilateral,compliance:re.compliance??2e-6,visualBoomFrac:re.visualBoomFrac})}for(const L of Y.sparTracks){const re=[];let $=Fe.luffFoot,he=Fe.leechFoot;if(L.edge==="head"){$=Fe.luffHead,he=Fe.leechHead;for(let Q=1;Q<q;Q++)re.push(j(Q,H))}else if(L.edge==="foot"){$=Fe.luffFoot,he=Fe.leechFoot;for(let Q=1;Q<q;Q++)re.push(j(Q,0))}else if(L.edge==="luff"){$=Fe.luffFoot,he=Fe.luffHead;for(let Q=1;Q<H;Q++)re.push(j(0,Q))}else if(L.edge==="leech"){$=Fe.leechFoot,he=Fe.leechHead;for(let Q=1;Q<H;Q++)re.push(j(q,Q))}re.length>0&&u.push({sailIndex:W,vertIndices:re,startVert:$,endVert:he,looseMaxSag:L.looseMaxSag})}l.push({sailIndex:W,kind:oe.kind,vertStart:xe,vertCount:(q+1)*(H+1),cNu:q,cNv:H,vLuffFoot:Fe.luffFoot,vLeechFoot:Fe.leechFoot,vLeechHead:Fe.leechHead,vLuffHead:Fe.luffHead,vClew:Ee,charLength:Math.sqrt(Math.max(.5,Ce)),arealDensity:oe.arealDensityKgM2??.45,loadRouteMode:Y.loadRouteMode,riggedCornerMask:Y.riggedCornerMask})}const z=new Float32Array(r),w=new Uint32Array(c),M=new Float32Array(z.length),b=z.length/3,A=[],D=[0];for(let W=0;W<8;W++){for(const oe of p[W])A.push(oe);D.push(A.length)}const E=[],J=[0];for(let W=0;W<6;W++){for(const oe of f[W])E.push(oe);J.push(E.length)}const k=new Float32Array(b);for(const W of A){const oe=W.restArea/3;k[W.i0]+=oe,k[W.i1]+=oe,k[W.i2]+=oe}const T=new Float32Array(b),de=new Float32Array(b),K=new Uint8Array(v),be=new Uint16Array(C),U=1.225;for(let W=0;W<b;W++){const oe=be[W],_=l[oe],pe=y[oe],se=Math.max(.02,k[W]);let ve=Math.max(.05,se*_.arealDensity);if(!K[W]){const R=_.charLength>6.5;let ne=0;W===_.vLuffFoot?ne=pe.cornerMassKg.luffFoot??(_.kind==="square"?2.8:0):W===_.vClew&&_.vClew!==_.vLeechFoot?ne=pe.cornerMassKg.clew??(R?2.5:.7):W===_.vLeechFoot?ne=pe.cornerMassKg.leechFoot??(_.vClew!==_.vLeechFoot?0:_.kind==="main"||_.kind==="gaff"||_.kind==="junk"?R?12:2.2:_.kind==="square"?2.8:R?2.5:.7):W===_.vLeechHead?ne=pe.cornerMassKg.leechHead??(_.kind==="gaff"||_.kind==="sprit"?R?8:1.4:0):W===_.vLuffHead&&(ne=pe.cornerMassKg.luffHead??0),ve+=ne}T[W]=K[W]?0:1/ve;const F=W===_.vLuffFoot&&(_.riggedCornerMask&1)!==0||W===_.vLeechFoot&&(_.riggedCornerMask&2)!==0||W===_.vLeechHead&&(_.riggedCornerMask&4)!==0||W===_.vLuffHead&&(_.riggedCornerMask&8)!==0||W===_.vClew&&(_.riggedCornerMask&16)!==0;de[W]=(F?.14:.55)*U*Math.min(_.charLength,6)*se}const ge={vertCount:b,clothSubdiv:t,sails:l,invMass:T,vertArea:k,addedMass:de,isPinned:K,vertSailIdx:be,vertU:new Float32Array(d),vertV:new Float32Array(m),cstTris:A,cstColorOffsets:D,distConstraints:E,distColorOffsets:J,cables:x,sparTracks:u,capsules:a.buildCapsules?a.buildCapsules(e):[]},B={positions:z,normals:M,velocities:new Float32Array(z.length),indices:w,triToPanel:new Uint32Array(i),uvs:new Float32Array(o),panels:s,totalArea:h,rigWindageArea:a.rigWindageArea,rigWindageZ:a.rigWindageZ,clothSubdiv:t,clothTopology:ge,standingStays:a.standingStays};return ea(B),B}function Fa(a,e,n){const t=Math.abs(a*180/Math.PI),r=a>=0?-1:1,o=t<=44?Math.max(5,5+(t-26)*.28):Math.max(10,Math.min(80,10+(t-44)*.92)),c=t<=44?Math.max(9,9+(t-24)*.3):Math.max(15,Math.min(68,15+(t-44)*.78));let i;if(t<=115)i=Math.max(0,Math.min(52,110-t));else{const v=Math.max(0,Math.min(1,(180-t)/65));i=16*v*v}const s=(a>=0?1:-1)*i,h=r,l=Math.max(.5,Math.min(.88,.88-Math.max(0,t-45)*.0038)),y=Math.max(-.35,Math.min(.35,.35-Math.max(0,t-45)*.0078));return{yardBraceDeg:s,mainSheetDeg:r*o,jibSheetDeg:r*c,reefFrac:e,camberSign:h,vangFrac:l,jibCarFrac:y}}function na(){return{x:0,y:0,z:0,w:1}}function zn(a){const e=Math.hypot(a.x,a.y,a.z,a.w);return e<1e-12?na():{x:a.x/e,y:a.y/e,z:a.z/e,w:a.w/e}}function Yt(a){return{x:-a.x,y:-a.y,z:-a.z,w:a.w}}function aa(a,e,n){const t=Math.cos(a*.5),r=Math.sin(a*.5),o=Math.cos(e*.5),c=Math.sin(e*.5),i=Math.cos(n*.5),s=Math.sin(n*.5);return zn({x:r*o*i-t*c*s,y:t*c*i+r*o*s,z:t*o*s-r*c*i,w:t*o*i+r*c*s})}function Ra(a){const e=2*(a.w*a.x+a.y*a.z),n=1-2*(a.x*a.x+a.y*a.y),t=Math.atan2(e,n),r=2*(a.w*a.y-a.z*a.x),o=Math.abs(r)>=1?Math.sign(r)*(Math.PI/2):Math.asin(r),c=2*(a.w*a.z+a.x*a.y),i=1-2*(a.y*a.y+a.z*a.z),s=Math.atan2(c,i);return{roll:t,pitch:o,yaw:s}}function De(a,e){const n=2*(a.y*e.z-a.z*e.y),t=2*(a.z*e.x-a.x*e.z),r=2*(a.x*e.y-a.y*e.x);return{x:e.x+a.w*n+(a.y*r-a.z*t),y:e.y+a.w*t+(a.z*n-a.x*r),z:e.z+a.w*r+(a.x*t-a.y*n)}}function ra(a,e,n){const t=.5*n,r={x:t*(e.x*a.w+e.y*a.z-e.z*a.y),y:t*(e.y*a.w+e.z*a.x-e.x*a.z),z:t*(e.z*a.w+e.x*a.y-e.y*a.x),w:t*(-e.x*a.x-e.y*a.y-e.z*a.z)};return zn({x:a.x+r.x,y:a.y+r.y,z:a.z+r.z,w:a.w+r.w})}function St(a){return Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.z)}function _a(a){return St(a.posCG)&&St(a.velCG)&&St(a.angMom)&&St(a.omega)&&Number.isFinite(a.quat.x)&&Number.isFinite(a.quat.y)&&Number.isFinite(a.quat.z)&&Number.isFinite(a.quat.w)}const Ze=9.80665,st=1025;function en(a,e,n){const t=De(e,n.cgLocal);return{posCG:ye(a,t),quat:{...e},velCG:g(0,0,0),angMom:g(0,0,0),omega:g(0,0,0)}}function nt(a,e){const n=De(a.quat,e.cgLocal);return le(a.posCG,n)}function Ta(a,e,n){const t=nt(a,e),r=De(a.quat,n.cgLocal);a.posCG=ye(t,r);const o=jt(a.quat),c=Ct(Ct(o,n.inertiaBody),Kt(o));a.angMom=Nt(c,a.omega)}function Pn(a,e){const n=jt(a);return Ct(Ct(n,e.invInertiaBody),Kt(n))}function Da(a,e,n,t,r){if(!St(n)||!St(t)||!Number.isFinite(r)||r<=0)return;const o=1/Math.max(1,e.totalMassKg),c=Pn(a.quat,e);let i=Pe(n,o*r);const s=ze(a.velCG);if(s>.25){const w=Pe(a.velCG,1/s),M=Re(i,w),b=-.75*s;M<b&&(i=Lt(i,w,b-M))}const h=6*Ze*r,l=ze(i);l>h&&l>1e-9&&(i=Pe(i,h/l));let y=ye(a.velCG,i);const v=ze(y);v>35&&(y=Pe(y,35/v)),a.velCG=y,a.posCG=Lt(a.posCG,a.velCG,r);let C=Nt(c,Pe(t,r));const d=ze(a.omega);if(d>.08){const w=Pe(a.omega,1/d),M=Re(C,w),b=-.75*d;M<b&&(C=Lt(C,w,b-M))}const m=12*r,p=ze(C);p>m&&p>1e-9&&(C=Pe(C,m/p));let f=ye(a.omega,C);const x=ze(f);x>5&&(f=Pe(f,5/x)),a.quat=ra(a.quat,f,r);const u=jt(a.quat),z=Ct(Ct(u,e.inertiaBody),Kt(u));a.omega=f,a.angMom=Nt(z,f)}function Ua(a,e,n,t=g(0,0,0)){a.velCG=Lt(a.velCG,n,1/e.totalMassKg),a.angMom=ye(a.angMom,t);const r=Pn(a.quat,e);a.omega=Nt(r,a.angMom)}function Ia(a){return Pe(g(0,0,-1),a.totalMassKg*Ze)}function Bn(a=!0){return{freeSurfaceMirror:a,waterLevelZ:0,solverIterations:18,relaxation:.72,enableSharpEdgeSeparation:!0,sharpEdgeCd:1.35,wakeLengthFactor:4.5}}const Mt=1/(4*Math.PI);function tn(a,e,n,t){const r=e.x-a.x,o=e.y-a.y,c=e.z-a.z,i=n.x-a.x,s=n.y-a.y,h=n.z-a.z,l=t.x-a.x,y=t.y-a.y,v=t.z-a.z,C=Math.hypot(r,o,c),d=Math.hypot(i,s,h),m=Math.hypot(l,y,v);if(C<1e-9||d<1e-9||m<1e-9)return 0;const p=r*(s*v-h*y)+o*(h*l-i*v)+c*(i*y-s*l),f=r*i+o*s+c*h,x=i*l+s*y+h*v,u=l*r+y*o+v*c,z=C*d*m+f*m+x*C+u*d;return 2*Math.atan2(p,z)*Mt}function nn(a,e,n,t,r,o,c){if(c)return Math.sqrt(Math.max(0,o))/(2*Math.sqrt(Math.PI));const i=a.x-r.x,s=a.y-r.y,h=a.z-r.z,l=i*i+s*s+h*h;if(l>4.8*o)return o*Mt/Math.sqrt(l);const y=.5*(e.x+n.x),v=.5*(e.y+n.y),C=.5*(e.z+n.z),d=.5*(n.x+t.x),m=.5*(n.y+t.y),p=.5*(n.z+t.z),f=.5*(t.x+e.x),x=.5*(t.y+e.y),u=.5*(t.z+e.z),z=1e-4*Math.sqrt(o)+1e-6,w=Math.hypot(a.x-y,a.y-v,a.z-C)+z,M=Math.hypot(a.x-d,a.y-m,a.z-p)+z,b=Math.hypot(a.x-f,a.y-x,a.z-u)+z;return o*Mt/3*(1/w+1/M+1/b)}function an(a,e,n,t,r){const o=e.x-a.x,c=e.y-a.y,i=e.z-a.z,s=n.x-a.x,h=n.y-a.y,l=n.z-a.z,y=t.x-a.x,v=t.y-a.y,C=t.z-a.z,d=r*r,m=Math.sqrt(o*o+c*c+i*i+d),p=Math.sqrt(s*s+h*h+l*l+d),f=Math.sqrt(y*y+v*v+C*C+d),x=o*(h*C-l*v)+c*(l*y-s*C)+i*(s*v-h*y),u=o*s+c*h+i*l,z=s*y+h*v+l*C,w=y*o+v*c+C*i,M=m*p*f+u*f+z*m+w*p+d*r*.5;return 2*Math.atan2(x,M)*Mt}function rn(a,e,n,t,r,o){return an(a,e,n,t,o)+an(a,e,t,r,o)}function kn(a,e,n,t,r=24,o=1e-5){const c=new Float32Array(t);for(let b=0;b<t;b++){const A=a[b*t+b];c[b]=Math.abs(A)>1e-6?1/A:1}const i=(b,A)=>{for(let D=0;D<t;D++){const E=D*t;let J=0;for(let k=0;k<t;k++)J+=a[E+k]*b[k];A[D]=J}},s=(b,A)=>{let D=0;for(let E=0;E<t;E++)D+=b[E]*A[E];return D},h=new Float32Array(t),l=new Float32Array(t),y=new Float32Array(t),v=new Float32Array(t),C=new Float32Array(t),d=new Float32Array(t),m=new Float32Array(t),p=new Float32Array(t);i(n,v);let f=0,x=0;for(let b=0;b<t;b++)h[b]=e[b]-v[b],l[b]=h[b],f+=e[b]*e[b],x+=h[b]*h[b];const u=Math.max(1e-12,o*o*f);if(x<=u)return;let z=1,w=1,M=1;for(let b=0;b<r;b++){const A=s(l,h);if(Math.abs(A)<1e-24)break;if(b===0)y.set(h);else{const k=A/z*(w/M);for(let T=0;T<t;T++)y[T]=h[T]+k*(y[T]-M*v[T])}for(let k=0;k<t;k++)m[k]=c[k]*y[k];i(m,v);const D=s(l,v);if(Math.abs(D)<1e-24)break;w=A/D;let E=0;for(let k=0;k<t;k++)C[k]=h[k]-w*v[k],E+=C[k]*C[k];if(E<=u){for(let k=0;k<t;k++)n[k]+=w*m[k];break}for(let k=0;k<t;k++)p[k]=c[k]*C[k];i(p,d);const J=s(d,d);if(J<1e-24){for(let k=0;k<t;k++)n[k]+=w*m[k];break}M=s(d,C)/J,x=0;for(let k=0;k<t;k++)n[k]+=w*m[k]+M*p[k],h[k]=C[k]-M*d[k],x+=h[k]*h[k];if(x<=u||Math.abs(M)<1e-18)break;z=A}}class La{constructor(){S(this,"prevPhi",new Float32Array(0));S(this,"prevMeshTriCount",0)}reset(){this.prevPhi.fill(0)}solve(e,n,t,r=Bn(!0),o=16){const c=e.triangleCount,i=new Float32Array(c);this.prevMeshTriCount!==c&&(this.prevPhi=new Float32Array(c),this.prevMeshTriCount=c);const s=nt(n,t),h=Math.hypot(n.velCG.x,n.velCG.y,n.velCG.z),l=Math.hypot(n.omega.x,n.omega.y,n.omega.z),y=Math.max(h,l*o*.25);if(y<.04)return{forceWorld:g(0,0,0),torqueWorld:g(0,0,0),potentialForceWorld:g(0,0,0),separationForceWorld:g(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:i};const v=e.positions.length/3,C=new Array(v);for(let P=0;P<v;P++){const X=g(e.positions[P*3],e.positions[P*3+1],e.positions[P*3+2]);C[P]=ye(s,De(n.quat,X))}const d=r.waterLevelZ,m=new Int32Array(c);m.fill(-1);const p=[];for(let P=0;P<c;P++){const X=e.indices[P*3],V=e.indices[P*3+1],ie=e.indices[P*3+2];let Y=C[X],N=C[V],O=C[ie];if(r.freeSurfaceMirror){if((Y.z+N.z+O.z)/3>=d-1e-4)continue;Y.z>d&&(Y=g(Y.x,Y.y,d)),N.z>d&&(N=g(N.x,N.y,d)),O.z>d&&(O=g(O.x,O.y,d))}const ue=Ne(le(N,Y),le(O,Y)),te=ze(ue);if(te<1e-8)continue;const xe=.5*te,we=g(ue.x/te,ue.y/te,ue.z/te),j=g((Y.x+N.x+O.x)/3,(Y.y+N.y+O.y)/3,(Y.z+N.z+O.z)/3),ae=le(j,n.posCG),Me=ye(n.velCG,Ne(n.omega,ae)),Ce=Re(Me,we);m[P]=p.length,p.push({meshTri:P,v0:Y,v1:N,v2:O,centroid:j,normal:we,area:xe,vRel:Me,sigma:Ce})}const f=p.length;if(f===0)return{forceWorld:g(0,0,0),torqueWorld:g(0,0,0),potentialForceWorld:g(0,0,0),separationForceWorld:g(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:i};const x=De(n.quat,g(1,0,0)),u=h>.1?je(g(-n.velCG.x,-n.velCG.y,-n.velCG.z)):je(g(-x.x,-x.y,-x.z)),z=[],w=Math.max(8,o*r.wakeLengthFactor),M=De(n.quat,g(0,1,0));let b=0,A=0,D=0,E=0,J=0,k=0;for(const P of e.edges){if(!P.isSharp)continue;const X=m[P.triL],V=m[P.triR];if(X<0||V<0)continue;const ie=p[X],Y=p[V];let N=C[P.vA],O=C[P.vB];if(r.freeSurfaceMirror){if(N.z>d&&O.z>d)continue;N.z>d&&(N=g(N.x,N.y,d)),O.z>d&&(O=g(O.x,O.y,d))}const ue=le(O,N),te=ze(ue);if(te<1e-4)continue;const xe=g(ue.x/te,ue.y/te,ue.z/te),we=je(ye(ie.normal,Y.normal)),j=g(.5*(N.x+O.x),.5*(N.y+O.y),.5*(N.z+O.z)),ae=le(j,n.posCG),Me=ye(n.velCG,Ne(n.omega,ae)),Ce=g(-Me.x,-Me.y,-Me.z),Se=ze(Ce),ke=Se>.05?Pe(Ce,1/Se):u,me=Math.abs(xe.z)>.55,Be=Re(ie.normal,Y.normal)<-.15,Te=Re(we,ke)>.15;if(me&&Be&&Te){let _e=X,qe=V,Ue=je(le(ie.normal,Y.normal));Re(Ue,M)<0&&(_e=V,qe=X,Ue=g(-Ue.x,-Ue.y,-Ue.z));let Oe=N,Le=O;const Ie=je(g(ke.x,ke.y,0)),Ee=Ne(le(Le,Oe),Ie);Re(Ee,Ue)<0&&(Oe=O,Le=N),z.push({pA:Oe,pB:Le,panelL:_e,panelR:qe,wakeNormal:Ue,wakeDir:Ie,gamma:0})}else if(r.enableSharpEdgeSeparation&&Se>.05&&Re(we,ke)>-.45){const _e=je(Ne(xe,we)),qe=Re(Me,_e),Ue=1.35*Math.sqrt(ie.area*Y.area)/te,Oe=te*Math.min(Ue,.85),Le=Math.max(0,Re(we,ke)),Ie=r.sharpEdgeCd*(1-.82*Le*Le),Ee=Math.sin(.5*P.dihedralRad),Fe=-.5*st*Ie*Ee*Math.abs(qe)*qe*Oe,L=Fe*_e.x,re=Fe*_e.y,$=Fe*_e.z;b+=L,A+=re,D+=$,E+=ae.y*$-ae.z*re,J+=ae.z*L-ae.x*$,k+=ae.x*re-ae.y*L}}const T=new Float32Array(f*f),de=new Float32Array(f),K=P=>g(P.x,P.y,2*d-P.z),be=r.freeSurfaceMirror?p.map(P=>({v0:K(P.v0),v1:K(P.v2),v2:K(P.v1),centroid:K(P.centroid)})):null;for(let P=0;P<f;P++){const X=p[P].centroid;let V=0;const ie=P*f;for(let Y=0;Y<f;Y++){const N=p[Y];let O=P===Y?.5:tn(X,N.v0,N.v1,N.v2),ue=nn(X,N.v0,N.v1,N.v2,N.centroid,N.area,P===Y);if(be){const te=be[Y];O+=tn(X,te.v0,te.v1,te.v2),ue+=nn(X,te.v0,te.v1,te.v2,te.centroid,N.area,!1)}T[ie+Y]=O,V-=ue*N.sigma}de[P]=V}for(const P of z){const V=.08*ze(le(P.pB,P.pA))+.035,ie=ye(P.pA,Pe(P.wakeDir,w)),Y=ye(P.pB,Pe(P.wakeDir,w)),N=r.freeSurfaceMirror?K(P.pA):P.pA,O=r.freeSurfaceMirror?K(P.pB):P.pB,ue=r.freeSurfaceMirror?K(ie):ie,te=r.freeSurfaceMirror?K(Y):Y;for(let xe=0;xe<f;xe++){const we=p[xe].centroid;let j=rn(we,P.pA,P.pB,Y,ie,V);r.freeSurfaceMirror&&(j+=rn(we,O,N,ue,te,V));const ae=xe*f;T[ae+P.panelL]+=j,T[ae+P.panelR]-=j}}const U=new Float32Array(f);for(let P=0;P<f;P++)U[P]=this.prevPhi[p[P].meshTri];kn(T,de,U,f,r.solverIterations,1e-5);let ge=!0;this.prevPhi.fill(0);for(let P=0;P<f;P++)Number.isFinite(U[P])&&Math.abs(U[P])<1e4?this.prevPhi[p[P].meshTri]=U[P]:(ge=!1,U[P]=0);ge||this.prevPhi.fill(0);for(const P of z){const X=ge?U[P.panelL]-U[P.panelR]:0;P.gamma=Number.isFinite(X)?Math.max(-200,Math.min(200,X)):0}let B=0,Z=0,W=0,oe=0,_=0,pe=0,se=0,ve=0;const F=.5*st*y*y;for(let P=0;P<f;P++){const X=p[P],V=X.normal,ie=Math.abs(V.z)<.85?g(0,0,1):g(1,0,0),Y=je(Ne(ie,V)),N=Ne(V,Y),O=g(-X.vRel.x,-X.vRel.y,-X.vRel.z),ue=Re(O,V),te=g(O.x-ue*V.x,O.y-ue*V.y,O.z-ue*V.z);let xe=1e-6,we=0,j=1e-6,ae=0,Me=0;const Ce=U[P],Se=(Ve,Ke)=>{if(Ve<0||Ve===P)return;const Ye=le(p[Ve].centroid,X.centroid),He=Re(Ye,Y),Xe=Re(Ye,N),ot=U[Ve]-Ce,$e=Ke/(He*He+Xe*Xe+1e-6);xe+=$e*He*He,we+=$e*He*Xe,j+=$e*Xe*Xe,ae+=$e*He*ot,Me+=$e*Xe*ot},ke=X.meshTri;for(let Ve=0;Ve<3;Ve++){const Ke=e.smoothNeighbors[ke*3+Ve];if(Ke<0)continue;const Ye=m[Ke];if(!(Ye<0)){Se(Ye,1);for(let He=0;He<3;He++){const Xe=e.smoothNeighbors[Ke*3+He];Xe>=0&&Xe!==ke&&Se(m[Xe],.25)}}}const me=xe*j-we*we;let Be=0,Te=0;me>1e-10&&(Be=(j*ae-we*Me)/me,Te=(-we*ae+xe*Me)/me);const _e=te.x+Be*Y.x+Te*N.x,qe=te.y+Be*Y.y+Te*N.y,Ue=te.z+Be*Y.z+Te*N.z,Oe=Math.min(900,X.vRel.x*X.vRel.x+X.vRel.y*X.vRel.y+X.vRel.z*X.vRel.z),Le=_e*_e+qe*qe+Ue*Ue;let Ie=Oe>1e-6&&Number.isFinite(Le)?1-Le/Oe:0;const Ee=Math.max(-2.6,Math.min(1,Ie)),Fe=.5*st*Oe*Ee;i[X.meshTri]=F>1e-4?Math.max(-2.5,Math.min(1,Fe/F)):0;const L=-Fe*X.area,re=L*V.x,$=L*V.y,he=L*V.z,Q=le(X.centroid,n.posCG);B+=re,Z+=$,W+=he,oe+=Q.y*he-Q.z*$,_+=Q.z*re-Q.x*he,pe+=Q.x*$-Q.y*re;const Ae=re*M.x+$*M.y+he*M.z,We=Re(le(X.centroid,s),x);se+=Ae,ve+=Ae*We}if(h>.1){let P=0;for(const ie of z){const Y=ze(le(ie.pB,ie.pA)),N=g(.5*(ie.pA.x+ie.pB.x),.5*(ie.pA.y+ie.pB.y),.5*(ie.pA.z+ie.pB.z));let O=0;for(const ue of z){const te=le(N,ue.pA),xe=le(N,ue.pB),we=Ne(ue.wakeDir,te),j=Ne(ue.wakeDir,xe),ae=.08*Y+.03,Me=Re(we,we)+ae*ae,Ce=Re(j,j)+ae*ae,Se=Pe(we,ue.gamma*Mt/Me),ke=Pe(j,-ue.gamma*Mt/Ce);O+=Re(ye(Se,ke),ie.wakeNormal)}P+=.5*st*Math.abs(ie.gamma*O)*Y}const X=B*u.x+Z*u.y+W*u.z,V=P-X;B+=u.x*V,Z+=u.y*V,W+=u.z*V}const R=B+b,ne=Z+A,ee=W+D,q=oe+E,H=_+J,ce=pe+k,fe=b*M.x+A*M.y+D*M.z,I=se+fe,G=Math.abs(I)>50?ve/I:Number.NaN;return{forceWorld:g(R,ne,ee),torqueWorld:g(q,H,ce),potentialForceWorld:g(B,Z,W),separationForceWorld:g(b,A,D),clrLocalX:G,activePanelCount:f,kuttaEdges:z,triCp:i}}}const rt=1.225,sa=1/(4*Math.PI),Gt=384,sn=.14,on=.12;function Va(a=8.2,e=90){return{trueWindSpeed10:a,trueWindFromRad:e*Math.PI/180,shearExponent:.14}}function pt(a,e){if(e.trueWindSpeed10<=1e-5)return g(0,0,0);const n=Math.max(.5,a),t=e.shearExponent>0?Math.pow(n/10,e.shearExponent):1,r=e.trueWindSpeed10*t;return g(-Math.cos(e.trueWindFromRad)*r,-Math.sin(e.trueWindFromRad)*r,0)}function An(a=!0){return{freeSurfaceMirror:a,enableStallSeparation:!0,enableWindShadow:!0,enableRigWindage:!0,enableFreeWake:!0,freeWakeRows:5,wakeLength:80,solverIterations:20}}class Fn{constructor(){S(this,"numTe",0);S(this,"numRows",0);S(this,"reverseSquareSign",!1);S(this,"footPts",[]);S(this,"headPts",[]);S(this,"rowGammas",[]);S(this,"shedAccum",0);S(this,"initialized",!1)}reset(){this.initialized=!1,this.numTe=0,this.numRows=0,this.footPts=[],this.headPts=[],this.rowGammas=[],this.shedAccum=0}prepareStep(e,n,t,r,o,c,i,s){const h=[];for(let u=0;u<e.length;u++)e[u].isTrailingEdge&&h.push(u);const l=h.length,y=Math.max(2,Math.min(6,c));if(l===0||i<=1e-6)return{wakeRings:[],ribbons:[],teIndices:h};if(!this.initialized||this.numTe!==l||this.numRows!==y||this.reverseSquareSign!==s){this.numTe=l,this.numRows=y,this.reverseSquareSign=s,this.footPts=new Array(l),this.headPts=new Array(l),this.rowGammas=new Array(l),this.shedAccum=0;for(let u=0;u<l;u++){const z=e[h[u]],w=Math.max(.8,Math.min(3,z.chordLen*1.1)),M=new Array(y+1),b=new Array(y+1),A=new Array(y).fill(0);for(let D=0;D<=y;D++){const E=D===0?w*.45:w*(.45+D);M[D]=ye(z.teFoot,Pe(r,E)),b[D]=ye(z.teHead,Pe(r,E))}this.footPts[u]=M,this.headPts[u]=b,this.rowGammas[u]=A}this.initialized=!0}const v=Math.min(.05,i),C=h.reduce((u,z)=>u+e[z].chordLen,0)/Math.max(1,l),d=Math.max(.5,t.trueWindSpeed10),m=Math.max(.06,Math.min(.35,C*1.05/d));this.shedAccum+=v;const p=this.shedAccum>=m;p&&(this.shedAccum=0);for(let u=0;u<l;u++){const z=h[u],w=e[z],M=this.footPts[u],b=this.headPts[u],A=this.rowGammas[u],D=z<n.length&&Number.isFinite(n[z])?n[z]:0,E=Math.max(.35,Math.min(1.4,w.chordLen*.45)),J=ye(w.teFoot,Pe(r,E)),k=ye(w.teHead,Pe(r,E));if(p){for(let T=y;T>=2;T--)M[T]=M[T-1],b[T]=b[T-1];for(let T=y-1;T>=1;T--)A[T]=A[T-1]*.93;M[1]=M[0],b[1]=b[0],A[0]=D}else A[0]=A[0]*.7+D*.3;M[0]=J,b[0]=k;for(let T=1;T<=y;T++){const de=pt(Math.max(.6,M[T].z),t),K=pt(Math.max(.6,b[T].z),t);M[T]=g(M[T].x+de.x*v,M[T].y+de.y*v,Math.max(.35,M[T].z+de.z*v)),b[T]=g(b[T].x+K.x*v,b[T].y+K.y*v,Math.max(.35,b[T].z+K.z*v));const be=Math.max(4,w.chordLen*(T+2.5)*2.5),U=le(M[T],w.teFoot),ge=ze(U);(ge>be||!Number.isFinite(ge))&&(M[T]=ye(w.teFoot,Pe(r,w.chordLen*(.45+T*1.05))));const B=le(b[T],w.teHead),Z=ze(B);(Z>be||!Number.isFinite(Z))&&(b[T]=ye(w.teHead,Pe(r,w.chordLen*(.45+T*1.05))))}w.r1=M[0],w.r2=b[0]}const f=[],x=[];for(let u=0;u<l;u++){const z=h[u],w=e[z],M=this.footPts[u],b=this.headPts[u],A=this.rowGammas[u];for(let E=0;E<y&&!(f.length>=Gt);E++){const J=A[E];if(Math.abs(J)<1e-4)continue;const k=E===y-1,T=.14*w.chordLen+.08*(E+1),de=M[E],K=b[E],be=k?ye(M[E],Pe(r,o)):M[E+1],U=k?ye(b[E],Pe(r,o)):b[E+1];f.push({r0:de,r1:be,r2:U,r3:K,gamma:J,core:T,sailIndex:w.sailIndex})}const D=[Ge(w.teFoot,w.teHead,.5)];for(let E=0;E<=y;E++)D.push(Ge(M[E],b[E],.5));x.push({points:D,gamma:A[0]})}return{wakeRings:f,ribbons:x,teIndices:h}}}function mt(a,e,n,t=.04,r=0,o=0){const c=n.x-e.x,i=n.y-e.y,s=n.z-e.z,h=a.x-e.x,l=a.y-e.y,y=a.z-e.z,v=a.x-n.x,C=a.y-n.y,d=a.z-n.z,m=c*c+i*i+s*s;if(m<1e-10)return g(0,0,0);const p=Math.hypot(h,l,y),f=Math.hypot(v,C,d);if(p<1e-7||f<1e-7)return g(0,0,0);const x=l*d-y*C,u=y*v-h*d,z=h*C-l*v,w=x*x+u*u+z*z,M=t*t*m+r*r*m+1e-5;let b=w+M;if(o>0){const E=w/m,J=o*o;b=Math.sqrt(E*E+J*J)*m+M}const A=(c*h+i*l+s*y)/p-(c*v+i*C+s*d)/f,D=sa*A/b;return g(x*D,u*D,z*D)}function bt(a,e,n,t,r,o=0,c=0){const i=mt(a,e,n,.04,o,c),s=mt(a,n,t,.04,o,c),h=mt(a,t,r,.04,o,c),l=mt(a,r,e,.04,o,c);return g(i.x+s.x+h.x+l.x,i.y+s.y+h.y+l.y,i.z+s.z+h.z+l.z)}function oa(a,e){const n=Math.atan2(a,Math.max(0,e)),t=15*Math.PI/180,r=36*Math.PI/180;if(n<=t)return 1;if(n>=r)return 0;const o=(n-t)/(r-t);return .5*(1+Math.cos(Math.PI*o))}function Rn(a,e,n,t,r,o,c){const i=a.panels.length,s=nt(e,n),h=a.positions.length/3,l=!!a.velocities&&a.velocities.length===a.positions.length,y=new Array(h),v=l?new Array(h):null;for(let f=0;f<h;f++){const x=g(a.positions[f*3],a.positions[f*3+1],a.positions[f*3+2]);if(y[f]=ye(s,De(e.quat,x)),v&&a.velocities){const u=g(a.velocities[f*3],a.velocities[f*3+1],a.velocities[f*3+2]);v[f]=De(e.quat,u)}}const C=c<-.05,d=(f,x)=>{const u=pt(f.z,t),z=le(f,e.posCG),w=ye(e.velCG,Ne(e.omega,z)),M=u.x-w.x,b=u.y-w.y,A=u.z-w.z,D=Math.hypot(M,b,A);let E=x.x*.25,J=x.y*.25,k=x.z*.25;const T=Math.hypot(E,J,k),de=Math.max(.5,D*.3);if(T>de&&T>1e-6){const K=de/T;E*=K,J*=K,k*=K}return g(M-E,b-J,A-k)},m=g(0,0,0),p=new Array(i);for(let f=0;f<i;f++){const x=a.panels[f],u=x.isSquare&&C,z=y[u?x.v10:x.v00],w=y[u?x.v00:x.v10],M=y[u?x.v01:x.v11],b=y[u?x.v11:x.v01],A=g(.5*(w.x-z.x+M.x-b.x),.5*(w.y-z.y+M.y-b.y),.5*(w.z-z.z+M.z-b.z)),D=g(.5*(b.x-z.x+M.x-w.x),.5*(b.y-z.y+M.y-w.y),.5*(b.z-z.z+M.z-w.z)),E=Ne(A,D),J=Math.max(1e-6,ze(E)),k=Math.max(.1,ze(A));let T=Pe(E,1/J),de=je(A);const K=Ge(z,w,.25),be=Ge(b,M,.25),U=u?x.iu===0:x.isTrailingEdge,ge=u?x.iu<x.nu-1?f+1:-1:x.upstreamPanel;let B,Z;U?(B=ye(w,Pe(r,o)),Z=ye(M,Pe(r,o))):(B=ye(z,Pe(le(w,z),1.25)),Z=ye(b,Pe(le(M,b),1.25)));let W,oe=m,_=m;if(x.vCenter>=0){const ve=u?x.vMidLeech:x.vMidLuff,F=u?x.vMidLuff:x.vMidLeech,R=y[x.vCenter],ne=y[F],ee=y[x.vMidFoot],q=y[x.vMidHead],H=Ge(ee,w,.5),ce=Ge(R,ne,.5),fe=Ge(q,M,.5);W=g(.25*H.x+.5*ce.x+.25*fe.x,.25*H.y+.5*ce.y+.25*fe.y,.25*H.z+.5*ce.z+.25*fe.z);const I=g(.5*(w.x-ee.x)+(ne.x-R.x)+.5*(M.x-q.x),.5*(w.y-ee.y)+(ne.y-R.y)+.5*(M.y-q.y),.5*(w.z-ee.z)+(ne.z-R.z)+.5*(M.z-q.z)),G=g(.45*A.x+.55*I.x,.45*A.y+.55*I.y,.45*A.z+.55*I.z),P=Ne(G,D),X=ze(P);X>1e-6&&(T=Pe(P,1/X),de=je(G)),v&&(oe=Ge(v[x.vCenter],v[F],.5),_=Ge(v[ve],v[x.vCenter],.5))}else{const ve=Ge(z,w,.75),F=Ge(b,M,.75);if(W=Ge(ve,F,.5),v){const R=v[u?x.v10:x.v00],ne=v[u?x.v00:x.v10],ee=v[u?x.v01:x.v11],q=v[u?x.v11:x.v01];oe=Ge(Ge(R,ne,.75),Ge(q,ee,.75),.5),_=Ge(Ge(R,ne,.25),Ge(q,ee,.25),.5)}}const pe=Ge(K,be,.5),se=le(K,be);p[f]={colloc:W,boundMid:pe,boundVec:se,r0:K,r1:B,r2:Z,r3:be,teFoot:w,teHead:M,normal:T,chordDir:de,area:J,chordLen:k,vAppColloc:d(W,oe),vAppBound:d(pe,_),sailIndex:x.sailIndex,upstreamPanel:ge,isTrailingEdge:U}}return{geoms:p,reverseSquare:C}}class Ga{constructor(){S(this,"prevGamma",new Float32Array(0));S(this,"freeWake",new Fn)}reset(){this.prevGamma.fill(0),this.freeWake.reset()}solve(e,n,t,r,o=An(!0),c=0){const i=e.panels.length,s=nt(n,t),h=De(n.quat,g(1,0,0)),l=De(n.quat,g(0,1,0)),y=pt(10,r),v=le(y,n.velCG),C=Math.hypot(v.x,v.y,v.z),d=-Re(v,h),m=-Re(v,l),p=C>.05?Math.atan2(m,d):0;if(i===0||C<.05)return{forceWorld:g(0,0,0),torqueWorld:g(0,0,0),sailForceWorld:g(0,0,0),rigWindageForceWorld:g(0,0,0),panelCp:new Float32Array(i),panelForces:new Float32Array(i*4),gammas:new Float32Array(i),apparentWindSpeed:C,apparentWindAngleRad:p,attachedFraction:1,panelCount:i,wakeRibbons:[]};this.prevGamma.length!==i&&(this.prevGamma=new Float32Array(i),this.freeWake.reset());const f=je(g(v.x,v.y,0)),x=o.wakeLength,{geoms:u,reverseSquare:z}=Rn(e,n,t,r,f,x,p);let w=[],M=[];if(o.enableFreeWake&&c>1e-6){const F=this.freeWake.prepareStep(u,this.prevGamma,r,f,x,o.freeWakeRows,c,z);w=F.wakeRings,M=F.ribbons}const b=F=>g(F.x,F.y,-F.z),A=(F,R)=>{if(w.length===0)return g(0,0,0);let ne=0,ee=0,q=0;for(let ce=0;ce<w.length;ce++){const fe=w[ce],I=bt(F,fe.r0,fe.r1,fe.r2,fe.r3,fe.core);if(ne+=fe.gamma*I.x,ee+=fe.gamma*I.y,q+=fe.gamma*I.z,o.freeSurfaceMirror){const G=bt(F,b(fe.r3),b(fe.r2),b(fe.r1),b(fe.r0),fe.core);ne+=fe.gamma*G.x,ee+=fe.gamma*G.y,q+=fe.gamma*G.z}}const H=Math.hypot(ne,ee,q);if(H>R&&H>1e-6){const ce=R/H;ne*=ce,ee*=ce,q*=ce}return g(ne,ee,q)},D=new Float32Array(i);if(D.fill(1),o.enableWindShadow&&i>1)for(let F=0;F<i;F++){const R=u[F],ne=ze(R.vAppColloc);if(ne<.1)continue;const ee=Pe(R.vAppColloc,1/ne);let q=0;for(let H=0;H<i;H++){const ce=u[H];if(ce.sailIndex===R.sailIndex)continue;const fe=le(R.colloc,ce.colloc),I=Re(fe,ee);if(I<=.4||I>38)continue;const G=le(fe,Pe(ee,I)),P=Re(G,G),X=Math.sqrt(ce.area)*1.15+.14*I;if(P<X*X){const V=Math.abs(Re(ce.normal,ee)),ie=1-P/(X*X),Y=1/(1+.08*I);q+=.22*V*ie*Y}}D[F]=1-Math.min(.52,q)}const E=new Float32Array(i*i),J=new Float32Array(i);for(let F=0;F<i;F++){const R=u[F];if(o.freeSurfaceMirror){const H=Math.max(0,Math.min(1,(R.colloc.z-.05)/.35));D[F]*=H}const ne=F*i,ee=Pe(R.vAppColloc,D[F]),q=A(R.colloc,ze(ee)*.75);J[F]=-Re(ye(ee,q),R.normal);for(let H=0;H<i;H++){const ce=u[H],I=ce.sailIndex===R.sailIndex?0:sn;let G=bt(R.colloc,ce.r0,ce.r1,ce.r2,ce.r3,0,I);if(o.freeSurfaceMirror){const X=bt(R.colloc,b(ce.r3),b(ce.r2),b(ce.r1),b(ce.r0));G=ye(G,X)}let P=Re(G,R.normal);if(F===H){let X=0;for(let V=0;V<i;V++){const ie=u[V];if(ie.sailIndex===R.sailIndex)continue;const Y=ze(le(R.colloc,ie.colloc));if(Y<on){const N=1-Y/on;N>X&&(X=N)}}X>0&&(P*=1+.18*X*X)}E[ne+H]=P}}const k=new Float32Array(this.prevGamma);kn(E,J,k,i,o.solverIterations,1e-5);let T=!0;for(let F=0;F<i;F++)(!Number.isFinite(k[F])||Math.abs(k[F])>1e5)&&(T=!1,k[F]=0);T?this.prevGamma.set(k):this.prevGamma.fill(0);const de=new Float32Array(i),K=new Float32Array(i*4),be=.5*rt*C*C;let U=0,ge=0,B=0,Z=0,W=0,oe=0,_=0,pe=0;for(let F=0;F<i;F++){const R=u[F],ne=D[F],ee=Pe(R.vAppBound,ne),q=ze(ee),H=R.upstreamPanel>=0?k[R.upstreamPanel]:0,ce=6*q*Math.sqrt(Math.max(1e-4,R.area)),fe=Math.max(-ce,Math.min(ce,k[F]-H));let I=0,G=0,P=0;for(let Ce=0;Ce<i;Ce++){const Se=u[Ce],ke=k[Ce];if(!(Math.abs(ke)<1e-9)){if(Ce===F){const me=mt(R.boundMid,Se.r0,Se.r1),Be=mt(R.boundMid,Se.r1,Se.r2),Te=mt(R.boundMid,Se.r2,Se.r3);I+=ke*(me.x+Be.x+Te.x),G+=ke*(me.y+Be.y+Te.y),P+=ke*(me.z+Be.z+Te.z)}else{const me=Se.sailIndex===R.sailIndex?0:sn,Be=bt(R.boundMid,Se.r0,Se.r1,Se.r2,Se.r3,0,me);I+=ke*Be.x,G+=ke*Be.y,P+=ke*Be.z}if(o.freeSurfaceMirror){const me=bt(R.boundMid,b(Se.r3),b(Se.r2),b(Se.r1),b(Se.r0));I+=ke*me.x,G+=ke*me.y,P+=ke*me.z}}}const X=A(R.boundMid,q*.75);I+=X.x,G+=X.y,P+=X.z;const V=Math.hypot(I,G,P),ie=q*.9;if(V>ie&&V>1e-6){const Ce=ie/V;I*=Ce,G*=Ce,P*=Ce}const Y=g(ee.x+I,ee.y+G,ee.z+P),N=Pe(Ne(Y,R.boundVec),rt*fe);let O=1,ue=g(0,0,0);if(o.enableStallSeparation&&q>.05){const Ce=Re(ee,R.normal),Se=Re(ee,R.chordDir),ke=Math.abs(Ce)/q,me=Se/q;O=oa(ke,me);const Te=.5*rt*1.38*q*Ce*R.area;ue=Pe(R.normal,Te)}const te=Re(ee,R.normal),xe=le(ee,Pe(R.normal,te)),we=ze(xe),j=Pe(xe,.5*rt*.014*we*R.area),ae=g(O*N.x+(1-O)*ue.x+j.x,O*N.y+(1-O)*ue.y+j.y,O*N.z+(1-O)*ue.z+j.z);de[F]=be>1e-4?Math.max(-3,Math.min(3,Re(ae,R.normal)/(be*R.area))):0,K[F*4+0]=ae.x,K[F*4+1]=ae.y,K[F*4+2]=ae.z,K[F*4+3]=q;const Me=le(R.boundMid,n.posCG);U+=ae.x,ge+=ae.y,B+=ae.z,Z+=Me.y*ae.z-Me.z*ae.y,W+=Me.z*ae.x-Me.x*ae.z,oe+=Me.x*ae.y-Me.y*ae.x,_+=O*R.area,pe+=R.area}let se=g(0,0,0),ve=g(0,0,0);if(o.enableRigWindage&&e.rigWindageArea>0){const F=ye(s,De(n.quat,g(0,0,e.rigWindageZ))),R=pt(F.z,r),ne=le(F,n.posCG),ee=le(R,ye(n.velCG,Ne(n.omega,ne))),q=ze(ee);se=Pe(ee,.5*rt*1.15*q*e.rigWindageArea),ve=Ne(ne,se)}return{forceWorld:g(U+se.x,ge+se.y,B+se.z),torqueWorld:g(Z+ve.x,W+ve.y,oe+ve.z),sailForceWorld:g(U,ge,B),rigWindageForceWorld:se,panelCp:de,panelForces:K,gammas:k,apparentWindSpeed:C,apparentWindAngleRad:p,attachedFraction:pe>1e-5?_/pe:1,panelCount:i,wakeRibbons:M}}}const ia=`// GPU Two-Way Coupled 3D Unsteady Vortex-Ring Lattice (UVLM) + Free Vortex Wake
// + Post-Stall/Downwind Bluff-Body Separation + Wind Shadow + Per-Panel Cloth FSI Forces.
// Strictly uses 8 storage buffers (<= WebGPU universal 8-buffer per-stage limit).

const INV_4PI: f32 = 0.07957747154594767;
const PI: f32 = 3.14159265358979323846;
const INTER_SAIL_VATISTAS_CORE_M: f32 = 0.14;
const COINCIDENT_PANEL_DIST_M: f32 = 0.12;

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
  // x = qRef, y = wakeRingCount, z = 0, w = 0
  misc: vec4<f32>,
};

// Packed sail panel geometry (176 bytes = 11 vec4)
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
  vAppColloc_pad: vec4<f32>,  // xyz = apparent wind at collocation point (includes cloth velocity!)
  vAppBound_pad: vec4<f32>,   // xyz = apparent wind at bound midpoint (includes cloth velocity!)
};

// Convecting UVLM Free Vortex Wake Ring (64 bytes = 4 vec4)
struct WakeRingGPU {
  r0_gamma: vec4<f32>, // xyz = r0, w = gamma
  r1_core: vec4<f32>,  // xyz = r1, w = core radius
  r2_sail: vec4<f32>,  // xyz = r2, w = sailIndex
  r3_pad: vec4<f32>,   // xyz = r3, w = 0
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
@group(0) @binding(7) var<storage, read_write> panelForces: array<vec4<f32>>;
@group(0) @binding(8) var<storage, read> wakeRings: array<WakeRingGPU>;

fn biotSavartSegmentFull(obs: vec3<f32>, p1: vec3<f32>, p2: vec3<f32>, minCore: f32, physCoreM: f32) -> vec3<f32> {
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
  let coreSq = (0.04 * 0.04 + minCore * minCore) * l0Sq + 1e-5;
  var denom = cSq + coreSq;
  if (physCoreM > 0.0) {
    let dSq = cSq / l0Sq;
    let rc2 = physCoreM * physCoreM;
    denom = sqrt(dSq * dSq + rc2 * rc2) * l0Sq + coreSq;
  }
  let dotTerm = dot(r0, r1) / l1 - dot(r0, r2) / l2;
  let sc = (INV_4PI * dotTerm) / denom;
  return c * sc;
}

fn biotSavartSegmentCore(obs: vec3<f32>, p1: vec3<f32>, p2: vec3<f32>, minCore: f32) -> vec3<f32> {
  return biotSavartSegmentFull(obs, p1, p2, minCore, 0.0);
}

fn biotSavartSegment(obs: vec3<f32>, p1: vec3<f32>, p2: vec3<f32>) -> vec3<f32> {
  return biotSavartSegmentFull(obs, p1, p2, 0.0, 0.0);
}

fn biotSavartRingCore(obs: vec3<f32>, r0: vec3<f32>, r1: vec3<f32>, r2: vec3<f32>, r3: vec3<f32>, minCore: f32) -> vec3<f32> {
  return biotSavartSegmentFull(obs, r0, r1, minCore, 0.0)
       + biotSavartSegmentFull(obs, r1, r2, minCore, 0.0)
       + biotSavartSegmentFull(obs, r2, r3, minCore, 0.0)
       + biotSavartSegmentFull(obs, r3, r0, minCore, 0.0);
}

fn biotSavartRingPhys(obs: vec3<f32>, r0: vec3<f32>, r1: vec3<f32>, r2: vec3<f32>, r3: vec3<f32>, physCoreM: f32) -> vec3<f32> {
  return biotSavartSegmentFull(obs, r0, r1, 0.0, physCoreM)
       + biotSavartSegmentFull(obs, r1, r2, 0.0, physCoreM)
       + biotSavartSegmentFull(obs, r2, r3, 0.0, physCoreM)
       + biotSavartSegmentFull(obs, r3, r0, 0.0, physCoreM);
}

fn biotSavartRing(obs: vec3<f32>, r0: vec3<f32>, r1: vec3<f32>, r2: vec3<f32>, r3: vec3<f32>) -> vec3<f32> {
  return biotSavartSegmentFull(obs, r0, r1, 0.0, 0.0)
       + biotSavartSegmentFull(obs, r1, r2, 0.0, 0.0)
       + biotSavartSegmentFull(obs, r2, r3, 0.0, 0.0)
       + biotSavartSegmentFull(obs, r3, r0, 0.0, 0.0);
}

fn mirrorZ(v: vec3<f32>) -> vec3<f32> {
  return vec3<f32>(v.x, v.y, -v.z);
}

fn evalWakeInduced(obs: vec3<f32>, maxMag: f32) -> vec3<f32> {
  let wakeCount = u32(u.misc.y + 0.5);
  if (wakeCount == 0u) { return vec3<f32>(0.0); }
  let useMir = u.flags.y > 0.5;
  var acc = vec3<f32>(0.0);
  for (var w: u32 = 0u; w < wakeCount; w = w + 1u) {
    let wr = wakeRings[w];
    let gam = wr.r0_gamma.w;
    let core = wr.r1_core.w;
    acc = acc + biotSavartRingCore(obs, wr.r0_gamma.xyz, wr.r1_core.xyz, wr.r2_sail.xyz, wr.r3_pad.xyz, core) * gam;
    if (useMir) {
      acc = acc + biotSavartRingCore(
        obs,
        mirrorZ(wr.r3_pad.xyz),
        mirrorZ(wr.r2_sail.xyz),
        mirrorZ(wr.r1_core.xyz),
        mirrorZ(wr.r0_gamma.xyz),
        core,
      ) * gam;
    }
  }
  let mag = length(acc);
  if (mag > maxMag && mag > 1e-6) {
    acc = acc * (maxMag / mag);
  }
  return acc;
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
// Pass 1: Multi-mast wind-shadow + UVLM free-wake induced RHS b_i = -dot(vApp*sf + vWake, n)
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
  let vWakeC = evalWakeInduced(pi.colloc_area.xyz, length(effV) * 0.75);
  workVecs[S_RHS + i] = -dot(effV + vWakeC, pi.normal_pad.xyz);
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

  let pi = panels[i];
  let colloc = pi.colloc_area.xyz;
  let ni = pi.normal_pad.xyz;
  let pj = panels[j];
  let sameSail = i32(pi.boundMid_sail.w + 0.5) == i32(pj.boundMid_sail.w + 0.5);
  let physCore = select(INTER_SAIL_VATISTAS_CORE_M, 0.0, sameSail);

  var vInd = biotSavartRingPhys(colloc, pj.r0_pad.xyz, pj.r1_pad.xyz, pj.r2_pad.xyz, pj.r3_pad.xyz, physCore);
  if (u.flags.y > 0.5) {
    vInd = vInd + biotSavartRing(
      colloc,
      mirrorZ(pj.r3_pad.xyz),
      mirrorZ(pj.r2_pad.xyz),
      mirrorZ(pj.r1_pad.xyz),
      mirrorZ(pj.r0_pad.xyz),
    );
  }

  var aij = dot(vInd, ni);
  if (i == j) {
    // Strictly short-range (< 12 cm) diagonal Tikhonov shift when another sail overlaps this panel:
    // regularizes the singular antisymmetric (+/- gamma) mode without distorting the symmetric mode!
    let mySail = i32(pi.boundMid_sail.w + 0.5);
    var maxProx: f32 = 0.0;
    for (var k: u32 = 0u; k < activeN; k = k + 1u) {
      let pk = panels[k];
      if (i32(pk.boundMid_sail.w + 0.5) == mySail) { continue; }
      let dColloc = length(colloc - pk.colloc_area.xyz);
      if (dColloc < COINCIDENT_PANEL_DIST_M) {
        let p = 1.0 - dColloc / COINCIDENT_PANEL_DIST_M;
        if (p > maxProx) { maxProx = p; }
      }
    }
    if (maxProx > 0.0) {
      aij = aij * (1.0 + 0.18 * maxProx * maxProx);
    }
  }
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
// Pass 4: Kutta-Joukowski (with UVLM free-wake downwash) + Kirchhoff Stall + panelCp + panelForces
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
        let sameSail = i32(pi.boundMid_sail.w + 0.5) == i32(pj.boundMid_sail.w + 0.5);
        let physCore = select(INTER_SAIL_VATISTAS_CORE_M, 0.0, sameSail);
        vInd = vInd + biotSavartRingPhys(bMid, pj.r0_pad.xyz, pj.r1_pad.xyz, pj.r2_pad.xyz, pj.r3_pad.xyz, physCore) * gJ;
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

    // Add induced velocity from convecting UVLM free wake rings!
    vInd = vInd + evalWakeInduced(bMid, vAppMag * 0.75);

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

    panelForces[i] = vec4<f32>(fPanel, vAppMag);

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
`,Qe=256,cn=Math.ceil(Qe/64),Tt=44,Dt=16,ln=12;class Na{constructor(e){S(this,"panelCpBuffer");S(this,"freeWake",new Fn);S(this,"device");S(this,"uniformBuffer");S(this,"uniformData",new Float32Array(ln));S(this,"panelsBuffer");S(this,"matABuffer");S(this,"workVecsBuffer");S(this,"scalarsBuffer");S(this,"wgOutBuffer");S(this,"panelForcesBuffer");S(this,"wakeRingsBuffer");S(this,"wgReadbackBuffer");S(this,"gammaReadbackBuffer");S(this,"forcesReadbackBuffer");S(this,"bg0");S(this,"pShadowRhs");S(this,"pAssemble");S(this,"pBicgInit");S(this,"pBicgInitScalars");S(this,"pBicgUpdateP");S(this,"pBicgMatvecV");S(this,"pBicgReduceAlpha");S(this,"pBicgUpdateS");S(this,"pBicgMatvecT");S(this,"pBicgReduceOmega");S(this,"pBicgStepXR");S(this,"pBicgReduceRho");S(this,"pComputeForces");S(this,"panelUpload",new Float32Array(Qe*Tt));S(this,"wakeUpload",new Float32Array(Gt*Dt));S(this,"prevGamma",new Float32Array(Qe));S(this,"prevPanelCount",0);S(this,"solveQueue",Promise.resolve());S(this,"destroyed",!1);this.device=e;const n=e.createShaderModule({label:"AeroUVLM 3D Sail Shaders",code:ia});n.getCompilationInfo().then(i=>{for(const s of i.messages)s.type==="error"&&console.error(`[WGSL aeroVlm.wgsl:${s.lineNum}:${s.linePos}] ${s.message}`)});const t=(i,s,h)=>e.createBuffer({label:i,size:s,usage:h});this.uniformBuffer=t("Aero Uniforms",ln*4,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),this.panelsBuffer=t("Aero Panels",Qe*Tt*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.matABuffer=t("Aero MatA",Qe*Qe*4,GPUBufferUsage.STORAGE),this.workVecsBuffer=t("Aero WorkVecs (10xN)",10*Qe*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.scalarsBuffer=t("Aero Scalars",32,GPUBufferUsage.STORAGE),this.panelCpBuffer=t("Aero PanelCp",Qe*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.wgOutBuffer=t("Aero WG Out",cn*8*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),this.panelForcesBuffer=t("Aero PanelForces",Qe*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),this.wakeRingsBuffer=t("Aero WakeRings",Gt*Dt*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.wgReadbackBuffer=t("Aero WG Readback",cn*8*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.gammaReadbackBuffer=t("Aero Gamma Readback",Qe*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.forcesReadbackBuffer=t("Aero Forces Readback",Qe*16,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const r=e.createBindGroupLayout({label:"AeroUVLM Layout (8 Storage Buffers)",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:8,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}}]});this.bg0=e.createBindGroup({layout:r,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.matABuffer}},{binding:3,resource:{buffer:this.workVecsBuffer}},{binding:4,resource:{buffer:this.scalarsBuffer}},{binding:5,resource:{buffer:this.panelCpBuffer}},{binding:6,resource:{buffer:this.wgOutBuffer}},{binding:7,resource:{buffer:this.panelForcesBuffer}},{binding:8,resource:{buffer:this.wakeRingsBuffer}}]});const o=e.createPipelineLayout({bindGroupLayouts:[r]}),c=i=>e.createComputePipeline({label:`Aero:${i}`,layout:o,compute:{module:n,entryPoint:i}});this.pShadowRhs=c("computeShadowAndRhs"),this.pAssemble=c("assembleVlmMatrix"),this.pBicgInit=c("bicgInit"),this.pBicgInitScalars=c("bicgInitScalars"),this.pBicgUpdateP=c("bicgUpdateP"),this.pBicgMatvecV=c("bicgMatvecV"),this.pBicgReduceAlpha=c("bicgReduceAlpha"),this.pBicgUpdateS=c("bicgUpdateS"),this.pBicgMatvecT=c("bicgMatvecT"),this.pBicgReduceOmega=c("bicgReduceOmega"),this.pBicgStepXR=c("bicgStepXR"),this.pBicgReduceRho=c("bicgReduceRho"),this.pComputeForces=c("computeSailForces")}reset(){this.prevGamma.fill(0),this.freeWake.reset(),this.device.queue.writeBuffer(this.panelCpBuffer,0,new Float32Array(Qe))}uploadCpuCp(e){const n=Math.min(Qe,e.length);this.device.queue.writeBuffer(this.panelCpBuffer,0,e.subarray(0,n))}solve(e,n,t,r,o=An(!0),c=0){const i=async()=>{const h=Math.min(Qe,e.panels.length),l=nt(n,t),y=De(n.quat,g(1,0,0)),v=De(n.quat,g(0,1,0)),C=pt(10,r),d=le(C,n.velCG),m=Math.hypot(d.x,d.y,d.z),p=m>.05?Math.atan2(-Re(d,v),-Re(d,y)):0;if(this.destroyed||h===0||m<.05)return{forceWorld:g(0,0,0),torqueWorld:g(0,0,0),sailForceWorld:g(0,0,0),rigWindageForceWorld:g(0,0,0),panelCp:new Float32Array(h),panelForces:new Float32Array(h*4),gammas:new Float32Array(h),apparentWindSpeed:m,apparentWindAngleRad:p,attachedFraction:1,panelCount:h,wakeRibbons:[]};this.prevPanelCount!==h&&(this.prevGamma.fill(0),this.freeWake.reset(),this.prevPanelCount=h);const f=je(g(d.x,d.y,0)),x=o.wakeLength,{geoms:u,reverseSquare:z}=Rn(e,n,t,r,f,x,p);let w=[],M=[];if(o.enableFreeWake&&c>1e-6){const I=this.freeWake.prepareStep(u,this.prevGamma,r,f,x,o.freeWakeRows,c,z);w=I.wakeRings,M=I.ribbons}const b=this.panelUpload;for(let I=0;I<h;I++){const G=u[I],P=I*Tt;b[P+0]=G.colloc.x,b[P+1]=G.colloc.y,b[P+2]=G.colloc.z,b[P+3]=G.area,b[P+4]=G.boundMid.x,b[P+5]=G.boundMid.y,b[P+6]=G.boundMid.z,b[P+7]=G.sailIndex,b[P+8]=G.boundVec.x,b[P+9]=G.boundVec.y,b[P+10]=G.boundVec.z,b[P+11]=G.upstreamPanel,b[P+12]=G.r0.x,b[P+13]=G.r0.y,b[P+14]=G.r0.z,b[P+15]=0,b[P+16]=G.r1.x,b[P+17]=G.r1.y,b[P+18]=G.r1.z,b[P+19]=0,b[P+20]=G.r2.x,b[P+21]=G.r2.y,b[P+22]=G.r2.z,b[P+23]=0,b[P+24]=G.r3.x,b[P+25]=G.r3.y,b[P+26]=G.r3.z,b[P+27]=0,b[P+28]=G.normal.x,b[P+29]=G.normal.y,b[P+30]=G.normal.z,b[P+31]=0,b[P+32]=G.chordDir.x,b[P+33]=G.chordDir.y,b[P+34]=G.chordDir.z,b[P+35]=0,b[P+36]=G.vAppColloc.x,b[P+37]=G.vAppColloc.y,b[P+38]=G.vAppColloc.z,b[P+39]=0,b[P+40]=G.vAppBound.x,b[P+41]=G.vAppBound.y,b[P+42]=G.vAppBound.z,b[P+43]=0}const A=Math.min(Gt,w.length);if(A>0){const I=this.wakeUpload;for(let G=0;G<A;G++){const P=w[G],X=G*Dt;I[X+0]=P.r0.x,I[X+1]=P.r0.y,I[X+2]=P.r0.z,I[X+3]=P.gamma,I[X+4]=P.r1.x,I[X+5]=P.r1.y,I[X+6]=P.r1.z,I[X+7]=P.core,I[X+8]=P.r2.x,I[X+9]=P.r2.y,I[X+10]=P.r2.z,I[X+11]=P.sailIndex,I[X+12]=P.r3.x,I[X+13]=P.r3.y,I[X+14]=P.r3.z,I[X+15]=0}this.device.queue.writeBuffer(this.wakeRingsBuffer,0,I.subarray(0,A*Dt))}const D=.5*rt*m*m,E=this.uniformData;E[0]=h,E[1]=o.freeSurfaceMirror?1:0,E[2]=o.enableStallSeparation?1:0,E[3]=o.enableWindShadow?1:0,E[4]=n.posCG.x,E[5]=n.posCG.y,E[6]=n.posCG.z,E[7]=rt,E[8]=D,E[9]=A,E[10]=0,E[11]=0,this.device.queue.writeBuffer(this.uniformBuffer,0,E),this.device.queue.writeBuffer(this.panelsBuffer,0,b.subarray(0,h*Tt)),this.device.queue.writeBuffer(this.workVecsBuffer,0,this.prevGamma.subarray(0,h));const J=this.device.createCommandEncoder({label:"AeroUVLM 3D Sail Solve"}),k=J.beginComputePass();k.setBindGroup(0,this.bg0);const T=Math.ceil(h/64),de=Math.ceil(h/8);k.setPipeline(this.pShadowRhs),k.dispatchWorkgroups(T),k.setPipeline(this.pAssemble),k.dispatchWorkgroups(de,de),k.setPipeline(this.pBicgInit),k.dispatchWorkgroups(T),k.setPipeline(this.pBicgInitScalars),k.dispatchWorkgroups(1);const K=Math.min(20,Math.max(10,o.solverIterations));for(let I=0;I<K;I++)k.setPipeline(this.pBicgUpdateP),k.dispatchWorkgroups(T),k.setPipeline(this.pBicgMatvecV),k.dispatchWorkgroups(T),k.setPipeline(this.pBicgReduceAlpha),k.dispatchWorkgroups(1),k.setPipeline(this.pBicgUpdateS),k.dispatchWorkgroups(T),k.setPipeline(this.pBicgMatvecT),k.dispatchWorkgroups(T),k.setPipeline(this.pBicgReduceOmega),k.dispatchWorkgroups(1),k.setPipeline(this.pBicgStepXR),k.dispatchWorkgroups(T),k.setPipeline(this.pBicgReduceRho),k.dispatchWorkgroups(1);k.setPipeline(this.pComputeForces),k.dispatchWorkgroups(T),k.end();const be=T*8*4,U=h*4,ge=h*16;J.copyBufferToBuffer(this.wgOutBuffer,0,this.wgReadbackBuffer,0,be),J.copyBufferToBuffer(this.workVecsBuffer,0,this.gammaReadbackBuffer,0,U),J.copyBufferToBuffer(this.panelForcesBuffer,0,this.forcesReadbackBuffer,0,ge),this.device.queue.submit([J.finish()]);try{await Promise.all([this.wgReadbackBuffer.mapAsync(GPUMapMode.READ,0,be),this.gammaReadbackBuffer.mapAsync(GPUMapMode.READ,0,U),this.forcesReadbackBuffer.mapAsync(GPUMapMode.READ,0,ge)])}catch{return{forceWorld:g(0,0,0),torqueWorld:g(0,0,0),sailForceWorld:g(0,0,0),rigWindageForceWorld:g(0,0,0),panelCp:new Float32Array(0),panelForces:new Float32Array(h*4),gammas:new Float32Array(h),apparentWindSpeed:m,apparentWindAngleRad:p,attachedFraction:1,panelCount:h,wakeRibbons:[]}}if(this.destroyed){try{this.wgReadbackBuffer.unmap()}catch{}try{this.gammaReadbackBuffer.unmap()}catch{}try{this.forcesReadbackBuffer.unmap()}catch{}return{forceWorld:g(0,0,0),torqueWorld:g(0,0,0),sailForceWorld:g(0,0,0),rigWindageForceWorld:g(0,0,0),panelCp:new Float32Array(0),panelForces:new Float32Array(h*4),gammas:new Float32Array(h),apparentWindSpeed:m,apparentWindAngleRad:p,attachedFraction:1,panelCount:h,wakeRibbons:[]}}const B=new Float32Array(this.wgReadbackBuffer.getMappedRange(0,be)),Z=new Float32Array(this.gammaReadbackBuffer.getMappedRange(0,U)),W=new Float32Array(this.forcesReadbackBuffer.getMappedRange(0,ge));let oe=0,_=0,pe=0,se=0,ve=0,F=0,R=0,ne=0;for(let I=0;I<T;I++){const G=I*8;oe+=B[G+0],_+=B[G+1],pe+=B[G+2],se+=B[G+3],ve+=B[G+4],F+=B[G+5],R+=B[G+6],ne+=B[G+7]}const ee=new Float32Array(h),q=new Float32Array(h*4);let H=Number.isFinite(oe)&&Number.isFinite(_)&&Number.isFinite(pe)&&Number.isFinite(ve)&&Number.isFinite(F)&&Number.isFinite(R);for(let I=0;I<h;I++){const G=Z[I];Number.isFinite(G)&&Math.abs(G)<1e5?ee[I]=G:(H=!1,ee[I]=0);const P=W[I*4+0],X=W[I*4+1],V=W[I*4+2],ie=W[I*4+3];Number.isFinite(P)&&Number.isFinite(X)&&Number.isFinite(V)&&Number.isFinite(ie)&&(q[I*4+0]=P,q[I*4+1]=X,q[I*4+2]=V,q[I*4+3]=ie)}H?this.prevGamma.set(ee,0):(this.prevGamma.fill(0),oe=0,_=0,pe=0,ve=0,F=0,R=0,q.fill(0)),this.wgReadbackBuffer.unmap(),this.gammaReadbackBuffer.unmap(),this.forcesReadbackBuffer.unmap();let ce=g(0,0,0),fe=g(0,0,0);if(o.enableRigWindage&&e.rigWindageArea>0){const I=ye(l,De(n.quat,g(0,0,e.rigWindageZ))),G=pt(I.z,r),P=le(I,n.posCG),X=le(G,ye(n.velCG,Ne(n.omega,P))),V=ze(X);ce=Pe(X,.5*rt*1.15*V*e.rigWindageArea),fe=Ne(P,ce)}return{forceWorld:g(oe+ce.x,_+ce.y,pe+ce.z),torqueWorld:g(ve+fe.x,F+fe.y,R+fe.z),sailForceWorld:g(oe,_,pe),rigWindageForceWorld:ce,panelCp:new Float32Array(0),panelForces:q,gammas:ee,apparentWindSpeed:m,apparentWindAngleRad:p,attachedFraction:ne>1e-5?se/ne:1,panelCount:h,wakeRibbons:M}},s=this.solveQueue.then(i,i);return this.solveQueue=s.catch(()=>{}),s}destroy(){this.destroyed=!0}}function ca(a=0){const e=(n,t,r,o)=>{const c=n*Math.PI/180;return{dirX:Math.cos(c),dirY:Math.sin(c),amplitude:t,wavelength:r,phase:o}};return{waveScale:a,waves:[e(65,.55,42,0),e(105,.3,24,1.3),e(30,.18,15,2.7),e(145,.1,9.5,4.1)]}}function ct(a,e,n,t){if(t.waveScale<=1e-6)return 0;let r=0;for(let o=0;o<t.waves.length;o++){const c=t.waves[o],i=c.amplitude*t.waveScale;if(i<=1e-6)continue;const s=2*Math.PI/c.wavelength,h=Math.sqrt(Ze*s),l=s*(c.dirX*a+c.dirY*e)-h*n+c.phase;r+=i*Math.cos(l)}return r}function _n(a,e,n,t){if(t.waveScale<=1e-6)return g(0,0,0);let r=0,o=0,c=0;for(let i=0;i<t.waves.length;i++){const s=t.waves[i],h=s.amplitude*t.waveScale;if(h<=1e-6)continue;const l=2*Math.PI/s.wavelength,y=Math.sqrt(Ze*l),v=l*(s.dirX*a+s.dirY*e)-y*n+s.phase,C=Math.cos(v),d=Math.sin(v),m=h*y;r+=m*s.dirX*C,o+=m*s.dirY*C,c+=m*d}return g(r,o,c)}function Zt(a,e=new Float32Array(32)){e.fill(0);const n=Math.min(4,a.waves.length);for(let t=0;t<n;t++){const r=a.waves[t],o=r.amplitude*a.waveScale,c=2*Math.PI/r.wavelength,i=Math.sqrt(Ze*c);e[t*8+0]=r.dirX,e[t*8+1]=r.dirY,e[t*8+2]=o,e[t*8+3]=c,e[t*8+4]=i,e[t*8+5]=r.phase,e[t*8+6]=0,e[t*8+7]=0}return e}const la=119e-8;function Oa(a,e,n=.15){const t=Math.max(2e5,Math.abs(a)*Math.max(1,e)/la),r=Math.log10(t),o=Math.max(1,r-2);return .075/(o*o)*(1+n)}function Tn(a=!0,e=!1){return{enabled:a,cnPush:.75,cnPull:.35,cLinNormal:240,cfTangent:.0035,cLinTangent:16,wakeEnabled:e,longitudinalFormScale:e?.08:1}}function fn(a,e,n,t,r,o=Tn(!0,!1),c=!1,i){const s=nt(e,n),h=st,l=h*Ze,{positions:y,indices:v,triangleCount:C}=a,d=De(e.quat,g(1,0,0)),m=c?new Float32Array(C*4):void 0;let p=0,f=0,x=0,u=0,z=0,w=0,M=0,b=0,A=0,D=0,E=0,J=0,k=0,T=0,de=0,K=0,be=0;const U=(B,Z,W,oe,_,pe,se,ve,F)=>{const R=le(Z,B),ne=le(W,B),ee=Ne(R,ne),q=ze(ee);if(q<1e-10)return{area:0,meanP:0,dragMag:0};const H=.5*q,ce=1/q,fe=ee.x*ce,I=ee.y*ce,G=ee.z*ce,P=oe+_+pe,X=P/3,V=l*X,ie=-V*H,Y=ie*fe,N=ie*I,O=ie*G;let ue,te,xe;if(P>1e-9){const me=2*oe+_+pe,Be=oe+2*_+pe,Te=oe+_+2*pe,_e=1/(4*P);ue=(me*B.x+Be*Z.x+Te*W.x)*_e,te=(me*B.y+Be*Z.y+Te*W.y)*_e,xe=(me*B.z+Be*Z.z+Te*W.z)*_e}else ue=(B.x+Z.x+W.x)/3,te=(B.y+Z.y+W.y)/3,xe=(B.z+Z.z+W.z)/3;const we=ue-e.posCG.x,j=te-e.posCG.y,ae=xe-e.posCG.z;p+=Y,f+=N,x+=O,u+=j*O-ae*N,z+=ae*Y-we*O,w+=we*N-j*Y,E+=O,k+=H;const Me=-H*X*G;J+=Me,T+=ue*Me,de+=te*Me;const Ce=(oe*oe+_*_+pe*pe+oe*_+_*pe+pe*oe)/6,Se=(se+ve+F)/3;K+=H*G*(-Se*X+.5*Ce);let ke=0;if(o.enabled){const me=(B.x+Z.x+W.x)/3,Be=(B.y+Z.y+W.y)/3,Te=(B.z+Z.z+W.z)/3,_e=me-e.posCG.x,qe=Be-e.posCG.y,Ue=Te-e.posCG.z,Oe=_n(me,Be,r,t),Le=e.velCG.x+(e.omega.y*Ue-e.omega.z*qe)-Oe.x,Ie=e.velCG.y+(e.omega.z*_e-e.omega.x*Ue)-Oe.y,Ee=e.velCG.z+(e.omega.x*qe-e.omega.y*_e)-Oe.z,Fe=Le*fe+Ie*I+Ee*G,L=Le*d.x+Ie*d.y+Ee*d.z,re=fe*d.x+I*d.y+G*d.z,$=L*re,Q=Fe-$+o.longitudinalFormScale*$,Ae=Q>=0?o.cnPush:o.cnPull,We=-(.5*h*Ae*Math.abs(Q)*Q+o.cLinNormal*Q)*H,Ve=Le-Fe*fe,Ke=Ie-Fe*I,Ye=Ee-Fe*G,He=Math.hypot(Ve,Ke,Ye),Xe=Ve*d.x+Ke*d.y+Ye*d.z,ot=Xe*d.x,$e=Xe*d.y,gt=Xe*d.z,vt=Ve-ot,Ft=Ke-$e,Rt=Ye-gt,xt=-(.5*h*o.cfTangent*He)*H,yt=-(o.cLinTangent*.03)*H,lt=-o.cLinTangent*H,zt=We*fe+xt*Ve+yt*ot+lt*vt,Pt=We*I+xt*Ke+yt*$e+lt*Ft,Bt=We*G+xt*Ye+yt*gt+lt*Rt;ke=Math.hypot(zt,Pt,Bt),D+=-(zt*d.x+Pt*d.y+Bt*d.z),p+=zt,f+=Pt,x+=Bt,u+=qe*Bt-Ue*Pt,z+=Ue*zt-_e*Bt,w+=_e*Pt-qe*zt}return{area:H,meanP:V,dragMag:ke}};for(let B=0;B<C;B++){const Z=v[B*3],W=v[B*3+1],oe=v[B*3+2],_=ye(s,De(e.quat,g(y[Z*3],y[Z*3+1],y[Z*3+2]))),pe=ye(s,De(e.quat,g(y[W*3],y[W*3+1],y[W*3+2]))),se=ye(s,De(e.quat,g(y[oe*3],y[oe*3+1],y[oe*3+2]))),ve=ct(_.x,_.y,r,t),F=ct(pe.x,pe.y,r,t),R=ct(se.x,se.y,r,t),ne=ve-_.z,ee=F-pe.z,q=R-se.z,H=ne>0?1:0,ce=ee>0?1:0,fe=q>0?1:0,I=H+ce+fe;if(I===0)continue;be++;const G=Ne(le(pe,_),le(se,_)),P=ze(G),X=.5*P;let V=0,ie=0,Y=0;if(I===3){const N=U(_,pe,se,ne,ee,q,ve,F,R);V=N.area,ie=N.meanP*N.area,Y=N.dragMag}else if(I===1){let N=_,O=pe,ue=se,te=ne,xe=ee,we=q,j=ve,ae=F,Me=R;ce===1?(N=pe,O=se,ue=_,te=ee,xe=q,we=ne,j=F,ae=R,Me=ve):fe===1&&(N=se,O=_,ue=pe,te=q,xe=ne,we=ee,j=R,ae=ve,Me=F);const Ce=te/(te-xe),Se=te/(te-we),ke=Ge(N,O,Ce),me=Ge(N,ue,Se),Be=j+(ae-j)*Ce,Te=j+(Me-j)*Se,_e=U(N,ke,me,te,0,0,j,Be,Te);V=_e.area,ie=_e.meanP*_e.area,Y=_e.dragMag}else{let N=_,O=pe,ue=se,te=ne,xe=ee,we=q,j=ve,ae=F,Me=R;ce===0?(N=pe,O=se,ue=_,te=ee,xe=q,we=ne,j=F,ae=R,Me=ve):fe===0&&(N=se,O=_,ue=pe,te=q,xe=ne,we=ee,j=R,ae=ve,Me=F);const Ce=te/(te-xe),Se=te/(te-we),ke=Ge(N,O,Ce),me=Ge(N,ue,Se),Be=j+(ae-j)*Ce,Te=j+(Me-j)*Se,_e=U(ke,O,ue,0,xe,we,Be,ae,Me),qe=U(ke,ue,me,0,we,0,Be,Me,Te);V=_e.area+qe.area,ie=_e.meanP*_e.area+qe.meanP*qe.area,Y=_e.dragMag+qe.dragMag}if(o.wakeEnabled&&i&&P>1e-10){const N=G.x/P,O=G.y/P,ue=G.z/P,te=(_.x+pe.x+se.x)/3,xe=(_.y+pe.y+se.y)/3,we=(_.z+pe.z+se.z)/3,j=(ve+F+R)/3,ae=Math.max(0,j-we),Me=i.sampleWakeAtDepth(te,xe,ae),Ce=-l*Me*V,Se=Ce*N,ke=Ce*O,me=Ce*ue,Be=te-e.posCG.x,Te=xe-e.posCG.y,_e=we-e.posCG.z;M+=Se,b+=ke,A+=me,p+=Se,f+=ke,x+=me,u+=Te*me-_e*ke,z+=_e*Se-Be*me,w+=Be*ke-Te*Se}m&&(m[B*4+0]=X>1e-10?Math.min(1,V/X):0,m[B*4+1]=V>1e-10?ie/V:0,m[B*4+2]=V,m[B*4+3]=Y)}const ge=J>1e-6?g(T/J,de/J,K/J):{...e.posCG};return{forceWorld:g(p,f,x),torqueWorld:g(u,z,w),buoyancyForceZ:E,waveForceWorld:g(M,b,A),viscousDragN:D,submergedVolume:J,wettedArea:k,centerOfBuoyancyWorld:ge,submergedTriCount:be,triMetrics:m}}const fa=`// Exact clipped-triangle 3D hydrostatics + ITTC-57 viscous friction + zero-copy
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
    let vFwdScalar = dot(vRel, fwdWorld);
    let nDotFwd = dot(n, fwdWorld);
    let vnFwd = vFwdScalar * nDotFwd;
    let vnCross = vn - vnFwd;
    let vnEff = vnCross + u.damp1.w * vnFwd;

    let cn = select(u.damp0.z, u.damp0.y, vnEff >= 0.0);
    let fnMag = -(0.5 * rho * cn * abs(vnEff) * vnEff + u.damp0.w * vnEff) * area;

    let vt = vRel - vn * n;
    let vtSpeed = length(vt);
    let vtFwd = dot(vt, fwdWorld) * fwdWorld;
    let vtCross = vt - vtFwd;
    let skinCoeff = -(0.5 * rho * u.damp1.x * vtSpeed) * area;
    let linFwdCoeff = -(u.damp1.y * 0.03) * area;
    let linCrossCoeff = -u.damp1.y * area;

    let fd = fnMag * n + skinCoeff * vt + linFwdCoeff * vtFwd + linCrossCoeff * vtCross;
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
`,ua=64,un=64,Ot=16;class Wa{constructor(e,n){S(this,"device");S(this,"pipeline");S(this,"bindGroupLayout");S(this,"uniformBuffer");S(this,"uniformData",new Float32Array(un));S(this,"waveScratch",new Float32Array(32));S(this,"vertexBuffer");S(this,"triIndexBuffer");S(this,"wgSumsBuffer");S(this,"readbackBuffer");S(this,"triMetricsBuffer");S(this,"wakeEtaBandsBuffer");S(this,"bindGroup");S(this,"triangleCount",0);S(this,"numWorkgroups",0);S(this,"computeQueue",Promise.resolve());this.device=e,this.wakeEtaBandsBuffer=n;const t=e.createShaderModule({label:"Hydrostatics Compute Shader",code:fa});this.bindGroupLayout=e.createBindGroupLayout({label:"Hydrostatics BindGroupLayout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}}]}),this.pipeline=e.createComputePipeline({label:"Hydrostatics Compute Pipeline",layout:e.createPipelineLayout({bindGroupLayouts:[this.bindGroupLayout]}),compute:{module:t,entryPoint:"main"}}),this.uniformBuffer=e.createBuffer({label:"Hydrostatics Uniforms",size:un*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})}updateVertexPositions(e){if(!this.vertexBuffer)return;const n=e.positions.length/3,t=new Float32Array(n*4);for(let r=0;r<n;r++)t[r*4+0]=e.positions[r*3+0],t[r*4+1]=e.positions[r*3+1],t[r*4+2]=e.positions[r*3+2];this.device.queue.writeBuffer(this.vertexBuffer,0,t)}uploadMesh(e){const n=[this.vertexBuffer,this.triIndexBuffer,this.wgSumsBuffer,this.readbackBuffer,this.triMetricsBuffer].filter(i=>!!i);n.length>0&&this.computeQueue.finally(()=>{for(const i of n)i.destroy()});const t=e.positions.length/3;this.triangleCount=e.triangleCount,this.numWorkgroups=Math.max(1,Math.ceil(this.triangleCount/ua));const r=new Float32Array(t*4);for(let i=0;i<t;i++)r[i*4+0]=e.positions[i*3+0],r[i*4+1]=e.positions[i*3+1],r[i*4+2]=e.positions[i*3+2];const o=new Uint32Array(this.triangleCount*4);for(let i=0;i<this.triangleCount;i++)o[i*4+0]=e.indices[i*3+0],o[i*4+1]=e.indices[i*3+1],o[i*4+2]=e.indices[i*3+2];this.vertexBuffer=this.device.createBuffer({label:"Hydro Vertices",size:r.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.vertexBuffer,0,r),this.triIndexBuffer=this.device.createBuffer({label:"Hydro Triangles",size:o.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.triIndexBuffer,0,o);const c=this.numWorkgroups*Ot*4;this.wgSumsBuffer=this.device.createBuffer({label:"Hydro Workgroup Sums",size:c,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),this.readbackBuffer=this.device.createBuffer({label:"Hydro Readback",size:c,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),this.triMetricsBuffer=this.device.createBuffer({label:"Hydro Per-Triangle Metrics",size:Math.max(16,this.triangleCount*4*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.bindGroup=this.device.createBindGroup({label:"Hydrostatics BindGroup",layout:this.bindGroupLayout,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertexBuffer}},{binding:2,resource:{buffer:this.triIndexBuffer}},{binding:3,resource:{buffer:this.wgSumsBuffer}},{binding:4,resource:{buffer:this.triMetricsBuffer}},{binding:5,resource:{buffer:this.wakeEtaBandsBuffer}}]})}writeUniforms(e,n,t,r,o,c){const i=nt(e,n),s=this.uniformData;s[0]=i.x,s[1]=i.y,s[2]=i.z,s[3]=r,s[4]=e.quat.x,s[5]=e.quat.y,s[6]=e.quat.z,s[7]=e.quat.w,s[8]=e.posCG.x,s[9]=e.posCG.y,s[10]=e.posCG.z,s[11]=st,s[12]=e.velCG.x,s[13]=e.velCG.y,s[14]=e.velCG.z,s[15]=Ze,s[16]=e.omega.x,s[17]=e.omega.y,s[18]=e.omega.z,s[19]=this.triangleCount,s[20]=o.enabled?1:0,s[21]=o.cnPush,s[22]=o.cnPull,s[23]=o.cLinNormal,s[24]=o.cfTangent,s[25]=o.cLinTangent,s[26]=o.wakeEnabled?1:0,s[27]=o.longitudinalFormScale,s[28]=c.depthBands[0],s[29]=c.depthBands[1],s[30]=c.depthBands[2],s[31]=c.domainSize/c.gridSize,Zt(t,this.waveScratch),s.set(this.waveScratch,32),this.device.queue.writeBuffer(this.uniformBuffer,0,s)}dispatchMetricsOnly(e,n,t,r,o,c){this.writeUniforms(e,n,t,r,o,c);const i=this.device.createCommandEncoder({label:"Hydro Metrics Dispatch"}),s=i.beginComputePass();s.setPipeline(this.pipeline),s.setBindGroup(0,this.bindGroup),s.dispatchWorkgroups(this.numWorkgroups),s.end(),this.device.queue.submit([i.finish()])}compute(e,n,t,r,o,c){const i=async()=>{const h=this.numWorkgroups,l=this.wgSumsBuffer,y=this.readbackBuffer,v=this.bindGroup;this.writeUniforms(e,n,t,r,o,c);const C=h*Ot*4,d=this.device.createCommandEncoder({label:"Hydro Compute + Readback"}),m=d.beginComputePass();m.setPipeline(this.pipeline),m.setBindGroup(0,v),m.dispatchWorkgroups(h),m.end(),d.copyBufferToBuffer(l,0,y,0,C),this.device.queue.submit([d.finish()]),await y.mapAsync(GPUMapMode.READ);const p=new Float32Array(y.getMappedRange());let f=0,x=0,u=0,z=0,w=0,M=0,b=0,A=0,D=0,E=0,J=0,k=0,T=0,de=0,K=0,be=0;for(let ge=0;ge<h;ge++){const B=ge*Ot;f+=p[B+0],x+=p[B+1],u+=p[B+2],b+=p[B+3],z+=p[B+4],w+=p[B+5],M+=p[B+6],A+=p[B+7],E+=p[B+8],J+=p[B+9],k+=p[B+10],D+=p[B+11],T+=p[B+12],de+=p[B+13],K+=p[B+14],be+=p[B+15]}y.unmap();const U=b>1e-6?g(E/b,J/b,k/b):{...e.posCG};return{forceWorld:g(f,x,u),torqueWorld:g(z,w,M),buoyancyForceZ:D,waveForceWorld:g(T,de,K),viscousDragN:be,submergedVolume:b,wettedArea:A,centerOfBuoyancyWorld:U,submergedTriCount:0}},s=this.computeQueue.then(i,i);return this.computeQueue=s.catch(()=>{}),s}}function da(a,e){let n=0;for(let t=0;t<e;t++)n=n<<1|a&1,a>>>=1;return n}function dn(a,e,n,t=0,r=1){const o=Math.round(Math.log2(e));for(let i=0;i<e;i++){const s=da(i,o);if(s>i){const h=(t+i*r)*2,l=(t+s*r)*2,y=a[h],v=a[h+1];a[h]=a[l],a[h+1]=a[l+1],a[l]=y,a[l+1]=v}}const c=n?1:-1;for(let i=2;i<=e;i<<=1){const s=i>>1,h=c*2*Math.PI/i,l=Math.cos(h),y=Math.sin(h);for(let v=0;v<e;v+=i){let C=1,d=0;for(let m=0;m<s;m++){const p=(t+(v+m)*r)*2,f=(t+(v+m+s)*r)*2,x=a[f],u=a[f+1],z=C*x-d*u,w=C*u+d*x,M=a[p],b=a[p+1];a[p]=M+z,a[p+1]=b+w,a[f]=M-z,a[f+1]=b-w;const A=C*l-d*y;d=C*y+d*l,C=A}}}if(n){const i=1/e;for(let s=0;s<e;s++){const h=(t+s*r)*2;a[h]*=i,a[h+1]*=i}}}function wt(a,e,n){for(let t=0;t<e;t++)dn(a,e,n,t*e,1);for(let t=0;t<e;t++)dn(a,e,n,t,e)}function Ea(a,e,n=128){const t=Math.max(48,Math.round(a*5.2)),r=t/n,o=Math.max(.08,Math.min(.25*e,.35*r)),c=Math.max(o+.15,.45*e),i=Math.max(c+.25,1.05*e);return{gridSize:n,domainSize:t,depthBands:[o,c,i],viscosity:.015*r,spongeStrength:2.8,spongeStartFrac:.72,kCutoffFrac:.78}}function hn(a,e){const[n,t,r]=e;if(a<=n)return[1,0,0];if(a<t){const c=(a-n)/Math.max(1e-5,t-n);return[1-c,c,0]}else if(a<r){const c=(a-t)/Math.max(1e-5,r-t);return[0,1-c,c]}return[0,0,Math.exp(-(a-r)/Math.max(.5,r))]}class qa{constructor(e){S(this,"config");S(this,"N");S(this,"dx");S(this,"etaHat");S(this,"phiHat");S(this,"sourceBands");S(this,"etaSurface");S(this,"etaBands");S(this,"tmpC0");S(this,"tmpC1");this.config=e,this.N=e.gridSize,this.dx=e.domainSize/this.N;const n=this.N*this.N;this.etaHat=new Float32Array(n*2),this.phiHat=new Float32Array(n*2),this.sourceBands=[new Float32Array(n),new Float32Array(n),new Float32Array(n)],this.etaSurface=new Float32Array(n),this.etaBands=[new Float32Array(n),new Float32Array(n),new Float32Array(n)],this.tmpC0=new Float32Array(n*2),this.tmpC1=new Float32Array(n*2)}reset(){this.etaHat.fill(0),this.phiHat.fill(0),this.etaSurface.fill(0);for(let e=0;e<3;e++)this.sourceBands[e].fill(0),this.etaBands[e].fill(0)}splatFlux(e,n,t,r){const o=this.N,c=1/this.dx,i=r*c*c;let s=n*c%o,h=t*c%o;s<0&&(s+=o),h<0&&(h+=o);const l=Math.floor(s)&o-1,y=Math.floor(h)&o-1,v=l+1&o-1,C=y+1&o-1,d=s-Math.floor(s),m=h-Math.floor(h);e[y*o+l]+=i*(1-d)*(1-m),e[y*o+v]+=i*d*(1-m),e[C*o+l]+=i*(1-d)*m,e[C*o+v]+=i*d*m}sampleGrid(e,n,t){const r=this.N,o=1/this.dx;let c=n*o%r,i=t*o%r;c<0&&(c+=r),i<0&&(i+=r);const s=Math.floor(c)&r-1,h=Math.floor(i)&r-1,l=s+1&r-1,y=h+1&r-1,v=c-Math.floor(c),C=i-Math.floor(i),d=e[h*r+s],m=e[h*r+l],p=e[y*r+s],f=e[y*r+l];return(d*(1-v)+m*v)*(1-C)+(p*(1-v)+f*v)*C}sampleWakeAtDepth(e,n,t){const[r,o,c]=hn(t,this.config.depthBands);let i=0;return r>1e-6&&(i+=r*this.sampleGrid(this.etaBands[0],e,n)),o>1e-6&&(i+=o*this.sampleGrid(this.etaBands[1],e,n)),c>1e-6&&(i+=c*this.sampleGrid(this.etaBands[2],e,n)),i}scatterHullSources(e,n,t,r,o){this.sourceBands[0].fill(0),this.sourceBands[1].fill(0),this.sourceBands[2].fill(0);const c=nt(n,t),{positions:i,indices:s,triangleCount:h}=e,l=this.config.depthBands;for(let y=0;y<h;y++){const v=s[y*3],C=s[y*3+1],d=s[y*3+2],m=ye(c,De(n.quat,g(i[v*3],i[v*3+1],i[v*3+2]))),p=ye(c,De(n.quat,g(i[C*3],i[C*3+1],i[C*3+2]))),f=ye(c,De(n.quat,g(i[d*3],i[d*3+1],i[d*3+2]))),x=ct(m.x,m.y,o,r),u=ct(p.x,p.y,o,r),z=ct(f.x,f.y,o,r),w=x-m.z,M=u-p.z,b=z-f.z;if(w<=0&&M<=0&&b<=0)continue;const A=w>0&&M>0&&b>0?1:Math.max(0,Math.min(1,(Math.max(0,w)+Math.max(0,M)+Math.max(0,b))/(Math.abs(w)+Math.abs(M)+Math.abs(b)+1e-9))),D=Ne(le(p,m),le(f,m)),E=ze(D);if(E<1e-10)continue;const J=.5*E*A,k=D.x/E,T=D.y/E,de=D.z/E,K=(m.x+p.x+f.x)/3,be=(m.y+p.y+f.y)/3,U=(m.z+p.z+f.z)/3,ge=(x+u+z)/3,B=Math.max(0,ge-U),Z=le(g(K,be,U),n.posCG),W=_n(K,be,o,r),oe=n.velCG.x+(n.omega.y*Z.z-n.omega.z*Z.y)-W.x,_=n.velCG.y+(n.omega.z*Z.x-n.omega.x*Z.z)-W.y,pe=n.velCG.z+(n.omega.x*Z.y-n.omega.y*Z.x)-W.z,ve=(oe*k+_*T+pe*de)*J,[F,R,ne]=hn(B,l);F>1e-6&&this.splatFlux(this.sourceBands[0],K,be,ve*F),R>1e-6&&this.splatFlux(this.sourceBands[1],K,be,ve*R),ne>1e-6&&this.splatFlux(this.sourceBands[2],K,be,ve*ne)}}stepSpectral(e,n,t){const r=this.N,o=r*r,c=this.config.domainSize,i=2*Math.PI/c,s=Math.PI/this.dx,h=s*this.config.kCutoffFrac,[l,y,v]=this.config.depthBands;for(let u=0;u<o;u++)this.tmpC0[u*2]=this.sourceBands[0][u],this.tmpC0[u*2+1]=this.sourceBands[1][u],this.tmpC1[u*2]=this.sourceBands[2][u],this.tmpC1[u*2+1]=0;wt(this.tmpC0,r,!1),wt(this.tmpC1,r,!1);const C=r>>1,d=this.config.viscosity;for(let u=0;u<r;u++){const w=(u<=C?u:u-r)*i,M=r-u&r-1;for(let b=0;b<r;b++){const D=(b<=C?b:b-r)*i,E=r-b&r-1,J=u*r+b,k=M*r+E;if(b===0&&u===0){this.etaHat[0]=0,this.etaHat[1]=0,this.phiHat[0]=0,this.phiHat[1]=0;continue}const T=Math.hypot(D,w),de=Math.sqrt(Ze*T),K=this.tmpC0[J*2],be=this.tmpC0[J*2+1],U=this.tmpC0[k*2],ge=this.tmpC0[k*2+1],B=.5*(K+U),Z=.5*(be-ge),W=.5*(be+ge),oe=.5*(U-K),_=this.tmpC1[J*2],pe=this.tmpC1[J*2+1];let se=1;if(T>h){const xe=Math.min(1,(T-h)/Math.max(1e-5,s-h));se=.5*(1+Math.cos(Math.PI*xe))}const ve=Math.exp(-T*l)*se,F=Math.exp(-T*y)*se,R=Math.exp(-T*v)*se,ne=B*ve+W*F+_*R,ee=Z*ve+oe*F+pe*R,q=Math.cos(de*e),H=Math.sin(de*e),ce=Math.exp(-2*d*T*T*e),fe=this.etaHat[J*2],I=this.etaHat[J*2+1],G=this.phiHat[J*2],P=this.phiHat[J*2+1],X=T/de,V=Ze/de,ie=H/de,Y=Ze*(1-q)/(de*de),N=(fe*q+X*G*H+ne*ie)*ce,O=(I*q+X*P*H+ee*ie)*ce,ue=(G*q-V*fe*H-ne*Y)*ce,te=(P*q-V*I*H-ee*Y)*ce;this.etaHat[J*2]=N,this.etaHat[J*2+1]=O,this.phiHat[J*2]=ue,this.phiHat[J*2+1]=te}}for(let u=0;u<o;u++){const z=this.etaHat[u*2],w=this.etaHat[u*2+1],M=this.phiHat[u*2],b=this.phiHat[u*2+1];this.tmpC0[u*2]=z-b,this.tmpC0[u*2+1]=w+M}wt(this.tmpC0,r,!0);const m=c*.5,p=m*this.config.spongeStartFrac,f=1/Math.max(1e-5,m-p),x=this.config.spongeStrength;for(let u=0;u<r;u++){let w=(u*this.dx-t)%c;w>m&&(w-=c),w<-m&&(w+=c);const M=Math.abs(w);for(let b=0;b<r;b++){let D=(b*this.dx-n)%c;D>m&&(D-=c),D<-m&&(D+=c);const E=Math.abs(D),J=Math.max(E,M),k=u*r+b,T=this.tmpC0[k*2],de=this.tmpC0[k*2+1];let K=Number.isFinite(T)?Math.max(-8,Math.min(8,T)):0,be=Number.isFinite(de)?Math.max(-40,Math.min(40,de)):0;if(J>p){const U=Math.min(1,(J-p)*f),ge=x*U*U,B=Math.exp(-ge*e);K*=B,be*=B}this.tmpC0[k*2]=K,this.tmpC0[k*2+1]=be,this.etaSurface[k]=K}}wt(this.tmpC0,r,!1);for(let u=0;u<r;u++){const z=r-u&r-1;for(let w=0;w<r;w++){const M=r-w&r-1,b=u*r+w,A=z*r+M,D=this.tmpC0[b*2],E=this.tmpC0[b*2+1],J=this.tmpC0[A*2],k=this.tmpC0[A*2+1];this.etaHat[b*2]=.5*(D+J),this.etaHat[b*2+1]=.5*(E-k),this.phiHat[b*2]=.5*(E+k),this.phiHat[b*2+1]=.5*(J-D)}}for(let u=0;u<r;u++){const w=(u<=C?u:u-r)*i;for(let M=0;M<r;M++){const A=(M<=C?M:M-r)*i,D=u*r+M,E=Math.hypot(A,w);let J=1;if(E>h){const U=Math.min(1,(E-h)/Math.max(1e-5,s-h));J=.5*(1+Math.cos(Math.PI*U))}const k=Math.exp(-E*l)*J,T=Math.exp(-E*y)*J,de=Math.exp(-E*v)*J,K=this.etaHat[D*2],be=this.etaHat[D*2+1];this.tmpC0[D*2]=k*K-T*be,this.tmpC0[D*2+1]=k*be+T*K,this.tmpC1[D*2]=de*K,this.tmpC1[D*2+1]=de*be}}wt(this.tmpC0,r,!0),wt(this.tmpC1,r,!0);for(let u=0;u<o;u++)this.etaBands[0][u]=this.tmpC0[u*2],this.etaBands[1][u]=this.tmpC0[u*2+1],this.etaBands[2][u]=this.tmpC1[u*2]}gatherWakeForces(e,n,t,r,o){const c=nt(n,t),{positions:i,indices:s,triangleCount:h}=e;let l=0,y=0,v=0,C=0,d=0,m=0;for(let f=0;f<h;f++){const x=s[f*3],u=s[f*3+1],z=s[f*3+2],w=ye(c,De(n.quat,g(i[x*3],i[x*3+1],i[x*3+2]))),M=ye(c,De(n.quat,g(i[u*3],i[u*3+1],i[u*3+2]))),b=ye(c,De(n.quat,g(i[z*3],i[z*3+1],i[z*3+2]))),A=ct(w.x,w.y,o,r),D=ct(M.x,M.y,o,r),E=ct(b.x,b.y,o,r),J=A-w.z,k=D-M.z,T=E-b.z;if(J<=0&&k<=0&&T<=0)continue;const de=J>0&&k>0&&T>0?1:Math.max(0,Math.min(1,(Math.max(0,J)+Math.max(0,k)+Math.max(0,T))/(Math.abs(J)+Math.abs(k)+Math.abs(T)+1e-9))),K=Ne(le(M,w),le(b,w)),be=ze(K);if(be<1e-10)continue;const U=.5*be*de,ge=K.x/be,B=K.y/be,Z=K.z/be,W=(w.x+M.x+b.x)/3,oe=(w.y+M.y+b.y)/3,_=(w.z+M.z+b.z)/3,pe=(A+D+E)/3,se=Math.max(0,pe-_),F=-10051.81625*this.sampleWakeAtDepth(W,oe,se)*U,R=F*ge,ne=F*B,ee=F*Z,q=W-n.posCG.x,H=oe-n.posCG.y,ce=_-n.posCG.z;l+=R,y+=ne,v+=ee,C+=H*ee-ce*ne,d+=ce*R-q*ee,m+=q*ne-H*R}let p=0;for(let f=0;f<this.etaSurface.length;f++){const x=Math.abs(this.etaSurface[f]);x>p&&(p=x)}return{waveForceWorld:g(l,y,v),waveTorqueWorld:g(C,d,m),maxWakeHeight:p}}}const ha=`// GPU 2D Spectral Deep-Water Kelvin Wake Compute Shaders (N = 128 x 128).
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
`,ht=128,ut=ht*ht,pn=64,pa=`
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
`;class Ha{constructor(e,n){S(this,"gridSize",ht);S(this,"config");S(this,"etaBandsBuffer");S(this,"device");S(this,"uniformBuffer");S(this,"uniformData",new Float32Array(pn));S(this,"waveScratch",new Float32Array(32));S(this,"sourceAtomicBuffer");S(this,"etaHatBuffer");S(this,"phiHatBuffer");S(this,"fftBuf0");S(this,"fftBuf1");S(this,"vertexBuffer");S(this,"triIndexBuffer");S(this,"triangleCount",0);S(this,"mainLayout");S(this,"fftLayout");S(this,"mainBindGroup");S(this,"fftBGs",{});S(this,"pClear");S(this,"pScatter");S(this,"pPackSrc");S(this,"pFFT");S(this,"pSpectralStep");S(this,"pPackEtaPhi");S(this,"pSponge");S(this,"pUnpackSponge");S(this,"pPackBands");S(this,"pStoreBands");this.device=e,this.config={...n,gridSize:ht};const t=e.createShaderModule({label:"Kelvin Wake Compute Shaders",code:ha});t.getCompilationInfo().then(h=>{for(const l of h.messages)l.type==="error"&&console.error(`[WGSL kelvinWake.wgsl:${l.lineNum}:${l.linePos}] ${l.message}`)});const r=e.createShaderModule({label:"Radix-2 128-pt FFT Compute Shader",code:pa});r.getCompilationInfo().then(h=>{for(const l of h.messages)l.type==="error"&&console.error(`[WGSL FFT128:${l.lineNum}:${l.linePos}] ${l.message}`)}),this.uniformBuffer=e.createBuffer({label:"Wake Uniforms",size:pn*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.sourceAtomicBuffer=e.createBuffer({label:"Wake Source Atomics",size:3*ut*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});const o=ut*2*4;this.etaHatBuffer=e.createBuffer({label:"Wake etaHat",size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.phiHatBuffer=e.createBuffer({label:"Wake phiHat",size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.fftBuf0=e.createBuffer({label:"Wake FFT Buf0",size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.fftBuf1=e.createBuffer({label:"Wake FFT Buf1",size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.etaBandsBuffer=e.createBuffer({label:"Wake etaBands (band0, band1, band2, surface)",size:ut*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.mainLayout=e.createBindGroupLayout({label:"Wake Main Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:8,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.fftLayout=e.createBindGroupLayout({label:"Wake FFT Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});const c=e.createPipelineLayout({bindGroupLayouts:[this.mainLayout]}),i=e.createPipelineLayout({bindGroupLayouts:[this.fftLayout]}),s=(h,l=t,y=c)=>e.createComputePipeline({label:`Wake:${h}`,layout:y,compute:{module:l,entryPoint:h}});this.pClear=s("clearSources"),this.pScatter=s("scatterHullSources"),this.pPackSrc=s("packSourcesToFFT"),this.pFFT=s("fftPass128",r,i),this.pSpectralStep=s("spectralStep"),this.pPackEtaPhi=s("packEtaPhi"),this.pSponge=s("applySponge"),this.pUnpackSponge=s("unpackSponge"),this.pPackBands=s("packDepthBands"),this.pStoreBands=s("storeDepthBands");for(const[h,l]of[["b0",this.fftBuf0],["b1",this.fftBuf1]])for(const y of[0,1])for(const v of[0,1]){const C=e.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});e.queue.writeBuffer(C,0,new Uint32Array([y,v,0,0]));const d=`${h}_${y}_${v}`;this.fftBGs[d]=e.createBindGroup({label:`FFT_${d}`,layout:this.fftLayout,entries:[{binding:0,resource:{buffer:C}},{binding:1,resource:{buffer:l}}]})}}setConfig(e){this.config={...e,gridSize:ht},this.reset()}reset(){const e=new Float32Array(ut*2),n=new Float32Array(ut*4);this.device.queue.writeBuffer(this.etaHatBuffer,0,e),this.device.queue.writeBuffer(this.phiHatBuffer,0,e),this.device.queue.writeBuffer(this.etaBandsBuffer,0,n)}updateVertexPositions(e){if(!this.vertexBuffer)return;const n=e.positions.length/3,t=new Float32Array(n*4);for(let r=0;r<n;r++)t[r*4+0]=e.positions[r*3+0],t[r*4+1]=e.positions[r*3+1],t[r*4+2]=e.positions[r*3+2];this.device.queue.writeBuffer(this.vertexBuffer,0,t)}uploadMesh(e){var o,c;(o=this.vertexBuffer)==null||o.destroy(),(c=this.triIndexBuffer)==null||c.destroy();const n=e.positions.length/3;this.triangleCount=e.triangleCount;const t=new Float32Array(n*4);for(let i=0;i<n;i++)t[i*4+0]=e.positions[i*3+0],t[i*4+1]=e.positions[i*3+1],t[i*4+2]=e.positions[i*3+2];const r=new Uint32Array(this.triangleCount*4);for(let i=0;i<this.triangleCount;i++)r[i*4+0]=e.indices[i*3+0],r[i*4+1]=e.indices[i*3+1],r[i*4+2]=e.indices[i*3+2];this.vertexBuffer=this.device.createBuffer({label:"Wake Hull Vertices",size:t.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.vertexBuffer,0,t),this.triIndexBuffer=this.device.createBuffer({label:"Wake Hull Tris",size:r.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.triIndexBuffer,0,r),this.mainBindGroup=this.device.createBindGroup({label:"Wake Main BindGroup",layout:this.mainLayout,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertexBuffer}},{binding:2,resource:{buffer:this.triIndexBuffer}},{binding:3,resource:{buffer:this.sourceAtomicBuffer}},{binding:4,resource:{buffer:this.etaHatBuffer}},{binding:5,resource:{buffer:this.phiHatBuffer}},{binding:6,resource:{buffer:this.fftBuf0}},{binding:7,resource:{buffer:this.fftBuf1}},{binding:8,resource:{buffer:this.etaBandsBuffer}}]})}uploadBandsFromCPU(e,n,t,r){const o=new Float32Array(ut*4);for(let c=0;c<ut;c++)o[c*4+0]=e[c],o[c*4+1]=n[c],o[c*4+2]=t[c],o[c*4+3]=r[c];this.device.queue.writeBuffer(this.etaBandsBuffer,0,o)}step(e,n,t,r,o){if(!this.mainBindGroup)return;const c=nt(e,n),i=this.config.domainSize/ht,s=this.uniformData;s[0]=c.x,s[1]=c.y,s[2]=c.z,s[3]=r,s[4]=e.quat.x,s[5]=e.quat.y,s[6]=e.quat.z,s[7]=e.quat.w,s[8]=e.posCG.x,s[9]=e.posCG.y,s[10]=e.posCG.z,s[11]=o,s[12]=e.velCG.x,s[13]=e.velCG.y,s[14]=e.velCG.z,s[15]=Ze,s[16]=e.omega.x,s[17]=e.omega.y,s[18]=e.omega.z,s[19]=this.triangleCount,s[20]=this.config.domainSize,s[21]=i,s[22]=this.config.viscosity,s[23]=this.config.kCutoffFrac,s[24]=this.config.depthBands[0],s[25]=this.config.depthBands[1],s[26]=this.config.depthBands[2],s[27]=this.config.spongeStrength,s[28]=e.posCG.x,s[29]=e.posCG.y,s[30]=this.config.spongeStartFrac,s[31]=0,Zt(t,this.waveScratch),s.set(this.waveScratch,32),this.device.queue.writeBuffer(this.uniformBuffer,0,s);const h=this.device.createCommandEncoder({label:"Kelvin Wake Step"}),l=h.beginComputePass();l.setBindGroup(0,this.mainBindGroup);const y=ut/64,v=Math.max(1,Math.ceil(this.triangleCount/64)),C=(d,m)=>{l.setPipeline(this.pFFT),l.setBindGroup(0,this.fftBGs[`${d}_0_${m}`]),l.dispatchWorkgroups(ht),l.setBindGroup(0,this.fftBGs[`${d}_1_${m}`]),l.dispatchWorkgroups(ht)};l.setPipeline(this.pClear),l.dispatchWorkgroups(y*3),l.setPipeline(this.pScatter),l.dispatchWorkgroups(v),l.setPipeline(this.pPackSrc),l.dispatchWorkgroups(y),C("b0",0),C("b1",0),l.setBindGroup(0,this.mainBindGroup),l.setPipeline(this.pSpectralStep),l.dispatchWorkgroups(y),l.setPipeline(this.pPackEtaPhi),l.dispatchWorkgroups(y),C("b0",1),l.setBindGroup(0,this.mainBindGroup),l.setPipeline(this.pSponge),l.dispatchWorkgroups(y),C("b0",0),l.setBindGroup(0,this.mainBindGroup),l.setPipeline(this.pUnpackSponge),l.dispatchWorkgroups(y),l.setPipeline(this.pPackBands),l.dispatchWorkgroups(y),C("b0",1),C("b1",1),l.setBindGroup(0,this.mainBindGroup),l.setPipeline(this.pStoreBands),l.dispatchWorkgroups(y),l.end(),this.device.queue.submit([h.finish()])}}function ja(a){let e=0,n=0,t=0,r=0;for(const d of a)!d.enabled||d.massKg<=0||(e+=d.massKg,n+=d.massKg*d.position.x,t+=d.massKg*d.position.y,r+=d.massKg*d.position.z);if(e<=1e-6){const d=new Float32Array([1,0,0,0,1,0,0,0,1]);return{totalMassKg:1,cgLocal:g(0,0,0),inertiaBody:d,invInertiaBody:new Float32Array(d)}}const o=g(n/e,t/e,r/e);let c=0,i=0,s=0,h=0,l=0,y=0;for(const d of a){if(!d.enabled||d.massKg<=0)continue;const m=d.massKg,p=Math.max(d.size.x,.05),f=Math.max(d.size.y,.05),x=Math.max(d.size.z,.05),u=m*(f*f+x*x)/12,z=m*(p*p+x*x)/12,w=m*(p*p+f*f)/12,M=d.position.x-o.x,b=d.position.y-o.y,A=d.position.z-o.z;c+=u+m*(b*b+A*A),i+=z+m*(M*M+A*A),s+=w+m*(M*M+b*b),h-=m*M*b,l-=m*M*A,y-=m*b*A}const v=new Float32Array([c,h,l,h,i,y,l,y,s]),C=Wn(v);return{totalMassKg:e,cgLocal:o,inertiaBody:v,invInertiaBody:C}}const ga=`// GPU 3D Morino Source-Doublet Boundary Element Method (Panel Hydrodynamics)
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
`,ma=`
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
`,at=1600,Wt=128,gn=Math.ceil(at/64),kt=32,Ut=16,mn=20,vn=1/(4*Math.PI);class Ka{constructor(e){S(this,"triCpBuffer");S(this,"device");S(this,"uniformBuffer");S(this,"uniformData",new Float32Array(mn));S(this,"panelsBuffer");S(this,"kuttaBuffer");S(this,"matABuffer");S(this,"matBSigmaBuffer");S(this,"workVecsBuffer");S(this,"scalarsBuffer");S(this,"wgOutBuffer");S(this,"wgReadbackBuffer");S(this,"phiReadbackBuffer");S(this,"bg0");S(this,"bgForce");S(this,"pAssemble");S(this,"pFinalizeRows");S(this,"pBicgInit");S(this,"pBicgInitScalars");S(this,"pBicgUpdateP");S(this,"pBicgMatvecV");S(this,"pBicgReduceAlpha");S(this,"pBicgUpdateS");S(this,"pBicgMatvecT");S(this,"pBicgReduceOmega");S(this,"pBicgStepXR");S(this,"pBicgReduceRho");S(this,"pClearCp");S(this,"pComputeForces");S(this,"panelUploadF32",new Float32Array(at*kt));S(this,"panelUploadI32",new Int32Array(this.panelUploadF32.buffer));S(this,"kuttaUploadF32",new Float32Array(Wt*Ut));S(this,"kuttaUploadU32",new Uint32Array(this.kuttaUploadF32.buffer));S(this,"prevPhiByMeshTri",new Float32Array(0));S(this,"phiSeedScratch",new Float32Array(at));S(this,"maxMeshTris",4096);S(this,"solveQueue",Promise.resolve());this.device=e;const n=e.createShaderModule({label:"PanelHydro BEM Shaders",code:ga}),t=e.createShaderModule({label:"PanelHydro Force Shader",code:ma});for(const[l,y]of[["panelHydro.wgsl",n],["PANEL_FORCE_WGSL",t]])y.getCompilationInfo().then(v=>{for(const C of v.messages)C.type==="error"&&console.error(`[WGSL ${l}:${C.lineNum}:${C.linePos}] ${C.message}`)});const r=(l,y,v)=>e.createBuffer({label:l,size:y,usage:v});this.uniformBuffer=r("Panel Uniforms",mn*4,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),this.panelsBuffer=r("Panel Active",at*kt*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.kuttaBuffer=r("Panel Kutta",Wt*Ut*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.matABuffer=r("Panel MatA",at*at*4,GPUBufferUsage.STORAGE),this.matBSigmaBuffer=r("Panel MatBSigma",at*at*4,GPUBufferUsage.STORAGE),this.workVecsBuffer=r("Panel WorkVecs (9xN)",9*at*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.scalarsBuffer=r("Panel BiCG Scalars",32,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.triCpBuffer=r("Panel triCp",this.maxMeshTris*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.wgOutBuffer=r("Panel WG Out",gn*8*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),this.wgReadbackBuffer=r("Panel WG Readback",gn*8*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.phiReadbackBuffer=r("Panel phi Readback",at*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const o=e.createBindGroupLayout({label:"Panel BG0 Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),c=e.createBindGroupLayout({label:"Panel Force Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});this.bg0=e.createBindGroup({layout:o,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.kuttaBuffer}},{binding:3,resource:{buffer:this.matABuffer}},{binding:4,resource:{buffer:this.matBSigmaBuffer}},{binding:5,resource:{buffer:this.workVecsBuffer}},{binding:6,resource:{buffer:this.scalarsBuffer}}]}),this.bgForce=e.createBindGroup({layout:c,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.workVecsBuffer}},{binding:3,resource:{buffer:this.triCpBuffer}},{binding:4,resource:{buffer:this.wgOutBuffer}}]});const i=e.createPipelineLayout({bindGroupLayouts:[o]}),s=e.createPipelineLayout({bindGroupLayouts:[c]}),h=(l,y,v)=>e.createComputePipeline({label:`Panel:${y}`,layout:v,compute:{module:l,entryPoint:y}});this.pAssemble=h(n,"assembleMatrix",i),this.pFinalizeRows=h(n,"finalizeRows",i),this.pBicgInit=h(n,"bicgInit",i),this.pBicgInitScalars=h(n,"bicgInitScalars",i),this.pBicgUpdateP=h(n,"bicgUpdateP",i),this.pBicgMatvecV=h(n,"bicgMatvecV",i),this.pBicgReduceAlpha=h(n,"bicgReduceAlpha",i),this.pBicgUpdateS=h(n,"bicgUpdateS",i),this.pBicgMatvecT=h(n,"bicgMatvecT",i),this.pBicgReduceOmega=h(n,"bicgReduceOmega",i),this.pBicgStepXR=h(n,"bicgStepXR",i),this.pBicgReduceRho=h(n,"bicgReduceRho",i),this.pClearCp=h(t,"clearTriCp",s),this.pComputeForces=h(t,"computeForces",s)}reset(){this.prevPhiByMeshTri.fill(0),this.device.queue.writeBuffer(this.triCpBuffer,0,new Float32Array(this.maxMeshTris))}uploadCpuCp(e){const n=Math.min(this.maxMeshTris,e.length);this.device.queue.writeBuffer(this.triCpBuffer,0,e.subarray(0,n))}solve(e,n,t,r=Bn(!0),o=16){const c=async()=>{const s=e.triangleCount;this.prevPhiByMeshTri.length!==s&&(this.prevPhiByMeshTri=new Float32Array(s));const h=nt(n,t),l=Math.hypot(n.velCG.x,n.velCG.y,n.velCG.z),y=Math.hypot(n.omega.x,n.omega.y,n.omega.z),v=Math.max(l,y*o*.25);if(v<.04)return{forceWorld:g(0,0,0),torqueWorld:g(0,0,0),potentialForceWorld:g(0,0,0),separationForceWorld:g(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:new Float32Array(0)};const C=e.positions.length/3,d=new Array(C);for(let V=0;V<C;V++){const ie=g(e.positions[V*3],e.positions[V*3+1],e.positions[V*3+2]);d[V]=ye(h,De(n.quat,ie))}const m=r.waterLevelZ,p=new Int32Array(s);p.fill(-1);const f=[],x=[],u=[];let z=0;for(let V=0;V<s&&z<at;V++){const ie=e.indices[V*3],Y=e.indices[V*3+1],N=e.indices[V*3+2];let O=d[ie],ue=d[Y],te=d[N];if(r.freeSurfaceMirror){if((O.z+ue.z+te.z)/3>=m-1e-4)continue;O.z>m&&(O=g(O.x,O.y,m)),ue.z>m&&(ue=g(ue.x,ue.y,m)),te.z>m&&(te=g(te.x,te.y,m))}const xe=Ne(le(ue,O),le(te,O)),we=ze(xe);if(we<1e-8)continue;const j=.5*we,ae=g(xe.x/we,xe.y/we,xe.z/we),Me=g((O.x+ue.x+te.x)/3,(O.y+ue.y+te.y)/3,(O.z+ue.z+te.z)/3),Ce=le(Me,n.posCG),Se=ye(n.velCG,Ne(n.omega,Ce)),ke=Re(Se,ae),me=z*kt;this.panelUploadF32[me+0]=O.x,this.panelUploadF32[me+1]=O.y,this.panelUploadF32[me+2]=O.z,this.panelUploadF32[me+3]=j,this.panelUploadF32[me+4]=ue.x,this.panelUploadF32[me+5]=ue.y,this.panelUploadF32[me+6]=ue.z,this.panelUploadF32[me+7]=ke,this.panelUploadF32[me+8]=te.x,this.panelUploadF32[me+9]=te.y,this.panelUploadF32[me+10]=te.z,this.panelUploadF32[me+11]=V,this.panelUploadF32[me+12]=Me.x,this.panelUploadF32[me+13]=Me.y,this.panelUploadF32[me+14]=Me.z,this.panelUploadF32[me+15]=0,this.panelUploadF32[me+16]=ae.x,this.panelUploadF32[me+17]=ae.y,this.panelUploadF32[me+18]=ae.z,this.panelUploadF32[me+19]=0,this.panelUploadF32[me+20]=Se.x,this.panelUploadF32[me+21]=Se.y,this.panelUploadF32[me+22]=Se.z,this.panelUploadF32[me+23]=0,this.phiSeedScratch[z]=this.prevPhiByMeshTri[V],p[V]=z,f.push(V),x.push(ae),u.push(j),z++}if(z===0)return{forceWorld:g(0,0,0),torqueWorld:g(0,0,0),potentialForceWorld:g(0,0,0),separationForceWorld:g(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:new Float32Array(0)};for(let V=0;V<z;V++){const ie=f[V],Y=V*kt;let N=3;for(let O=0;O<8;O++)this.panelUploadI32[Y+24+O]=-1;for(let O=0;O<3;O++){const ue=e.smoothNeighbors[ie*3+O],te=ue>=0?p[ue]:-1;if(this.panelUploadI32[Y+24+O]=te,te>=0)for(let xe=0;xe<3&&N<8;xe++){const we=e.smoothNeighbors[ue*3+xe];if(we>=0&&we!==ie){const j=p[we];j>=0&&j!==V&&(this.panelUploadI32[Y+24+N]=j,N++)}}}}const w=De(n.quat,g(1,0,0)),M=De(n.quat,g(0,1,0)),b=l>.1?je(g(-n.velCG.x,-n.velCG.y,-n.velCG.z)):je(g(-w.x,-w.y,-w.z)),A=[];let D=0,E=0,J=0,k=0,T=0,de=0;for(const V of e.edges){if(!V.isSharp)continue;const ie=p[V.triL],Y=p[V.triR];if(ie<0||Y<0)continue;let N=d[V.vA],O=d[V.vB];if(r.freeSurfaceMirror){if(N.z>m&&O.z>m)continue;N.z>m&&(N=g(N.x,N.y,m)),O.z>m&&(O=g(O.x,O.y,m))}const ue=le(O,N),te=ze(ue);if(te<1e-4)continue;const xe=g(ue.x/te,ue.y/te,ue.z/te),we=x[ie],j=x[Y],ae=je(ye(we,j)),Me=g(.5*(N.x+O.x),.5*(N.y+O.y),.5*(N.z+O.z)),Ce=le(Me,n.posCG),Se=ye(n.velCG,Ne(n.omega,Ce)),ke=g(-Se.x,-Se.y,-Se.z),me=ze(ke),Be=me>.05?Pe(ke,1/me):b,Te=Math.abs(xe.z)>.55,_e=Re(we,j)<-.15,qe=Re(ae,Be)>.15;if(Te&&_e&&qe&&A.length<Wt){let Ue=ie,Oe=Y,Le=je(le(we,j));Re(Le,M)<0&&(Ue=Y,Oe=ie,Le=g(-Le.x,-Le.y,-Le.z));let Ie=N,Ee=O;const Fe=je(g(Be.x,Be.y,0)),L=Ne(le(Ee,Ie),Fe);Re(L,Le)<0&&(Ie=O,Ee=N);const $=A.length*Ut,he=.08*te+.035;this.kuttaUploadF32[$+0]=Ie.x,this.kuttaUploadF32[$+1]=Ie.y,this.kuttaUploadF32[$+2]=Ie.z,this.kuttaUploadF32[$+3]=he,this.kuttaUploadF32[$+4]=Ee.x,this.kuttaUploadF32[$+5]=Ee.y,this.kuttaUploadF32[$+6]=Ee.z,this.kuttaUploadF32[$+7]=0,this.kuttaUploadF32[$+8]=Fe.x,this.kuttaUploadF32[$+9]=Fe.y,this.kuttaUploadF32[$+10]=Fe.z,this.kuttaUploadF32[$+11]=0,this.kuttaUploadU32[$+12]=Ue,this.kuttaUploadU32[$+13]=Oe,this.kuttaUploadU32[$+14]=0,this.kuttaUploadU32[$+15]=0,A.push({pA:Ie,pB:Ee,panelL:Ue,panelR:Oe,wakeNormal:Le,wakeDir:Fe,gamma:0})}else if(r.enableSharpEdgeSeparation&&me>.05&&Re(ae,Be)>-.45){const Ue=je(Ne(xe,ae)),Oe=Re(Se,Ue),Le=1.35*Math.sqrt(u[ie]*u[Y])/te,Ie=te*Math.min(Le,.85),Ee=Math.max(0,Re(ae,Be)),Fe=r.sharpEdgeCd*(1-.82*Ee*Ee),L=Math.sin(.5*V.dihedralRad),re=-.5*st*Fe*L*Math.abs(Oe)*Oe*Ie,$=re*Ue.x,he=re*Ue.y,Q=re*Ue.z;D+=$,E+=he,J+=Q,k+=Ce.y*Q-Ce.z*he,T+=Ce.z*$-Ce.x*Q,de+=Ce.x*he-Ce.y*$}}const K=Math.max(8,o*r.wakeLengthFactor),be=.5*st*v*v,U=this.uniformData;U[0]=z,U[1]=A.length,U[2]=r.freeSurfaceMirror?1:0,U[3]=m,U[4]=n.posCG.x,U[5]=n.posCG.y,U[6]=n.posCG.z,U[7]=st,U[8]=h.x,U[9]=h.y,U[10]=h.z,U[11]=K,U[12]=w.x,U[13]=w.y,U[14]=w.z,U[15]=be,U[16]=M.x,U[17]=M.y,U[18]=M.z,U[19]=Math.min(this.maxMeshTris,s),this.device.queue.writeBuffer(this.uniformBuffer,0,U),this.device.queue.writeBuffer(this.panelsBuffer,0,this.panelUploadF32.subarray(0,z*kt)),A.length>0&&this.device.queue.writeBuffer(this.kuttaBuffer,0,this.kuttaUploadF32.subarray(0,A.length*Ut)),this.device.queue.writeBuffer(this.workVecsBuffer,0,this.phiSeedScratch.subarray(0,z));const ge=this.device.createCommandEncoder({label:"PanelHydro 3D BEM"}),B=ge.beginComputePass(),Z=Math.ceil(z/64),W=Math.ceil(z/8);B.setBindGroup(0,this.bg0),B.setPipeline(this.pAssemble),B.dispatchWorkgroups(W,W),B.setPipeline(this.pFinalizeRows),B.dispatchWorkgroups(Z),B.setPipeline(this.pBicgInit),B.dispatchWorkgroups(Z),B.setPipeline(this.pBicgInitScalars),B.dispatchWorkgroups(1);const oe=Math.min(18,Math.max(8,r.solverIterations));for(let V=0;V<oe;V++)B.setPipeline(this.pBicgUpdateP),B.dispatchWorkgroups(Z),B.setPipeline(this.pBicgMatvecV),B.dispatchWorkgroups(Z),B.setPipeline(this.pBicgReduceAlpha),B.dispatchWorkgroups(1),B.setPipeline(this.pBicgUpdateS),B.dispatchWorkgroups(Z),B.setPipeline(this.pBicgMatvecT),B.dispatchWorkgroups(Z),B.setPipeline(this.pBicgReduceOmega),B.dispatchWorkgroups(1),B.setPipeline(this.pBicgStepXR),B.dispatchWorkgroups(Z),B.setPipeline(this.pBicgReduceRho),B.dispatchWorkgroups(1);B.setBindGroup(0,this.bgForce),B.setPipeline(this.pClearCp),B.dispatchWorkgroups(Math.ceil(Math.min(this.maxMeshTris,s)/64)),B.setPipeline(this.pComputeForces),B.dispatchWorkgroups(Z),B.end();const _=Z*8*4,pe=z*4;ge.copyBufferToBuffer(this.wgOutBuffer,0,this.wgReadbackBuffer,0,_),ge.copyBufferToBuffer(this.workVecsBuffer,0,this.phiReadbackBuffer,0,pe),this.device.queue.submit([ge.finish()]),await Promise.all([this.wgReadbackBuffer.mapAsync(GPUMapMode.READ,0,_),this.phiReadbackBuffer.mapAsync(GPUMapMode.READ,0,pe)]);const se=new Float32Array(this.wgReadbackBuffer.getMappedRange(0,_)),ve=new Float32Array(this.phiReadbackBuffer.getMappedRange(0,pe));let F=0,R=0,ne=0,ee=0,q=0,H=0,ce=0,fe=0;for(let V=0;V<Z;V++){const ie=V*8;F+=se[ie+0],R+=se[ie+1],ne+=se[ie+2],ee+=se[ie+3],q+=se[ie+4],H+=se[ie+5],ce+=se[ie+6],fe+=se[ie+7]}let I=Number.isFinite(F)&&Number.isFinite(R)&&Number.isFinite(ne)&&Number.isFinite(q)&&Number.isFinite(H)&&Number.isFinite(ce);this.prevPhiByMeshTri.fill(0);for(let V=0;V<z;V++){const ie=ve[V];Number.isFinite(ie)&&Math.abs(ie)<1e4?this.prevPhiByMeshTri[f[V]]=ie:I=!1}I||(this.prevPhiByMeshTri.fill(0),F=0,R=0,ne=0,ee=0,q=0,H=0,ce=0,fe=0);for(const V of A){const ie=I?ve[V.panelL]-ve[V.panelR]:0;V.gamma=Number.isFinite(ie)?Math.max(-200,Math.min(200,ie)):0}if(this.wgReadbackBuffer.unmap(),this.phiReadbackBuffer.unmap(),l>.1){let V=0;for(const N of A){const O=ze(le(N.pB,N.pA)),ue=g(.5*(N.pA.x+N.pB.x),.5*(N.pA.y+N.pB.y),.5*(N.pA.z+N.pB.z));let te=0;for(const xe of A){const we=le(ue,xe.pA),j=le(ue,xe.pB),ae=Ne(xe.wakeDir,we),Me=Ne(xe.wakeDir,j),Ce=.08*O+.03,Se=Re(ae,ae)+Ce*Ce,ke=Re(Me,Me)+Ce*Ce,me=Pe(ae,xe.gamma*vn/Se),Be=Pe(Me,-xe.gamma*vn/ke);te+=Re(ye(me,Be),N.wakeNormal)}V+=.5*st*Math.abs(N.gamma*te)*O}const ie=F*b.x+R*b.y+ne*b.z,Y=V-ie;F+=b.x*Y,R+=b.y*Y,ne+=b.z*Y}const G=D*M.x+E*M.y+J*M.z,P=ee+G,X=Math.abs(P)>50?fe/P:Number.NaN;return{forceWorld:g(F+D,R+E,ne+J),torqueWorld:g(q+k,H+T,ce+de),potentialForceWorld:g(F,R,ne),separationForceWorld:g(D,E,J),clrLocalX:X,activePanelCount:z,kuttaEdges:A,triCp:new Float32Array(0)}},i=this.solveQueue.then(c,c);return this.solveQueue=i.catch(()=>{}),i}}function Dn(){return{substeps:10,aeroRelax:.62,rayleighDamp:.985,enableCollisions:!0}}function Un(a){const e=new Int32Array(a.vertCount*4);e.fill(-1);for(const n of a.sails){if(n.vertCount===0)continue;const t=n.cNu+1;for(let r=0;r<=n.cNv;r++)for(let o=0;o<=n.cNu;o++){const c=n.vertStart+r*t+o;e[c*4+0]=o>0?c-1:-1,e[c*4+1]=o<n.cNu?c+1:-1,e[c*4+2]=r>0?c-t:-1,e[c*4+3]=r<n.cNv?c+t:-1}}return e}function In(a){const e=[];for(const n of a.sparTracks){const t=n.vertIndices.length;for(let r=0;r<t;r++)e.push({vertIdx:n.vertIndices[r],startVert:n.startVert,endVert:n.endVert,tFrac:(r+1)/(t+1),looseMaxSag:n.looseMaxSag})}return e}function Ln(a,e,n,t){const r=a.sails.map(o=>o.evalCorners(e));for(let o=0;o<n.vertCount;o++){if(!n.isPinned[o])continue;const c=n.vertSailIdx[o],i=r[c],s=n.vertU[o],h=n.vertV[o],l=Ge(i.luffFoot,i.leechFoot,s),y=Ge(i.luffHead,i.leechHead,s),v=Ge(l,y,h);t[o*4+0]=v.x,t[o*4+1]=v.y,t[o*4+2]=v.z,t[o*4+3]=1}}function Vn(a,e,n,t,r=.016,o){var i;let c=0;for(let s=0;s<a.sails.length;s++){const h=a.sails[s];if(!h.evalRigging||((i=n.sails[s])==null?void 0:i.vertCount)===0)continue;const l=h.evalRigging(e);for(const y of l.cables){if(c<n.cables.length){const v=!!y.bilateral;let C=y.restLen,d=y.restLen;if(!v&&t&&c<t.length&&t[c]>1e-4){const m=t[c];if(C=m,d<m){const x=(y.corner==="leechHead"?1.8:Math.min(7.5,Math.max(4.8,m*.85)))*Math.max(.004,r);d=Math.max(d,m-x)}}n.cables[c].anchor={...y.anchor},n.cables[c].restLen=d,n.cables[c].bilateral=v,n.cables[c].compliance=y.compliance??6e-7,n.cables[c].visualBoomFrac=y.visualBoomFrac,o&&c<o.length&&(o[c]=C),t&&c<t.length&&(t[c]=d)}c++}}a.buildCapsules&&(n.capsules=a.buildCapsules(e))}function Gn(a,e,n,t,r,o,c){const i=e.vertCount,s=new Float32Array(i*3),h=new Float32Array(i),l=new Float32Array(i),y=Yt(n.quat);if(t&&t.length>=a.panels.length*4){const v=(C,d,m,p,f,x)=>{C<0||C>=i||(s[C*3+0]+=d*x,s[C*3+1]+=m*x,s[C*3+2]+=p*x,h[C]+=f*x,l[C]+=x)};for(let C=0;C<a.panels.length;C++){const d=a.panels[C],m=g(t[C*4+0],t[C*4+1],t[C*4+2]),p=t[C*4+3];if(!Number.isFinite(m.x)||!Number.isFinite(m.y)||!Number.isFinite(m.z))continue;const f=De(y,m),x=e.sails[d.sailIndex];let u=1;if(x&&x.loadRouteMode!=="none"){const z=d.vCenter>=0?e.vertU[d.vCenter]:.5*(e.vertU[d.v00]+e.vertU[d.v10]),w=d.vCenter>=0?e.vertV[d.vCenter]:.5*(e.vertV[d.v00]+e.vertV[d.v01]),M=.48*z;if(u=1-M,x.loadRouteMode==="clewAndPeak"){const b=w*w;v(x.vLeechFoot,f.x,f.y,f.z,p,M*(1-b)),v(x.vLeechHead,f.x,f.y,f.z,p,M*b)}else v(x.vClew,f.x,f.y,f.z,p,M)}d.vCenter>=0?(v(d.v00,f.x,f.y,f.z,p,.0625*u),v(d.v10,f.x,f.y,f.z,p,.0625*u),v(d.v11,f.x,f.y,f.z,p,.0625*u),v(d.v01,f.x,f.y,f.z,p,.0625*u),v(d.vMidFoot,f.x,f.y,f.z,p,.125*u),v(d.vMidLeech,f.x,f.y,f.z,p,.125*u),v(d.vMidHead,f.x,f.y,f.z,p,.125*u),v(d.vMidLuff,f.x,f.y,f.z,p,.125*u),v(d.vCenter,f.x,f.y,f.z,p,.25*u)):(v(d.v00,f.x,f.y,f.z,p,.25*u),v(d.v10,f.x,f.y,f.z,p,.25*u),v(d.v11,f.x,f.y,f.z,p,.25*u),v(d.v01,f.x,f.y,f.z,p,.25*u))}}for(let v=0;v<i;v++){const C=o,d=r[v*3+0]*(1-C)+s[v*3+0]*C,m=r[v*3+1]*(1-C)+s[v*3+1]*C,p=r[v*3+2]*(1-C)+s[v*3+2]*C;r[v*3+0]=d,r[v*3+1]=m,r[v*3+2]=p;const f=l[v]>1e-5?h[v]/l[v]:0,x=Math.max(.02,e.vertArea[v]),u=e.sails[e.vertSailIdx[v]],z=!!u&&(v===u.vLuffFoot&&(u.riggedCornerMask&1)!==0||v===u.vLeechFoot&&(u.riggedCornerMask&2)!==0||v===u.vLeechHead&&(u.riggedCornerMask&4)!==0||v===u.vLuffHead&&(u.riggedCornerMask&8)!==0||v===u.vClew&&(u.riggedCornerMask&16)!==0),w=u?u.charLength*u.charLength:x,M=x+.08*w,b=z?.28*rt*f*M+.18*M:1.65*rt*f*x+.85*x;c[v*4+0]=d,c[v*4+1]=m,c[v*4+2]=p,c[v*4+3]=b}}function va(a,e,n,t){for(let r=0;r<n;r++){const o=a[r*3],c=a[r*3+1],i=a[r*3+2],s=e[r*4+0],h=e[r*4+1],l=e[r*4+2],y=e[r*4+3];let v=0,C=0,d=0;const m=(f,x)=>{if(f<0||x<0)return;const u=a[f*3]-o,z=a[f*3+1]-c,w=a[f*3+2]-i,M=a[x*3]-o,b=a[x*3+1]-c,A=a[x*3+2]-i;v+=z*A-w*b,C+=w*M-u*A,d+=u*b-z*M};m(h,y),m(y,s),m(s,l),m(l,h);const p=Math.hypot(v,C,d);p>1e-8?(t[r*3+0]=v/p,t[r*3+1]=C/p,t[r*3+2]=d/p):(t[r*3+0]=0,t[r*3+1]=1,t[r*3+2]=0)}}class Xa{constructor(){S(this,"prevPos",new Float32Array(0));S(this,"vel",new Float32Array(0));S(this,"pinTargets",new Float32Array(0));S(this,"vertsExt",new Float32Array(0));S(this,"prevAeroLocal",new Float32Array(0));S(this,"gridNeighbors",new Int32Array(0));S(this,"flatTracks",[]);S(this,"prevCableLens",new Float32Array(0));S(this,"startCableLens",new Float32Array(0));S(this,"initPositions",new Float32Array(0));S(this,"cachedVertCount",0)}reset(){this.cachedVertCount=0,this.prevCableLens=new Float32Array(0),this.startCableLens=new Float32Array(0)}initFromMesh(e){const n=e.clothTopology;if(!n)return;const t=n.vertCount;this.cachedVertCount=t,this.prevPos=new Float32Array(e.positions),this.initPositions=new Float32Array(e.positions),this.vel=new Float32Array(t*3),this.pinTargets=new Float32Array(t*4),this.vertsExt=new Float32Array(t*4),this.prevAeroLocal=new Float32Array(t*3),this.gridNeighbors=Un(n),this.flatTracks=In(n),this.prevCableLens=new Float32Array(n.cables.length),this.startCableLens=new Float32Array(n.cables.length);for(let r=0;r<n.cables.length;r++)this.prevCableLens[r]=n.cables[r].restLen,this.startCableLens[r]=n.cables[r].restLen;!e.velocities||e.velocities.length!==t*3?e.velocities=new Float32Array(t*3):e.velocities.fill(0)}step(e,n,t,r,o,c,i=Dn()){const s=t.clothTopology;if(!s||s.vertCount===0)return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0};this.cachedVertCount!==s.vertCount&&this.initFromMesh(t);const h=s.vertCount,l=t.positions,y=t.normals,v=this.vel,C=this.prevPos,d=s.invMass,m=s.addedMass,p=s.isPinned,f=Math.min(.033,Math.max(.001,c)),x=Math.max(4,Math.min(16,Math.round(i.substeps))),u=f/x,z=1/u,w=z*z;Ln(e,n,s,this.pinTargets),Vn(e,n,s,this.prevCableLens,f,this.startCableLens),Gn(t,s,r,o,this.prevAeroLocal,i.aeroRelax,this.vertsExt);const M=Yt(r.quat),b=De(M,g(0,0,-Ze)),A=De(M,r.omega);for(let de=0;de<h;de++)p[de]&&(v[de*3+0]=(this.pinTargets[de*4+0]-l[de*3+0])/x,v[de*3+1]=(this.pinTargets[de*4+1]-l[de*3+1])/x,v[de*3+2]=(this.pinTargets[de*4+2]-l[de*3+2])/x);let D=0;for(let de=0;de<x;de++){for(let B=0;B<h;B++){const Z=B*3,W=l[Z],oe=l[Z+1],_=l[Z+2];if(C[Z]=W,C[Z+1]=oe,C[Z+2]=_,p[B]){l[Z]=W+v[Z],l[Z+1]=oe+v[Z+1],l[Z+2]=_+v[Z+2];continue}const pe=d[B];if(pe<=0)continue;const se=1/pe,ve=se+m[B],F=y[Z],R=y[Z+1],ne=y[Z+2],ee=A.x,q=A.y,H=A.z,ce=q*_-H*oe,fe=H*W-ee*_,I=ee*oe-q*W;let G=-(q*I-H*fe),P=-(H*ce-ee*I),X=-(ee*fe-q*ce);const V=Math.hypot(G,P,X);if(V>18){const Fe=18/V;G*=Fe,P*=Fe,X*=Fe}const ie=se*(b.x+G)+this.vertsExt[B*4+0],Y=se*(b.y+P)+this.vertsExt[B*4+1],N=se*(b.z+X)+this.vertsExt[B*4+2],O=this.vertsExt[B*4+3],ue=v[Z],te=v[Z+1],xe=v[Z+2],we=ue*F+te*R+xe*ne,j=ie*F+Y*R+N*ne,ae=ue-we*F,Me=te-we*R,Ce=xe-we*ne,Se=ie-j*F,ke=Y-j*R,me=N-j*ne,Be=(we+u/ve*j)/(1+u/ve*O),Te=1+u/se*(.08*O),_e=(ae+u/se*Se)/Te,qe=(Me+u/se*ke)/Te,Ue=(Ce+u/se*me)/Te;let Oe=Be*F+_e,Le=Be*R+qe,Ie=Be*ne+Ue;const Ee=Math.hypot(Oe,Le,Ie);if(Ee>32){const Fe=32/Ee;Oe*=Fe,Le*=Fe,Ie*=Fe}l[Z]=W+Oe*u,l[Z+1]=oe+Le*u,l[Z+2]=_+Ie*u}for(let B=0;B<8;B++){const Z=s.cstColorOffsets[B],W=s.cstColorOffsets[B+1];for(let oe=Z;oe<W;oe++){const _=s.cstTris[oe],pe=_.i0,se=_.i1,ve=_.i2,F=d[pe],R=d[se],ne=d[ve];if(F+R+ne<=0)continue;const ee=pe*3,q=se*3,H=ve*3;let ce=l[ee],fe=l[ee+1],I=l[ee+2],G=l[q],P=l[q+1],X=l[q+2],V=l[H],ie=l[H+1],Y=l[H+2];const N=_.invDm00,O=_.invDm10,ue=-(N+O),te=_.invDm01,xe=_.invDm11,we=-(te+xe),j=w/Math.max(1e-5,_.restArea);let ae=G-ce,Me=P-fe,Ce=X-I,Se=V-ce,ke=ie-fe,me=Y-I,Be=N*ae+O*Se,Te=N*Me+O*ke,_e=N*Ce+O*me,qe=Math.hypot(Be,Te,_e);if(qe>1){const Ee=_.stretchCompliance*j,Fe=F*ue*ue+R*N*N+ne*O*O+Ee,L=-(qe-1)/Fe,re=1/qe,$=Be*re,he=Te*re,Q=_e*re,Ae=F*ue*L,We=R*N*L,Ve=ne*O*L;ce+=Ae*$,fe+=Ae*he,I+=Ae*Q,G+=We*$,P+=We*he,X+=We*Q,V+=Ve*$,ie+=Ve*he,Y+=Ve*Q}ae=G-ce,Me=P-fe,Ce=X-I,Se=V-ce,ke=ie-fe,me=Y-I;let Ue=te*ae+xe*Se,Oe=te*Me+xe*ke,Le=te*Ce+xe*me,Ie=Math.hypot(Ue,Oe,Le);if(Ie>1){const Ee=_.stretchCompliance*j,Fe=F*we*we+R*te*te+ne*xe*xe+Ee,L=-(Ie-1)/Fe,re=1/Ie,$=Ue*re,he=Oe*re,Q=Le*re,Ae=F*we*L,We=R*te*L,Ve=ne*xe*L;ce+=Ae*$,fe+=Ae*he,I+=Ae*Q,G+=We*$,P+=We*he,X+=We*Q,V+=Ve*$,ie+=Ve*he,Y+=Ve*Q}if(ae=G-ce,Me=P-fe,Ce=X-I,Se=V-ce,ke=ie-fe,me=Y-I,Be=N*ae+O*Se,Te=N*Me+O*ke,_e=N*Ce+O*me,Ue=te*ae+xe*Se,Oe=te*Me+xe*ke,Le=te*Ce+xe*me,qe=Math.hypot(Be,Te,_e),Ie=Math.hypot(Ue,Oe,Le),qe>.65&&Ie>.65){const Ee=Be*Ue+Te*Oe+_e*Le,Fe=ue*Ue+we*Be,L=ue*Oe+we*Te,re=ue*Le+we*_e,$=N*Ue+te*Be,he=N*Oe+te*Te,Q=N*Le+te*_e,Ae=O*Ue+xe*Be,We=O*Oe+xe*Te,Ve=O*Le+xe*_e,Ke=_.shearCompliance*j,Ye=F*(Fe*Fe+L*L+re*re)+R*($*$+he*he+Q*Q)+ne*(Ae*Ae+We*We+Ve*Ve)+Ke;if(Ye>1e-10){const He=-Ee/Ye;ce+=F*He*Fe,fe+=F*He*L,I+=F*He*re,G+=R*He*$,P+=R*He*he,X+=R*He*Q,V+=ne*He*Ae,ie+=ne*He*We,Y+=ne*He*Ve}}l[ee]=ce,l[ee+1]=fe,l[ee+2]=I,l[q]=G,l[q+1]=P,l[q+2]=X,l[H]=V,l[H+1]=ie,l[H+2]=Y}}for(let B=0;B<6;B++){const Z=s.distColorOffsets[B],W=s.distColorOffsets[B+1];for(let oe=Z;oe<W;oe++){const _=s.distConstraints[oe],pe=d[_.i0],se=d[_.i1],ve=pe+se;if(ve<=0)continue;const F=_.i0*3,R=_.i1*3,ne=l[R]-l[F],ee=l[R+1]-l[F+1],q=l[R+2]-l[F+2],H=Math.hypot(ne,ee,q);if(H<1e-6)continue;const ce=H-_.restLen;if(_.unilateral>.5&&ce<=0)continue;const I=-ce/(ve+_.compliance*w)/H;l[F]-=pe*I*ne,l[F+1]-=pe*I*ee,l[F+2]-=pe*I*q,l[R]+=se*I*ne,l[R+1]+=se*I*ee,l[R+2]+=se*I*q}}for(const B of this.flatTracks){const Z=d[B.vertIdx],W=d[B.startVert],oe=d[B.endVert],_=B.tFrac,pe=1-_,se=Z+pe*pe*W+_*_*oe;if(se<=1e-12)continue;const ve=B.vertIdx*3,F=B.startVert*3,R=B.endVert*3,ne=l[F]+(l[R]-l[F])*_,ee=l[F+1]+(l[R+1]-l[F+1])*_,q=l[F+2]+(l[R+2]-l[F+2])*_;let H=0,ce=0,fe=0;if(B.looseMaxSag<=1e-5)H=ne-l[ve],ce=ee-l[ve+1],fe=q-l[ve+2];else{const I=l[ve]-ne,G=l[ve+1]-ee,P=l[ve+2]-q,X=Math.hypot(I,G,P);if(X>B.looseMaxSag){const V=B.looseMaxSag/X-1;H=I*V,ce=G*V,fe=P*V}}if(H!==0||ce!==0||fe!==0){const I=1/se,G=Z*I;if(l[ve]+=H*G,l[ve+1]+=ce*G,l[ve+2]+=fe*G,oe>0){const P=_*oe*I;l[R]-=H*P,l[R+1]-=ce*P,l[R+2]-=fe*P}if(W>0){const P=pe*W*I;l[F]-=H*P,l[F+1]-=ce*P,l[F+2]-=fe*P}}}let K=0;const be=(de+1)/x;for(let B=0;B<2;B++)for(let Z=0;Z<s.cables.length;Z++){const W=s.cables[Z],oe=d[W.vertIdx];if(oe<=0)continue;const _=W.vertIdx*3,pe=l[_]-W.anchor.x,se=l[_+1]-W.anchor.y,ve=l[_+2]-W.anchor.z,F=Math.hypot(pe,se,ve);if(F<1e-6)continue;const R=Z<this.startCableLens.length?this.startCableLens[Z]:W.restLen,ne=W.bilateral||R<=1e-4?W.restLen:R+(W.restLen-R)*be,ee=F-ne;if(!W.bilateral&&ee<=0)continue;const q=-ee/(oe+W.compliance*w),H=oe*q/F;l[_]+=H*pe,l[_+1]+=H*se,l[_+2]+=H*ve,W.bilateral||(K+=Math.abs(q)*w)}D+=K/x;const U=i.enableCollisions?s.capsules:[],ge=i.rayleighDamp;for(let B=0;B<h;B++){if(p[B])continue;const Z=B*3;let W=l[Z],oe=l[Z+1],_=l[Z+2];for(let pe=0;pe<U.length;pe++){const se=U[pe],ve=se.p1.x-se.p0.x,F=se.p1.y-se.p0.y,R=se.p1.z-se.p0.z,ne=ve*ve+F*F+R*R;if(ne<1e-8)continue;const ee=W-se.p0.x,q=oe-se.p0.y,H=_-se.p0.z,ce=Math.max(0,Math.min(1,(ee*ve+q*F+H*R)/ne)),fe=se.p0.x+ve*ce,I=se.p0.y+F*ce,G=se.p0.z+R*ce,P=W-fe,X=oe-I,V=_-G,ie=P*P+X*X+V*V,Y=se.radius*se.radius;if(ie<Y){const N=Math.sqrt(ie);if(N>1e-6){const O=se.radius/N;W=fe+P*O,oe=I+X*O,_=G+V*O}else W=fe+se.radius}}l[Z]=W,l[Z+1]=oe,l[Z+2]=_,v[Z]=(W-C[Z])*z*ge,v[Z+1]=(oe-C[Z+1])*z*ge,v[Z+2]=(_-C[Z+2])*z*ge}}let E=0,J=0,k=!0;const T=t.velocities;for(let de=0;de<h;de++){const K=de*3;if(p[de]){const be=this.pinTargets[de*4+0],U=this.pinTargets[de*4+1],ge=this.pinTargets[de*4+2];T[K]=(be-C[K])*z,T[K+1]=(U-C[K+1])*z,T[K+2]=(ge-C[K+2])*z,l[K]=be,l[K+1]=U,l[K+2]=ge}else{(!Number.isFinite(l[K])||!Number.isFinite(l[K+1])||!Number.isFinite(l[K+2]))&&(k=!1,l[K]=this.initPositions[K],l[K+1]=this.initPositions[K+1],l[K+2]=this.initPositions[K+2],v[K]=0,v[K+1]=0,v[K+2]=0),T[K]=v[K],T[K+1]=v[K+1],T[K+2]=v[K+2];const be=Math.hypot(v[K],v[K+1],v[K+2]);be>E&&(E=be),J+=Math.hypot(l[K]-this.initPositions[K],l[K+1]-this.initPositions[K+1],l[K+2]-this.initPositions[K+2])}}return va(l,this.gridNeighbors,h,y),{totalSheetTensionN:D,maxClothSpeed:E,meanDisplacementM:h>0?J/h:0,allFinite:k}}}const xa=`// GPU Substepped XPBD Sail Cloth Solver (Unilateral CST Membrane + Boltrope/Battens + Rigging Cables + Capsules)
// Strictly uses 7 storage buffers (<= WebGPU universal 8-buffer per-stage limit).

struct ClothUniforms {
  // x = vertCount, y = substeps, z = dtSub, w = rayleighDamp
  simParams: vec4<f32>,
  // xyz = gravity in hull-local space, w = enableCollisions (0/1)
  gravLocal: vec4<f32>,
  // xyz = hull omega in hull-local space, w = invDtSubSq
  omegaLocal: vec4<f32>,
  // Section base offsets (in vec4 units inside packedData):
  // x = cstOffset, y = distOffset, z = cableOffset, w = trackOffset
  secOffsets0: vec4<u32>,
  // x = capsuleOffset, y = nbOffset, z = cableCount, w = trackCount
  secOffsets1: vec4<u32>,
  // x = capsuleCount, y = 0, z = 0, w = 0
  secCounts: vec4<u32>,
  // 8-color CST triangle offsets [0..8] packed into 3 vec4<u32>
  cstOff0: vec4<u32>,   // c0, c1, c2, c3
  cstOff1: vec4<u32>,   // c4, c5, c6, c7
  cstOff2: vec4<u32>,   // c8, 0, 0, 0
  // 6-color distance constraint offsets [0..6] packed into 2 vec4<u32>
  distOff0: vec4<u32>,  // d0, d1, d2, d3
  distOff1: vec4<u32>,  // d4, d5, d6, 0
};

@group(0) @binding(0) var<uniform> u: ClothUniforms;
@group(0) @binding(1) var<storage, read_write> vertsPos: array<vec4<f32>>;    // xyz = pos, w = invMass
@group(0) @binding(2) var<storage, read_write> vertsPrev: array<vec4<f32>>;   // xyz = prevPos, w = area
@group(0) @binding(3) var<storage, read_write> vertsVel: array<vec4<f32>>;    // xyz = vel, w = addedMass
@group(0) @binding(4) var<storage, read> vertsExt: array<vec4<f32>>;          // xyz = aeroForceLocal, w = normalDamp
@group(0) @binding(5) var<storage, read> pinTargets: array<vec4<f32>>;        // xyz = pinTarget, w = isPinned
@group(0) @binding(6) var<storage, read> packedData: array<vec4<f32>>;        // CST + Dist + Cables + Tracks + Capsules + GridNbs
@group(0) @binding(7) var<storage, read_write> vertsNormal: array<vec4<f32>>; // xyz = smooth normal, w = aux (slot 0 = sheetTension)

// ============================================================================
// Pass 0: Compute per-substep linear slew step for pinned vertices
// ============================================================================
@compute @workgroup_size(64)
fn initPinnedSteps(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }

  let pt = pinTargets[i];
  if (i == 0u) {
    vertsNormal[0] = vec4<f32>(vertsNormal[0].xyz, 0.0);
  }
  if (i == 1u) {
    vertsNormal[1] = vec4<f32>(vertsNormal[1].xyz, 0.0);
  }
  if (pt.w > 0.5) {
    let subF = max(1.0, u.simParams.y);
    let stepDelta = (pt.xyz - vertsPos[i].xyz) / subF;
    vertsVel[i] = vec4<f32>(stepDelta, vertsVel[i].w);
  }
}

// ============================================================================
// Pass 1: XPBD Prediction with Anisotropic Robin Air Added-Mass & Implicit Aero Damping
// ============================================================================
@compute @workgroup_size(64)
fn predictPass(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }

  let p4 = vertsPos[i];
  let px = p4.xyz;
  let w = p4.w;
  vertsPrev[i] = vec4<f32>(px, vertsPrev[i].w);

  if (pinTargets[i].w > 0.5) {
    vertsPos[i] = vec4<f32>(px + vertsVel[i].xyz, w);
    return;
  }
  if (w <= 0.0) { return; }

  let dtSub = u.simParams.z;
  let mCloth = 1.0 / w;
  let v4 = vertsVel[i];
  let mNorm = mCloth + v4.w;
  let n = vertsNormal[i].xyz;

  // Centrifugal inertial acceleration in rotating hull frame (clamped for extreme knockdown safety)
  let om = u.omegaLocal.xyz;
  var aInert = -cross(om, cross(om, px));
  let aMag = length(aInert);
  if (aMag > 18.0) {
    aInert = aInert * (18.0 / aMag);
  }

  let ext = vertsExt[i];
  let fTot = mCloth * (u.gravLocal.xyz + aInert) + ext.xyz;
  let dN = ext.w;

  let vel = v4.xyz;
  let vn = dot(vel, n);
  let fnVal = dot(fTot, n);
  let vt = vel - vn * n;
  let ft = fTot - fnVal * n;

  // Implicit Robin normal & tangential velocity updates
  let dtOverMN = dtSub / mNorm;
  let vnNew = (vn + dtOverMN * fnVal) / (1.0 + dtOverMN * dN);
  let dtOverMC = dtSub / mCloth;
  let vtNew = (vt + dtOverMC * ft) / (1.0 + dtOverMC * (0.08 * dN));

  var vNew = vnNew * n + vtNew;
  let spd = length(vNew);
  if (spd > 32.0) {
    vNew = vNew * (32.0 / spd);
  }

  vertsPos[i] = vec4<f32>(px + vNew * dtSub, w);
}

// ============================================================================
// Pass 2: Graph-Colored Continuum CST Membrane Constraints (8 colors, race-free!)
// ============================================================================
fn solveCstTriRange(startIdx: u32, endIdx: u32, localId: u32) {
  let k = startIdx + localId;
  if (k >= endIdx) { return; }

  let base = u.secOffsets0.x + k * 3u;
  let w0 = packedData[base + 0u];
  let w1 = packedData[base + 1u];
  let w2 = packedData[base + 2u];

  let i0 = u32(w0.x + 0.5);
  let i1 = u32(w0.y + 0.5);
  let i2 = u32(w0.z + 0.5);
  let restArea = max(1e-5, w0.w);

  let p0 = vertsPos[i0];
  let p1 = vertsPos[i1];
  let p2 = vertsPos[i2];
  let m0 = p0.w;
  let m1 = p1.w;
  let m2 = p2.w;
  if (m0 + m1 + m2 <= 0.0) { return; }

  var x0 = p0.xyz;
  var x1 = p1.xyz;
  var x2 = p2.xyz;

  let a1 = w1.x;
  let b1 = w1.y;
  let a2 = w1.z;
  let b2 = w1.w;
  let a0 = -(a1 + a2);
  let b0 = -(b1 + b2);

  let stretchComp = w2.x;
  let shearComp = w2.y;
  let invAreaDt2 = u.omegaLocal.w / restArea;

  // 2a. Tension-only Warp stretch: C_u = ||f1|| - 1 > 0
  var d1 = x1 - x0;
  var d2 = x2 - x0;
  var f1 = a1 * d1 + a2 * d2;
  var l1 = length(f1);
  if (l1 > 1.0) {
    let alphaTilde = stretchComp * invAreaDt2;
    let denom = m0 * a0 * a0 + m1 * a1 * a1 + m2 * a2 * a2 + alphaTilde;
    let dLam = -(l1 - 1.0) / denom;
    let uDir = f1 / l1;
    x0 = x0 + (m0 * a0 * dLam) * uDir;
    x1 = x1 + (m1 * a1 * dLam) * uDir;
    x2 = x2 + (m2 * a2 * dLam) * uDir;
  }

  // 2b. Tension-only Weft stretch: C_v = ||f2|| - 1 > 0
  d1 = x1 - x0;
  d2 = x2 - x0;
  var f2 = b1 * d1 + b2 * d2;
  var l2 = length(f2);
  if (l2 > 1.0) {
    let alphaTilde = stretchComp * invAreaDt2;
    let denom = m0 * b0 * b0 + m1 * b1 * b1 + m2 * b2 * b2 + alphaTilde;
    let dLam = -(l2 - 1.0) / denom;
    let vDir = f2 / l2;
    x0 = x0 + (m0 * b0 * dLam) * vDir;
    x1 = x1 + (m1 * b1 * dLam) * vDir;
    x2 = x2 + (m2 * b2 * dLam) * vDir;
  }

  // 2c. Woven bias shear: C_s = f1 . f2 (only when triangle isn't collapsed)
  d1 = x1 - x0;
  d2 = x2 - x0;
  f1 = a1 * d1 + a2 * d2;
  f2 = b1 * d1 + b2 * d2;
  l1 = length(f1);
  l2 = length(f2);
  if (l1 > 0.65 && l2 > 0.65) {
    let cs = dot(f1, f2);
    let g0 = a0 * f2 + b0 * f1;
    let g1 = a1 * f2 + b1 * f1;
    let g2 = a2 * f2 + b2 * f1;
    let alphaShear = shearComp * invAreaDt2;
    let denom = m0 * dot(g0, g0) + m1 * dot(g1, g1) + m2 * dot(g2, g2) + alphaShear;
    if (denom > 1e-10) {
      let dLam = -cs / denom;
      x0 = x0 + (m0 * dLam) * g0;
      x1 = x1 + (m1 * dLam) * g1;
      x2 = x2 + (m2 * dLam) * g2;
    }
  }

  vertsPos[i0] = vec4<f32>(x0, m0);
  vertsPos[i1] = vec4<f32>(x1, m1);
  vertsPos[i2] = vec4<f32>(x2, m2);
}

@compute @workgroup_size(64) fn solveCst0(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff0.x, u.cstOff0.y, gid.x); }
@compute @workgroup_size(64) fn solveCst1(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff0.y, u.cstOff0.z, gid.x); }
@compute @workgroup_size(64) fn solveCst2(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff0.z, u.cstOff0.w, gid.x); }
@compute @workgroup_size(64) fn solveCst3(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff0.w, u.cstOff1.x, gid.x); }
@compute @workgroup_size(64) fn solveCst4(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff1.x, u.cstOff1.y, gid.x); }
@compute @workgroup_size(64) fn solveCst5(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff1.y, u.cstOff1.z, gid.x); }
@compute @workgroup_size(64) fn solveCst6(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff1.z, u.cstOff1.w, gid.x); }
@compute @workgroup_size(64) fn solveCst7(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff1.w, u.cstOff2.x, gid.x); }

// ============================================================================
// Pass 3: Graph-Colored Boltrope, Batten & 2-Hop Bending Constraints (4 colors)
// ============================================================================
fn solveDistRange(startIdx: u32, endIdx: u32, localId: u32) {
  let k = startIdx + localId;
  if (k >= endIdx) { return; }

  let base = u.secOffsets0.y + k * 2u;
  let w0 = packedData[base + 0u];
  let w1 = packedData[base + 1u];

  let i0 = u32(w0.x + 0.5);
  let i1 = u32(w0.y + 0.5);
  let restLen = w0.z;
  let comp = w0.w;
  let unilateral = w1.x;

  let p0 = vertsPos[i0];
  let p1 = vertsPos[i1];
  let m0 = p0.w;
  let m1 = p1.w;
  let wSum = m0 + m1;
  if (wSum <= 0.0) { return; }

  let d = p1.xyz - p0.xyz;
  let len = length(d);
  if (len < 1e-6) { return; }

  let cVal = len - restLen;
  if (unilateral > 0.5 && cVal <= 0.0) { return; }

  let dLam = -cVal / (wSum + comp * u.omegaLocal.w);
  let corr = d * (dLam / len);
  vertsPos[i0] = vec4<f32>(p0.xyz - m0 * corr, m0);
  vertsPos[i1] = vec4<f32>(p1.xyz + m1 * corr, m1);
}

@compute @workgroup_size(64) fn solveDist0(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff0.x, u.distOff0.y, gid.x); }
@compute @workgroup_size(64) fn solveDist1(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff0.y, u.distOff0.z, gid.x); }
@compute @workgroup_size(64) fn solveDist2(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff0.z, u.distOff0.w, gid.x); }
@compute @workgroup_size(64) fn solveDist3(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff0.w, u.distOff1.x, gid.x); }
@compute @workgroup_size(64) fn solveDist4(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff1.x, u.distOff1.y, gid.x); }
@compute @workgroup_size(64) fn solveDist5(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff1.y, u.distOff1.z, gid.x); }

// ============================================================================
// Pass 4: Two-Way Spar Tracks & Running-Rigging Cables (tiny sequential pass, 1 thread!)
// ============================================================================
@compute @workgroup_size(1)
fn solveRiggingAndTracks() {
  // 4a. Two-way momentum-conserving spar tracks (Newton's 3rd Law -> transfers foot/head loads to boom & gaff!)
  let trackCount = u.secOffsets1.w;
  let trackBase = u.secOffsets0.w;
  for (var t: u32 = 0u; t < trackCount; t = t + 1u) {
    let w0 = packedData[trackBase + t * 2u + 0u];
    let w1 = packedData[trackBase + t * 2u + 1u];
    let vIdx = u32(w0.x + 0.5);
    let sIdx = u32(w0.y + 0.5);
    let eIdx = u32(w0.z + 0.5);
    let tFrac = w0.w;
    let maxSag = w1.x;

    let pv = vertsPos[vIdx];
    let pS = vertsPos[sIdx];
    let pE = vertsPos[eIdx];
    let wV = pv.w;
    let wS = pS.w;
    let wE = pE.w;
    let omT = 1.0 - tFrac;
    let wEff = wV + omT * omT * wS + tFrac * tFrac * wE;
    if (wEff <= 1e-12) { continue; }

    let trackPt = mix(pS.xyz, pE.xyz, tFrac);
    var dp = vec3<f32>(0.0);
    var isTrackHit = false;
    if (maxSag <= 1e-5) {
      dp = trackPt - pv.xyz;
      isTrackHit = true;
    } else {
      let diff = pv.xyz - trackPt;
      let dist = length(diff);
      if (dist > maxSag) {
        dp = diff * (maxSag / dist - 1.0);
        isTrackHit = true;
      }
    }
    if (isTrackHit) {
      let invW = 1.0 / wEff;
      vertsPos[vIdx] = vec4<f32>(pv.xyz + dp * (wV * invW), wV);
      if (wE > 0.0) {
        vertsPos[eIdx] = vec4<f32>(pE.xyz - dp * (tFrac * wE * invW), wE);
      }
      if (wS > 0.0) {
        vertsPos[sIdx] = vec4<f32>(pS.xyz - dp * (omT * wS * invW), wS);
      }
    }
  }

  // 4b. Running-rigging cables (2 micro-passes per substep, with linear substep interpolation of sheet haul-in!)
  let cableCount = u.secOffsets1.z;
  let cableBase = u.secOffsets0.z;
  let invDtSubSq = u.omegaLocal.w;
  let subF = max(1.0, u.simParams.y);
  let vertCount = u32(u.simParams.x + 0.5);
  var subIdx: f32 = 0.0;
  if (vertCount > 1u) {
    subIdx = vertsNormal[1].w;
  }
  let subFrac = clamp((subIdx + 1.0) / subF, 0.0, 1.0);
  var tensionAcc: f32 = 0.0;

  for (var passIdx: u32 = 0u; passIdx < 2u; passIdx = passIdx + 1u) {
    for (var c: u32 = 0u; c < cableCount; c = c + 1u) {
      let w0 = packedData[cableBase + c * 2u + 0u];
      let w1 = packedData[cableBase + c * 2u + 1u];
      let anchor = w0.xyz;
      let restLen = w0.w;
      let vIdx = u32(w1.x + 0.5);
      let bilateral = w1.y > 0.5;
      let comp = w1.z;
      let startLen = w1.w;

      let pv = vertsPos[vIdx];
      let m = pv.w;
      if (m <= 0.0) { continue; }
      let d = pv.xyz - anchor;
      let len = length(d);
      if (len < 1e-6) { continue; }
      let curRestLen = select(mix(startLen, restLen, subFrac), restLen, bilateral || startLen <= 1e-4);
      let cVal = len - curRestLen;
      if (!bilateral && cVal <= 0.0) { continue; }

      let dLam = -cVal / (m + comp * invDtSubSq);
      let corr = d * ((m * dLam) / len);
      vertsPos[vIdx] = vec4<f32>(pv.xyz + corr, m);
      if (!bilateral) {
        tensionAcc = tensionAcc + abs(dLam) * invDtSubSq;
      }
    }
  }

  // Accumulate mean frame cable tension across substeps into vertsNormal[0].w & advance substep counter
  if (vertCount > 0u) {
    vertsNormal[0] = vec4<f32>(vertsNormal[0].xyz, vertsNormal[0].w + tensionAcc / subF);
  }
  if (vertCount > 1u) {
    vertsNormal[1] = vec4<f32>(vertsNormal[1].xyz, subIdx + 1.0);
  }
}

// ============================================================================
// Pass 5: Mast / Yard / Bowsprit Capsule Collisions + XPBD Velocity Update
// ============================================================================
@compute @workgroup_size(64)
fn collideAndUpdateVel(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }
  if (pinTargets[i].w > 0.5) { return; }

  let p4 = vertsPos[i];
  var px = p4.xyz;

  if (u.gravLocal.w > 0.5) {
    let capCount = u.secCounts.x;
    let capBase = u.secOffsets1.x;
    for (var c: u32 = 0u; c < capCount; c = c + 1u) {
      let c0 = packedData[capBase + c * 2u + 0u];
      let c1 = packedData[capBase + c * 2u + 1u];
      let a = c0.xyz;
      let b = c1.xyz;
      let rad = c0.w;
      let ab = b - a;
      let abLenSq = dot(ab, ab);
      if (abLenSq < 1e-8) { continue; }
      let t = clamp(dot(px - a, ab) / abLenSq, 0.0, 1.0);
      let q = a + ab * t;
      let r = px - q;
      let dSq = dot(r, r);
      if (dSq < rad * rad) {
        let d = sqrt(dSq);
        if (d > 1e-6) {
          px = q + r * (rad / d);
        } else {
          px = q + vec3<f32>(rad, 0.0, 0.0);
        }
      }
    }
  }

  vertsPos[i] = vec4<f32>(px, p4.w);
  let invDt = 1.0 / max(1e-6, u.simParams.z);
  let vNew = (px - vertsPrev[i].xyz) * (invDt * u.simParams.w);
  vertsVel[i] = vec4<f32>(vNew, vertsVel[i].w);
}

// ============================================================================
// Pass 6: Finalize Pinned Targets & Compute Smooth Area-Weighted Normals (Zero Atomics!)
// ============================================================================
@compute @workgroup_size(64)
fn finalizePinsPass(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }

  let pt = pinTargets[i];
  if (pt.w > 0.5) {
    let invDt = 1.0 / max(1e-6, u.simParams.z);
    let vPin = (pt.xyz - vertsPrev[i].xyz) * invDt;
    vertsPos[i] = vec4<f32>(pt.xyz, vertsPos[i].w);
    vertsVel[i] = vec4<f32>(vPin, vertsVel[i].w);
  }
}

@compute @workgroup_size(64)
fn computeNormalsPass(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }

  let p = vertsPos[i].xyz;
  let nb = packedData[u.secOffsets1.y + i];
  let iL = i32(round(nb.x));
  let iR = i32(round(nb.y));
  let iD = i32(round(nb.z));
  let iU = i32(round(nb.w));

  var nAcc = vec3<f32>(0.0);
  if (iR >= 0 && iU >= 0) {
    nAcc = nAcc + cross(vertsPos[u32(iR)].xyz - p, vertsPos[u32(iU)].xyz - p);
  }
  if (iU >= 0 && iL >= 0) {
    nAcc = nAcc + cross(vertsPos[u32(iU)].xyz - p, vertsPos[u32(iL)].xyz - p);
  }
  if (iL >= 0 && iD >= 0) {
    nAcc = nAcc + cross(vertsPos[u32(iL)].xyz - p, vertsPos[u32(iD)].xyz - p);
  }
  if (iD >= 0 && iR >= 0) {
    nAcc = nAcc + cross(vertsPos[u32(iD)].xyz - p, vertsPos[u32(iR)].xyz - p);
  }

  let l = length(nAcc);
  var nOut = vec3<f32>(0.0, 1.0, 0.0);
  if (l > 1e-8) {
    nOut = nAcc / l;
  }
  let keepW = vertsNormal[i].w;
  vertsNormal[i] = vec4<f32>(nOut, keepW);
}
`,et=1280,It=16384,xn=44;class Ya{constructor(e){S(this,"device");S(this,"uniformBuffer");S(this,"uniformF32",new Float32Array(xn));S(this,"uniformU32",new Uint32Array(this.uniformF32.buffer));S(this,"vertsPosBuffer");S(this,"vertsPrevBuffer");S(this,"vertsVelBuffer");S(this,"vertsExtBuffer");S(this,"pinTargetsBuffer");S(this,"packedDataBuffer");S(this,"vertsNormalBuffer");S(this,"posReadbackBuffer");S(this,"velReadbackBuffer");S(this,"normReadbackBuffer");S(this,"bg0");S(this,"pInitPins");S(this,"pPredict");S(this,"pCst");S(this,"pDist");S(this,"pRigging");S(this,"pCollideVel");S(this,"pFinalizePins");S(this,"pComputeNormals");S(this,"vertCount",0);S(this,"cstOffset",0);S(this,"distOffset",0);S(this,"cableOffset",0);S(this,"trackOffset",0);S(this,"capsuleOffset",0);S(this,"nbOffset",0);S(this,"cstColorOffsets",new Uint32Array(9));S(this,"distColorOffsets",new Uint32Array(7));S(this,"cableCount",0);S(this,"trackCount",0);S(this,"capsuleCount",0);S(this,"pinTargetsScratch",new Float32Array(et*4));S(this,"vertsExtScratch",new Float32Array(et*4));S(this,"prevAeroLocal",new Float32Array(et*3));S(this,"initPositions",new Float32Array(0));S(this,"dynamicCableScratch",new Float32Array(512));S(this,"dynamicCapScratch",new Float32Array(256));S(this,"prevCableLens",new Float32Array(0));S(this,"startCableLens",new Float32Array(0));S(this,"flatTracks",[]);S(this,"stepQueue",Promise.resolve());S(this,"destroyed",!1);this.device=e;const n=e.createShaderModule({label:"SailCloth XPBD Shaders",code:xa});n.getCompilationInfo().then(i=>{for(const s of i.messages)s.type==="error"&&console.error(`[WGSL sailCloth.wgsl:${s.lineNum}:${s.linePos}] ${s.message}`)});const t=(i,s,h)=>e.createBuffer({label:i,size:s,usage:h});this.uniformBuffer=t("Cloth Uniforms",xn*4,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),this.vertsPosBuffer=t("Cloth Pos",et*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.vertsPrevBuffer=t("Cloth Prev",et*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.vertsVelBuffer=t("Cloth Vel",et*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.vertsExtBuffer=t("Cloth ExtAero",et*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.pinTargetsBuffer=t("Cloth PinTargets",et*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.packedDataBuffer=t("Cloth PackedConstraints",It*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.vertsNormalBuffer=t("Cloth Normals",et*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.posReadbackBuffer=t("Cloth Pos Readback",et*16,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.velReadbackBuffer=t("Cloth Vel Readback",et*16,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.normReadbackBuffer=t("Cloth Norm Readback",et*16,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const r=e.createBindGroupLayout({label:"SailCloth Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});this.bg0=e.createBindGroup({layout:r,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertsPosBuffer}},{binding:2,resource:{buffer:this.vertsPrevBuffer}},{binding:3,resource:{buffer:this.vertsVelBuffer}},{binding:4,resource:{buffer:this.vertsExtBuffer}},{binding:5,resource:{buffer:this.pinTargetsBuffer}},{binding:6,resource:{buffer:this.packedDataBuffer}},{binding:7,resource:{buffer:this.vertsNormalBuffer}}]});const o=e.createPipelineLayout({bindGroupLayouts:[r]}),c=i=>e.createComputePipeline({label:`Cloth:${i}`,layout:o,compute:{module:n,entryPoint:i}});this.pInitPins=c("initPinnedSteps"),this.pPredict=c("predictPass"),this.pCst=[0,1,2,3,4,5,6,7].map(i=>c(`solveCst${i}`)),this.pDist=[0,1,2,3,4,5].map(i=>c(`solveDist${i}`)),this.pRigging=c("solveRiggingAndTracks"),this.pCollideVel=c("collideAndUpdateVel"),this.pFinalizePins=c("finalizePinsPass"),this.pComputeNormals=c("computeNormalsPass")}reset(){this.prevAeroLocal.fill(0),this.prevCableLens=new Float32Array(0),this.startCableLens=new Float32Array(0)}uploadMeshTopology(e){const n=e.clothTopology;if(!n||n.vertCount===0){this.vertCount=0;return}const t=Math.min(et,n.vertCount);this.vertCount=t,this.initPositions=new Float32Array(e.positions),this.prevAeroLocal.fill(0),this.pinTargetsScratch.fill(0);const r=new Float32Array(t*4),o=new Float32Array(t*4),c=new Float32Array(t*4),i=new Float32Array(t*4),s=new Float32Array(t*4);for(let f=0;f<t;f++){const x=e.positions[f*3],u=e.positions[f*3+1],z=e.positions[f*3+2];r[f*4+0]=x,r[f*4+1]=u,r[f*4+2]=z,r[f*4+3]=n.invMass[f],o[f*4+0]=x,o[f*4+1]=u,o[f*4+2]=z,o[f*4+3]=n.vertArea[f],c[f*4+0]=0,c[f*4+1]=0,c[f*4+2]=0,c[f*4+3]=n.addedMass[f],i[f*4+0]=e.normals[f*3],i[f*4+1]=e.normals[f*3+1],i[f*4+2]=e.normals[f*3+2],i[f*4+3]=0,s[f*4+0]=x,s[f*4+1]=u,s[f*4+2]=z,s[f*4+3]=n.isPinned[f]}this.flatTracks=In(n);const h=Un(n),l=n.cstTris.length*3,y=n.distConstraints.length*2,v=Math.min(64,Math.max(1,n.cables.length)),C=Math.min(32,Math.max(1,n.capsules.length+4)),d=this.flatTracks.length*2;this.cstOffset=0,this.distOffset=this.cstOffset+l,this.cableOffset=this.distOffset+y,this.trackOffset=this.cableOffset+v*2,this.capsuleOffset=this.trackOffset+d,this.nbOffset=this.capsuleOffset+C*2;const m=this.nbOffset+t;m>It&&console.warn(`[SailClothGPU] Packed constraint buffer exceeded (${m} > ${It}).`);const p=new Float32Array(Math.min(It,m)*4);for(let f=0;f<n.cstTris.length;f++){const x=n.cstTris[f],u=(this.cstOffset+f*3)*4;p[u+0]=x.i0,p[u+1]=x.i1,p[u+2]=x.i2,p[u+3]=x.restArea,p[u+4]=x.invDm00,p[u+5]=x.invDm01,p[u+6]=x.invDm10,p[u+7]=x.invDm11,p[u+8]=x.stretchCompliance,p[u+9]=x.shearCompliance,p[u+10]=0,p[u+11]=0}for(let f=0;f<9;f++)this.cstColorOffsets[f]=n.cstColorOffsets[f]??0;for(let f=0;f<n.distConstraints.length;f++){const x=n.distConstraints[f],u=(this.distOffset+f*2)*4;p[u+0]=x.i0,p[u+1]=x.i1,p[u+2]=x.restLen,p[u+3]=x.compliance,p[u+4]=x.unilateral,p[u+5]=0,p[u+6]=0,p[u+7]=0}for(let f=0;f<7;f++)this.distColorOffsets[f]=n.distColorOffsets[f]??0;this.cableCount=Math.min(v,n.cables.length),this.prevCableLens=new Float32Array(n.cables.length),this.startCableLens=new Float32Array(n.cables.length);for(let f=0;f<n.cables.length;f++)this.prevCableLens[f]=n.cables[f].restLen,this.startCableLens[f]=n.cables[f].restLen;for(let f=0;f<this.cableCount;f++){const x=n.cables[f],u=(this.cableOffset+f*2)*4;p[u+0]=x.anchor.x,p[u+1]=x.anchor.y,p[u+2]=x.anchor.z,p[u+3]=x.restLen,p[u+4]=x.vertIdx,p[u+5]=x.bilateral?1:0,p[u+6]=x.compliance,p[u+7]=x.restLen}this.trackCount=this.flatTracks.length;for(let f=0;f<this.trackCount;f++){const x=this.flatTracks[f],u=(this.trackOffset+f*2)*4;p[u+0]=x.vertIdx,p[u+1]=x.startVert,p[u+2]=x.endVert,p[u+3]=x.tFrac,p[u+4]=x.looseMaxSag,p[u+5]=0,p[u+6]=0,p[u+7]=0}this.capsuleCount=Math.min(C,n.capsules.length);for(let f=0;f<this.capsuleCount;f++){const x=n.capsules[f],u=(this.capsuleOffset+f*2)*4;p[u+0]=x.p0.x,p[u+1]=x.p0.y,p[u+2]=x.p0.z,p[u+3]=x.radius,p[u+4]=x.p1.x,p[u+5]=x.p1.y,p[u+6]=x.p1.z,p[u+7]=0}for(let f=0;f<t;f++){const x=(this.nbOffset+f)*4;p[x+0]=h[f*4+0],p[x+1]=h[f*4+1],p[x+2]=h[f*4+2],p[x+3]=h[f*4+3]}this.device.queue.writeBuffer(this.vertsPosBuffer,0,r),this.device.queue.writeBuffer(this.vertsPrevBuffer,0,o),this.device.queue.writeBuffer(this.vertsVelBuffer,0,c),this.device.queue.writeBuffer(this.vertsNormalBuffer,0,i),this.device.queue.writeBuffer(this.pinTargetsBuffer,0,s),this.device.queue.writeBuffer(this.packedDataBuffer,0,p)}syncStateFromMesh(e){const n=e.clothTopology;if(!n||n.vertCount===0){this.vertCount=0;return}if(this.vertCount!==n.vertCount){this.uploadMeshTopology(e);return}const t=this.vertCount,r=new Float32Array(t*4),o=new Float32Array(t*4),c=new Float32Array(t*4),i=e.velocities;for(let s=0;s<t;s++)r[s*4+0]=e.positions[s*3+0],r[s*4+1]=e.positions[s*3+1],r[s*4+2]=e.positions[s*3+2],r[s*4+3]=n.invMass[s],o[s*4+0]=i?i[s*3+0]:0,o[s*4+1]=i?i[s*3+1]:0,o[s*4+2]=i?i[s*3+2]:0,o[s*4+3]=n.addedMass[s],c[s*4+0]=e.normals[s*3+0],c[s*4+1]=e.normals[s*3+1],c[s*4+2]=e.normals[s*3+2],c[s*4+3]=0;this.device.queue.writeBuffer(this.vertsPosBuffer,0,r),this.device.queue.writeBuffer(this.vertsVelBuffer,0,o),this.device.queue.writeBuffer(this.vertsNormalBuffer,0,c)}step(e,n,t,r,o,c,i=Dn()){const s=async()=>{const l=t.clothTopology;if(this.destroyed||!l||l.vertCount===0)return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0};this.vertCount!==l.vertCount&&this.uploadMeshTopology(t);const y=this.vertCount;(!t.velocities||t.velocities.length!==y*3)&&(t.velocities=new Float32Array(y*3));const v=Math.min(.033,Math.max(.001,c)),C=Math.max(4,Math.min(16,Math.round(i.substeps))),d=v/C,m=1/(d*d);if(this.pinTargetsScratch.fill(0,0,y*4),Ln(e,n,l,this.pinTargetsScratch),Vn(e,n,l,this.prevCableLens,v,this.startCableLens),Gn(t,l,r,o,this.prevAeroLocal,i.aeroRelax,this.vertsExtScratch),this.device.queue.writeBuffer(this.pinTargetsBuffer,0,this.pinTargetsScratch.subarray(0,y*4)),this.device.queue.writeBuffer(this.vertsExtBuffer,0,this.vertsExtScratch.subarray(0,y*4)),this.cableCount>0){for(let U=0;U<this.cableCount;U++){const ge=l.cables[U],B=U*8;this.dynamicCableScratch[B+0]=ge.anchor.x,this.dynamicCableScratch[B+1]=ge.anchor.y,this.dynamicCableScratch[B+2]=ge.anchor.z,this.dynamicCableScratch[B+3]=ge.restLen,this.dynamicCableScratch[B+4]=ge.vertIdx,this.dynamicCableScratch[B+5]=ge.bilateral?1:0,this.dynamicCableScratch[B+6]=ge.compliance,this.dynamicCableScratch[B+7]=U<this.startCableLens.length?this.startCableLens[U]:ge.restLen}this.device.queue.writeBuffer(this.packedDataBuffer,this.cableOffset*16,this.dynamicCableScratch.subarray(0,this.cableCount*8))}const p=Math.min(32,l.capsules.length);if(this.capsuleCount=p,p>0){for(let U=0;U<p;U++){const ge=l.capsules[U],B=U*8;this.dynamicCapScratch[B+0]=ge.p0.x,this.dynamicCapScratch[B+1]=ge.p0.y,this.dynamicCapScratch[B+2]=ge.p0.z,this.dynamicCapScratch[B+3]=ge.radius,this.dynamicCapScratch[B+4]=ge.p1.x,this.dynamicCapScratch[B+5]=ge.p1.y,this.dynamicCapScratch[B+6]=ge.p1.z,this.dynamicCapScratch[B+7]=0}this.device.queue.writeBuffer(this.packedDataBuffer,this.capsuleOffset*16,this.dynamicCapScratch.subarray(0,p*8))}const f=Yt(r.quat),x=De(f,g(0,0,-Ze)),u=De(f,r.omega),z=this.uniformF32,w=this.uniformU32;z[0]=y,z[1]=C,z[2]=d,z[3]=i.rayleighDamp,z[4]=x.x,z[5]=x.y,z[6]=x.z,z[7]=i.enableCollisions?1:0,z[8]=u.x,z[9]=u.y,z[10]=u.z,z[11]=m,w[12]=this.cstOffset,w[13]=this.distOffset,w[14]=this.cableOffset,w[15]=this.trackOffset,w[16]=this.capsuleOffset,w[17]=this.nbOffset,w[18]=this.cableCount,w[19]=this.trackCount,w[20]=this.capsuleCount,w[21]=0,w[22]=0,w[23]=0,w[24]=this.cstColorOffsets[0],w[25]=this.cstColorOffsets[1],w[26]=this.cstColorOffsets[2],w[27]=this.cstColorOffsets[3],w[28]=this.cstColorOffsets[4],w[29]=this.cstColorOffsets[5],w[30]=this.cstColorOffsets[6],w[31]=this.cstColorOffsets[7],w[32]=this.cstColorOffsets[8],w[33]=0,w[34]=0,w[35]=0,w[36]=this.distColorOffsets[0],w[37]=this.distColorOffsets[1],w[38]=this.distColorOffsets[2],w[39]=this.distColorOffsets[3],w[40]=this.distColorOffsets[4],w[41]=this.distColorOffsets[5],w[42]=this.distColorOffsets[6],w[43]=0,this.device.queue.writeBuffer(this.uniformBuffer,0,z);const M=this.device.createCommandEncoder({label:"SailCloth XPBD Step"}),b=M.beginComputePass();b.setBindGroup(0,this.bg0);const A=Math.ceil(y/64);b.setPipeline(this.pInitPins),b.dispatchWorkgroups(A);for(let U=0;U<C;U++){b.setPipeline(this.pPredict),b.dispatchWorkgroups(A);for(let ge=0;ge<8;ge++){const B=this.cstColorOffsets[ge+1]-this.cstColorOffsets[ge];B>0&&(b.setPipeline(this.pCst[ge]),b.dispatchWorkgroups(Math.ceil(B/64)))}for(let ge=0;ge<6;ge++){const B=this.distColorOffsets[ge+1]-this.distColorOffsets[ge];B>0&&(b.setPipeline(this.pDist[ge]),b.dispatchWorkgroups(Math.ceil(B/64)))}(this.cableCount>0||this.trackCount>0)&&(b.setPipeline(this.pRigging),b.dispatchWorkgroups(1)),b.setPipeline(this.pCollideVel),b.dispatchWorkgroups(A)}b.setPipeline(this.pFinalizePins),b.dispatchWorkgroups(A),b.setPipeline(this.pComputeNormals),b.dispatchWorkgroups(A),b.end();const D=y*16;M.copyBufferToBuffer(this.vertsPosBuffer,0,this.posReadbackBuffer,0,D),M.copyBufferToBuffer(this.vertsVelBuffer,0,this.velReadbackBuffer,0,D),M.copyBufferToBuffer(this.vertsNormalBuffer,0,this.normReadbackBuffer,0,D),this.device.queue.submit([M.finish()]);try{await Promise.all([this.posReadbackBuffer.mapAsync(GPUMapMode.READ,0,D),this.velReadbackBuffer.mapAsync(GPUMapMode.READ,0,D),this.normReadbackBuffer.mapAsync(GPUMapMode.READ,0,D)])}catch{return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0}}if(this.destroyed){try{this.posReadbackBuffer.unmap()}catch{}try{this.velReadbackBuffer.unmap()}catch{}try{this.normReadbackBuffer.unmap()}catch{}return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0}}const E=new Float32Array(this.posReadbackBuffer.getMappedRange(0,D)),J=new Float32Array(this.velReadbackBuffer.getMappedRange(0,D)),k=new Float32Array(this.normReadbackBuffer.getMappedRange(0,D)),T=Number.isFinite(k[3])?k[3]:0;let de=0,K=0,be=!0;for(let U=0;U<y;U++){const ge=E[U*4+0],B=E[U*4+1],Z=E[U*4+2],W=J[U*4+0],oe=J[U*4+1],_=J[U*4+2],pe=k[U*4+0],se=k[U*4+1],ve=k[U*4+2];if(Number.isFinite(ge)&&Number.isFinite(B)&&Number.isFinite(Z)?(t.positions[U*3+0]=ge,t.positions[U*3+1]=B,t.positions[U*3+2]=Z):(be=!1,t.positions[U*3+0]=this.initPositions[U*3+0],t.positions[U*3+1]=this.initPositions[U*3+1],t.positions[U*3+2]=this.initPositions[U*3+2]),t.velocities[U*3+0]=Number.isFinite(W)?W:0,t.velocities[U*3+1]=Number.isFinite(oe)?oe:0,t.velocities[U*3+2]=Number.isFinite(_)?_:0,t.normals[U*3+0]=Number.isFinite(pe)?pe:0,t.normals[U*3+1]=Number.isFinite(se)?se:1,t.normals[U*3+2]=Number.isFinite(ve)?ve:0,!l.isPinned[U]){const F=Math.hypot(t.velocities[U*3],t.velocities[U*3+1],t.velocities[U*3+2]);F>de&&(de=F),K+=Math.hypot(t.positions[U*3+0]-this.initPositions[U*3+0],t.positions[U*3+1]-this.initPositions[U*3+1],t.positions[U*3+2]-this.initPositions[U*3+2])}}return this.posReadbackBuffer.unmap(),this.velReadbackBuffer.unmap(),this.normReadbackBuffer.unmap(),be||this.syncStateFromMesh(t),{totalSheetTensionN:T,maxClothSpeed:de,meanDisplacementM:y>0?K/y:0,allFinite:be}},h=this.stepQueue.then(s,s);return this.stepQueue=h.catch(()=>{}),h}destroy(){this.destroyed=!0}}const yn=ca(0),bn=Tn(!1);function Et(a,e,n,t=0){const r=e.totalMassKg*Ze,o=aa(n,t,0),c=Math.max(4,a.bounds.max.z-a.bounds.min.z+4);let i=-c,s=c;for(let v=0;v<34;v++){const C=.5*(i+s),d=en(g(0,0,C),o,e);fn(a,d,e,yn,0,bn).buoyancyForceZ>r?i=C:s=C}const h=.5*(i+s),l=en(g(0,0,h),o,e),y=fn(a,l,e,yn,0,bn);return{zEq:h,hydro:y}}function Za(a,e,n=160,t=5){var p;const r=e.totalMassKg*Ze,o=[];for(let f=0;f<=n;f+=t){const x=f*Math.PI/180,{zEq:u,hydro:z}=Et(a,e,x,0),w=-z.torqueWorld.x/r;o.push({heelDeg:f,gzMeters:w,eqZOffset:u,submergedVolume:z.submergedVolume})}const c=1.5*Math.PI/180,i=Et(a,e,c,0),s=Et(a,e,-c,0),h=-i.hydro.torqueWorld.x/r,l=-s.hydro.torqueWorld.x/r,y=(h-l)/(2*c);let v=-1/0,C=0,d=n,m=!1;for(let f=0;f<o.length;f++){const x=o[f];if(x.gzMeters>v&&(v=x.gzMeters,C=x.heelDeg),!m&&f>0&&x.gzMeters<=0&&o[f-1].gzMeters>0){const u=o[f-1],z=u.gzMeters/(u.gzMeters-x.gzMeters);d=u.heelDeg+z*(x.heelDeg-u.heelDeg),m=!0}}return{equilibriumZ:((p=o[0])==null?void 0:p.eqZOffset)??0,gmMeters:y,maxGZ:v,angleOfMaxGZDeg:C,vanishingAngleDeg:d,curve:o}}class $a{constructor(e){S(this,"yaw",-.65);S(this,"pitch",.28);S(this,"distance",45);S(this,"targetOffset",g(0,0,1.5));S(this,"followTarget",g(0,0,0));S(this,"isDragging",!1);S(this,"isPanning",!1);S(this,"lastX",0);S(this,"lastY",0);S(this,"onPointerDown",e=>{this.isDragging=!0,this.isPanning=e.button===2||e.shiftKey,this.lastX=e.clientX,this.lastY=e.clientY,this.canvas.setPointerCapture(e.pointerId)});S(this,"onPointerMove",e=>{if(!this.isDragging)return;const n=e.clientX-this.lastX,t=e.clientY-this.lastY;if(this.lastX=e.clientX,this.lastY=e.clientY,this.isPanning){const r=this.distance*.0014,o=Math.sin(this.yaw),c=Math.cos(this.yaw);this.targetOffset.x+=o*n*r,this.targetOffset.y-=c*n*r,this.targetOffset.z+=t*r}else this.yaw-=n*.0065,this.pitch=Math.max(-1.25,Math.min(1.45,this.pitch+t*.0065))});S(this,"onPointerUp",()=>{this.isDragging=!1});S(this,"onWheel",e=>{e.preventDefault();const n=Math.exp(e.deltaY*.0011);this.distance=Math.max(4,Math.min(220,this.distance*n))});this.canvas=e,e.addEventListener("pointerdown",this.onPointerDown),window.addEventListener("pointermove",this.onPointerMove),window.addEventListener("pointerup",this.onPointerUp),e.addEventListener("wheel",this.onWheel,{passive:!1}),e.addEventListener("contextmenu",n=>n.preventDefault())}setFrameForVessel(e){this.distance=Math.max(14,e*1.45),this.yaw=-.68,this.pitch=.26,this.targetOffset=g(0,0,e*.05)}getEye(){const e=Math.cos(this.pitch),n=Math.sin(this.pitch),t=Math.cos(this.yaw),r=Math.sin(this.yaw),o=this.followTarget.x+this.targetOffset.x,c=this.followTarget.y+this.targetOffset.y,i=this.followTarget.z+this.targetOffset.z;return g(o+this.distance*e*t,c+this.distance*e*r,i+this.distance*n)}getViewProj(e){const n=this.getEye(),t=g(this.followTarget.x+this.targetOffset.x,this.followTarget.y+this.targetOffset.y,this.followTarget.z+this.targetOffset.z),r=En(n,t,g(0,0,1)),o=qn(48*Math.PI/180,e,.2,800);return{viewProj:Hn(o,r),eye:n}}}const ya=`// Minimal raw WebGPU render shaders (Z-up right-handed coordinates):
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
// 2a. 3D Payload (Deck Cannons & Cargo Crates) Shader
// ============================================================================
struct PayloadVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) color: vec3<f32>,
};

struct PayloadVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) color: vec3<f32>,
};

@vertex
fn vsPayload(in: PayloadVertIn) -> PayloadVertOut {
  var out: PayloadVertOut;
  let wp = scene.hullModel * vec4<f32>(in.pos, 1.0);
  out.clipPos = scene.viewProj * wp;
  out.worldPos = wp.xyz;
  out.worldNormal = normalize((scene.hullModel * vec4<f32>(in.normal, 0.0)).xyz);
  out.color = in.color;
  return out;
}

@fragment
fn fsPayload(in: PayloadVertOut) -> @location(0) vec4<f32> {
  let n = normalize(in.worldNormal);
  let sun = normalize(scene.sunDir.xyz);
  let viewDir = normalize(scene.cameraPos.xyz - in.worldPos);
  let ndl = max(dot(n, sun), 0.0);
  let hemi = 0.5 + 0.5 * n.z;
  let lit = 0.28 + 0.24 * hemi + 0.65 * ndl;
  let specDir = normalize(sun + viewDir);
  let isDarkMetal = step(in.color.r + in.color.g + in.color.b, 0.95);
  let shininess = mix(18.0, 48.0, isDarkMetal);
  let specAmp = mix(0.10, 0.36, isDarkMetal);
  let spec = pow(max(dot(n, specDir), 0.0), shininess) * specAmp;
  return vec4<f32>(in.color * lit + vec3<f32>(spec), 1.0);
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
    // Authentic stitched broadseam sailcloth panels + reinforced perimeter boltrope hem
    let uPanel = fract(in.quadUv.x * 4.0);
    let vPanel = fract(in.quadUv.y * 6.0);
    let seamX = min(uPanel, 1.0 - uPanel);
    let seamY = min(vPanel, 1.0 - vPanel);
    let seam = 1.0 - smoothstep(0.0, 0.032, min(seamX, seamY));
    let hemDist = min(min(in.quadUv.x, 1.0 - in.quadUv.x), min(in.quadUv.y, 1.0 - in.quadUv.y));
    let hem = 1.0 - smoothstep(0.0, 0.028, hemDist);
    baseCol = mix(baseCol, vec3<f32>(0.77, 0.72, 0.63), seam * 0.24);
    baseCol = mix(baseCol, vec3<f32>(0.68, 0.61, 0.50), hem * 0.38);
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

@fragment
fn fsXrayLines(in: LineVertOut) -> @location(0) vec4<f32> {
  return vec4<f32>(in.color, 0.78);
}
`,wn=84,Sn=24e3,Cn=8e3;class Qa{constructor(e){S(this,"device");S(this,"context");S(this,"format");S(this,"msaaTexture");S(this,"depthTexture");S(this,"width",1);S(this,"height",1);S(this,"sceneUniformBuffer");S(this,"sceneData",new Float32Array(wn));S(this,"waveScratch",new Float32Array(32));S(this,"bindGroupLayout");S(this,"sceneBindGroup");S(this,"hullPipeline");S(this,"rigPipeline");S(this,"payloadPipeline");S(this,"sailPipeline");S(this,"waterPipeline");S(this,"linePipeline");S(this,"xrayLinePipeline");S(this,"hullVertexBuffer");S(this,"hullVertexCount",0);S(this,"rigVertexBuffer");S(this,"rigIndexBuffer");S(this,"rigIndexCount",0);S(this,"payloadVertexBuffer");S(this,"payloadIndexBuffer");S(this,"payloadIndexCount",0);S(this,"sailVertexBuffer");S(this,"sailVertexCount",0);S(this,"sailUploadScratch",new Float32Array(0));S(this,"currentSailMesh");S(this,"waterVertexBuffer");S(this,"waterIndexBuffer");S(this,"waterIndexCount",0);S(this,"lineVertexBuffer");S(this,"lineData",new Float32Array(Sn*6));S(this,"lineVertCount",0);S(this,"xrayLineVertexBuffer");S(this,"xrayLineData",new Float32Array(Cn*6));S(this,"xrayLineVertCount",0);S(this,"currentHullMesh");this.canvas=e}async init(){if(!navigator.gpu)throw new Error("WebGPU is not supported in this browser. Please use Chrome or Edge with WebGPU enabled.");const e=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!e)throw new Error("Failed to acquire a WebGPU GPUAdapter.");this.device=await e.requestDevice(),this.device.addEventListener("uncapturederror",i=>{console.error("[WebGPU Uncaptured Error]",i.error.message)});const n=this.canvas.getContext("webgpu");if(!n)throw new Error("Failed to create WebGPU canvas context.");this.context=n,this.format=navigator.gpu.getPreferredCanvasFormat(),this.context.configure({device:this.device,format:this.format,alphaMode:"premultiplied"}),this.sceneUniformBuffer=this.device.createBuffer({label:"Scene Uniforms",size:wn*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.bindGroupLayout=this.device.createBindGroupLayout({label:"Scene BindGroupLayout",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]});const t=this.device.createShaderModule({label:"WindSim Render Shaders",code:ya}),r=await t.getCompilationInfo();for(const i of r.messages)i.type==="error"&&console.error(`[WGSL Render Error] L${i.lineNum}:${i.linePos} ${i.message}`);const o=this.device.createPipelineLayout({bindGroupLayouts:[this.bindGroupLayout]}),c=4;this.hullPipeline=this.device.createRenderPipeline({label:"Hull Pipeline",layout:o,vertex:{module:t,entryPoint:"vsHull",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsHull",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:c}}),this.rigPipeline=this.device.createRenderPipeline({label:"Rig Pipeline",layout:o,vertex:{module:t,entryPoint:"vsRig",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsRig",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:c}}),this.payloadPipeline=this.device.createRenderPipeline({label:"Payload (Cannons & Cargo) Pipeline",layout:o,vertex:{module:t,entryPoint:"vsPayload",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsPayload",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:c}}),this.sailPipeline=this.device.createRenderPipeline({label:"Sail Cloth Pipeline",layout:o,vertex:{module:t,entryPoint:"vsSail",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsSail",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:c}}),this.waterPipeline=this.device.createRenderPipeline({label:"Ocean Pipeline",layout:o,vertex:{module:t,entryPoint:"vsWater",buffers:[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}]},fragment:{module:t,entryPoint:"fsWater",targets:[{format:this.format,blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less"},multisample:{count:c}}),this.linePipeline=this.device.createRenderPipeline({label:"Debug Lines Pipeline",layout:o,vertex:{module:t,entryPoint:"vsLines",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsLines",targets:[{format:this.format}]},primitive:{topology:"line-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less-equal"},multisample:{count:c}}),this.lineVertexBuffer=this.device.createBuffer({label:"Debug Lines VB",size:this.lineData.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.xrayLinePipeline=this.device.createRenderPipeline({label:"X-Ray Overlay Lines Pipeline",layout:o,vertex:{module:t,entryPoint:"vsLines",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsXrayLines",targets:[{format:this.format,blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"line-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"always"},multisample:{count:c}}),this.xrayLineVertexBuffer=this.device.createBuffer({label:"X-Ray Lines VB",size:this.xrayLineData.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.buildWaterGrid(160,340),this.resizeIfNeeded()}buildWaterGrid(e,n){const t=[],r=[],o=n*.5;for(let h=0;h<=e;h++)for(let l=0;l<=e;l++){const y=l/e*2-1,v=h/e*2-1,C=Math.sign(y)*Math.pow(Math.abs(y),1.55)*o,d=Math.sign(v)*Math.pow(Math.abs(v),1.55)*o;t.push(C,d)}const c=e+1;for(let h=0;h<e;h++)for(let l=0;l<e;l++){const y=h*c+l,v=y+1,C=y+c+1,d=y+c;r.push(y,v,C,y,C,d)}const i=new Float32Array(t),s=new Uint32Array(r);this.waterIndexCount=s.length,this.waterVertexBuffer=this.device.createBuffer({label:"Water Grid VB",size:i.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.waterVertexBuffer,0,i),this.waterIndexBuffer=this.device.createBuffer({label:"Water Grid IB",size:s.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.waterIndexBuffer,0,s)}updateHullVertices(e){if(!this.hullVertexBuffer)return;const n=e.triangleCount,t=new Float32Array(n*3*9),r=[[1,0,0],[0,1,0],[0,0,1]];for(let o=0;o<n;o++)for(let c=0;c<3;c++){const i=e.indices[o*3+c],s=(o*3+c)*9;t[s+0]=e.positions[i*3+0],t[s+1]=e.positions[i*3+1],t[s+2]=e.positions[i*3+2],t[s+3]=e.normals[i*3+0],t[s+4]=e.normals[i*3+1],t[s+5]=e.normals[i*3+2],t[s+6]=r[c][0],t[s+7]=r[c][1],t[s+8]=r[c][2]}this.device.queue.writeBuffer(this.hullVertexBuffer,0,t)}updateRigMesh(e){var t,r;const n=e.positions.length/3;if(this.rigIndexCount=e.indices.length,n>0&&this.rigIndexCount>0){const o=new Float32Array(n*6);for(let c=0;c<n;c++)o[c*6+0]=e.positions[c*3+0],o[c*6+1]=e.positions[c*3+1],o[c*6+2]=e.positions[c*3+2],o[c*6+3]=e.normals[c*3+0],o[c*6+4]=e.normals[c*3+1],o[c*6+5]=e.normals[c*3+2];(!this.rigVertexBuffer||this.rigVertexBuffer.size!==o.byteLength)&&((t=this.rigVertexBuffer)==null||t.destroy(),this.rigVertexBuffer=this.device.createBuffer({label:"Rig VB",size:o.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.rigVertexBuffer,0,o),(!this.rigIndexBuffer||this.rigIndexBuffer.size!==e.indices.byteLength)&&((r=this.rigIndexBuffer)==null||r.destroy(),this.rigIndexBuffer=this.device.createBuffer({label:"Rig IB",size:e.indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.rigIndexBuffer,0,e.indices)}else this.rigIndexCount=0}updatePayloadMesh(e){var r,o;if(!e||e.positions.length===0||e.indices.length===0){this.payloadIndexCount=0;return}const n=e.positions.length/3;this.payloadIndexCount=e.indices.length;const t=new Float32Array(n*9);for(let c=0;c<n;c++){const i=c*9,s=c*3;t[i+0]=e.positions[s+0],t[i+1]=e.positions[s+1],t[i+2]=e.positions[s+2],t[i+3]=e.normals[s+0],t[i+4]=e.normals[s+1],t[i+5]=e.normals[s+2],t[i+6]=e.colors[s+0],t[i+7]=e.colors[s+1],t[i+8]=e.colors[s+2]}(!this.payloadVertexBuffer||this.payloadVertexBuffer.size!==t.byteLength)&&((r=this.payloadVertexBuffer)==null||r.destroy(),this.payloadVertexBuffer=this.device.createBuffer({label:"Payload VB",size:t.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.payloadVertexBuffer,0,t),(!this.payloadIndexBuffer||this.payloadIndexBuffer.size!==e.indices.byteLength)&&((o=this.payloadIndexBuffer)==null||o.destroy(),this.payloadIndexBuffer=this.device.createBuffer({label:"Payload IB",size:e.indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.payloadIndexBuffer,0,e.indices)}updateSailClothVertices(e){var y;this.currentSailMesh=e;const n=e.indices.length/3;if(this.sailVertexCount=n*3,n<=0)return;const t=this.sailVertexCount*9;this.sailUploadScratch.length<t&&(this.sailUploadScratch=new Float32Array(t));const r=this.sailUploadScratch,o=e.positions,c=e.normals,i=e.indices,s=e.triToPanel,h=e.uvs;for(let v=0;v<n;v++){const C=s[v];for(let d=0;d<3;d++){const m=i[v*3+d],p=(v*3+d)*9;r[p+0]=o[m*3+0],r[p+1]=o[m*3+1],r[p+2]=o[m*3+2],r[p+3]=c[m*3+0],r[p+4]=c[m*3+1],r[p+5]=c[m*3+2],r[p+6]=C,r[p+7]=h[m*2+0],r[p+8]=h[m*2+1]}}const l=t*4;(!this.sailVertexBuffer||this.sailVertexBuffer.size!==l)&&((y=this.sailVertexBuffer)==null||y.destroy(),this.sailVertexBuffer=this.device.createBuffer({label:"Sail Cloth VB",size:l,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.sailVertexBuffer,0,r.subarray(0,t))}updateRigAndSailMeshes(e,n){this.updateRigMesh(e),this.updateSailClothVertices(n)}setVesselMeshes(e,n,t,r,o,c,i){var h;this.currentHullMesh=e,(h=this.hullVertexBuffer)==null||h.destroy();const s=e.triangleCount;this.hullVertexCount=s*3,this.hullVertexBuffer=this.device.createBuffer({label:"Hull Expanded VB",size:this.hullVertexCount*9*4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.updateHullVertices(e),this.updateRigAndSailMeshes(n,t),this.sceneBindGroup=this.device.createBindGroup({label:"Scene BindGroup",layout:this.bindGroupLayout,entries:[{binding:0,resource:{buffer:this.sceneUniformBuffer}},{binding:1,resource:{buffer:r}},{binding:2,resource:{buffer:o}},{binding:3,resource:{buffer:c}},{binding:4,resource:{buffer:i}}]})}resizeIfNeeded(){var r,o;const e=Math.min(window.devicePixelRatio||1,2),n=Math.max(1,Math.floor(this.canvas.clientWidth*e)),t=Math.max(1,Math.floor(this.canvas.clientHeight*e));n===this.width&&t===this.height&&this.depthTexture&&this.msaaTexture||(this.width=n,this.height=t,this.canvas.width=n,this.canvas.height=t,(r=this.msaaTexture)==null||r.destroy(),(o=this.depthTexture)==null||o.destroy(),this.msaaTexture=this.device.createTexture({label:"MSAA Color",size:[n,t],sampleCount:4,format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),this.depthTexture=this.device.createTexture({label:"Depth Texture",size:[n,t],sampleCount:4,format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT}))}pushLine(e,n,t,r,o){if(this.lineVertCount+2>Sn)return;const c=this.lineVertCount*6;this.lineData[c+0]=e.x,this.lineData[c+1]=e.y,this.lineData[c+2]=e.z,this.lineData[c+3]=t,this.lineData[c+4]=r,this.lineData[c+5]=o,this.lineData[c+6]=n.x,this.lineData[c+7]=n.y,this.lineData[c+8]=n.z,this.lineData[c+9]=t,this.lineData[c+10]=r,this.lineData[c+11]=o,this.lineVertCount+=2}pushCross(e,n,t,r,o){this.pushLine(g(e.x-n,e.y,e.z),g(e.x+n,e.y,e.z),t,r,o),this.pushLine(g(e.x,e.y-n,e.z),g(e.x,e.y+n,e.z),t,r,o),this.pushLine(g(e.x,e.y,e.z-n),g(e.x,e.y,e.z+n),t,r,o)}pushOrientedBox(e,n,t,r,o,c,i){const s=r.x*.5,h=r.y*.5,l=r.z*.5,v=[g(t.x-s,t.y-h,t.z-l),g(t.x+s,t.y-h,t.z-l),g(t.x+s,t.y+h,t.z-l),g(t.x-s,t.y+h,t.z-l),g(t.x-s,t.y-h,t.z+l),g(t.x+s,t.y-h,t.z+l),g(t.x+s,t.y+h,t.z+l),g(t.x-s,t.y+h,t.z+l)].map(d=>ye(e,De(n,d))),C=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];for(const[d,m]of C)this.pushLine(v[d],v[m],o,c,i)}buildDebugLines(e,n,t,r,o,c,i,s,h){var v,C;this.lineVertCount=0;const l=nt(e,n),y=Math.max(2,h*.16);if(s.showVectors){this.pushCross(e.posCG,h*.035,1,.78,.15);const d=ye(e.posCG,g(0,0,-y));this.pushLine(e.posCG,d,.98,.25,.22);const m=r.centerOfBuoyancyWorld;this.pushCross(m,h*.035,.12,.92,.98);const p=Math.min(2.2,r.buoyancyForceZ/Math.max(1,n.totalMassKg*9.80665)),f=ye(m,g(0,0,y*p));this.pushLine(m,f,.12,.92,.98),this.pushLine(e.posCG,g(m.x,m.y,e.posCG.z),.95,.95,.4);const x=ye(l,De(e.quat,g(h*.55,0,0))),u=ye(l,De(e.quat,g(0,h*.2,0)));if(this.pushLine(l,x,1,.35,.35),this.pushLine(l,u,.3,.95,.45),o&&Number.isFinite(o.clrLocalX)){const z=ye(l,De(e.quat,g(o.clrLocalX,0,-h*.04)));this.pushCross(z,h*.03,.95,.42,.98);const w=Math.hypot(o.forceWorld.x,o.forceWorld.y);if(w>50){const M=y*1.4/Math.max(w,n.totalMassKg*.5),b=ye(z,g(o.forceWorld.x*M,o.forceWorld.y*M,0));this.pushLine(z,b,.95,.42,.98)}}if(i&&i.trueWindSpeed10>.2){const z=Math.max(8,h*.62),w=g(l.x,l.y,z),M=pt(10,i),b=je(M),A=Math.max(3.5,h*.28),D=ye(w,Pe(b,A));this.pushLine(w,D,.35,.78,1);const E=g(-b.y,b.x,0),J=Pe(b,-A*.22);this.pushLine(D,ye(ye(D,J),Pe(E,A*.12)),.35,.78,1),this.pushLine(D,ye(ye(D,J),Pe(E,-A*.12)),.35,.78,1);const k=le(M,e.velCG),T=Math.hypot(k.x,k.y,k.z);if(T>.2){const de=Pe(k,1/T),K=A*Math.min(1.5,T/Math.max(1,i.trueWindSpeed10)),be=ye(w,Pe(de,K));this.pushLine(w,be,1,.84,.22)}}if(c&&c.panelCount>0){const z=Math.hypot(c.sailForceWorld.x,c.sailForceWorld.y);if(z>20){const w=ye(l,De(e.quat,g(0,0,Math.max(4.5,h*.3)))),M=y*1.6/Math.max(z,n.totalMassKg*.25),b=ye(w,g(c.sailForceWorld.x*M,c.sailForceWorld.y*M,c.sailForceWorld.z*M));this.pushLine(w,b,.18,.94,.52)}}}if((s.showRiggingLines??!0)&&((v=this.currentSailMesh)!=null&&v.standingStays))for(const d of this.currentSailMesh.standingStays){const m=ye(l,De(e.quat,d.p0)),p=ye(l,De(e.quat,d.p1));this.pushLine(m,p,.64,.72,.8)}if((s.showRiggingLines??!0)&&((C=this.currentSailMesh)!=null&&C.clothTopology)){const d=this.currentSailMesh.clothTopology,m=this.currentSailMesh.positions;for(const p of d.cables){if(p.bilateral)continue;const f=p.vertIdx*3,x=g(m[f],m[f+1],m[f+2]),z=Math.hypot(x.x-p.anchor.x,x.y-p.anchor.y,x.z-p.anchor.z)>=p.restLen*.96;let w=x;if(p.visualBoomFrac!==void 0&&p.sailIndex<d.sails.length&&d.sails[p.sailIndex].vLuffFoot>=0){const A=d.sails[p.sailIndex].vLuffFoot*3,D=g(m[A],m[A+1],m[A+2]);w=Ge(D,x,p.visualBoomFrac)}const M=ye(l,De(e.quat,p.anchor)),b=ye(l,De(e.quat,w));z?p.visualBoomFrac!==void 0?this.pushLine(M,b,.96,.72,.24):this.pushLine(M,b,.88,.78,.54):this.pushLine(M,b,.42,.46,.52)}}if(s.showWakeRibbons&&c&&c.wakeRibbons.length>0)for(const d of c.wakeRibbons){const m=d.points;if(m.length<2)continue;const p=Math.abs(d.gamma),f=Math.min(1,p/18),x=d.gamma>=0?.25+.72*f:.14+.22*f,u=.76+.16*f,z=d.gamma>=0?.88-.52*f:.95;for(let w=0;w<m.length-1;w++){const M=1-w/m.length*.55;this.pushLine(m[w],m[w+1],x*M,u*M,z*M)}}if(s.showWakeRibbons&&o&&o.kuttaEdges.length>0){const d=Math.max(4,h*.65);for(const m of o.kuttaEdges){const p=Math.abs(m.gamma),f=Math.min(1,p/1.5),x=m.gamma>=0?.15+.85*f:.08+.12*f,u=m.gamma>=0?.65+.1*f:.65+.3*f,z=m.gamma>=0?.7-.55*f:.85+.15*f,w=ye(m.pA,Pe(m.wakeDir,d)),M=ye(m.pB,Pe(m.wakeDir,d));this.pushLine(m.pA,m.pB,x,u,z),this.pushLine(m.pA,w,x,u,z),this.pushLine(m.pB,M,x,u,z);const b=ye(m.pA,Pe(m.wakeDir,d*.45)),A=ye(m.pB,Pe(m.wakeDir,d*.45));this.pushLine(b,A,x*.75,u*.75,z*.75)}}if(s.showMassBoxes)for(const d of t){if(!d.enabled||d.massKg<=0||d.category==="hull"||d.category==="rig")continue;let m=.95,p=.78,f=.2;d.category==="cannons"?(m=.98,p=.26,f=.24):d.category==="ballast"&&(m=.45,p=.75,f=1),this.pushOrientedBox(l,e.quat,d.position,d.size,m,p,f)}if(s.showSharpEdges&&this.currentHullMesh){const{positions:d,sharpEdges:m}=this.currentHullMesh;for(let p=0;p<m.length;p+=2){const f=m[p],x=m[p+1],u=ye(l,De(e.quat,g(d[f*3],d[f*3+1],d[f*3+2]))),z=ye(l,De(e.quat,g(d[x*3],d[x*3+1],d[x*3+2])));this.pushLine(u,z,1,.85,.12)}}if(s.customLines)for(const d of s.customLines)this.pushLine(d.a,d.b,d.r,d.g,d.bl);if(this.lineVertCount>0&&this.device.queue.writeBuffer(this.lineVertexBuffer,0,this.lineData.subarray(0,this.lineVertCount*6)),this.xrayLineVertCount=0,s.xrayLines&&s.xrayLines.length>0){for(const d of s.xrayLines){if(this.xrayLineVertCount+2>Cn)break;const m=this.xrayLineVertCount*6;this.xrayLineData[m+0]=d.a.x,this.xrayLineData[m+1]=d.a.y,this.xrayLineData[m+2]=d.a.z,this.xrayLineData[m+3]=d.r,this.xrayLineData[m+4]=d.g,this.xrayLineData[m+5]=d.bl,this.xrayLineData[m+6]=d.b.x,this.xrayLineData[m+7]=d.b.y,this.xrayLineData[m+8]=d.b.z,this.xrayLineData[m+9]=d.r,this.xrayLineData[m+10]=d.g,this.xrayLineData[m+11]=d.bl,this.xrayLineVertCount+=2}this.xrayLineVertCount>0&&this.device.queue.writeBuffer(this.xrayLineVertexBuffer,0,this.xrayLineData.subarray(0,this.xrayLineVertCount*6))}}render(e,n,t,r,o,c,i,s,h,l,y,v,C){if(this.resizeIfNeeded(),!this.hullVertexBuffer||!this.sceneBindGroup)return;const d=nt(n,t);(v.cameraFollowHull??!0)&&(e.followTarget=g(d.x,d.y,0));const m=this.width/this.height,{viewProj:p,eye:f}=e.getViewProj(m),x=jn(n.quat,d),u=this.sceneData;u.set(p,0),u.set(x,16),u[32]=f.x,u[33]=f.y,u[34]=f.z,u[35]=y,u[36]=.55,u[37]=.35,u[38]=.76,u[39]=v.vizMode,u[40]=v.waterAlpha,u[41]=v.maxPressureScalePa,u[42]=Math.round(d.x/5)*5,u[43]=Math.round(d.y/5)*5,u[44]=l.domainSize,u[45]=l.domainSize/l.gridSize,u[46]=v.wakeHeatmap?1:0,u[47]=v.wakeEnabled?1:0,u[48]=n.posCG.x,u[49]=n.posCG.y,u[50]=Math.max(.18,C*.016),u[51]=0,Zt(h,this.waveScratch),u.set(this.waveScratch,52),this.device.queue.writeBuffer(this.sceneUniformBuffer,0,u),this.buildDebugLines(n,t,r,o,c,i,s,v,C);const z=this.device.createCommandEncoder({label:"Frame Render"}),w=v.clearColor??{r:.06,g:.11,b:.18,a:1},M=z.beginRenderPass({colorAttachments:[{view:this.msaaTexture.createView(),resolveTarget:this.context.getCurrentTexture().createView(),clearValue:w,loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:this.depthTexture.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}});M.setBindGroup(0,this.sceneBindGroup),M.setPipeline(this.hullPipeline),M.setVertexBuffer(0,this.hullVertexBuffer),M.draw(this.hullVertexCount),this.rigVertexBuffer&&this.rigIndexBuffer&&this.rigIndexCount>0&&(M.setPipeline(this.rigPipeline),M.setVertexBuffer(0,this.rigVertexBuffer),M.setIndexBuffer(this.rigIndexBuffer,"uint32"),M.drawIndexed(this.rigIndexCount)),this.payloadVertexBuffer&&this.payloadIndexBuffer&&this.payloadIndexCount>0&&(M.setPipeline(this.payloadPipeline),M.setVertexBuffer(0,this.payloadVertexBuffer),M.setIndexBuffer(this.payloadIndexBuffer,"uint32"),M.drawIndexed(this.payloadIndexCount)),this.sailVertexBuffer&&this.sailVertexCount>0&&(M.setPipeline(this.sailPipeline),M.setVertexBuffer(0,this.sailVertexBuffer),M.draw(this.sailVertexCount)),v.hideWater||(M.setPipeline(this.waterPipeline),M.setVertexBuffer(0,this.waterVertexBuffer),M.setIndexBuffer(this.waterIndexBuffer,"uint32"),M.drawIndexed(this.waterIndexCount)),this.lineVertCount>0&&(M.setPipeline(this.linePipeline),M.setVertexBuffer(0,this.lineVertexBuffer),M.draw(this.lineVertCount)),this.xrayLineVertCount>0&&(M.setPipeline(this.xrayLinePipeline),M.setVertexBuffer(0,this.xrayLineVertexBuffer),M.draw(this.xrayLineVertCount)),M.end(),this.device.queue.submit([z.finish()])}}function Ja(a,e,n,t=g(0,0,0)){const r=a*.5,o=e*.5,c=n*.5,i=t.x,s=t.y,h=t.z,l=new Float32Array([i-r,s-o,h-c,i+r,s-o,h-c,i+r,s+o,h-c,i-r,s+o,h-c,i-r,s-o,h+c,i+r,s-o,h+c,i+r,s+o,h+c,i-r,s+o,h+c]),y=new Uint32Array([0,3,2,0,2,1,4,5,6,4,6,7,1,2,6,1,6,5,0,4,7,0,7,3,3,7,6,3,6,2,0,1,5,0,5,4]);return Xt(l,y)}function At(a){const e=a.length,n=a[0].length,t=[],r=[];for(let m=0;m<e;m++)for(let p=0;p<n;p++){const f=a[m][p];t.push(f.x,f.y,f.z)}const o=Math.floor(n/2);for(let m=0;m<e-1;m++){const p=m*n,f=(m+1)*n;for(let x=0;x<n;x++){const u=(x+1)%n,z=p+x,w=f+x,M=f+u,b=p+u;x<o?(r.push(z,w,M),r.push(z,M,b)):(r.push(z,w,b),r.push(w,M,b))}}const c=t.length/3;let i=0,s=0,h=0;for(const m of a[0])i+=m.x,s+=m.y,h+=m.z;t.push(i/n,s/n,h/n);for(let m=0;m<n;m++){const p=(m+1)%n;r.push(c,m,p)}const l=(e-1)*n,y=t.length/3;let v=0,C=0,d=0;for(const m of a[e-1])v+=m.x,C+=m.y,d+=m.z;t.push(v/n,C/n,d/n);for(let m=0;m<n;m++){const p=(m+1)%n;r.push(y,l+p,l+m)}return Xt(new Float32Array(t),new Uint32Array(r))}function qt(a){const e=a.length*.5,n=a.beam*.5,t=[];for(let r=0;r<=a.stations;r++){const o=r/a.stations,c=-e+o*a.length;let i;if(o>=.55){const A=(o-.55)/.45;i=Math.pow(Math.max(0,1-Math.pow(A,a.bowExponent)),.72)}else{const A=(.55-o)/.55;i=a.transomFraction+(1-a.transomFraction)*Math.pow(Math.max(0,1-A*A),.75)}const s=Math.min(a.keelHalfWidth*.65,.06),h=Math.max(s*1.4,n*i),l=Math.max(0,(o-.5)*2),y=Math.max(0,(.5-o)*2),v=a.freeboard+a.bowSheer*l*l+a.sternSheer*y*y,C=.04*h,d=.35*a.draft*Math.pow(y,2.2),m=.55*a.draft*Math.pow(l,2.6),p=-a.draft+d+m;let f=a.keelDepth;if(o>.86){const A=(o-.86)/.14;f*=Math.max(.05,1-A*A)}else o<.06&&(f*=1);const x=p-f,u=Math.min(a.keelHalfWidth,h*.7),z=.35+.65*Math.pow(Math.abs(o-.52)*2,1.4),w=a.wineglass*z,M=[];a.keelDepth>.02&&(M.push({y:u,z:x}),M.push({y:u,z:p}));for(let A=1;A<=a.profileSteps;A++){const D=A/a.profileSteps,E=p+D*(v-p);let J;if(D<.65){const T=D/.65,de=Math.sin(T*Math.PI*.5),K=T*T*(3-2*T);J=de*(1-w)+K*w}else{const T=(D-.65)/.35;J=1-a.tumblehome*(1-.65*l*l)*T*T}const k=u+(h-u)*J;M.push({y:Math.max(s,k),z:E})}const b=[];b.push(g(c,0,a.keelDepth>.02?x:p));for(let A=0;A<M.length;A++)b.push(g(c,-M[A].y,M[A].z));b.push(g(c,0,v+C));for(let A=M.length-1;A>=0;A--)b.push(g(c,M[A].y,M[A].z));t.push(b)}return At(t)}function Ht(a){const t=[];for(let r=0;r<=6;r++){const o=r/6,c=a.zBottom+o*(a.zTop-a.zBottom),i=a.xLeadingEdge,s=[];for(let h=0;h<10;h++){const l=h/10,y=i-l*a.chord,v=5*(.2969*Math.sqrt(Math.max(.002,l))-.126*l-.3516*l*l+.2843*l*l*l-.1015*l*l*l*l),C=-Math.max(.006,a.halfThickness*(v/.6));s.push(g(y,h===0?0:C,c))}s.push(g(i-a.chord,0,c));for(let h=9;h>=1;h--){const l=h/10,y=i-l*a.chord,v=5*(.2969*Math.sqrt(Math.max(.002,l))-.126*l-.3516*l*l+.2843*l*l*l-.1015*l*l*l*l),C=Math.max(.006,a.halfThickness*(v/.6));s.push(g(y,C,c))}t.push(s)}return At(t)}function ba(a){const t=[],r=[];for(let y=0;y<=8;y++){const v=y/8,C=a.zBottom+v*(a.zTop-a.zBottom),d=a.tipChord+v*(a.rootChord-a.tipChord),m=a.xCenter+d*.42,p=d*a.thicknessRatio*.5,f=[];for(let x=0;x<12;x++){const u=x/12,z=m-u*d,w=5*(.2969*Math.sqrt(Math.max(.002,u))-.126*u-.3516*u*u+.2843*u*u*u-.1015*u*u*u*u),M=-Math.max(.006,p*(w/.6));f.push(g(z,x===0?0:M,C))}f.push(g(m-d,0,C));for(let x=11;x>=1;x--){const u=x/12,z=m-u*d,w=5*(.2969*Math.sqrt(Math.max(.002,u))-.126*u-.3516*u*u+.2843*u*u*u-.1015*u*u*u*u),M=Math.max(.006,p*(w/.6));f.push(g(z,M,C))}r.push(f)}const o=At(r);if(a.bulbRadius<=.02||a.bulbLength<=.05)return o;const c=12,i=12,s=a.xCenter-a.bulbLength*.55,h=a.zBottom-a.bulbRadius*.85;for(let y=0;y<=c;y++){const v=y/c,C=s+v*a.bulbLength,d=Math.max(.02,Math.sin(Math.pow(v,.78)*Math.PI)),m=a.bulbRadius*d,p=a.bulbRadius*.78*d,f=[];for(let x=0;x<i;x++){const u=x/i*Math.PI*2,z=-Math.sin(u)*m,w=h-Math.cos(u)*p;f.push(g(C,z,w))}t.push(f)}const l=At(t);return Xn([o,l])}function wa(a=16,e=1.6,n=1,t=.7,r=32,o=10){const c=a*.5,i=e*.5,s=[];for(let h=0;h<=r;h++){const l=h/r,y=-c+l*a,v=2*y/a,C=Math.max(.015,1-v*v),d=[];for(let p=1;p<=o;p++){const f=p/o,x=-n+f*(n+t),z=Math.min(0,x)/n,w=Math.max(.015,1-z*z),M=Math.max(.015,i*C*w);d.push({y:M,z:x})}const m=[];m.push(g(y,0,-n));for(let p=0;p<d.length;p++)m.push(g(y,-d[p].y,d[p].z));m.push(g(y,0,t+.03));for(let p=d.length-1;p>=0;p--)m.push(g(y,d[p].y,d[p].z));s.push(m)}return At(s)}function er(){const a=qt({length:36,beam:9.6,draft:3.1,freeboard:3.4,bowSheer:1.35,sternSheer:1.95,tumblehome:.22,transomFraction:.52,bowExponent:2.35,keelDepth:.65,keelHalfWidth:.22,wineglass:.68,stations:28,profileSteps:10}),e=Ht({xLeadingEdge:-18.08,chord:1.35,zTop:1.2,zBottom:-3.45,halfThickness:.16}),n=Vt([a,e]),t=n.mesh,r={...n.ranges[1],hingeX:-18.08,hingeZ:-1.1},o=[{id:"hull",name:"Oak Hull & Decks",category:"hull",massKg:31e4,position:g(-.3,0,1.05),size:g(32,8.2,5.4),enabled:!0},{id:"ballast",name:"Iron Pig Ballast (Bilge)",category:"ballast",massKg:115e3,position:g(.4,0,-2.55),size:g(18,3,.9),enabled:!0},{id:"rig",name:"3 Masts, Yards & Standing Rig",category:"rig",massKg:32e3,position:g(.5,0,10.5),size:g(24,1.5,22),enabled:!0},{id:"cannons_port",name:"Port Broadside (14 × 12-pdr)",category:"cannons",massKg:24e3,position:g(0,3.6,1.55),size:g(22,1.4,1),enabled:!0},{id:"cannons_stbd",name:"Starboard Broadside (14 × 12-pdr)",category:"cannons",massKg:24e3,position:g(0,-3.6,1.55),size:g(22,1.4,1),enabled:!0},{id:"cargo_fwd",name:"Forward Cargo & Stores",category:"cargo",massKg:28e3,position:g(6.5,0,-1.1),size:g(8,4.5,2),enabled:!0},{id:"cargo_aft",name:"Aft Cargo & Powder Magazine",category:"cargo",massKg:28e3,position:g(-6.5,0,-1.1),size:g(8,4.5,2),enabled:!0}],c=qt({length:11.5,beam:3.65,draft:.92,freeboard:1.05,bowSheer:.35,sternSheer:.25,tumblehome:.04,transomFraction:.38,bowExponent:2.1,keelDepth:1.05,keelHalfWidth:.18,wineglass:.45,stations:24,profileSteps:10}),i=Ht({xLeadingEdge:-5.8,chord:.65,zTop:.35,zBottom:-1.8,halfThickness:.06}),s=Vt([c,i]),h=s.mesh,l={...s.ranges[1],hingeX:-5.8,hingeZ:-.7},y=[{id:"hull",name:"Timber Hull & Cabin",category:"hull",massKg:3800,position:g(-.15,0,-.15),size:g(10,3,1.5),enabled:!0},{id:"ballast",name:"Full-Keel Lead Ballast",category:"ballast",massKg:4800,position:g(.05,0,-1.62),size:g(5.6,.36,.6),enabled:!0},{id:"rig",name:"Spruce Mast & Gaff Rig",category:"rig",massKg:320,position:g(.6,0,4.4),size:g(1.5,.4,10.5),enabled:!0},{id:"cargo_fwd",name:"Cruising Stores & Anchor Chain",category:"cargo",massKg:500,position:g(2.2,0,-.35),size:g(2.2,1.4,.8),enabled:!0},{id:"cargo_aft",name:"Crew & Water Tanks",category:"cargo",massKg:500,position:g(-1.8,0,-.2),size:g(2,1.8,.7),enabled:!0}],v=qt({length:12.2,beam:3.85,draft:.62,freeboard:1.18,bowSheer:.25,sternSheer:.12,tumblehome:0,transomFraction:.76,bowExponent:1.85,keelDepth:0,keelHalfWidth:.04,wineglass:.12,stations:24,profileSteps:9}),C=ba({xCenter:.25,rootChord:1.65,tipChord:1.15,zTop:-.65,zBottom:-2.25,thicknessRatio:.13,bulbLength:2.1,bulbRadius:.24}),d=Ht({xLeadingEdge:-4.75,chord:.55,zTop:-.54,zBottom:-1.85,halfThickness:.055}),m=Vt([v,C,d]),p=m.mesh,f={...m.ranges[2],hingeX:-4.85,hingeZ:-1},x=[{id:"hull",name:"Composite Canoe Hull & Deck",category:"hull",massKg:3500,position:g(-.35,0,.35),size:g(11.4,3.4,1.5),enabled:!0},{id:"ballast",name:"Deep Lead Keel Bulb",category:"ballast",massKg:2950,position:g(.25,0,-2.35),size:g(2.1,.48,.4),enabled:!0},{id:"rig",name:"Carbon Mast & Boom",category:"rig",massKg:280,position:g(.55,0,7.2),size:g(1.2,.3,16.5),enabled:!0},{id:"cargo_crew",name:"Crew on Rail (Movable)",category:"cargo",massKg:480,position:g(-1.4,0,1.15),size:g(2.5,.6,.9),enabled:!0}],u=wa(16,1.6,1,.75,32,10),z=[{id:"hull",name:"Wigley Parabolic Hull (L/B=10)",category:"hull",massKg:5800,position:g(0,0,-.25),size:g(14,1.4,1.2),enabled:!0},{id:"ballast",name:"Keel Trim Ballast",category:"ballast",massKg:5860,position:g(0,0,-.86),size:g(10,.45,.25),enabled:!0}];return[{id:"frigate",name:"Age-of-Sail Frigate (36m)",subtitle:"Wineglass hull · Tumblehome · Timber bar keel · 28-gun broadside",mesh:t,basePositions:new Float32Array(t.positions),rudder:r,defaultMassItems:o,rigStyle:"frigate",dimensions:{length:36,beam:9.6,draftTotal:3.75,freeboard:3.4}},{id:"cutter",name:"Traditional Full-Keel Cutter (11.5m)",subtitle:"Deep S-frame wineglass · Integrated full keel · Gaff rig",mesh:h,basePositions:new Float32Array(h.positions),rudder:l,defaultMassItems:y,rigStyle:"cutter",dimensions:{length:11.5,beam:3.65,draftTotal:1.97,freeboard:1.05}},{id:"sloop",name:"Modern Fin-Keel Sloop (12.2m)",subtitle:"Wide canoe body · NACA fin keel + lead bulb · Spade rudder",mesh:p,basePositions:new Float32Array(p.positions),rudder:f,defaultMassItems:x,rigStyle:"sloop",dimensions:{length:12.2,beam:3.85,draftTotal:2.5,freeboard:1.18}},{id:"wigley",name:"Wigley Benchmark Hull (16m)",subtitle:"Canonical parabolic towing-tank hull (L/B=10, B/T=1.6) · Michell validation",mesh:u,basePositions:new Float32Array(u.positions),defaultMassItems:z,rigStyle:"none",dimensions:{length:16,beam:1.6,draftTotal:1,freeboard:.75}}]}export{_a as $,Na as A,Ta as B,Ga as C,La as D,Xa as E,Ra as F,Ze as G,Wa as H,Kn as I,Va as J,Ha as K,aa as L,Tn as M,ca as N,$a as O,Ka as P,Bn as Q,An as R,Mn as S,Dn as T,nt as U,pt as V,Qa as W,Oa as X,St as Y,Ia as Z,Da as _,dt as a,er as a0,ka as a1,Ua as a2,Ma as a3,Aa as b,Qn as c,Je as d,Ba as e,Fa as f,Yn as g,_t as h,Ja as i,ba as j,Ht as k,Qt as l,Vt as m,st as n,At as o,ja as p,De as q,$n as r,Pa as s,Za as t,en as u,za as v,Ea as w,qa as x,Ya as y,fn as z};
