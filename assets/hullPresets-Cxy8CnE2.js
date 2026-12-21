var Ea=Object.defineProperty;var qa=(o,e,n)=>e in o?Ea(o,e,{enumerable:!0,configurable:!0,writable:!0,value:n}):o[e]=n;var v=(o,e,n)=>qa(o,typeof e!="symbol"?e+"":e,n);import{c as x,v as Ve,d as ft,a as be,g as $e,e as yt,f as qe,b as Xe,h as Be,m as Qn,i as Pn,j as Jn,k as Hn,l as On,n as Ha,o as ja,p as Ka,q as Xa,r as Ya}from"./mat-CrpzGUsU.js";function ea(o,e,n=42){const t=o.length/3,a=e.length/3,i=new Float32Array(o.length),s=x(1/0,1/0,1/0),c=x(-1/0,-1/0,-1/0);for(let u=0;u<t;u++){const g=o[u*3],m=o[u*3+1],f=o[u*3+2];g<s.x&&(s.x=g),m<s.y&&(s.y=m),f<s.z&&(s.z=f),g>c.x&&(c.x=g),m>c.y&&(c.y=m),f>c.z&&(c.z=f)}const r=new Float32Array(a*3),d=new Map;for(let u=0;u<a;u++){const g=e[u*3],m=e[u*3+1],f=e[u*3+2],w=x(o[g*3],o[g*3+1],o[g*3+2]),p=x(o[m*3],o[m*3+1],o[m*3+2]),S=x(o[f*3],o[f*3+1],o[f*3+2]),C=ft(be(p,w),be(S,w)),z=Ve(C),A=z>1e-12?{x:C.x/z,y:C.y/z,z:C.z/z}:x(0,0,1);r[u*3]=A.x,r[u*3+1]=A.y,r[u*3+2]=A.z;for(const W of[g,m,f])i[W*3]+=C.x,i[W*3+1]+=C.y,i[W*3+2]+=C.z;const _=[[g,m,0],[m,f,1],[f,g,2]];for(const[W,U,Y]of _){const q=W<U?`${W}_${U}`:`${U}_${W}`;let V=d.get(q);V||(V=[],d.set(q,V)),V.push({vA:W,vB:U,tri:u,localSlot:Y})}}for(let u=0;u<t;u++){const g=yt(x(i[u*3],i[u*3+1],i[u*3+2]));i[u*3]=g.x,i[u*3+1]=g.y,i[u*3+2]=g.z}const l=n*Math.PI/180,y=[],h=[],b=new Int32Array(a*3);b.fill(-1);for(const u of d.values())if(u.length===2){const g=u[0],m=u[1],f=g.tri,w=m.tri,p=Math.max(-1,Math.min(1,r[f*3]*r[w*3]+r[f*3+1]*r[w*3+1]+r[f*3+2]*r[w*3+2])),S=Math.acos(p),C=S>l;h.push({vA:g.vA,vB:g.vB,triL:f,triR:w,dihedralRad:S,isSharp:C}),C?y.push(g.vA,g.vB):(b[f*3+g.localSlot]=w,b[w*3+m.localSlot]=f)}return{positions:o,normals:i,indices:e,triangleCount:a,sharpEdges:new Uint32Array(y),edges:h,smoothNeighbors:b,bounds:{min:s,max:c}}}function ca(o,e,n){n.fill(0);const t=e.length/3;for(let i=0;i<t;i++){const s=e[i*3],c=e[i*3+1],r=e[i*3+2],d=o[s*3],l=o[s*3+1],y=o[s*3+2],h=o[c*3]-d,b=o[c*3+1]-l,u=o[c*3+2]-y,g=o[r*3]-d,m=o[r*3+1]-l,f=o[r*3+2]-y,w=b*f-u*m,p=u*g-h*f,S=h*m-b*g;n[s*3]+=w,n[s*3+1]+=p,n[s*3+2]+=S,n[c*3]+=w,n[c*3+1]+=p,n[c*3+2]+=S,n[r*3]+=w,n[r*3+1]+=p,n[r*3+2]+=S}const a=o.length/3;for(let i=0;i<a;i++){const s=n[i*3],c=n[i*3+1],r=n[i*3+2],d=Math.hypot(s,c,r);d>1e-12&&(n[i*3]=s/d,n[i*3+1]=c/d,n[i*3+2]=r/d)}}function Za(o,e,n,t){if(e.positions.set(o),n.length===0||Math.abs(t)<1e-6){ca(e.positions,e.indices,e.normals);return}const a=-t,i=Math.cos(a),s=Math.sin(a);for(const c of n){const r=c.hingeY??0;for(let d=c.vertStart;d<c.vertEnd;d++){const l=o[d*3+0],y=o[d*3+1],h=o[d*3+2],b=l-c.hingeX,u=y-r;e.positions[d*3+0]=c.hingeX+b*i-u*s,e.positions[d*3+1]=r+b*s+u*i,e.positions[d*3+2]=h}}ca(e.positions,e.indices,e.normals)}function Rr(o,e,n,t){Za(o,e,n?[n]:[],t)}function $a(o){return Wn(o).mesh}function Wn(o){let e=0,n=0;for(const r of o)e+=r.positions.length/3,n+=r.indices.length;const t=new Float32Array(e*3),a=new Uint32Array(n),i=[];let s=0,c=0;for(const r of o){const d=r.positions.length/3,l=r.indices.length/3;t.set(r.positions,s*3);for(let y=0;y<r.indices.length;y++)a[c+y]=r.indices[y]+s;i.push({vertStart:s,vertEnd:s+d,triStart:c/3,triEnd:c/3+l}),s+=d,c+=r.indices.length}return{mesh:ea(t,a),ranges:i}}function Tr(o){const{positions:e,indices:n,triangleCount:t}=o,a=new Map;let i=0,s=0,c=0,r=0,d=0,l=0;for(let g=0;g<t;g++){const m=n[g*3],f=n[g*3+1],w=n[g*3+2],p=x(e[m*3],e[m*3+1],e[m*3+2]),S=x(e[f*3],e[f*3+1],e[f*3+2]),C=x(e[w*3],e[w*3+1],e[w*3+2]),z=Ve(ft(be(S,p),be(C,p)));z<1e-10&&l++,s+=.5*z;const A=$e(p,ft(S,C));i+=A,c+=A*(p.x+S.x+C.x),r+=A*(p.y+S.y+C.y),d+=A*(p.z+S.z+C.z);const _=[[m,f],[f,w],[w,m]];for(const[W,U]of _){const Y=`${W}->${U}`;a.set(Y,(a.get(Y)??0)+1)}}let y=0,h=0;for(const[g,m]of a.entries()){m>1&&h++;const[f,w]=g.split("->");(a.get(`${w}->${f}`)??0)!==1&&y++}const b=i/6,u=Math.abs(i)>1e-12?x(c/(4*i),r/(4*i),d/(4*i)):x(0,0,0);return{watertight:y===0&&h===0&&b>0,openEdgeCount:y,nonManifoldEdgeCount:h,signedVolume:b,surfaceArea:s,centroid:u,degenerateTriCount:l}}const ka=.99,Dn=[{id:"full",label:"Full",shortLabel:"Full",value:0},{id:"reef1",label:"First Reef",shortLabel:"1st Reef",value:.35},{id:"reef2",label:"Second Reef",shortLabel:"2nd Reef",value:.68},{id:"doused",label:"Doused",shortLabel:"Doused",value:1}];function Qa(o,e){return e.sailReefFrac&&o.id in e.sailReefFrac?Math.max(0,Math.min(1,e.sailReefFrac[o.id])):o.trimGroupId&&e.groupReefFrac&&o.trimGroupId in e.groupReefFrac?Math.max(0,Math.min(1,e.groupReefFrac[o.trimGroupId])):Math.max(0,Math.min(1,e.reefFrac))}function Ja(o,e){return Qa(o,e)>=ka}function Dr(o){return o>=ka?Dn[3]:o>=.52?Dn[2]:o>=.18?Dn[1]:Dn[0]}function Ir(){return{yardBraceDeg:0,mainSheetDeg:25,jibSheetDeg:22,reefFrac:0,camberSign:1,vangFrac:.75,jibCarFrac:0}}function er(o,e,n,t){const a=o.x-e,i=o.y-n,s=Math.cos(t),c=Math.sin(t);return x(e+a*s-i*c,n+a*c+i*s,o.z)}function mn(o,e,n,t){const a=o.x-e.x,i=o.y-e.y,s=o.z-e.z,c=n.x,r=n.y,d=n.z,l=Math.cos(t),y=Math.sin(t),h=c*a+r*i+d*s,b=r*s-d*i,u=d*a-c*s,g=c*i-r*a,m=1-l;return x(e.x+a*l+b*y+c*h*m,e.y+i*l+u*y+r*h*m,e.z+s*l+g*y+d*h*m)}function la(o,e,n){const t=n<0?-1:1,a=Math.min(Math.PI*.49,Math.abs(n));if(a<1e-6)return 0;const i=$e(o,e),s=e.x*i,c=o.x-s,r=o.y-e.y*i,d=o.z-e.z*i,l=Math.hypot(c,r,d);if(l<1e-5)return n;const y=-s,h=-c,b=Math.sin(a),u=Math.cos(a),g=l*u,m=h*b,f=Math.hypot(g,m);if(f<1e-6)return n;const w=Math.atan2(m,g),p=Math.max(-.995,Math.min(.995,y*b/f)),S=Math.min(Math.PI*.82,Math.max(0,w+Math.asin(p)));return t*S}function tr(o,e,n,t,a){const i=Math.max(0,Math.min(1,a)),s=Math.max(.65,o.z-t),c=be(o,qe(n,s)),r=be(e,o),d=$e(r,n),l=Math.max(.3,Ve(be(r,qe(n,d)))),h=(11*(1-i)-2.4*i)*Math.PI/180,b=d*Math.cos(h)+l*Math.sin(h),u=Math.max(.2,l*Math.cos(h)-d*Math.sin(h)),g=Math.max(.5,Math.hypot(u,b+s));return{corner:"leechFoot",anchor:c,restLen:g,bilateral:!1,compliance:1e-6,visualBoomFrac:.34}}function tn(o,e,n){return er(o,e,0,n)}function Jt(o,e,n,t,a,i,s,c=8){const r=be(a,t),d=Ve(r);if(d<1e-5)return;const l={x:r.x/d,y:r.y/d,z:r.z/d},y=Math.abs(l.z)<.9?x(0,0,1):x(1,0,0),h=yt(ft(y,l)),b=ft(l,h),u=o.length/3;for(let g=0;g<c;g++){const m=g/c*Math.PI*2,f=Math.cos(m),w=Math.sin(m),p=h.x*f+b.x*w,S=h.y*f+b.y*w,C=h.z*f+b.z*w;o.push(t.x+p*i,t.y+S*i,t.z+C*i),e.push(p,S,C),o.push(a.x+p*s,a.y+S*s,a.z+C*s),e.push(p,S,C)}for(let g=0;g<c;g++){const m=(g+1)%c,f=u+g*2,w=u+g*2+1,p=u+m*2,S=u+m*2+1;n.push(f,p,S,f,S,w)}}function hn(o,e,n,t,a,i,s,c,r=4,d=4){return{id:o,name:e,kind:"square",nu:r,nv:d,camberRatio:.135,draftPos:.48,twistRad:.04,arealDensityKgM2:.65,evalCorners:l=>{const y=l.yardBraceDeg*Math.PI/180,h=i-(i-a)*(1-.62*l.reefFrac),b=n+t,u=tn(x(b,s,h),n,-y),g=tn(x(b,-s,h),n,-y),m=tn(x(b,-c,i),n,-y),f=tn(x(b,c,i),n,-y);return{luffFoot:u,leechFoot:g,leechHead:m,luffHead:f}},evalRigging:l=>{const y=l.yardBraceDeg*Math.PI/180,h=i-(i-a)*(1-.62*l.reefFrac),b=n+t,u=.55,g=.35,m=tn(x(b+.15,s+g,h-u),n,-y),f=tn(x(b+.15,-(s+g),h-u),n,-y),w=Math.hypot(g,u)+.25;return{cables:[{corner:"luffFoot",anchor:m,restLen:w,bilateral:!1,compliance:2e-6},{corner:"leechFoot",anchor:f,restLen:w,bilateral:!1,compliance:2e-6}]}}}}function gn(o){return{id:o.id,name:o.name,kind:o.kind,nu:o.nu,nv:o.nv,camberRatio:o.camberRatio,draftPos:o.draftPos,twistRad:o.twistRad,arealDensityKgM2:o.arealDensityKgM2??.42,battenFracs:o.battenFracs,evalCorners:e=>{const t=-((o.useJibSheet?e.jibSheetDeg:e.mainSheetDeg)*Math.PI)/180,a=1-.62*e.reefFrac,i=Xe(o.tack,o.head,a),s=Xe(o.tack,o.clewBase,.25+.75*a),c=yt(be(i,o.tack)),r=be(s,o.tack),d=la(r,c,t),l=mn(s,o.tack,c,d);let y;if(o.peakBase){const h=Xe(o.tack,o.peakBase,a),b=Math.abs(t)>1e-6?Math.sign(t):e.camberSign>=0?-1:1,u=d+b*o.twistRad;y=mn(h,o.tack,c,u)}else{const h=Be(i,x((s.x-o.tack.x)*.06,0,0));y=mn(h,o.tack,c,d)}return{luffFoot:o.tack,leechFoot:l,leechHead:y,luffHead:i}},evalRigging:e=>{var h;const n=o.useJibSheet?e.jibSheetDeg:e.mainSheetDeg,t=1-.62*e.reefFrac,a=Xe(o.tack,o.head,t),i=Xe(o.tack,o.clewBase,.25+.75*t),s=yt(be(a,o.tack)),c=be(i,o.tack),r=-(n*Math.PI)/180,d=la(c,s,r),l=mn(i,o.tack,s,d),y=[];if(o.kind==="main"||o.kind==="gaff"){const b=Ve(be(i,o.tack));y.push({corner:"leechFoot",anchor:o.tack,restLen:b,bilateral:!0,compliance:2e-7});const u=x(o.head.x,0,Math.max(o.head.z,(((h=o.peakBase)==null?void 0:h.z)??o.head.z)+1.5)),g=o.kind==="main"?Math.max(.32,b*.065):.08,m=Ve(be(i,u))+g;y.push({corner:"leechFoot",anchor:u,restLen:m,bilateral:!1,compliance:6e-7});const f=o.sheetAnchorX??i.x-.35,w=o.sheetAnchorZ??Math.max(.6,o.tack.z-1.1),p=x(f,0,w),S=Math.max(.4,Ve(be(l,p)));if(y.push({corner:"leechFoot",anchor:p,restLen:S,bilateral:!1,compliance:12e-7}),o.kind==="main"){const C=e.vangFrac??.75;y.push(tr(o.tack,i,s,w,C))}if(o.kind==="gaff"&&o.peakBase){const C=Xe(o.tack,o.peakBase,t),z=Ve(be(C,a));y.push({corner:"leechHead",anchor:a,restLen:z,bilateral:!0,compliance:2e-7});const A=x(o.head.x,0,C.z+3.2),_=Ve(be(C,A))+.08;y.push({corner:"leechHead",anchor:A,restLen:_,bilateral:!1,compliance:6e-7});const W=Math.abs(d),U=Math.min(Math.PI*.48,W+o.twistRad),Y=mn(C,o.tack,s,-U),q=x(f-.3,0,w),V=Math.max(.5,Ve(be(Y,q)));y.push({corner:"leechHead",anchor:q,restLen:V,bilateral:!1,compliance:15e-7})}}else{const b=Math.max(.5,Ve(c)),u=Math.max(-1,Math.min(1,e.jibCarFrac??0)),g=u*Math.max(.5,Math.min(1.25,b*.16)),m=o.sheetAnchorX??i.x-1.2,f=Math.min(i.x+.15,m+g),w=o.sheetAnchorY??.95,p=o.sheetAnchorZ??Math.max(.8,o.tack.z-.6),S=x(f,w,p),C=x(f,-w,p),z=Math.abs(n)>1e-4?n>0:e.camberSign>=0,A=z?S:C,_=be(c,qe(s,$e(c,s))),W=Math.max(.5,Ve(_)),U=Math.asin(Math.min(.92,w/W)),Y=Math.max(Math.abs(d),U),q=z?-Y:Y,V=mn(i,o.tack,s,q),ee=-u*Math.min(.26,b*.032),T=x(V.x,V.y,Math.max(p+.32,V.z+ee)),J=Math.max(.4,Ve(be(T,A))),P=J+3.2*w+3;y.push({corner:"leechFoot",anchor:S,restLen:z?J:P,bilateral:!1,compliance:12e-7},{corner:"leechFoot",anchor:C,restLen:z?P:J,bilateral:!1,compliance:12e-7})}return{cables:y}}}}function Ur(o){if(o==="frigate"){const e=[{name:"Fore",x:10.6,h:30.5,r:.36,yards:[11,19.8,26.8],yHalf:[8.8,6.8,4.6]},{name:"Main",x:-.4,h:34.5,r:.42,yards:[12.2,22.2,30.2],yHalf:[10.4,8,5.4]},{name:"Mizzen",x:-11.4,h:26.5,r:.3,yards:[10.6,18.2,23.6],yHalf:[6.8,5.2,3.5]}];return{rigStyle:"frigate",sails:[hn("fore_course","Fore Course",10.6,.58,5.4,11,8.2,8.5,4,4),hn("fore_top","Fore Topsail",10.6,.52,11.4,19.7,8.3,6.4,4,4),hn("fore_tgal","Fore Topgallant",10.6,.44,20.1,26.7,6.2,4.3,3,3),hn("main_course","Main Course",-.4,.62,5.6,12.2,9.8,10.1,4,4),hn("main_top","Main Topsail",-.4,.56,12.6,22.1,9.8,7.6,4,4),hn("main_tgal","Main Topgallant",-.4,.46,22.5,30.1,7.3,5.1,3,3),hn("mizzen_course","Mizzen Course",-11.4,.48,6.2,10.6,6.2,6.5,3,3),hn("mizzen_top","Mizzen Topsail",-11.4,.45,11,18.1,6.3,4.9,4,4),hn("mizzen_tgal","Mizzen Topgallant",-11.4,.38,18.5,23.5,4.7,3.3,3,3),gn({id:"spanker",name:"Mizzen Spanker",kind:"gaff",nu:4,nv:5,camberRatio:.1,draftPos:.42,twistRad:.08,tack:x(-11.8,0,6),head:x(-11.8,0,12.6),clewBase:x(-21.2,0,6.5),peakBase:x(-19.4,0,16.5),useJibSheet:!1,arealDensityKgM2:.58,sheetAnchorX:-18.2,sheetAnchorZ:4.8}),gn({id:"frigate_staysail",name:"Forestaysail",kind:"jib",nu:3,nv:4,camberRatio:.11,draftPos:.4,twistRad:.08,tack:x(20.8,0,6.3),head:x(10.9,0,20.5),clewBase:x(12.2,0,5.8),useJibSheet:!0,arealDensityKgM2:.52,sheetAnchorX:11.5,sheetAnchorY:1.95,sheetAnchorZ:4.2}),gn({id:"frigate_jib",name:"Bowsprit Jib",kind:"jib",nu:4,nv:5,camberRatio:.11,draftPos:.42,twistRad:.1,tack:x(27.2,0,8.3),head:x(10.9,0,26.8),clewBase:x(13.4,0,6.8),useJibSheet:!0,arealDensityKgM2:.5,sheetAnchorX:12.5,sheetAnchorY:2.55,sheetAnchorZ:4.3})],rigWindageArea:52,rigWindageZ:13.5,buildCapsules:a=>{const i=[];for(const s of e)i.push({p0:x(s.x,0,3),p1:x(s.x,0,s.h),radius:s.r+.04});return i.push({p0:x(15.5,0,4.3),p1:x(27.8,0,8.5),radius:.3}),i},buildSpars:(a,i,s)=>{const c=[],r=[],d=[],l=a.yardBraceDeg*Math.PI/180,y=-(a.mainSheetDeg*Math.PI)/180;for(const m of e){Jt(c,r,d,x(m.x,0,2.5),x(m.x,0,m.h),m.r,m.r*.36);for(let f=0;f<m.yards.length;f++){const w=m.yards[f],p=m.yHalf[f],S=tn(x(m.x+m.r*1.15,-p,w),m.x,-l),C=tn(x(m.x+m.r*1.15,p,w),m.x,-l);Jt(c,r,d,S,C,.17,.17)}}Jt(c,r,d,x(15.5,0,4.3),x(27.8,0,8.5),.34,.14);let h=tn(x(-21.5,0,6.5),-11.6,y),b=tn(x(-19.6,0,16.7),-11.6,y);const u=1-.62*a.reefFrac,g=x(-11.6,0,6+(12.6-6)*u);if(i&&s){const m=s.sails.find(f=>f.kind==="gaff");if(m){const f=m.vLeechFoot*3,w=m.vLeechHead*3;h=x(i[f],i[f+1],i[f+2]),b=x(i[w],i[w+1],i[w+2])}}return Jt(c,r,d,x(-11.6,0,6),h,.14,.1),Jt(c,r,d,g,b,.12,.08),{positions:new Float32Array(c),normals:new Float32Array(r),indices:new Uint32Array(d)}}}}return o==="cutter"?{rigStyle:"cutter",sails:[gn({id:"cutter_main",name:"Gaff Mainsail",kind:"gaff",nu:5,nv:7,camberRatio:.11,draftPos:.42,twistRad:.1,tack:x(.42,0,2.15),head:x(.35,0,7.6),clewBase:x(-5.15,0,2.25),peakBase:x(-4.35,0,10.9),useJibSheet:!1,arealDensityKgM2:.46,battenFracs:[.32,.64],sheetAnchorX:-4.9,sheetAnchorZ:1.05}),gn({id:"cutter_staysail",name:"Forestaysail",kind:"jib",nu:4,nv:5,camberRatio:.11,draftPos:.4,twistRad:.08,tack:x(5.3,0,1.5),head:x(.45,0,9.4),clewBase:x(.95,0,2),useJibSheet:!0,arealDensityKgM2:.42,sheetAnchorX:.25,sheetAnchorY:.72,sheetAnchorZ:1.15}),gn({id:"cutter_jib",name:"Bowsprit Jib",kind:"jib",nu:4,nv:5,camberRatio:.1,draftPos:.4,twistRad:.1,tack:x(7.7,0,1.75),head:x(.35,0,11.6),clewBase:x(2.3,0,2.2),useJibSheet:!0,arealDensityKgM2:.38,sheetAnchorX:1.2,sheetAnchorY:.95,sheetAnchorZ:1.15})],rigWindageArea:3.6,rigWindageZ:5.2,buildCapsules:()=>[{p0:x(.6,0,.9),p1:x(.3,0,12.6),radius:.18},{p0:x(4.5,0,1.3),p1:x(7.9,0,1.7),radius:.12}],buildSpars:(t,a,i)=>{const s=[],c=[],r=[],d=-(t.mainSheetDeg*Math.PI)/180;Jt(s,c,r,x(.6,0,.9),x(.3,0,12.6),.13,.06),Jt(s,c,r,x(4.5,0,1.3),x(7.9,0,1.7),.09,.05);let l=tn(x(-5.25,0,2.25),.5,d),y=tn(x(-4.4,0,11),.4,d);const h=1-.62*t.reefFrac,b=x(.4,0,2.15+(7.6-2.15)*h);if(a&&i){const u=i.sails.find(g=>g.kind==="gaff");if(u){const g=u.vLeechFoot*3,m=u.vLeechHead*3;l=x(a[g],a[g+1],a[g+2]),y=x(a[m],a[m+1],a[m+2])}}return Jt(s,c,r,x(.5,0,2.15),l,.08,.06),Jt(s,c,r,b,y,.07,.05),{positions:new Float32Array(s),normals:new Float32Array(c),indices:new Uint32Array(r)}}}:o==="sloop"?{rigStyle:"sloop",sails:[gn({id:"sloop_main",name:"Bermudan Mainsail",kind:"main",nu:6,nv:10,camberRatio:.1,draftPos:.4,twistRad:.12,tack:x(.42,0,2.2),head:x(.25,0,17.4),clewBase:x(-4.35,0,2.15),useJibSheet:!1,arealDensityKgM2:.36,battenFracs:[.2,.4,.6,.8],sheetAnchorX:-4.2,sheetAnchorZ:1.15}),gn({id:"sloop_jib",name:"115% Genoa Jib",kind:"jib",nu:5,nv:8,camberRatio:.11,draftPos:.38,twistRad:.11,tack:x(5.85,0,1.55),head:x(.32,0,16.8),clewBase:x(-.45,0,2.05),useJibSheet:!0,arealDensityKgM2:.34,sheetAnchorX:-1.45,sheetAnchorY:1.05,sheetAnchorZ:1.2})],rigWindageArea:3.2,rigWindageZ:7.4,buildCapsules:()=>[{p0:x(.55,0,1),p1:x(.25,0,17.7),radius:.16},{p0:x(.45,-1.5,7.5),p1:x(.45,1.5,7.5),radius:.06},{p0:x(.38,-1.1,12.5),p1:x(.38,1.1,12.5),radius:.05}],buildSpars:(t,a,i)=>{const s=[],c=[],r=[],d=-(t.mainSheetDeg*Math.PI)/180;Jt(s,c,r,x(.55,0,1),x(.25,0,17.7),.11,.055);let l=tn(x(-4.45,0,2.15),.5,d);if(a&&i){const y=i.sails.find(h=>h.kind==="main");if(y){const h=y.vLeechFoot*3;l=x(a[h],a[h+1],a[h+2])}}return Jt(s,c,r,x(.5,0,2.2),l,.075,.055),Jt(s,c,r,x(.45,-1.5,7.5),x(.45,1.5,7.5),.035,.035),Jt(s,c,r,x(.38,-1.1,12.5),x(.38,1.1,12.5),.03,.03),{positions:new Float32Array(s),normals:new Float32Array(c),indices:new Uint32Array(r)}}}:{rigStyle:"none",sails:[],rigWindageArea:.5,rigWindageZ:.5,buildCapsules:()=>[],buildSpars:()=>({positions:new Float32Array(0),normals:new Float32Array(0),indices:new Uint32Array(0)})}}function nr(o,e,n,t,a,i,s,c){var f;const r=Xe(e.luffFoot,e.luffHead,i);let d;e.leechClew&&s>1e-4&&s<1-1e-4?a<=s?d=Xe(e.leechFoot,e.leechClew,a/s):d=Xe(e.leechClew,e.leechHead,(a-s)/(1-s)):d=Xe(e.leechFoot,e.leechHead,a);let l=n;if(o.twistRad>1e-4&&i>c+1e-4&&c<.99&&((f=o.attachment)==null?void 0:f.headboardEdge)!=="leech"&&(o.kind==="main"||o.kind==="jib"||o.kind==="lateen")){const w=be(e.luffHead,e.luffFoot),p=Ve(w);if(p>1e-4){const S=qe(w,1/p),C=be(d,r),z=$e(ft(S,C),n)>=0?1:-1,A=(i-c)/Math.max(1e-4,1-c),_=z*o.twistRad*Math.pow(A,1.5);d=mn(d,r,S,_),l=be(mn(Be(r,n),r,S,_),r)}}const y=Ve(be(d,r)),h=Math.sin(Math.PI*(.12+.76*i)),b=o.draftPos;let u;if(t<=b){const w=t/b;u=2*w-w*w}else{const w=(1-t)/(1-b);u=2*w-w*w}const g=y*o.camberRatio*u*h,m=Xe(r,d,t);return Be(m,qe(l,g))}function ar(o){const{positions:e,indices:n,normals:t}=o;t.fill(0);for(let a=0;a<n.length;a+=3){const i=n[a],s=n[a+1],c=n[a+2],r=e[i*3],d=e[i*3+1],l=e[i*3+2],y=e[s*3],h=e[s*3+1],b=e[s*3+2],u=e[c*3],g=e[c*3+1],m=e[c*3+2],f=y-r,w=h-d,p=b-l,S=u-r,C=g-d,z=m-l,A=w*z-p*C,_=p*S-f*z,W=f*C-w*S;t[i*3]+=A,t[i*3+1]+=_,t[i*3+2]+=W,t[s*3]+=A,t[s*3+1]+=_,t[s*3+2]+=W,t[c*3]+=A,t[c*3+1]+=_,t[c*3+2]+=W}for(let a=0;a<t.length;a+=3){const i=Math.hypot(t[a],t[a+1],t[a+2]);i>1e-8?(t[a]/=i,t[a+1]/=i,t[a+2]/=i):(t[a]=0,t[a+1]=1,t[a+2]=0)}}const rr={luffFoot:1,leechFoot:2,leechHead:4,luffHead:8,clew:16};function fa(o,e){const n=o.attachment,t=o.kind,a=t==="square"||t==="junk"?["head"]:t==="spinnaker"?[]:["luff"],i=t==="spinnaker"?["luffHead","luffFoot"]:t==="junk"?["luffFoot"]:[],s=[];t==="gaff"&&s.push({edge:"head",looseMaxSag:0}),t==="main"||t==="gaff"?s.push({edge:"foot",looseMaxSag:Math.max(.14,e*.065)}):t==="junk"&&s.push({edge:"foot",looseMaxSag:Math.max(.06,e*.03)});const c=t==="square"||t==="junk"?"fromHead":t==="spinnaker"?"fromPinnedCorners":"fromLuff",r=t==="square"?"none":t==="gaff"||t==="sprit"?"clewAndPeak":"clew",d=t==="square"?[]:t==="gaff"||t==="sprit"?["leechFoot","leechHead"]:["leechFoot"],l=(n==null?void 0:n.riggedCorners)??d;let y=0;for(const h of l)y|=rr[h];return{pinnedEdges:new Set((n==null?void 0:n.pinnedEdges)??a),pinnedCorners:new Set((n==null?void 0:n.pinnedCorners)??i),sparTracks:(n==null?void 0:n.sparTracks)??s,lraMode:(n==null?void 0:n.lraMode)??c,loadRouteMode:(n==null?void 0:n.loadRouteMode)??r,cornerMassKg:(n==null?void 0:n.cornerMassKg)??{},riggedCornerMask:y,reversibleEdges:(n==null?void 0:n.reversibleEdges)??t==="square",bellyMode:(n==null?void 0:n.bellyMode)??(t==="square"?"forward":"lateral"),stretchCompliance:(n==null?void 0:n.stretchCompliance)??(t==="square"?65e-7:42e-7),headboardEdge:(n==null?void 0:n.headboardEdge)??(t==="main"||t==="jib"?"head":"none"),clewVFrac:n==null?void 0:n.clewVFrac}}function Lr(o,e,n=1){var B;const t=Math.max(1,Math.min(2,Math.round(n))),a=[],i=[],s=[],c=[],r=[];let d=0;const l=[],y=[],h=[],b=[],u=[],g=[],m=Array.from({length:8},()=>[]),f=Array.from({length:6},()=>[]),w=[],p=[];for(let k=0;k<o.sails.length;k++){const H=o.sails[k];if(Ja(H,e)){const L=fa(H,1);y.push(L),l.push({sailIndex:k,kind:H.kind,vertStart:a.length/3,vertCount:0,cNu:0,cNv:0,vLuffFoot:-1,vLeechFoot:-1,vLeechHead:-1,vLuffHead:-1,vClew:-1,charLength:0,arealDensity:H.arealDensityKgM2??.45,loadRouteMode:L.loadRouteMode,riggedCornerMask:L.riggedCornerMask});continue}const R=H.evalCorners(e),{luffFoot:te,leechFoot:re,leechHead:pe,luffHead:ae,leechClew:se}=R,{nu:oe,nv:le}=H,Z=oe*t,D=le*t,$=(B=H.attachment)==null?void 0:B.clewVFrac,fe=$===void 0?0:$>=.9?le:Math.max(0,Math.min(le,Math.round($*le))),O=fe*t,E=fe/le,G=fe>0&&fe<le&&$!==void 0?Math.max(.12,Math.min(.88,$)):E,ne=be(se??(fe===le?pe:re),te),ye=Ve(ne),we=fa(H,ye);y.push(we);const de=be(ae,te),ie=yt(ft(ne,de));let Ae=1;if(we.bellyMode==="forward")Ae=ie.x>=0?1:-1;else{const L=e.camberSign>=0?1:-1;Ae=ie.y*L>=0?1:-1}const ge=qe(ie,Ae),ze=a.length/3,Pe=Z+1;for(let L=0;L<=D;L++){const I=L/D;let K=I;fe>0&&fe<le&&(I<=E?K=I/E*G:K=G+(I-E)/(1-E)*(1-G));for(let ce=0;ce<=Z;ce++){const j=ce/Z,Me=nr(H,R,ge,j,I,K,E,G);a.push(Me.x,Me.y,Me.z),i.push(j,K),b.push(k),u.push(j),g.push(K);let De=0;(ce===0&&we.pinnedEdges.has("luff")||ce===Z&&we.pinnedEdges.has("leech")||L===D&&we.pinnedEdges.has("head")||L===0&&we.pinnedEdges.has("foot"))&&(De=1),(ce===0&&L===0&&we.pinnedCorners.has("luffFoot")||ce===Z&&L===0&&we.pinnedCorners.has("leechFoot")||ce===Z&&L===D&&we.pinnedCorners.has("leechHead")||ce===0&&L===D&&we.pinnedCorners.has("luffHead")||ce===Z&&L===O&&we.pinnedCorners.has("clew"))&&(De=1),h.push(De)}}const Q=(L,I)=>ze+I*Pe+L,me=L=>x(a[L*3],a[L*3+1],a[L*3+2]),Fe=r.length;for(let L=0;L<le;L++)for(let I=0;I<oe;I++){const K=I*t,ce=(I+1)*t,j=L*t,Me=(L+1)*t,De=Q(K,j),We=Q(ce,j),Ye=Q(ce,Me),vt=Q(K,Me),at=t===2?Q(K+1,j):-1,Ie=t===2?Q(ce,j+1):-1,St=t===2?Q(K+1,Me):-1,Ct=t===2?Q(K,j+1):-1,bt=t===2?Q(K+1,j+1):-1,Tt=I>0?Fe+L*oe+(I-1):-1;r.push({sailIndex:k,iu:I,iv:L,nu:oe,nv:le,v00:De,v10:We,v11:Ye,v01:vt,vMidFoot:at,vMidLeech:Ie,vMidHead:St,vMidLuff:Ct,vCenter:bt,upstreamPanel:Tt,isTrailingEdge:I===oe-1,isSquare:we.reversibleEdges})}let he=0;const Te=we.stretchCompliance,Ge=Te*6,xe=(L,I,K,ce)=>{const j=me(L),Me=me(I),De=me(K),We=be(Me,j),Ye=be(De,j),vt=ft(We,Ye),at=Ve(vt);if(at<1e-7)return;const Ie=.5*at;he+=Ie;const St=qe(vt,1/at),Ct=yt(We),bt=ft(St,Ct),Tt=$e(We,Ct),Gt=$e(We,bt),Yt=$e(Ye,Ct),jt=$e(Ye,bt),$t=Tt*jt-Yt*Gt;if(Math.abs($t)<1e-8)return;const Nt=1/$t;m[ce].push({i0:L,i1:I,i2:K,invDm00:jt*Nt,invDm01:-Yt*Nt,invDm10:-Gt*Nt,invDm11:Tt*Nt,restArea:Ie,stretchCompliance:Te,shearCompliance:Ge,color:ce})};for(let L=0;L<D;L++)for(let I=0;I<Z;I++){const K=Q(I,L),ce=Q(I+1,L),j=Q(I+1,L+1),Me=Q(I,L+1),De=Fe+Math.floor(L/t)*oe+Math.floor(I/t);s.push(K,ce,j,K,j,Me),c.push(De,De);const We=I&1|(L&1)<<1;xe(K,ce,j,We*2),xe(K,j,Me,We*2+1)}d+=he;const ke=new Set;if(H.battenFracs)for(const L of H.battenFracs){const I=Math.max(1,Math.min(D-1,Math.round(L*D)));ke.add(I)}const Ne=(L,I,K,ce,j)=>{if(h[L]&&h[I])return;const Me=Ve(be(me(I),me(L)));Me<1e-4||f[j].push({i0:L,i1:I,restLen:Me,compliance:K,unilateral:ce,color:j})},Le=12e-7,nt=75e-8,He=we.headboardEdge==="head"||we.headboardEdge==="both",je=we.headboardEdge==="foot"||we.headboardEdge==="both",X=we.headboardEdge==="leech";for(let L=0;L<Z;L++)Ne(Q(L,0),Q(L+1,0),Le,je?0:1,L&1),Ne(Q(L,D),Q(L+1,D),Le,He?0:1,L&1);for(let L=0;L<D;L++)Ne(Q(0,L),Q(0,L+1),Le,1,2+(L&1)),Ne(Q(Z,L),Q(Z,L+1),nt,X?0:1,2+(L&1));for(let L=0;L<=D;L++){const I=ke.has(L),K=He&&L===D||je&&L===0,ce=K?2e-5:I?3e-5:.0016,j=I||K?0:1;for(let Me=0;Me+2<=Z;Me++)Ne(Q(Me,L),Q(Me+2,L),ce,j,Me>>1&1)}for(let L=0;L<=Z;L++){const I=X&&L===Z,K=I?2e-5:.0022,ce=I?0:1;for(let j=0;j+2<=D;j++)L===Z&&fe>0&&fe<le&&j+1===O||Ne(Q(L,j),Q(L,j+2),K,ce,2+(j>>1&1))}const N=2e-6;if(we.lraMode==="fromHead"){for(let j=0;j<D;j++)for(let Me=0;Me<=Z;Me++){const De=Q(Me,D),We=Q(Me,j);if(!h[De]||h[We])continue;const Ye=Ve(be(me(We),me(De)))*1.008;Ye>1e-4&&f[4].push({i0:De,i1:We,restLen:Ye,compliance:N,unilateral:1,color:4})}const L=Q(0,D),I=Q(Z,0);if(h[L]&&!h[I]){const j=Ve(be(me(I),me(L)))*1.015;j>1e-4&&f[5].push({i0:L,i1:I,restLen:j,compliance:N,unilateral:1,color:5})}const K=Q(Z,D),ce=Q(0,0);if(h[K]&&!h[ce]){const j=Ve(be(me(ce),me(K)))*1.015;j>1e-4&&f[5].push({i0:K,i1:ce,restLen:j,compliance:N,unilateral:1,color:5})}}else if(we.lraMode==="fromPinnedCorners"){const L=Q(0,D),I=Q(0,0);for(let K=0;K<=D;K++)for(let ce=0;ce<=Z;ce++){const j=Q(ce,K);if(!h[j]){if(h[L]){const Me=Ve(be(me(j),me(L)))*1.03;Me>1e-4&&f[4].push({i0:L,i1:j,restLen:Me,compliance:N,unilateral:1,color:4})}if(h[I]){const Me=Ve(be(me(j),me(I)))*1.03;Me>1e-4&&f[5].push({i0:I,i1:j,restLen:Me,compliance:N,unilateral:1,color:5})}}}}else{for(let K=0;K<=D;K++){const ce=Q(0,K);if(h[ce])for(let j=1;j<=Z;j++){const Me=Q(j,K);if(h[Me])continue;const De=Ve(be(me(Me),me(ce)))*1.012;De>1e-4&&f[4].push({i0:ce,i1:Me,restLen:De,compliance:N,unilateral:1,color:4})}}const L=Q(0,D),I=Q(0,0);if(fe===0){if(h[L])for(let K=0;K<D;K++){const ce=Q(Z,K);if(h[ce])continue;const j=Ve(be(me(ce),me(L)))*1.002;j>1e-4&&f[5].push({i0:L,i1:ce,restLen:j,compliance:N,unilateral:1,color:5})}}else if(fe===le){if(h[I])for(let K=1;K<=D;K++){const ce=Q(Z,K);if(h[ce])continue;const j=Ve(be(me(ce),me(I)))*1.002;j>1e-4&&f[5].push({i0:I,i1:ce,restLen:j,compliance:N,unilateral:1,color:5})}}else{if(h[I])for(let K=1;K<O;K++){const ce=Q(Z,K);if(h[ce])continue;const j=Ve(be(me(ce),me(I)))*1.004;j>1e-4&&f[5].push({i0:I,i1:ce,restLen:j,compliance:N,unilateral:1,color:5})}if(h[L])for(let K=O;K<D;K++){const ce=Q(Z,K);if(h[ce])continue;const j=Ve(be(me(ce),me(L)))*1.004;j>1e-4&&f[5].push({i0:L,i1:ce,restLen:j,compliance:N,unilateral:1,color:5})}}}const Oe=Q(Z,O),Ce={luffFoot:Q(0,0),leechFoot:Q(Z,0),leechHead:Q(Z,D),luffHead:Q(0,D),clew:Oe};if(H.evalRigging){const L=H.evalRigging(e);for(const I of L.cables)w.push({vertIdx:Ce[I.corner],sailIndex:k,corner:I.corner,anchor:{...I.anchor},restLen:I.restLen,bilateral:!!I.bilateral,compliance:I.compliance??2e-6,visualBoomFrac:I.visualBoomFrac})}for(const L of we.sparTracks){const I=[];let K=Ce.luffFoot,ce=Ce.leechFoot;if(L.edge==="head"){K=Ce.luffHead,ce=Ce.leechHead;for(let j=1;j<Z;j++)I.push(Q(j,D))}else if(L.edge==="foot"){K=Ce.luffFoot,ce=Ce.leechFoot;for(let j=1;j<Z;j++)I.push(Q(j,0))}else if(L.edge==="luff"){K=Ce.luffFoot,ce=Ce.luffHead;for(let j=1;j<D;j++)I.push(Q(0,j))}else if(L.edge==="leech"){K=Ce.leechFoot,ce=Ce.leechHead;for(let j=1;j<D;j++)I.push(Q(Z,j))}I.length>0&&p.push({sailIndex:k,vertIndices:I,startVert:K,endVert:ce,looseMaxSag:L.looseMaxSag})}l.push({sailIndex:k,kind:H.kind,vertStart:ze,vertCount:(Z+1)*(D+1),cNu:Z,cNv:D,vLuffFoot:Ce.luffFoot,vLeechFoot:Ce.leechFoot,vLeechHead:Ce.leechHead,vLuffHead:Ce.luffHead,vClew:Oe,charLength:Math.sqrt(Math.max(.5,he)),arealDensity:H.arealDensityKgM2??.45,loadRouteMode:we.loadRouteMode,riggedCornerMask:we.riggedCornerMask})}const S=new Float32Array(a),C=new Uint32Array(s),z=new Float32Array(S.length),A=S.length/3,_=[],W=[0];for(let k=0;k<8;k++){for(const H of m[k])_.push(H);W.push(_.length)}const U=[],Y=[0];for(let k=0;k<6;k++){for(const H of f[k])U.push(H);Y.push(U.length)}const q=new Float32Array(A);for(const k of _){const H=k.restArea/3;q[k.i0]+=H,q[k.i1]+=H,q[k.i2]+=H}const V=new Float32Array(A),ee=new Float32Array(A),T=new Uint8Array(h),J=new Uint16Array(b),P=1.225;for(let k=0;k<A;k++){const H=J[k],R=l[H],te=y[H],re=Math.max(.02,q[k]);let pe=Math.max(.05,re*R.arealDensity);if(!T[k]){const se=R.charLength>6.5;let oe=0;k===R.vLuffFoot?oe=te.cornerMassKg.luffFoot??(R.kind==="square"?2.8:0):k===R.vClew&&R.vClew!==R.vLeechFoot?oe=te.cornerMassKg.clew??(se?2.5:.7):k===R.vLeechFoot?oe=te.cornerMassKg.leechFoot??(R.vClew!==R.vLeechFoot?0:R.kind==="main"||R.kind==="gaff"||R.kind==="junk"?se?12:2.2:R.kind==="square"?2.8:se?2.5:.7):k===R.vLeechHead?oe=te.cornerMassKg.leechHead??(R.kind==="gaff"||R.kind==="sprit"?se?8:1.4:0):k===R.vLuffHead&&(oe=te.cornerMassKg.luffHead??0),pe+=oe}V[k]=T[k]?0:1/pe;const ae=k===R.vLuffFoot&&(R.riggedCornerMask&1)!==0||k===R.vLeechFoot&&(R.riggedCornerMask&2)!==0||k===R.vLeechHead&&(R.riggedCornerMask&4)!==0||k===R.vLuffHead&&(R.riggedCornerMask&8)!==0||k===R.vClew&&(R.riggedCornerMask&16)!==0;ee[k]=(ae?.14:.55)*P*Math.min(R.charLength,6)*re}const F={vertCount:A,clothSubdiv:t,sails:l,invMass:V,vertArea:q,addedMass:ee,isPinned:T,vertSailIdx:J,vertU:new Float32Array(u),vertV:new Float32Array(g),cstTris:_,cstColorOffsets:W,distConstraints:U,distColorOffsets:Y,cables:w,sparTracks:p,capsules:o.buildCapsules?o.buildCapsules(e):[]},M={positions:S,normals:z,velocities:new Float32Array(S.length),indices:C,triToPanel:new Uint32Array(c),uvs:new Float32Array(i),panels:r,totalArea:d,rigWindageArea:o.rigWindageArea,rigWindageZ:o.rigWindageZ,clothSubdiv:t,clothTopology:F,standingStays:o.standingStays};return ar(M),M}function Vr(o,e,n){const t=Math.abs(o*180/Math.PI),a=o>=0?-1:1,i=t<=44?Math.max(5,5+(t-26)*.28):Math.max(10,Math.min(80,10+(t-44)*.92)),s=t<=44?Math.max(9,9+(t-24)*.3):Math.max(15,Math.min(68,15+(t-44)*.78));let c;if(t<=115)c=Math.max(0,Math.min(52,110-t));else{const h=Math.max(0,Math.min(1,(180-t)/65));c=16*h*h}const r=(o>=0?1:-1)*c,d=a,l=Math.max(.5,Math.min(.88,.88-Math.max(0,t-45)*.0038)),y=Math.max(-.35,Math.min(.35,.35-Math.max(0,t-45)*.0078));return{yardBraceDeg:r,mainSheetDeg:a*i,jibSheetDeg:a*s,reefFrac:e,camberSign:d,vangFrac:l,jibCarFrac:y}}function sr(){return{x:0,y:0,z:0,w:1}}function _a(o){const e=Math.hypot(o.x,o.y,o.z,o.w);return e<1e-12?sr():{x:o.x/e,y:o.y/e,z:o.z/e,w:o.w/e}}function ta(o){return{x:-o.x,y:-o.y,z:-o.z,w:o.w}}function or(o,e,n){const t=Math.cos(o*.5),a=Math.sin(o*.5),i=Math.cos(e*.5),s=Math.sin(e*.5),c=Math.cos(n*.5),r=Math.sin(n*.5);return _a({x:a*i*c-t*s*r,y:t*s*c+a*i*r,z:t*i*r-a*s*c,w:t*i*c+a*s*r})}function Gr(o){const e=2*(o.w*o.x+o.y*o.z),n=1-2*(o.x*o.x+o.y*o.y),t=Math.atan2(e,n),a=2*(o.w*o.y-o.z*o.x),i=Math.abs(a)>=1?Math.sign(a)*(Math.PI/2):Math.asin(a),s=2*(o.w*o.z+o.x*o.y),c=1-2*(o.y*o.y+o.z*o.z),r=Math.atan2(s,c);return{roll:t,pitch:i,yaw:r}}function Qe(o,e){const n=2*(o.y*e.z-o.z*e.y),t=2*(o.z*e.x-o.x*e.z),a=2*(o.x*e.y-o.y*e.x);return{x:e.x+o.w*n+(o.y*a-o.z*t),y:e.y+o.w*t+(o.z*n-o.x*a),z:e.z+o.w*a+(o.x*t-o.y*n)}}function ir(o,e,n){const t=.5*n,a={x:t*(e.x*o.w+e.y*o.z-e.z*o.y),y:t*(e.y*o.w+e.z*o.x-e.x*o.z),z:t*(e.z*o.w+e.x*o.y-e.y*o.x),w:t*(-e.x*o.x-e.y*o.y-e.z*o.z)};return _a({x:o.x+a.x,y:o.y+a.y,z:o.z+a.z,w:o.w+a.w})}function Mn(o){return Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.z)}function Nr(o){return Mn(o.posCG)&&Mn(o.velCG)&&Mn(o.angMom)&&Mn(o.omega)&&Number.isFinite(o.quat.x)&&Number.isFinite(o.quat.y)&&Number.isFinite(o.quat.z)&&Number.isFinite(o.quat.w)}const Xt=9.80665,dn=1025;function ua(o,e,n){const t=Qe(e,n.cgLocal);return{posCG:Be(o,t),quat:{...e},velCG:x(0,0,0),angMom:x(0,0,0),omega:x(0,0,0)}}function rn(o,e){const n=Qe(o.quat,e.cgLocal);return be(o.posCG,n)}function Or(o,e,n){const t=rn(o,e),a=Qe(o.quat,n.cgLocal);o.posCG=Be(t,a);const i=Qn(o.quat),s=Pn(Pn(i,n.inertiaBody),Jn(i));o.angMom=Hn(s,o.omega)}function Ra(o,e){const n=Qn(o);return Pn(Pn(n,e.invInertiaBody),Jn(n))}function Wr(o,e,n,t,a){if(!Mn(n)||!Mn(t)||!Number.isFinite(a)||a<=0)return;const i=1/Math.max(1,e.totalMassKg),s=Ra(o.quat,e);let c=qe(n,i*a);const r=Ve(o.velCG);if(r>.25){const C=qe(o.velCG,1/r),z=$e(c,C),A=-.75*r;z<A&&(c=On(c,C,A-z))}const d=6*Xt*a,l=Ve(c);l>d&&l>1e-9&&(c=qe(c,d/l));let y=Be(o.velCG,c);const h=Ve(y);h>35&&(y=qe(y,35/h)),o.velCG=y,o.posCG=On(o.posCG,o.velCG,a);let b=Hn(s,qe(t,a));const u=Ve(o.omega);if(u>.08){const C=qe(o.omega,1/u),z=$e(b,C),A=-.75*u;z<A&&(b=On(b,C,A-z))}const g=12*a,m=Ve(b);m>g&&m>1e-9&&(b=qe(b,g/m));let f=Be(o.omega,b);const w=Ve(f);w>5&&(f=qe(f,5/w)),o.quat=ir(o.quat,f,a);const p=Qn(o.quat),S=Pn(Pn(p,e.inertiaBody),Jn(p));o.omega=f,o.angMom=Hn(S,f)}function Er(o,e,n,t=x(0,0,0)){o.velCG=On(o.velCG,n,1/e.totalMassKg),o.angMom=Be(o.angMom,t);const a=Ra(o.quat,e);o.omega=Hn(a,o.angMom)}function qr(o){return qe(x(0,0,-1),o.totalMassKg*Xt)}function na(o=!0){return{freeSurfaceMirror:o,waterLevelZ:0,solverIterations:18,relaxation:.72,enableSharpEdgeSeparation:!0,sharpEdgeCd:1.35,wakeLengthFactor:4.5}}const En=1/(4*Math.PI),$n=2*En,cr=1/(2*Math.sqrt(Math.PI));function Rn(o){const e=Math.max(1,o);return{cap:e,invDiag:new Float32Array(e),r:new Float32Array(e),rHat:new Float32Array(e),p:new Float32Array(e),v:new Float32Array(e),s:new Float32Array(e),t:new Float32Array(e),y:new Float32Array(e),z:new Float32Array(e)}}function Ta(o,e,n,t,a=24,i=1e-5,s){const c=s&&s.cap>=t?s:Rn(t),{invDiag:r,r:d,rHat:l,p:y,v:h,s:b,t:u,y:g,z:m}=c;for(let U=0;U<t;U++){const Y=o[U*t+U];r[U]=Math.abs(Y)>1e-6?1/Y:1}const f=t&-4,w=(U,Y)=>{for(let q=0;q<t;q++){const V=q*t;let ee=0,T=0,J=0,P=0,F=0;for(;F<f;F+=4){const B=V+F;ee+=o[B]*U[F],T+=o[B+1]*U[F+1],J+=o[B+2]*U[F+2],P+=o[B+3]*U[F+3]}let M=ee+T+(J+P);for(;F<t;F++)M+=o[V+F]*U[F];Y[q]=M}},p=(U,Y)=>{let q=0;for(let V=0;V<t;V++)q+=U[V]*Y[V];return q};w(n,h);let S=0,C=0;for(let U=0;U<t;U++){const Y=e[U]-h[U];d[U]=Y,l[U]=Y,S+=e[U]*e[U],C+=Y*Y}const z=Math.max(1e-12,i*i*S);if(C<=z)return;let A=1,_=1,W=1;for(let U=0;U<a;U++){const Y=p(l,d);if(Math.abs(Y)<1e-24)break;if(U===0)for(let T=0;T<t;T++)y[T]=d[T];else{const T=Y/A*(_/W);for(let J=0;J<t;J++)y[J]=d[J]+T*(y[J]-W*h[J])}for(let T=0;T<t;T++)g[T]=r[T]*y[T];w(g,h);const q=p(l,h);if(Math.abs(q)<1e-24)break;_=Y/q;let V=0;for(let T=0;T<t;T++){const J=d[T]-_*h[T];b[T]=J,V+=J*J}if(V<=z){for(let T=0;T<t;T++)n[T]+=_*g[T];break}for(let T=0;T<t;T++)m[T]=r[T]*b[T];w(m,u);const ee=p(u,u);if(ee<1e-24){for(let T=0;T<t;T++)n[T]+=_*g[T];break}W=p(u,b)/ee,C=0;for(let T=0;T<t;T++){n[T]+=_*g[T]+W*m[T];const J=b[T]-W*u[T];d[T]=J,C+=J*J}if(C<=z||Math.abs(W)<1e-18)break;A=Y}}function In(o,e,n,t,a,i,s,c,r,d,l,y,h,b){const u=t-o,g=a-e,m=i-n,f=s-o,w=c-e,p=r-n,S=d-o,C=l-e,z=y-n,A=Math.sqrt(u*u+g*g+m*m+h),_=Math.sqrt(f*f+w*w+p*p+h),W=Math.sqrt(S*S+C*C+z*z+h),U=u*(w*z-p*C)+g*(p*S-f*z)+m*(f*C-w*S),Y=u*f+g*w+m*p,q=f*S+w*C+p*z,V=S*u+C*g+z*m,ee=A*_*W+Y*W+q*A+V*_+b;return Math.atan2(U,ee)*$n}class Hr{constructor(){v(this,"prevPhi",new Float32Array(0));v(this,"prevMeshTriCount",0);v(this,"capN",0);v(this,"matA",new Float32Array(0));v(this,"rhs",new Float32Array(0));v(this,"phiCur",new Float32Array(0));v(this,"bicgScratch",Rn(1));v(this,"triToActive",new Int32Array(0));v(this,"wVerts",new Float64Array(0));v(this,"v0x",new Float64Array(0));v(this,"v0y",new Float64Array(0));v(this,"v0z",new Float64Array(0));v(this,"v1x",new Float64Array(0));v(this,"v1y",new Float64Array(0));v(this,"v1z",new Float64Array(0));v(this,"v2x",new Float64Array(0));v(this,"v2y",new Float64Array(0));v(this,"v2z",new Float64Array(0));v(this,"cx",new Float64Array(0));v(this,"cy",new Float64Array(0));v(this,"cz",new Float64Array(0));v(this,"nx",new Float64Array(0));v(this,"ny",new Float64Array(0));v(this,"nz",new Float64Array(0));v(this,"area",new Float64Array(0));v(this,"areaInv4Pi",new Float64Array(0));v(this,"sqrtArea",new Float64Array(0));v(this,"sigma",new Float64Array(0));v(this,"vrx",new Float64Array(0));v(this,"vry",new Float64Array(0));v(this,"vrz",new Float64Array(0));v(this,"meshTri",new Int32Array(0))}reset(){this.prevPhi.fill(0)}ensureCapacity(e,n,t){if(this.triToActive.length<n&&(this.triToActive=new Int32Array(n)),this.wVerts.length<t*3&&(this.wVerts=new Float64Array(t*3)),e>this.capN){this.capN=Math.max(e,256);const a=this.capN;this.matA=new Float32Array(a*a),this.rhs=new Float32Array(a),this.phiCur=new Float32Array(a),this.bicgScratch=Rn(a),this.v0x=new Float64Array(a),this.v0y=new Float64Array(a),this.v0z=new Float64Array(a),this.v1x=new Float64Array(a),this.v1y=new Float64Array(a),this.v1z=new Float64Array(a),this.v2x=new Float64Array(a),this.v2y=new Float64Array(a),this.v2z=new Float64Array(a),this.cx=new Float64Array(a),this.cy=new Float64Array(a),this.cz=new Float64Array(a),this.nx=new Float64Array(a),this.ny=new Float64Array(a),this.nz=new Float64Array(a),this.area=new Float64Array(a),this.areaInv4Pi=new Float64Array(a),this.sqrtArea=new Float64Array(a),this.sigma=new Float64Array(a),this.vrx=new Float64Array(a),this.vry=new Float64Array(a),this.vrz=new Float64Array(a),this.meshTri=new Int32Array(a)}}solve(e,n,t,a=na(!0),i=16){const s=e.triangleCount,c=new Float32Array(s);this.prevMeshTriCount!==s&&(this.prevPhi=new Float32Array(s),this.prevMeshTriCount=s);const r=rn(n,t),d=n.velCG.x,l=n.velCG.y,y=n.velCG.z,h=n.omega.x,b=n.omega.y,u=n.omega.z,g=Math.sqrt(d*d+l*l+y*y),m=Math.sqrt(h*h+b*b+u*u),f=Math.max(g,m*i*.25);if(f<.04)return{forceWorld:x(0,0,0),torqueWorld:x(0,0,0),potentialForceWorld:x(0,0,0),separationForceWorld:x(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:c};const w=e.positions.length/3;this.ensureCapacity(s,s,w);const p=n.quat.x,S=n.quat.y,C=n.quat.z,z=n.quat.w,A=1-2*(S*S+C*C),_=2*(p*S-C*z),W=2*(p*C+S*z),U=2*(p*S+C*z),Y=1-2*(p*p+C*C),q=2*(S*C-p*z),V=2*(p*C-S*z),ee=2*(S*C+p*z),T=1-2*(p*p+S*S),J=r.x,P=r.y,F=r.z,M=e.positions,B=this.wVerts;for(let ue=0;ue<w;ue++){const _e=ue*3,Ee=M[_e],Ue=M[_e+1],Ke=M[_e+2];B[_e]=J+A*Ee+_*Ue+W*Ke,B[_e+1]=P+U*Ee+Y*Ue+q*Ke,B[_e+2]=F+V*Ee+ee*Ue+T*Ke}const k=a.waterLevelZ,H=2*k,R=this.triToActive;R.fill(-1,0,s);const te=e.indices,re=this.v0x,pe=this.v0y,ae=this.v0z,se=this.v1x,oe=this.v1y,le=this.v1z,Z=this.v2x,D=this.v2y,$=this.v2z,fe=this.cx,O=this.cy,E=this.cz,G=this.nx,ve=this.ny,ne=this.nz,ye=this.area,we=this.areaInv4Pi,de=this.sqrtArea,ie=this.sigma,Ae=this.vrx,ge=this.vry,ze=this.vrz,Pe=this.meshTri,Q=n.posCG.x,me=n.posCG.y,Fe=n.posCG.z;let he=0;for(let ue=0;ue<s;ue++){const _e=te[ue*3]*3,Ee=te[ue*3+1]*3,Ue=te[ue*3+2]*3,Ke=B[_e],lt=B[_e+1];let rt=B[_e+2];const Re=B[Ee],wt=B[Ee+1];let ut=B[Ee+2];const pt=B[Ue],mt=B[Ue+1];let st=B[Ue+2];if(a.freeSurfaceMirror){if((rt+ut+st)/3>=k-1e-4)continue;rt>k&&(rt=k),ut>k&&(ut=k),st>k&&(st=k)}const Je=Re-Ke,Ze=wt-lt,it=ut-rt,dt=pt-Ke,gt=mt-lt,ht=st-rt,Bt=Ze*ht-it*gt,Se=it*dt-Je*ht,ct=Je*gt-Ze*dt,Ft=Math.sqrt(Bt*Bt+Se*Se+ct*ct);if(Ft<1e-8)continue;const Ot=.5*Ft,Dt=1/Ft,sn=Bt*Dt,At=Se*Dt,zt=ct*Dt,ot=(Ke+Re+pt)/3,et=(lt+wt+mt)/3,tt=(rt+ut+st)/3,xt=ot-Q,Mt=et-me,Pt=tt-Fe,It=d+b*Pt-u*Mt,Ut=l+u*xt-h*Pt,Lt=y+h*Mt-b*xt;re[he]=Ke,pe[he]=lt,ae[he]=rt,se[he]=Re,oe[he]=wt,le[he]=ut,Z[he]=pt,D[he]=mt,$[he]=st,fe[he]=ot,O[he]=et,E[he]=tt,G[he]=sn,ve[he]=At,ne[he]=zt,ye[he]=Ot,we[he]=Ot*En,de[he]=Math.sqrt(Ot),Ae[he]=It,ge[he]=Ut,ze[he]=Lt,ie[he]=It*sn+Ut*At+Lt*zt,Pe[he]=ue,R[ue]=he,he++}if(he===0)return{forceWorld:x(0,0,0),torqueWorld:x(0,0,0),potentialForceWorld:x(0,0,0),separationForceWorld:x(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:c};const Te=x(A,U,V),Ge=x(_,Y,ee),xe=g>.1?yt(x(-d,-l,-y)):yt(x(-Te.x,-Te.y,-Te.z)),ke=[],Ne=Math.max(8,i*a.wakeLengthFactor);let Le=0,nt=0,He=0,je=0,X=0,N=0;for(const ue of e.edges){if(!ue.isSharp)continue;const _e=R[ue.triL],Ee=R[ue.triR];if(_e<0||Ee<0)continue;const Ue=ue.vA*3,Ke=ue.vB*3,lt=B[Ue],rt=B[Ue+1];let Re=B[Ue+2];const wt=B[Ke],ut=B[Ke+1];let pt=B[Ke+2];if(a.freeSurfaceMirror){if(Re>k&&pt>k)continue;Re>k&&(Re=k),pt>k&&(pt=k)}const mt=wt-lt,st=ut-rt,Je=pt-Re,Ze=Math.sqrt(mt*mt+st*st+Je*Je);if(Ze<1e-4)continue;const it=mt/Ze,dt=st/Ze,gt=Je/Ze,ht=G[_e],Bt=ve[_e],Se=ne[_e],ct=G[Ee],Ft=ve[Ee],Ot=ne[Ee],Dt=yt(x(ht+ct,Bt+Ft,Se+Ot)),sn=.5*(lt+wt),At=.5*(rt+ut),zt=.5*(Re+pt),ot=sn-Q,et=At-me,tt=zt-Fe,xt=d+b*tt-u*et,Mt=l+u*ot-h*tt,Pt=y+h*et-b*ot,It=Math.sqrt(xt*xt+Mt*Mt+Pt*Pt),Ut=It>.05?x(-xt/It,-Mt/It,-Pt/It):xe,Lt=Math.abs(gt)>.55,Wt=ht*ct+Bt*Ft+Se*Ot<-.15,cn=$e(Dt,Ut)>.15;if(Lt&&Wt&&cn){let Vt=_e,Qt=Ee,_t=yt(x(ht-ct,Bt-Ft,Se-Ot));$e(_t,Ge)<0&&(Vt=Ee,Qt=_e,_t=x(-_t.x,-_t.y,-_t.z));let Et=x(lt,rt,Re),Rt=x(wt,ut,pt);const Kt=yt(x(Ut.x,Ut.y,0)),qt=ft(be(Rt,Et),Kt);if($e(qt,_t)<0){const an=Et;Et=Rt,Rt=an}ke.push({pA:Et,pB:Rt,panelL:Vt,panelR:Qt,wakeNormal:_t,wakeDir:Kt,gamma:0})}else if(a.enableSharpEdgeSeparation&&It>.05&&$e(Dt,Ut)>-.45){const Vt=yt(ft(x(it,dt,gt),Dt)),Qt=xt*Vt.x+Mt*Vt.y+Pt*Vt.z,_t=1.35*Math.sqrt(ye[_e]*ye[Ee])/Ze,Et=Ze*Math.min(_t,.85),Rt=Math.max(0,$e(Dt,Ut)),Kt=a.sharpEdgeCd*(1-.82*Rt*Rt),qt=Math.sin(.5*ue.dihedralRad),an=-.5*dn*Kt*qt*Math.abs(Qt)*Qt*Et,ln=an*Vt.x,fn=an*Vt.y,wn=an*Vt.z;Le+=ln,nt+=fn,He+=wn,je+=et*wn-tt*fn,X+=tt*ln-ot*wn,N+=ot*fn-et*ln}}const Oe=this.matA,Ce=this.rhs,L=a.freeSurfaceMirror;for(let ue=0;ue<he;ue++){const _e=fe[ue],Ee=O[ue],Ue=E[ue],Ke=H-Ue,lt=ue*he;let rt=0;for(let Re=0;Re<he;Re++){const wt=ye[Re],ut=we[Re],pt=_e-fe[Re],mt=Ee-O[Re],st=pt*pt+mt*mt,Je=re[Re]-_e,Ze=pe[Re]-Ee,it=se[Re]-_e,dt=oe[Re]-Ee,gt=Z[Re]-_e,ht=D[Re]-Ee,Bt=Je*Je+Ze*Ze,Se=it*it+dt*dt,ct=gt*gt+ht*ht,Ft=Je*it+Ze*dt,Ot=it*gt+dt*ht,Dt=gt*Je+ht*Ze,sn=it*ht-dt*gt;let At=0,zt=0;if(ue===Re)At=.5,zt=de[Re]*cr;else{const ot=ae[Re]-Ue,et=le[Re]-Ue,tt=$[Re]-Ue,xt=Math.sqrt(Bt+ot*ot),Mt=Math.sqrt(Se+et*et),Pt=Math.sqrt(ct+tt*tt);if(xt>=1e-9&&Mt>=1e-9&&Pt>=1e-9){const Lt=Je*(dt*tt-et*ht)+Ze*(et*gt-it*tt)+ot*sn,Wt=xt*Mt*Pt+(Ft+ot*et)*Pt+(Ot+et*tt)*xt+(Dt+tt*ot)*Mt;At=Math.atan2(Lt,Wt)*$n}const It=Ue-E[Re],Ut=st+It*It;if(Ut>4.8*wt)zt=ut/Math.sqrt(Ut);else{const Lt=.5*(Je+it),Wt=.5*(Ze+dt),cn=.5*(ot+et),Vt=.5*(it+gt),Qt=.5*(dt+ht),_t=.5*(et+tt),Et=.5*(gt+Je),Rt=.5*(ht+Ze),Kt=.5*(tt+ot),qt=1e-4*de[Re]+1e-6,an=Math.sqrt(Lt*Lt+Wt*Wt+cn*cn)+qt,ln=Math.sqrt(Vt*Vt+Qt*Qt+_t*_t)+qt,fn=Math.sqrt(Et*Et+Rt*Rt+Kt*Kt)+qt;zt=ut/3*(1/an+1/ln+1/fn)}}if(L){const ot=Ke-ae[Re],et=Ke-$[Re],tt=Ke-le[Re],xt=Math.sqrt(Bt+ot*ot),Mt=Math.sqrt(ct+et*et),Pt=Math.sqrt(Se+tt*tt);if(xt>=1e-9&&Mt>=1e-9&&Pt>=1e-9){const Lt=Je*(ht*tt-et*dt)+Ze*(et*it-gt*tt)-ot*sn,Wt=xt*Mt*Pt+(Dt+ot*et)*Pt+(Ot+et*tt)*xt+(Ft+tt*ot)*Mt;At+=Math.atan2(Lt,Wt)*$n}const It=E[Re]-Ke,Ut=st+It*It;if(Ut>4.8*wt)zt+=ut/Math.sqrt(Ut);else{const Lt=.5*(Je+gt),Wt=.5*(Ze+ht),cn=.5*(ot+et),Vt=.5*(gt+it),Qt=.5*(ht+dt),_t=.5*(et+tt),Et=.5*(it+Je),Rt=.5*(dt+Ze),Kt=.5*(tt+ot),qt=1e-4*de[Re]+1e-6,an=Math.sqrt(Lt*Lt+Wt*Wt+cn*cn)+qt,ln=Math.sqrt(Vt*Vt+Qt*Qt+_t*_t)+qt,fn=Math.sqrt(Et*Et+Rt*Rt+Kt*Kt)+qt;zt+=ut/3*(1/an+1/ln+1/fn)}}Oe[lt+Re]=At,rt-=zt*ie[Re]}Ce[ue]=rt}for(const ue of ke){const _e=ue.pA.x,Ee=ue.pA.y,Ue=ue.pA.z,Ke=ue.pB.x,lt=ue.pB.y,rt=ue.pB.z,Re=Ke-_e,wt=lt-Ee,ut=rt-Ue,mt=.08*Math.sqrt(Re*Re+wt*wt+ut*ut)+.035,st=mt*mt,Je=st*mt*.5,Ze=_e+ue.wakeDir.x*Ne,it=Ee+ue.wakeDir.y*Ne,dt=Ue+ue.wakeDir.z*Ne,gt=Ke+ue.wakeDir.x*Ne,ht=lt+ue.wakeDir.y*Ne,Bt=rt+ue.wakeDir.z*Ne,Se=H-Ue,ct=H-rt,Ft=H-dt,Ot=H-Bt,Dt=ue.panelL,sn=ue.panelR;for(let At=0;At<he;At++){const zt=fe[At],ot=O[At],et=E[At];let tt=In(zt,ot,et,_e,Ee,Ue,Ke,lt,rt,gt,ht,Bt,st,Je)+In(zt,ot,et,_e,Ee,Ue,gt,ht,Bt,Ze,it,dt,st,Je);L&&(tt+=In(zt,ot,et,Ke,lt,ct,_e,Ee,Se,Ze,it,Ft,st,Je)+In(zt,ot,et,Ke,lt,ct,Ze,it,Ft,gt,ht,Ot,st,Je));const xt=At*he;Oe[xt+Dt]+=tt,Oe[xt+sn]-=tt}}const I=this.phiCur;for(let ue=0;ue<he;ue++)I[ue]=this.prevPhi[Pe[ue]];Ta(Oe,Ce,I,he,a.solverIterations,1e-5,this.bicgScratch);let K=!0;this.prevPhi.fill(0);for(let ue=0;ue<he;ue++)Number.isFinite(I[ue])&&Math.abs(I[ue])<1e4?this.prevPhi[Pe[ue]]=I[ue]:(K=!1,I[ue]=0);K||this.prevPhi.fill(0);for(const ue of ke){const _e=K?I[ue.panelL]-I[ue.panelR]:0;ue.gamma=Number.isFinite(_e)?Math.max(-200,Math.min(200,_e)):0}let ce=0,j=0,Me=0,De=0,We=0,Ye=0,vt=0,at=0;const Ie=.5*dn*f*f,St=e.smoothNeighbors;for(let ue=0;ue<he;ue++){const _e=G[ue],Ee=ve[ue],Ue=ne[ue];let Ke,lt,rt;if(Math.abs(Ue)<.85){const Ht=1/Math.sqrt(Ee*Ee+_e*_e);Ke=-Ee*Ht,lt=_e*Ht,rt=0}else{const Ht=1/Math.sqrt(Ue*Ue+Ee*Ee);Ke=0,lt=-Ue*Ht,rt=Ee*Ht}const Re=Ee*rt-Ue*lt,wt=Ue*Ke-_e*rt,ut=_e*lt-Ee*Ke,pt=Ae[ue],mt=ge[ue],st=ze[ue],Je=-pt,Ze=-mt,it=-st,dt=Je*_e+Ze*Ee+it*Ue,gt=Je-dt*_e,ht=Ze-dt*Ee,Bt=it-dt*Ue;let Se=1e-6,ct=0,Ft=1e-6,Ot=0,Dt=0;const sn=I[ue],At=fe[ue],zt=O[ue],ot=E[ue],et=(Ht,Bn)=>{if(Ht<0||Ht===ue)return;const Fn=fe[Ht]-At,xn=O[Ht]-zt,bn=E[Ht]-ot,Sn=Fn*Ke+xn*lt+bn*rt,Cn=Fn*Re+xn*wt+bn*ut,ia=I[Ht]-sn,kn=Bn/(Sn*Sn+Cn*Cn+1e-6);Se+=kn*Sn*Sn,ct+=kn*Sn*Cn,Ft+=kn*Cn*Cn,Ot+=kn*Sn*ia,Dt+=kn*Cn*ia},tt=Pe[ue];for(let Ht=0;Ht<3;Ht++){const Bn=St[tt*3+Ht];if(Bn<0)continue;const Fn=R[Bn];if(!(Fn<0)){et(Fn,1);for(let xn=0;xn<3;xn++){const bn=St[Bn*3+xn];bn>=0&&bn!==tt&&et(R[bn],.25)}}}const xt=Se*Ft-ct*ct;let Mt=0,Pt=0;xt>1e-10&&(Mt=(Ft*Ot-ct*Dt)/xt,Pt=(-ct*Ot+Se*Dt)/xt);const It=gt+Mt*Ke+Pt*Re,Ut=ht+Mt*lt+Pt*wt,Lt=Bt+Mt*rt+Pt*ut,Wt=Math.min(900,pt*pt+mt*mt+st*st),cn=It*It+Ut*Ut+Lt*Lt,Vt=Wt>1e-6&&Number.isFinite(cn)?1-cn/Wt:0,Qt=Math.max(-2.6,Math.min(1,Vt)),_t=.5*dn*Wt*Qt;c[tt]=Ie>1e-4?Math.max(-2.5,Math.min(1,_t/Ie)):0;const Et=-_t*ye[ue],Rt=Et*_e,Kt=Et*Ee,qt=Et*Ue,an=At-Q,ln=zt-me,fn=ot-Fe;ce+=Rt,j+=Kt,Me+=qt,De+=ln*qt-fn*Kt,We+=fn*Rt-an*qt,Ye+=an*Kt-ln*Rt;const wn=Rt*Ge.x+Kt*Ge.y+qt*Ge.z,Wa=(At-J)*Te.x+(zt-P)*Te.y+(ot-F)*Te.z;vt+=wn,at+=wn*Wa}if(g>.1){let ue=0;for(const Ue of ke){const Ke=Ve(be(Ue.pB,Ue.pA)),lt=x(.5*(Ue.pA.x+Ue.pB.x),.5*(Ue.pA.y+Ue.pB.y),.5*(Ue.pA.z+Ue.pB.z));let rt=0;for(const Re of ke){const wt=be(lt,Re.pA),ut=be(lt,Re.pB),pt=ft(Re.wakeDir,wt),mt=ft(Re.wakeDir,ut),st=.08*Ke+.03,Je=$e(pt,pt)+st*st,Ze=$e(mt,mt)+st*st,it=qe(pt,Re.gamma*En/Je),dt=qe(mt,-Re.gamma*En/Ze);rt+=$e(Be(it,dt),Ue.wakeNormal)}ue+=.5*dn*Math.abs(Ue.gamma*rt)*Ke}const _e=ce*xe.x+j*xe.y+Me*xe.z,Ee=ue-_e;ce+=xe.x*Ee,j+=xe.y*Ee,Me+=xe.z*Ee}const Ct=ce+Le,bt=j+nt,Tt=Me+He,Gt=De+je,Yt=We+X,jt=Ye+N,$t=Le*Ge.x+nt*Ge.y+He*Ge.z,Nt=vt+$t,nn=Math.abs(Nt)>50?at/Nt:Number.NaN;return{forceWorld:x(Ct,bt,Tt),torqueWorld:x(Gt,Yt,jt),potentialForceWorld:x(ce,j,Me),separationForceWorld:x(Le,nt,He),clrLocalX:nn,activePanelCount:he,kuttaEdges:ke,triCp:c}}}const un=1.225,lr=1/(4*Math.PI),kt=384,da=.14,ha=.12;function jr(o=8.2,e=90){return{trueWindSpeed10:o,trueWindFromRad:e*Math.PI/180,shearExponent:.14}}function yn(o,e){if(e.trueWindSpeed10<=1e-5)return x(0,0,0);const n=Math.max(.5,o),t=e.shearExponent>0?Math.pow(n/10,e.shearExponent):1,a=e.trueWindSpeed10*t;return x(-Math.cos(e.trueWindFromRad)*a,-Math.sin(e.trueWindFromRad)*a,0)}function aa(o=!0){return{freeSurfaceMirror:o,enableStallSeparation:!0,enableWindShadow:!0,enableRigWindage:!0,enableFreeWake:!0,freeWakeRows:5,wakeLength:80,solverIterations:20}}class Da{constructor(){v(this,"numTe",0);v(this,"numRows",0);v(this,"reverseSquareSign",!1);v(this,"footPts",[]);v(this,"headPts",[]);v(this,"rowGammas",[]);v(this,"shedAccum",0);v(this,"initialized",!1)}reset(){this.initialized=!1,this.numTe=0,this.numRows=0,this.footPts=[],this.headPts=[],this.rowGammas=[],this.shedAccum=0}prepareStep(e,n,t,a,i,s,c,r){const d=[];for(let p=0;p<e.length;p++)e[p].isTrailingEdge&&d.push(p);const l=d.length,y=Math.max(2,Math.min(6,s));if(l===0||c<=1e-6)return{wakeRings:[],ribbons:[],teIndices:d};if(!this.initialized||this.numTe!==l||this.numRows!==y||this.reverseSquareSign!==r){this.numTe=l,this.numRows=y,this.reverseSquareSign=r,this.footPts=new Array(l),this.headPts=new Array(l),this.rowGammas=new Array(l),this.shedAccum=0;for(let p=0;p<l;p++){const S=e[d[p]],C=Math.max(.8,Math.min(3,S.chordLen*1.1)),z=new Array(y+1),A=new Array(y+1),_=new Array(y).fill(0);for(let W=0;W<=y;W++){const U=W===0?C*.45:C*(.45+W);z[W]=Be(S.teFoot,qe(a,U)),A[W]=Be(S.teHead,qe(a,U))}this.footPts[p]=z,this.headPts[p]=A,this.rowGammas[p]=_}this.initialized=!0}const h=Math.min(.05,c),b=d.reduce((p,S)=>p+e[S].chordLen,0)/Math.max(1,l),u=Math.max(.5,t.trueWindSpeed10),g=Math.max(.06,Math.min(.35,b*1.05/u));this.shedAccum+=h;const m=this.shedAccum>=g;m&&(this.shedAccum=0);for(let p=0;p<l;p++){const S=d[p],C=e[S],z=this.footPts[p],A=this.headPts[p],_=this.rowGammas[p],W=S<n.length&&Number.isFinite(n[S])?n[S]:0,U=Math.max(.35,Math.min(1.4,C.chordLen*.45)),Y=Be(C.teFoot,qe(a,U)),q=Be(C.teHead,qe(a,U));if(m){for(let V=y;V>=2;V--)z[V]=z[V-1],A[V]=A[V-1];for(let V=y-1;V>=1;V--)_[V]=_[V-1]*.93;z[1]=z[0],A[1]=A[0],_[0]=W}else _[0]=_[0]*.7+W*.3;z[0]=Y,A[0]=q;for(let V=1;V<=y;V++){const ee=yn(Math.max(.6,z[V].z),t),T=yn(Math.max(.6,A[V].z),t);z[V]=x(z[V].x+ee.x*h,z[V].y+ee.y*h,Math.max(.35,z[V].z+ee.z*h)),A[V]=x(A[V].x+T.x*h,A[V].y+T.y*h,Math.max(.35,A[V].z+T.z*h));const J=Math.max(4,C.chordLen*(V+2.5)*2.5),P=be(z[V],C.teFoot),F=Ve(P);(F>J||!Number.isFinite(F))&&(z[V]=Be(C.teFoot,qe(a,C.chordLen*(.45+V*1.05))));const M=be(A[V],C.teHead),B=Ve(M);(B>J||!Number.isFinite(B))&&(A[V]=Be(C.teHead,qe(a,C.chordLen*(.45+V*1.05))))}C.r1=z[0],C.r2=A[0]}const f=[],w=[];for(let p=0;p<l;p++){const S=d[p],C=e[S],z=this.footPts[p],A=this.headPts[p],_=this.rowGammas[p];for(let U=0;U<y&&!(f.length>=kt);U++){const Y=_[U];if(Math.abs(Y)<1e-4)continue;const q=U===y-1,V=.14*C.chordLen+.08*(U+1),ee=z[U],T=A[U],J=q?Be(z[U],qe(a,i)):z[U+1],P=q?Be(A[U],qe(a,i)):A[U+1];f.push({r0:ee,r1:J,r2:P,r3:T,gamma:Y,core:V,sailIndex:C.sailIndex})}const W=[Xe(C.teFoot,C.teHead,.5)];for(let U=0;U<=y;U++)W.push(Xe(z[U],A[U],.5));w.push({points:W,gamma:_[0]})}return{wakeRings:f,ribbons:w,teIndices:d}}}function fr(o,e){const n=Math.atan2(o,Math.max(0,e)),t=15*Math.PI/180,a=36*Math.PI/180;if(n<=t)return 1;if(n>=a)return 0;const i=(n-t)/(a-t);return .5*(1+Math.cos(Math.PI*i))}function Ia(o,e,n,t,a,i,s){const c=o.panels.length,r=rn(e,n),d=o.positions.length/3,l=!!o.velocities&&o.velocities.length===o.positions.length,y=new Array(d),h=l?new Array(d):null;for(let f=0;f<d;f++){const w=x(o.positions[f*3],o.positions[f*3+1],o.positions[f*3+2]);if(y[f]=Be(r,Qe(e.quat,w)),h&&o.velocities){const p=x(o.velocities[f*3],o.velocities[f*3+1],o.velocities[f*3+2]);h[f]=Qe(e.quat,p)}}const b=s<-.05,u=(f,w)=>{const p=yn(f.z,t),S=be(f,e.posCG),C=Be(e.velCG,ft(e.omega,S)),z=p.x-C.x,A=p.y-C.y,_=p.z-C.z,W=Math.sqrt(z*z+A*A+_*_);let U=w.x*.25,Y=w.y*.25,q=w.z*.25;const V=Math.sqrt(U*U+Y*Y+q*q),ee=Math.max(.5,W*.3);if(V>ee&&V>1e-6){const T=ee/V;U*=T,Y*=T,q*=T}return x(z-U,A-Y,_-q)},g=x(0,0,0),m=new Array(c);for(let f=0;f<c;f++){const w=o.panels[f],p=w.isSquare&&b,S=y[p?w.v10:w.v00],C=y[p?w.v00:w.v10],z=y[p?w.v01:w.v11],A=y[p?w.v11:w.v01],_=x(.5*(C.x-S.x+z.x-A.x),.5*(C.y-S.y+z.y-A.y),.5*(C.z-S.z+z.z-A.z)),W=x(.5*(A.x-S.x+z.x-C.x),.5*(A.y-S.y+z.y-C.y),.5*(A.z-S.z+z.z-C.z)),U=ft(_,W),Y=Math.max(1e-6,Ve(U)),q=Math.max(.1,Ve(_));let V=qe(U,1/Y),ee=yt(_);const T=Xe(S,C,.25),J=Xe(A,z,.25),P=p?w.iu===0:w.isTrailingEdge,F=p?w.iu<w.nu-1?f+1:-1:w.upstreamPanel;let M,B;P?(M=Be(C,qe(a,i)),B=Be(z,qe(a,i))):(M=Be(S,qe(be(C,S),1.25)),B=Be(A,qe(be(z,A),1.25)));let k,H=g,R=g;if(w.vCenter>=0){const pe=p?w.vMidLeech:w.vMidLuff,ae=p?w.vMidLuff:w.vMidLeech,se=y[w.vCenter],oe=y[ae],le=y[w.vMidFoot],Z=y[w.vMidHead],D=Xe(le,C,.5),$=Xe(se,oe,.5),fe=Xe(Z,z,.5);k=x(.25*D.x+.5*$.x+.25*fe.x,.25*D.y+.5*$.y+.25*fe.y,.25*D.z+.5*$.z+.25*fe.z);const O=x(.5*(C.x-le.x)+(oe.x-se.x)+.5*(z.x-Z.x),.5*(C.y-le.y)+(oe.y-se.y)+.5*(z.y-Z.y),.5*(C.z-le.z)+(oe.z-se.z)+.5*(z.z-Z.z)),E=x(.45*_.x+.55*O.x,.45*_.y+.55*O.y,.45*_.z+.55*O.z),G=ft(E,W),ve=Ve(G);ve>1e-6&&(V=qe(G,1/ve),ee=yt(E)),h&&(H=Xe(h[w.vCenter],h[ae],.5),R=Xe(h[pe],h[w.vCenter],.5))}else{const pe=Xe(S,C,.75),ae=Xe(A,z,.75);if(k=Xe(pe,ae,.5),h){const se=h[p?w.v10:w.v00],oe=h[p?w.v00:w.v10],le=h[p?w.v01:w.v11],Z=h[p?w.v11:w.v01];H=Xe(Xe(se,oe,.75),Xe(Z,le,.75),.5),R=Xe(Xe(se,oe,.25),Xe(Z,le,.25),.5)}}const te=Xe(T,J,.5),re=be(T,J);m[f]={colloc:k,boundMid:te,boundVec:re,r0:T,r1:M,r2:B,r3:J,teFoot:C,teHead:z,normal:V,chordDir:ee,area:Y,chordLen:q,vAppColloc:u(k,H),vAppBound:u(te,R),sailIndex:w.sailIndex,upstreamPanel:F,isTrailingEdge:P}}return{geoms:m,reverseSquare:b}}class Kr{constructor(){v(this,"prevGamma",new Float32Array(0));v(this,"freeWake",new Da);v(this,"capN",0);v(this,"matA",new Float32Array(0));v(this,"rhs",new Float32Array(0));v(this,"shadowFactor",new Float32Array(0));v(this,"bicgScratch",Rn(1));v(this,"r0x",new Float64Array(0));v(this,"r0y",new Float64Array(0));v(this,"r0z",new Float64Array(0));v(this,"r1x",new Float64Array(0));v(this,"r1y",new Float64Array(0));v(this,"r1z",new Float64Array(0));v(this,"r2x",new Float64Array(0));v(this,"r2y",new Float64Array(0));v(this,"r2z",new Float64Array(0));v(this,"r3x",new Float64Array(0));v(this,"r3y",new Float64Array(0));v(this,"r3z",new Float64Array(0));v(this,"sIdx",new Int32Array(0));v(this,"w0x",new Float64Array(kt));v(this,"w0y",new Float64Array(kt));v(this,"w0z",new Float64Array(kt));v(this,"w1x",new Float64Array(kt));v(this,"w1y",new Float64Array(kt));v(this,"w1z",new Float64Array(kt));v(this,"w2x",new Float64Array(kt));v(this,"w2y",new Float64Array(kt));v(this,"w2z",new Float64Array(kt));v(this,"w3x",new Float64Array(kt));v(this,"w3y",new Float64Array(kt));v(this,"w3z",new Float64Array(kt));v(this,"wGam",new Float64Array(kt));v(this,"wCoreCoeff",new Float64Array(kt));v(this,"accX",0);v(this,"accY",0);v(this,"accZ",0)}reset(){this.prevGamma.fill(0),this.freeWake.reset()}ensureCapacity(e){if(e<=this.capN)return;this.capN=Math.max(e,64);const n=this.capN;this.matA=new Float32Array(n*n),this.rhs=new Float32Array(n),this.shadowFactor=new Float32Array(n),this.bicgScratch=Rn(n),this.r0x=new Float64Array(n),this.r0y=new Float64Array(n),this.r0z=new Float64Array(n),this.r1x=new Float64Array(n),this.r1y=new Float64Array(n),this.r1z=new Float64Array(n),this.r2x=new Float64Array(n),this.r2y=new Float64Array(n),this.r2z=new Float64Array(n),this.r3x=new Float64Array(n),this.r3y=new Float64Array(n),this.r3z=new Float64Array(n),this.sIdx=new Int32Array(n)}addBiotSavartSeg(e,n,t,a,i,s,c,r,d,l,y,h){const b=c-a,u=r-i,g=d-s,m=b*b+u*u+g*g;if(m<1e-10)return;const f=e-a,w=n-i,p=t-s,S=e-c,C=n-r,z=t-d,A=Math.sqrt(f*f+w*w+p*p),_=Math.sqrt(S*S+C*C+z*z);if(A<1e-7||_<1e-7)return;const W=w*z-p*C,U=p*S-f*z,Y=f*C-w*S,q=W*W+U*U+Y*Y,V=l*m+1e-5;let ee=q+V;if(y>0){const P=q/m;ee=Math.sqrt(P*P+y)*m+V}const T=(b*f+u*w+g*p)/A-(b*S+u*C+g*z)/_,J=h*lr*T/ee;this.accX+=W*J,this.accY+=U*J,this.accZ+=Y*J}addBiotSavartRing(e,n,t,a,i,s,c,r,d,l,y,h,b,u,g,m,f,w){this.addBiotSavartSeg(e,n,t,a,i,s,c,r,d,m,f,w),this.addBiotSavartSeg(e,n,t,c,r,d,l,y,h,m,f,w),this.addBiotSavartSeg(e,n,t,l,y,h,b,u,g,m,f,w),this.addBiotSavartSeg(e,n,t,b,u,g,a,i,s,m,f,w)}solve(e,n,t,a,i=aa(!0),s=0){const c=e.panels.length,r=rn(n,t),d=Qe(n.quat,x(1,0,0)),l=Qe(n.quat,x(0,1,0)),y=yn(10,a),h=be(y,n.velCG),b=Math.sqrt(h.x*h.x+h.y*h.y+h.z*h.z),u=-$e(h,d),g=-$e(h,l),m=b>.05?Math.atan2(g,u):0;if(c===0||b<.05)return{forceWorld:x(0,0,0),torqueWorld:x(0,0,0),sailForceWorld:x(0,0,0),rigWindageForceWorld:x(0,0,0),panelCp:new Float32Array(c),panelForces:new Float32Array(c*4),gammas:new Float32Array(c),apparentWindSpeed:b,apparentWindAngleRad:m,attachedFraction:1,panelCount:c,wakeRibbons:[]};this.prevGamma.length!==c&&(this.prevGamma=new Float32Array(c),this.freeWake.reset()),this.ensureCapacity(c);const f=yt(x(h.x,h.y,0)),w=i.wakeLength,{geoms:p,reverseSquare:S}=Ia(e,n,t,a,f,w,m);let C=[],z=[];if(i.enableFreeWake&&s>1e-6){const X=this.freeWake.prepareStep(p,this.prevGamma,a,f,w,i.freeWakeRows,s,S);C=X.wakeRings,z=X.ribbons}const A=this.r0x,_=this.r0y,W=this.r0z,U=this.r1x,Y=this.r1y,q=this.r1z,V=this.r2x,ee=this.r2y,T=this.r2z,J=this.r3x,P=this.r3y,F=this.r3z,M=this.sIdx;for(let X=0;X<c;X++){const N=p[X];A[X]=N.r0.x,_[X]=N.r0.y,W[X]=N.r0.z,U[X]=N.r1.x,Y[X]=N.r1.y,q[X]=N.r1.z,V[X]=N.r2.x,ee[X]=N.r2.y,T[X]=N.r2.z,J[X]=N.r3.x,P[X]=N.r3.y,F[X]=N.r3.z,M[X]=N.sailIndex}const B=Math.min(C.length,kt),k=this.w0x,H=this.w0y,R=this.w0z,te=this.w1x,re=this.w1y,pe=this.w1z,ae=this.w2x,se=this.w2y,oe=this.w2z,le=this.w3x,Z=this.w3y,D=this.w3z,$=this.wGam,fe=this.wCoreCoeff,O=.04*.04;for(let X=0;X<B;X++){const N=C[X];k[X]=N.r0.x,H[X]=N.r0.y,R[X]=N.r0.z,te[X]=N.r1.x,re[X]=N.r1.y,pe[X]=N.r1.z,ae[X]=N.r2.x,se[X]=N.r2.y,oe[X]=N.r2.z,le[X]=N.r3.x,Z[X]=N.r3.y,D[X]=N.r3.z,$[X]=N.gamma,fe[X]=O+N.core*N.core}const E=i.freeSurfaceMirror,G=(X,N,Oe,Ce)=>{if(this.accX=0,this.accY=0,this.accZ=0,B===0)return;for(let I=0;I<B;I++){const K=$[I],ce=fe[I];this.addBiotSavartRing(X,N,Oe,k[I],H[I],R[I],te[I],re[I],pe[I],ae[I],se[I],oe[I],le[I],Z[I],D[I],ce,0,K),E&&this.addBiotSavartRing(X,N,Oe,le[I],Z[I],-D[I],ae[I],se[I],-oe[I],te[I],re[I],-pe[I],k[I],H[I],-R[I],ce,0,K)}const L=Math.sqrt(this.accX*this.accX+this.accY*this.accY+this.accZ*this.accZ);if(L>Ce&&L>1e-6){const I=Ce/L;this.accX*=I,this.accY*=I,this.accZ*=I}},ve=this.shadowFactor;if(ve.fill(1,0,c),i.enableWindShadow&&c>1)for(let X=0;X<c;X++){const N=p[X],Oe=Math.sqrt(N.vAppColloc.x*N.vAppColloc.x+N.vAppColloc.y*N.vAppColloc.y+N.vAppColloc.z*N.vAppColloc.z);if(Oe<.1)continue;const Ce=N.vAppColloc.x/Oe,L=N.vAppColloc.y/Oe,I=N.vAppColloc.z/Oe;let K=0;for(let ce=0;ce<c;ce++){const j=p[ce];if(j.sailIndex===N.sailIndex)continue;const Me=N.colloc.x-j.colloc.x,De=N.colloc.y-j.colloc.y,We=N.colloc.z-j.colloc.z,Ye=Me*Ce+De*L+We*I;if(Ye<=.4||Ye>38)continue;const vt=Me-Ce*Ye,at=De-L*Ye,Ie=We-I*Ye,St=vt*vt+at*at+Ie*Ie,Ct=Math.sqrt(j.area)*1.15+.14*Ye,bt=Ct*Ct;if(St<bt){const Tt=Math.abs(j.normal.x*Ce+j.normal.y*L+j.normal.z*I),Gt=1-St/bt,Yt=1/(1+.08*Ye);K+=.22*Tt*Gt*Yt}}ve[X]=1-Math.min(.52,K)}const ne=this.matA,ye=this.rhs,we=da*da,de=we*we;for(let X=0;X<c;X++){const N=p[X];if(E){const Ie=Math.max(0,Math.min(1,(N.colloc.z-.05)/.35));ve[X]*=Ie}const Oe=X*c,Ce=ve[X],L=N.vAppColloc.x*Ce,I=N.vAppColloc.y*Ce,K=N.vAppColloc.z*Ce,ce=Math.sqrt(L*L+I*I+K*K),j=N.colloc.x,Me=N.colloc.y,De=N.colloc.z,We=N.normal.x,Ye=N.normal.y,vt=N.normal.z;G(j,Me,De,ce*.75),ye[X]=-((L+this.accX)*We+(I+this.accY)*Ye+(K+this.accZ)*vt);const at=N.sailIndex;for(let Ie=0;Ie<c;Ie++){const St=M[Ie]===at?0:de;this.accX=0,this.accY=0,this.accZ=0,this.addBiotSavartRing(j,Me,De,A[Ie],_[Ie],W[Ie],U[Ie],Y[Ie],q[Ie],V[Ie],ee[Ie],T[Ie],J[Ie],P[Ie],F[Ie],O,St,1),E&&this.addBiotSavartRing(j,Me,De,J[Ie],P[Ie],-F[Ie],V[Ie],ee[Ie],-T[Ie],U[Ie],Y[Ie],-q[Ie],A[Ie],_[Ie],-W[Ie],O,0,1);let Ct=this.accX*We+this.accY*Ye+this.accZ*vt;if(X===Ie){let bt=0;for(let Tt=0;Tt<c;Tt++){const Gt=p[Tt];if(Gt.sailIndex===at)continue;const Yt=j-Gt.colloc.x,jt=Me-Gt.colloc.y,$t=De-Gt.colloc.z,Nt=Math.sqrt(Yt*Yt+jt*jt+$t*$t);if(Nt<ha){const nn=1-Nt/ha;nn>bt&&(bt=nn)}}bt>0&&(Ct*=1+.18*bt*bt)}ne[Oe+Ie]=Ct}}const ie=new Float32Array(this.prevGamma);Ta(ne,ye,ie,c,i.solverIterations,1e-5,this.bicgScratch);let Ae=!0;for(let X=0;X<c;X++)(!Number.isFinite(ie[X])||Math.abs(ie[X])>1e5)&&(Ae=!1,ie[X]=0);Ae?this.prevGamma.set(ie):this.prevGamma.fill(0);const ge=new Float32Array(c),ze=new Float32Array(c*4),Pe=.5*un*b*b;let Q=0,me=0,Fe=0,he=0,Te=0,Ge=0,xe=0,ke=0;const Ne=n.posCG.x,Le=n.posCG.y,nt=n.posCG.z;for(let X=0;X<c;X++){const N=p[X],Oe=ve[X],Ce=N.vAppBound.x*Oe,L=N.vAppBound.y*Oe,I=N.vAppBound.z*Oe,K=Math.sqrt(Ce*Ce+L*L+I*I),ce=N.upstreamPanel>=0?ie[N.upstreamPanel]:0,j=6*K*Math.sqrt(Math.max(1e-4,N.area)),Me=Math.max(-j,Math.min(j,ie[X]-ce)),De=N.boundMid.x,We=N.boundMid.y,Ye=N.boundMid.z,vt=N.sailIndex;this.accX=0,this.accY=0,this.accZ=0;for(let Se=0;Se<c;Se++){const ct=ie[Se];if(!(Math.abs(ct)<1e-9)){if(Se===X)this.addBiotSavartSeg(De,We,Ye,A[Se],_[Se],W[Se],U[Se],Y[Se],q[Se],O,0,ct),this.addBiotSavartSeg(De,We,Ye,U[Se],Y[Se],q[Se],V[Se],ee[Se],T[Se],O,0,ct),this.addBiotSavartSeg(De,We,Ye,V[Se],ee[Se],T[Se],J[Se],P[Se],F[Se],O,0,ct);else{const Ft=M[Se]===vt?0:de;this.addBiotSavartRing(De,We,Ye,A[Se],_[Se],W[Se],U[Se],Y[Se],q[Se],V[Se],ee[Se],T[Se],J[Se],P[Se],F[Se],O,Ft,ct)}E&&this.addBiotSavartRing(De,We,Ye,J[Se],P[Se],-F[Se],V[Se],ee[Se],-T[Se],U[Se],Y[Se],-q[Se],A[Se],_[Se],-W[Se],O,0,ct)}}let at=this.accX,Ie=this.accY,St=this.accZ;G(De,We,Ye,K*.75),at+=this.accX,Ie+=this.accY,St+=this.accZ;const Ct=Math.sqrt(at*at+Ie*Ie+St*St),bt=K*.9;if(Ct>bt&&Ct>1e-6){const Se=bt/Ct;at*=Se,Ie*=Se,St*=Se}const Tt=Ce+at,Gt=L+Ie,Yt=I+St,jt=un*Me,$t=(Gt*N.boundVec.z-Yt*N.boundVec.y)*jt,Nt=(Yt*N.boundVec.x-Tt*N.boundVec.z)*jt,nn=(Tt*N.boundVec.y-Gt*N.boundVec.x)*jt,ue=N.normal.x,_e=N.normal.y,Ee=N.normal.z,Ue=Ce*ue+L*_e+I*Ee;let Ke=1,lt=0,rt=0,Re=0;if(i.enableStallSeparation&&K>.05){const Se=Ce*N.chordDir.x+L*N.chordDir.y+I*N.chordDir.z;Ke=fr(Math.abs(Ue)/K,Se/K);const ct=.5*un*1.38*K*Ue*N.area;lt=ue*ct,rt=_e*ct,Re=Ee*ct}const wt=Ce-ue*Ue,ut=L-_e*Ue,pt=I-Ee*Ue,mt=Math.sqrt(wt*wt+ut*ut+pt*pt),st=.5*un*.014*mt*N.area,Je=Ke*$t+(1-Ke)*lt+wt*st,Ze=Ke*Nt+(1-Ke)*rt+ut*st,it=Ke*nn+(1-Ke)*Re+pt*st,dt=Je*ue+Ze*_e+it*Ee;ge[X]=Pe>1e-4?Math.max(-3,Math.min(3,dt/(Pe*N.area))):0,ze[X*4+0]=Je,ze[X*4+1]=Ze,ze[X*4+2]=it,ze[X*4+3]=K;const gt=De-Ne,ht=We-Le,Bt=Ye-nt;Q+=Je,me+=Ze,Fe+=it,he+=ht*it-Bt*Ze,Te+=Bt*Je-gt*it,Ge+=gt*Ze-ht*Je,xe+=Ke*N.area,ke+=N.area}let He=x(0,0,0),je=x(0,0,0);if(i.enableRigWindage&&e.rigWindageArea>0){const X=Be(r,Qe(n.quat,x(0,0,e.rigWindageZ))),N=yn(X.z,a),Oe=be(X,n.posCG),Ce=be(N,Be(n.velCG,ft(n.omega,Oe))),L=Ve(Ce);He=qe(Ce,.5*un*1.15*L*e.rigWindageArea),je=ft(Oe,He)}return{forceWorld:x(Q+He.x,me+He.y,Fe+He.z),torqueWorld:x(he+je.x,Te+je.y,Ge+je.z),sailForceWorld:x(Q,me,Fe),rigWindageForceWorld:He,panelCp:ge,panelForces:ze,gammas:ie,apparentWindSpeed:b,apparentWindAngleRad:m,attachedFraction:ke>1e-5?xe/ke:1,panelCount:c,wakeRibbons:z}}}const ur=`// GPU Two-Way Coupled 3D Unsteady Vortex-Ring Lattice (UVLM) + Free Vortex Wake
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
`,Zt=256,pa=Math.ceil(Zt/64),Un=44,Ln=16,ga=12;class Xr{constructor(e){v(this,"panelCpBuffer");v(this,"freeWake",new Da);v(this,"device");v(this,"uniformBuffer");v(this,"uniformData",new Float32Array(ga));v(this,"panelsBuffer");v(this,"matABuffer");v(this,"workVecsBuffer");v(this,"scalarsBuffer");v(this,"wgOutBuffer");v(this,"panelForcesBuffer");v(this,"wakeRingsBuffer");v(this,"wgReadbackBuffer");v(this,"gammaReadbackBuffer");v(this,"forcesReadbackBuffer");v(this,"bg0");v(this,"pShadowRhs");v(this,"pAssemble");v(this,"pBicgInit");v(this,"pBicgInitScalars");v(this,"pBicgUpdateP");v(this,"pBicgMatvecV");v(this,"pBicgReduceAlpha");v(this,"pBicgUpdateS");v(this,"pBicgMatvecT");v(this,"pBicgReduceOmega");v(this,"pBicgStepXR");v(this,"pBicgReduceRho");v(this,"pComputeForces");v(this,"panelUpload",new Float32Array(Zt*Un));v(this,"wakeUpload",new Float32Array(kt*Ln));v(this,"prevGamma",new Float32Array(Zt));v(this,"prevPanelCount",0);v(this,"solveQueue",Promise.resolve());v(this,"destroyed",!1);this.device=e;const n=e.createShaderModule({label:"AeroUVLM 3D Sail Shaders",code:ur});n.getCompilationInfo().then(c=>{for(const r of c.messages)r.type==="error"&&console.error(`[WGSL aeroVlm.wgsl:${r.lineNum}:${r.linePos}] ${r.message}`)});const t=(c,r,d)=>e.createBuffer({label:c,size:r,usage:d});this.uniformBuffer=t("Aero Uniforms",ga*4,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),this.panelsBuffer=t("Aero Panels",Zt*Un*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.matABuffer=t("Aero MatA",Zt*Zt*4,GPUBufferUsage.STORAGE),this.workVecsBuffer=t("Aero WorkVecs (10xN)",10*Zt*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.scalarsBuffer=t("Aero Scalars",32,GPUBufferUsage.STORAGE),this.panelCpBuffer=t("Aero PanelCp",Zt*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.wgOutBuffer=t("Aero WG Out",pa*8*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),this.panelForcesBuffer=t("Aero PanelForces",Zt*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),this.wakeRingsBuffer=t("Aero WakeRings",kt*Ln*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.wgReadbackBuffer=t("Aero WG Readback",pa*8*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.gammaReadbackBuffer=t("Aero Gamma Readback",Zt*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.forcesReadbackBuffer=t("Aero Forces Readback",Zt*16,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const a=e.createBindGroupLayout({label:"AeroUVLM Layout (8 Storage Buffers)",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:8,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}}]});this.bg0=e.createBindGroup({layout:a,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.matABuffer}},{binding:3,resource:{buffer:this.workVecsBuffer}},{binding:4,resource:{buffer:this.scalarsBuffer}},{binding:5,resource:{buffer:this.panelCpBuffer}},{binding:6,resource:{buffer:this.wgOutBuffer}},{binding:7,resource:{buffer:this.panelForcesBuffer}},{binding:8,resource:{buffer:this.wakeRingsBuffer}}]});const i=e.createPipelineLayout({bindGroupLayouts:[a]}),s=c=>e.createComputePipeline({label:`Aero:${c}`,layout:i,compute:{module:n,entryPoint:c}});this.pShadowRhs=s("computeShadowAndRhs"),this.pAssemble=s("assembleVlmMatrix"),this.pBicgInit=s("bicgInit"),this.pBicgInitScalars=s("bicgInitScalars"),this.pBicgUpdateP=s("bicgUpdateP"),this.pBicgMatvecV=s("bicgMatvecV"),this.pBicgReduceAlpha=s("bicgReduceAlpha"),this.pBicgUpdateS=s("bicgUpdateS"),this.pBicgMatvecT=s("bicgMatvecT"),this.pBicgReduceOmega=s("bicgReduceOmega"),this.pBicgStepXR=s("bicgStepXR"),this.pBicgReduceRho=s("bicgReduceRho"),this.pComputeForces=s("computeSailForces")}reset(){this.prevGamma.fill(0),this.freeWake.reset(),this.device.queue.writeBuffer(this.panelCpBuffer,0,new Float32Array(Zt))}uploadCpuCp(e){const n=Math.min(Zt,e.length);this.device.queue.writeBuffer(this.panelCpBuffer,0,e.subarray(0,n))}solve(e,n,t,a,i=aa(!0),s=0){const c=async()=>{const d=Math.min(Zt,e.panels.length),l=rn(n,t),y=Qe(n.quat,x(1,0,0)),h=Qe(n.quat,x(0,1,0)),b=yn(10,a),u=be(b,n.velCG),g=Math.hypot(u.x,u.y,u.z),m=g>.05?Math.atan2(-$e(u,h),-$e(u,y)):0;if(this.destroyed||d===0||g<.05)return{forceWorld:x(0,0,0),torqueWorld:x(0,0,0),sailForceWorld:x(0,0,0),rigWindageForceWorld:x(0,0,0),panelCp:new Float32Array(d),panelForces:new Float32Array(d*4),gammas:new Float32Array(d),apparentWindSpeed:g,apparentWindAngleRad:m,attachedFraction:1,panelCount:d,wakeRibbons:[]};this.prevPanelCount!==d&&(this.prevGamma.fill(0),this.freeWake.reset(),this.prevPanelCount=d);const f=yt(x(u.x,u.y,0)),w=i.wakeLength,{geoms:p,reverseSquare:S}=Ia(e,n,t,a,f,w,m);let C=[],z=[];if(i.enableFreeWake&&s>1e-6){const O=this.freeWake.prepareStep(p,this.prevGamma,a,f,w,i.freeWakeRows,s,S);C=O.wakeRings,z=O.ribbons}const A=this.panelUpload;for(let O=0;O<d;O++){const E=p[O],G=O*Un;A[G+0]=E.colloc.x,A[G+1]=E.colloc.y,A[G+2]=E.colloc.z,A[G+3]=E.area,A[G+4]=E.boundMid.x,A[G+5]=E.boundMid.y,A[G+6]=E.boundMid.z,A[G+7]=E.sailIndex,A[G+8]=E.boundVec.x,A[G+9]=E.boundVec.y,A[G+10]=E.boundVec.z,A[G+11]=E.upstreamPanel,A[G+12]=E.r0.x,A[G+13]=E.r0.y,A[G+14]=E.r0.z,A[G+15]=0,A[G+16]=E.r1.x,A[G+17]=E.r1.y,A[G+18]=E.r1.z,A[G+19]=0,A[G+20]=E.r2.x,A[G+21]=E.r2.y,A[G+22]=E.r2.z,A[G+23]=0,A[G+24]=E.r3.x,A[G+25]=E.r3.y,A[G+26]=E.r3.z,A[G+27]=0,A[G+28]=E.normal.x,A[G+29]=E.normal.y,A[G+30]=E.normal.z,A[G+31]=0,A[G+32]=E.chordDir.x,A[G+33]=E.chordDir.y,A[G+34]=E.chordDir.z,A[G+35]=0,A[G+36]=E.vAppColloc.x,A[G+37]=E.vAppColloc.y,A[G+38]=E.vAppColloc.z,A[G+39]=0,A[G+40]=E.vAppBound.x,A[G+41]=E.vAppBound.y,A[G+42]=E.vAppBound.z,A[G+43]=0}const _=Math.min(kt,C.length);if(_>0){const O=this.wakeUpload;for(let E=0;E<_;E++){const G=C[E],ve=E*Ln;O[ve+0]=G.r0.x,O[ve+1]=G.r0.y,O[ve+2]=G.r0.z,O[ve+3]=G.gamma,O[ve+4]=G.r1.x,O[ve+5]=G.r1.y,O[ve+6]=G.r1.z,O[ve+7]=G.core,O[ve+8]=G.r2.x,O[ve+9]=G.r2.y,O[ve+10]=G.r2.z,O[ve+11]=G.sailIndex,O[ve+12]=G.r3.x,O[ve+13]=G.r3.y,O[ve+14]=G.r3.z,O[ve+15]=0}this.device.queue.writeBuffer(this.wakeRingsBuffer,0,O.subarray(0,_*Ln))}const W=.5*un*g*g,U=this.uniformData;U[0]=d,U[1]=i.freeSurfaceMirror?1:0,U[2]=i.enableStallSeparation?1:0,U[3]=i.enableWindShadow?1:0,U[4]=n.posCG.x,U[5]=n.posCG.y,U[6]=n.posCG.z,U[7]=un,U[8]=W,U[9]=_,U[10]=0,U[11]=0,this.device.queue.writeBuffer(this.uniformBuffer,0,U),this.device.queue.writeBuffer(this.panelsBuffer,0,A.subarray(0,d*Un)),this.device.queue.writeBuffer(this.workVecsBuffer,0,this.prevGamma.subarray(0,d));const Y=this.device.createCommandEncoder({label:"AeroUVLM 3D Sail Solve"}),q=Y.beginComputePass();q.setBindGroup(0,this.bg0);const V=Math.ceil(d/64),ee=Math.ceil(d/8);q.setPipeline(this.pShadowRhs),q.dispatchWorkgroups(V),q.setPipeline(this.pAssemble),q.dispatchWorkgroups(ee,ee),q.setPipeline(this.pBicgInit),q.dispatchWorkgroups(V),q.setPipeline(this.pBicgInitScalars),q.dispatchWorkgroups(1);const T=Math.min(20,Math.max(10,i.solverIterations));for(let O=0;O<T;O++)q.setPipeline(this.pBicgUpdateP),q.dispatchWorkgroups(V),q.setPipeline(this.pBicgMatvecV),q.dispatchWorkgroups(V),q.setPipeline(this.pBicgReduceAlpha),q.dispatchWorkgroups(1),q.setPipeline(this.pBicgUpdateS),q.dispatchWorkgroups(V),q.setPipeline(this.pBicgMatvecT),q.dispatchWorkgroups(V),q.setPipeline(this.pBicgReduceOmega),q.dispatchWorkgroups(1),q.setPipeline(this.pBicgStepXR),q.dispatchWorkgroups(V),q.setPipeline(this.pBicgReduceRho),q.dispatchWorkgroups(1);q.setPipeline(this.pComputeForces),q.dispatchWorkgroups(V),q.end();const J=V*8*4,P=d*4,F=d*16;Y.copyBufferToBuffer(this.wgOutBuffer,0,this.wgReadbackBuffer,0,J),Y.copyBufferToBuffer(this.workVecsBuffer,0,this.gammaReadbackBuffer,0,P),Y.copyBufferToBuffer(this.panelForcesBuffer,0,this.forcesReadbackBuffer,0,F),this.device.queue.submit([Y.finish()]);try{await Promise.all([this.wgReadbackBuffer.mapAsync(GPUMapMode.READ,0,J),this.gammaReadbackBuffer.mapAsync(GPUMapMode.READ,0,P),this.forcesReadbackBuffer.mapAsync(GPUMapMode.READ,0,F)])}catch{return{forceWorld:x(0,0,0),torqueWorld:x(0,0,0),sailForceWorld:x(0,0,0),rigWindageForceWorld:x(0,0,0),panelCp:new Float32Array(0),panelForces:new Float32Array(d*4),gammas:new Float32Array(d),apparentWindSpeed:g,apparentWindAngleRad:m,attachedFraction:1,panelCount:d,wakeRibbons:[]}}if(this.destroyed){try{this.wgReadbackBuffer.unmap()}catch{}try{this.gammaReadbackBuffer.unmap()}catch{}try{this.forcesReadbackBuffer.unmap()}catch{}return{forceWorld:x(0,0,0),torqueWorld:x(0,0,0),sailForceWorld:x(0,0,0),rigWindageForceWorld:x(0,0,0),panelCp:new Float32Array(0),panelForces:new Float32Array(d*4),gammas:new Float32Array(d),apparentWindSpeed:g,apparentWindAngleRad:m,attachedFraction:1,panelCount:d,wakeRibbons:[]}}const M=new Float32Array(this.wgReadbackBuffer.getMappedRange(0,J)),B=new Float32Array(this.gammaReadbackBuffer.getMappedRange(0,P)),k=new Float32Array(this.forcesReadbackBuffer.getMappedRange(0,F));let H=0,R=0,te=0,re=0,pe=0,ae=0,se=0,oe=0;for(let O=0;O<V;O++){const E=O*8;H+=M[E+0],R+=M[E+1],te+=M[E+2],re+=M[E+3],pe+=M[E+4],ae+=M[E+5],se+=M[E+6],oe+=M[E+7]}const le=new Float32Array(d),Z=new Float32Array(d*4);let D=Number.isFinite(H)&&Number.isFinite(R)&&Number.isFinite(te)&&Number.isFinite(pe)&&Number.isFinite(ae)&&Number.isFinite(se);for(let O=0;O<d;O++){const E=B[O];Number.isFinite(E)&&Math.abs(E)<1e5?le[O]=E:(D=!1,le[O]=0);const G=k[O*4+0],ve=k[O*4+1],ne=k[O*4+2],ye=k[O*4+3];Number.isFinite(G)&&Number.isFinite(ve)&&Number.isFinite(ne)&&Number.isFinite(ye)&&(Z[O*4+0]=G,Z[O*4+1]=ve,Z[O*4+2]=ne,Z[O*4+3]=ye)}D?this.prevGamma.set(le,0):(this.prevGamma.fill(0),H=0,R=0,te=0,pe=0,ae=0,se=0,Z.fill(0)),this.wgReadbackBuffer.unmap(),this.gammaReadbackBuffer.unmap(),this.forcesReadbackBuffer.unmap();let $=x(0,0,0),fe=x(0,0,0);if(i.enableRigWindage&&e.rigWindageArea>0){const O=Be(l,Qe(n.quat,x(0,0,e.rigWindageZ))),E=yn(O.z,a),G=be(O,n.posCG),ve=be(E,Be(n.velCG,ft(n.omega,G))),ne=Ve(ve);$=qe(ve,.5*un*1.15*ne*e.rigWindageArea),fe=ft(G,$)}return{forceWorld:x(H+$.x,R+$.y,te+$.z),torqueWorld:x(pe+fe.x,ae+fe.y,se+fe.z),sailForceWorld:x(H,R,te),rigWindageForceWorld:$,panelCp:new Float32Array(0),panelForces:Z,gammas:le,apparentWindSpeed:g,apparentWindAngleRad:m,attachedFraction:oe>1e-5?re/oe:1,panelCount:d,wakeRibbons:z}},r=this.solveQueue.then(c,c);return this.solveQueue=r.catch(()=>{}),r}destroy(){this.destroyed=!0}}function dr(o=0){const e=(n,t,a,i)=>{const s=n*Math.PI/180;return{dirX:Math.cos(s),dirY:Math.sin(s),amplitude:t,wavelength:a,phase:i}};return{waveScale:o,waves:[e(65,.55,42,0),e(105,.3,24,1.3),e(30,.18,15,2.7),e(145,.1,9.5,4.1)]}}function qn(o,e,n,t){if(t.waveScale<=1e-6)return 0;let a=0;for(let i=0;i<t.waves.length;i++){const s=t.waves[i],c=s.amplitude*t.waveScale;if(c<=1e-6)continue;const r=2*Math.PI/s.wavelength,d=Math.sqrt(Xt*r),l=r*(s.dirX*o+s.dirY*e)-d*n+s.phase;a+=c*Math.cos(l)}return a}function Ua(o,e,n,t){if(t.waveScale<=1e-6)return x(0,0,0);let a=0,i=0,s=0;for(let c=0;c<t.waves.length;c++){const r=t.waves[c],d=r.amplitude*t.waveScale;if(d<=1e-6)continue;const l=2*Math.PI/r.wavelength,y=Math.sqrt(Xt*l),h=l*(r.dirX*o+r.dirY*e)-y*n+r.phase,b=Math.cos(h),u=Math.sin(h),g=d*y;a+=g*r.dirX*b,i+=g*r.dirY*b,s+=g*u}return x(a,i,s)}function ra(o,e=new Float32Array(32)){e.fill(0);const n=Math.min(4,o.waves.length);for(let t=0;t<n;t++){const a=o.waves[t],i=a.amplitude*o.waveScale,s=2*Math.PI/a.wavelength,c=Math.sqrt(Xt*s);e[t*8+0]=a.dirX,e[t*8+1]=a.dirY,e[t*8+2]=i,e[t*8+3]=s,e[t*8+4]=c,e[t*8+5]=a.phase,e[t*8+6]=0,e[t*8+7]=0}return e}const hr=119e-8;function Yr(o,e,n=.15){const t=Math.max(2e5,Math.abs(o)*Math.max(1,e)/hr),a=Math.log10(t),i=Math.max(1,a-2);return .075/(i*i)*(1+n)}function La(o=!0,e=!1){return{enabled:o,cnPush:.75,cnPull:.35,cLinNormal:240,cfTangent:.0035,cLinTangent:16,wakeEnabled:e,longitudinalFormScale:e?.08:1}}function ma(o,e,n,t,a,i=La(!0,!1),s=!1,c){const r=rn(e,n),d=dn,l=d*Xt,{positions:y,indices:h,triangleCount:b}=o,u=Qe(e.quat,x(1,0,0)),g=s?new Float32Array(b*4):void 0;let m=0,f=0,w=0,p=0,S=0,C=0,z=0,A=0,_=0,W=0,U=0,Y=0,q=0,V=0,ee=0,T=0,J=0;const P=(M,B,k,H,R,te,re,pe,ae)=>{const se=be(B,M),oe=be(k,M),le=ft(se,oe),Z=Ve(le);if(Z<1e-10)return{area:0,meanP:0,dragMag:0};const D=.5*Z,$=1/Z,fe=le.x*$,O=le.y*$,E=le.z*$,G=H+R+te,ve=G/3,ne=l*ve,ye=-ne*D,we=ye*fe,de=ye*O,ie=ye*E;let Ae,ge,ze;if(G>1e-9){const xe=2*H+R+te,ke=H+2*R+te,Ne=H+R+2*te,Le=1/(4*G);Ae=(xe*M.x+ke*B.x+Ne*k.x)*Le,ge=(xe*M.y+ke*B.y+Ne*k.y)*Le,ze=(xe*M.z+ke*B.z+Ne*k.z)*Le}else Ae=(M.x+B.x+k.x)/3,ge=(M.y+B.y+k.y)/3,ze=(M.z+B.z+k.z)/3;const Pe=Ae-e.posCG.x,Q=ge-e.posCG.y,me=ze-e.posCG.z;m+=we,f+=de,w+=ie,p+=Q*ie-me*de,S+=me*we-Pe*ie,C+=Pe*de-Q*we,U+=ie,q+=D;const Fe=-D*ve*E;Y+=Fe,V+=Ae*Fe,ee+=ge*Fe;const he=(H*H+R*R+te*te+H*R+R*te+te*H)/6,Te=(re+pe+ae)/3;T+=D*E*(-Te*ve+.5*he);let Ge=0;if(i.enabled){const xe=(M.x+B.x+k.x)/3,ke=(M.y+B.y+k.y)/3,Ne=(M.z+B.z+k.z)/3,Le=xe-e.posCG.x,nt=ke-e.posCG.y,He=Ne-e.posCG.z,je=Ua(xe,ke,a,t),X=e.velCG.x+(e.omega.y*He-e.omega.z*nt)-je.x,N=e.velCG.y+(e.omega.z*Le-e.omega.x*He)-je.y,Oe=e.velCG.z+(e.omega.x*nt-e.omega.y*Le)-je.z,Ce=X*fe+N*O+Oe*E,L=X*u.x+N*u.y+Oe*u.z,I=fe*u.x+O*u.y+E*u.z,K=L*I,j=Ce-K+i.longitudinalFormScale*K,Me=j>=0?i.cnPush:i.cnPull,De=-(.5*d*Me*Math.abs(j)*j+i.cLinNormal*j)*D,We=X-Ce*fe,Ye=N-Ce*O,vt=Oe-Ce*E,at=Math.hypot(We,Ye,vt),Ie=We*u.x+Ye*u.y+vt*u.z,St=Ie*u.x,Ct=Ie*u.y,bt=Ie*u.z,Tt=We-St,Gt=Ye-Ct,Yt=vt-bt,jt=-(.5*d*i.cfTangent*at)*D,$t=-(i.cLinTangent*.03)*D,Nt=-i.cLinTangent*D,nn=De*fe+jt*We+$t*St+Nt*Tt,ue=De*O+jt*Ye+$t*Ct+Nt*Gt,_e=De*E+jt*vt+$t*bt+Nt*Yt;Ge=Math.hypot(nn,ue,_e),W+=-(nn*u.x+ue*u.y+_e*u.z),m+=nn,f+=ue,w+=_e,p+=nt*_e-He*ue,S+=He*nn-Le*_e,C+=Le*ue-nt*nn}return{area:D,meanP:ne,dragMag:Ge}};for(let M=0;M<b;M++){const B=h[M*3],k=h[M*3+1],H=h[M*3+2],R=Be(r,Qe(e.quat,x(y[B*3],y[B*3+1],y[B*3+2]))),te=Be(r,Qe(e.quat,x(y[k*3],y[k*3+1],y[k*3+2]))),re=Be(r,Qe(e.quat,x(y[H*3],y[H*3+1],y[H*3+2]))),pe=qn(R.x,R.y,a,t),ae=qn(te.x,te.y,a,t),se=qn(re.x,re.y,a,t),oe=pe-R.z,le=ae-te.z,Z=se-re.z,D=oe>0?1:0,$=le>0?1:0,fe=Z>0?1:0,O=D+$+fe;if(O===0)continue;J++;const E=ft(be(te,R),be(re,R)),G=Ve(E),ve=.5*G;let ne=0,ye=0,we=0;if(O===3){const de=P(R,te,re,oe,le,Z,pe,ae,se);ne=de.area,ye=de.meanP*de.area,we=de.dragMag}else if(O===1){let de=R,ie=te,Ae=re,ge=oe,ze=le,Pe=Z,Q=pe,me=ae,Fe=se;$===1?(de=te,ie=re,Ae=R,ge=le,ze=Z,Pe=oe,Q=ae,me=se,Fe=pe):fe===1&&(de=re,ie=R,Ae=te,ge=Z,ze=oe,Pe=le,Q=se,me=pe,Fe=ae);const he=ge/(ge-ze),Te=ge/(ge-Pe),Ge=Xe(de,ie,he),xe=Xe(de,Ae,Te),ke=Q+(me-Q)*he,Ne=Q+(Fe-Q)*Te,Le=P(de,Ge,xe,ge,0,0,Q,ke,Ne);ne=Le.area,ye=Le.meanP*Le.area,we=Le.dragMag}else{let de=R,ie=te,Ae=re,ge=oe,ze=le,Pe=Z,Q=pe,me=ae,Fe=se;$===0?(de=te,ie=re,Ae=R,ge=le,ze=Z,Pe=oe,Q=ae,me=se,Fe=pe):fe===0&&(de=re,ie=R,Ae=te,ge=Z,ze=oe,Pe=le,Q=se,me=pe,Fe=ae);const he=ge/(ge-ze),Te=ge/(ge-Pe),Ge=Xe(de,ie,he),xe=Xe(de,Ae,Te),ke=Q+(me-Q)*he,Ne=Q+(Fe-Q)*Te,Le=P(Ge,ie,Ae,0,ze,Pe,ke,me,Fe),nt=P(Ge,Ae,xe,0,Pe,0,ke,Fe,Ne);ne=Le.area+nt.area,ye=Le.meanP*Le.area+nt.meanP*nt.area,we=Le.dragMag+nt.dragMag}if(i.wakeEnabled&&c&&G>1e-10){const de=E.x/G,ie=E.y/G,Ae=E.z/G,ge=(R.x+te.x+re.x)/3,ze=(R.y+te.y+re.y)/3,Pe=(R.z+te.z+re.z)/3,Q=(pe+ae+se)/3,me=Math.max(0,Q-Pe),Fe=c.sampleWakeAtDepth(ge,ze,me),he=-l*Fe*ne,Te=he*de,Ge=he*ie,xe=he*Ae,ke=ge-e.posCG.x,Ne=ze-e.posCG.y,Le=Pe-e.posCG.z;z+=Te,A+=Ge,_+=xe,m+=Te,f+=Ge,w+=xe,p+=Ne*xe-Le*Ge,S+=Le*Te-ke*xe,C+=ke*Ge-Ne*Te}g&&(g[M*4+0]=ve>1e-10?Math.min(1,ne/ve):0,g[M*4+1]=ne>1e-10?ye/ne:0,g[M*4+2]=ne,g[M*4+3]=we)}const F=Y>1e-6?x(V/Y,ee/Y,T/Y):{...e.posCG};return{forceWorld:x(m,f,w),torqueWorld:x(p,S,C),buoyancyForceZ:U,waveForceWorld:x(z,A,_),viscousDragN:W,submergedVolume:Y,wettedArea:q,centerOfBuoyancyWorld:F,submergedTriCount:J,triMetrics:g}}const pr=`// Exact clipped-triangle 3D hydrostatics + ITTC-57 viscous friction + zero-copy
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
`,gr=64,va=64,jn=16;class Zr{constructor(e,n){v(this,"device");v(this,"pipeline");v(this,"bindGroupLayout");v(this,"uniformBuffer");v(this,"uniformData",new Float32Array(va));v(this,"waveScratch",new Float32Array(32));v(this,"vertexBuffer");v(this,"triIndexBuffer");v(this,"wgSumsBuffer");v(this,"readbackBuffer");v(this,"triMetricsBuffer");v(this,"wakeEtaBandsBuffer");v(this,"bindGroup");v(this,"triangleCount",0);v(this,"numWorkgroups",0);v(this,"computeQueue",Promise.resolve());this.device=e,this.wakeEtaBandsBuffer=n;const t=e.createShaderModule({label:"Hydrostatics Compute Shader",code:pr});this.bindGroupLayout=e.createBindGroupLayout({label:"Hydrostatics BindGroupLayout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}}]}),this.pipeline=e.createComputePipeline({label:"Hydrostatics Compute Pipeline",layout:e.createPipelineLayout({bindGroupLayouts:[this.bindGroupLayout]}),compute:{module:t,entryPoint:"main"}}),this.uniformBuffer=e.createBuffer({label:"Hydrostatics Uniforms",size:va*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})}updateVertexPositions(e){if(!this.vertexBuffer)return;const n=e.positions.length/3,t=new Float32Array(n*4);for(let a=0;a<n;a++)t[a*4+0]=e.positions[a*3+0],t[a*4+1]=e.positions[a*3+1],t[a*4+2]=e.positions[a*3+2];this.device.queue.writeBuffer(this.vertexBuffer,0,t)}uploadMesh(e){const n=[this.vertexBuffer,this.triIndexBuffer,this.wgSumsBuffer,this.readbackBuffer,this.triMetricsBuffer].filter(c=>!!c);n.length>0&&this.computeQueue.finally(()=>{for(const c of n)c.destroy()});const t=e.positions.length/3;this.triangleCount=e.triangleCount,this.numWorkgroups=Math.max(1,Math.ceil(this.triangleCount/gr));const a=new Float32Array(t*4);for(let c=0;c<t;c++)a[c*4+0]=e.positions[c*3+0],a[c*4+1]=e.positions[c*3+1],a[c*4+2]=e.positions[c*3+2];const i=new Uint32Array(this.triangleCount*4);for(let c=0;c<this.triangleCount;c++)i[c*4+0]=e.indices[c*3+0],i[c*4+1]=e.indices[c*3+1],i[c*4+2]=e.indices[c*3+2];this.vertexBuffer=this.device.createBuffer({label:"Hydro Vertices",size:a.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.vertexBuffer,0,a),this.triIndexBuffer=this.device.createBuffer({label:"Hydro Triangles",size:i.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.triIndexBuffer,0,i);const s=this.numWorkgroups*jn*4;this.wgSumsBuffer=this.device.createBuffer({label:"Hydro Workgroup Sums",size:s,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),this.readbackBuffer=this.device.createBuffer({label:"Hydro Readback",size:s,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),this.triMetricsBuffer=this.device.createBuffer({label:"Hydro Per-Triangle Metrics",size:Math.max(16,this.triangleCount*4*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.bindGroup=this.device.createBindGroup({label:"Hydrostatics BindGroup",layout:this.bindGroupLayout,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertexBuffer}},{binding:2,resource:{buffer:this.triIndexBuffer}},{binding:3,resource:{buffer:this.wgSumsBuffer}},{binding:4,resource:{buffer:this.triMetricsBuffer}},{binding:5,resource:{buffer:this.wakeEtaBandsBuffer}}]})}writeUniforms(e,n,t,a,i,s){const c=rn(e,n),r=this.uniformData;r[0]=c.x,r[1]=c.y,r[2]=c.z,r[3]=a,r[4]=e.quat.x,r[5]=e.quat.y,r[6]=e.quat.z,r[7]=e.quat.w,r[8]=e.posCG.x,r[9]=e.posCG.y,r[10]=e.posCG.z,r[11]=dn,r[12]=e.velCG.x,r[13]=e.velCG.y,r[14]=e.velCG.z,r[15]=Xt,r[16]=e.omega.x,r[17]=e.omega.y,r[18]=e.omega.z,r[19]=this.triangleCount,r[20]=i.enabled?1:0,r[21]=i.cnPush,r[22]=i.cnPull,r[23]=i.cLinNormal,r[24]=i.cfTangent,r[25]=i.cLinTangent,r[26]=i.wakeEnabled?1:0,r[27]=i.longitudinalFormScale,r[28]=s.depthBands[0],r[29]=s.depthBands[1],r[30]=s.depthBands[2],r[31]=s.domainSize/s.gridSize,ra(t,this.waveScratch),r.set(this.waveScratch,32),this.device.queue.writeBuffer(this.uniformBuffer,0,r)}uploadCpuTriMetrics(e){if(!this.triMetricsBuffer||e.length===0)return;const n=this.triangleCount*4,t=Math.min(n,e.length);this.device.queue.writeBuffer(this.triMetricsBuffer,0,e.subarray(0,t))}dispatchMetricsOnly(e,n,t,a,i,s){this.writeUniforms(e,n,t,a,i,s);const c=this.device.createCommandEncoder({label:"Hydro Metrics Dispatch"}),r=c.beginComputePass();r.setPipeline(this.pipeline),r.setBindGroup(0,this.bindGroup),r.dispatchWorkgroups(this.numWorkgroups),r.end(),this.device.queue.submit([c.finish()])}compute(e,n,t,a,i,s){const c=async()=>{const d=this.numWorkgroups,l=this.wgSumsBuffer,y=this.readbackBuffer,h=this.bindGroup;this.writeUniforms(e,n,t,a,i,s);const b=d*jn*4,u=this.device.createCommandEncoder({label:"Hydro Compute + Readback"}),g=u.beginComputePass();g.setPipeline(this.pipeline),g.setBindGroup(0,h),g.dispatchWorkgroups(d),g.end(),u.copyBufferToBuffer(l,0,y,0,b),this.device.queue.submit([u.finish()]),await y.mapAsync(GPUMapMode.READ);const m=new Float32Array(y.getMappedRange());let f=0,w=0,p=0,S=0,C=0,z=0,A=0,_=0,W=0,U=0,Y=0,q=0,V=0,ee=0,T=0,J=0;for(let F=0;F<d;F++){const M=F*jn;f+=m[M+0],w+=m[M+1],p+=m[M+2],A+=m[M+3],S+=m[M+4],C+=m[M+5],z+=m[M+6],_+=m[M+7],U+=m[M+8],Y+=m[M+9],q+=m[M+10],W+=m[M+11],V+=m[M+12],ee+=m[M+13],T+=m[M+14],J+=m[M+15]}y.unmap();const P=A>1e-6?x(U/A,Y/A,q/A):{...e.posCG};return{forceWorld:x(f,w,p),torqueWorld:x(S,C,z),buoyancyForceZ:W,waveForceWorld:x(V,ee,T),viscousDragN:J,submergedVolume:A,wettedArea:_,centerOfBuoyancyWorld:P,submergedTriCount:0}},r=this.computeQueue.then(c,c);return this.computeQueue=r.catch(()=>{}),r}}const ya=new Map;function mr(o){let e=ya.get(o);if(e)return e;const n=Math.round(Math.log2(o)),t=new Int32Array(o);for(let r=0;r<o;r++){let d=0,l=r;for(let y=0;y<n;y++)d=d<<1|l&1,l>>>=1;t[r]=d}const a=new Float32Array(o),i=new Float32Array(o),s=new Float32Array(o),c=new Float32Array(o);for(let r=2;r<=o;r<<=1){const d=r>>1,l=2*Math.PI/r;for(let y=0;y<d;y++){const h=l*y,b=Math.cos(h),u=Math.sin(h);a[d+y]=b,i[d+y]=-u,s[d+y]=b,c[d+y]=u}}return e={n:o,bitRev:t,twFwdRe:a,twFwdIm:i,twInvRe:s,twInvIm:c,scratch2d:new Float32Array(o*o*2)},ya.set(o,e),e}function wa(o,e,n,t){const a=e.n,i=e.bitRev;for(let r=0;r<a;r++){const d=i[r];if(d>r){const l=(t+r)*2,y=(t+d)*2,h=o[l],b=o[l+1];o[l]=o[y],o[l+1]=o[y+1],o[y]=h,o[y+1]=b}}const s=n?e.twInvRe:e.twFwdRe,c=n?e.twInvIm:e.twFwdIm;for(let r=2;r<=a;r<<=1){const d=r>>1,l=d*2;for(let y=0;y<a;y+=r){const h=(t+y)*2;for(let b=0;b<d;b++){const u=s[d+b],g=c[d+b],m=h+b*2,f=m+l,w=o[f],p=o[f+1],S=u*w-g*p,C=u*p+g*w,z=o[m],A=o[m+1];o[m]=z+S,o[m+1]=A+C,o[f]=z-S,o[f+1]=A-C}}}if(n){const r=1/a,d=t*2,l=a*2;for(let y=0;y<l;y++)o[d+y]*=r}}function An(o,e,n){const t=mr(e);for(let i=0;i<e;i++)wa(o,t,n,i*e);const a=t.scratch2d;for(let i=0;i<e;i++){const s=i*e;for(let c=0;c<e;c++){const r=(s+c)*2,d=(c*e+i)*2;a[d]=o[r],a[d+1]=o[r+1]}}for(let i=0;i<e;i++)wa(a,t,n,i*e);for(let i=0;i<e;i++){const s=i*e;for(let c=0;c<e;c++){const r=(s+c)*2,d=(c*e+i)*2;o[d]=a[r],o[d+1]=a[r+1]}}}function $r(o,e,n=128){const t=Math.max(48,Math.round(o*5.2)),a=t/n,i=Math.max(.08,Math.min(.25*e,.35*a)),s=Math.max(i+.15,.45*e),c=Math.max(s+.25,1.05*e);return{gridSize:n,domainSize:t,depthBands:[i,s,c],viscosity:.015*a,spongeStrength:2.8,spongeStartFrac:.72,kCutoffFrac:.78}}class Qr{constructor(e){v(this,"config");v(this,"N");v(this,"dx");v(this,"etaHat");v(this,"phiHat");v(this,"sourceBands");v(this,"etaSurface");v(this,"etaBands");v(this,"tmpC0");v(this,"tmpC1");v(this,"kArr");v(this,"omegaArr");v(this,"kOverWArr");v(this,"gOverWArr");v(this,"att0Arr");v(this,"att1Arr");v(this,"att2Arr");v(this,"negIdxArr");v(this,"cachedDt",-1);v(this,"cosWdt");v(this,"sinWdt");v(this,"dampArr");v(this,"sEtaArr");v(this,"sPhiArr");v(this,"wVerts",new Float64Array(0));v(this,"wEta",new Float64Array(0));this.config=e,this.N=e.gridSize,this.dx=e.domainSize/this.N;const n=this.N,t=n*n;this.etaHat=new Float32Array(t*2),this.phiHat=new Float32Array(t*2),this.sourceBands=[new Float32Array(t),new Float32Array(t),new Float32Array(t)],this.etaSurface=new Float32Array(t),this.etaBands=[new Float32Array(t),new Float32Array(t),new Float32Array(t)],this.tmpC0=new Float32Array(t*2),this.tmpC1=new Float32Array(t*2),this.kArr=new Float32Array(t),this.omegaArr=new Float32Array(t),this.kOverWArr=new Float32Array(t),this.gOverWArr=new Float32Array(t),this.att0Arr=new Float32Array(t),this.att1Arr=new Float32Array(t),this.att2Arr=new Float32Array(t),this.negIdxArr=new Int32Array(t),this.cosWdt=new Float32Array(t),this.sinWdt=new Float32Array(t),this.dampArr=new Float32Array(t),this.sEtaArr=new Float32Array(t),this.sPhiArr=new Float32Array(t);const a=2*Math.PI/e.domainSize,i=Math.PI/this.dx,s=i*e.kCutoffFrac,[c,r,d]=e.depthBands,l=n>>1;for(let y=0;y<n;y++){const h=(y<=l?y:y-n)*a,b=n-y&n-1;for(let u=0;u<n;u++){const g=(u<=l?u:u-n)*a,m=n-u&n-1,f=y*n+u;this.negIdxArr[f]=b*n+m;const w=Math.sqrt(g*g+h*h),p=Math.sqrt(Xt*w);this.kArr[f]=w,this.omegaArr[f]=p,p>1e-12&&(this.kOverWArr[f]=w/p,this.gOverWArr[f]=Xt/p);let S=1;if(w>s){const C=Math.min(1,(w-s)/Math.max(1e-5,i-s));S=.5*(1+Math.cos(Math.PI*C))}this.att0Arr[f]=Math.exp(-w*c)*S,this.att1Arr[f]=Math.exp(-w*r)*S,this.att2Arr[f]=Math.exp(-w*d)*S}}}reset(){this.etaHat.fill(0),this.phiHat.fill(0),this.etaSurface.fill(0);for(let e=0;e<3;e++)this.sourceBands[e].fill(0),this.etaBands[e].fill(0)}transformVerticesOnce(e,n,t,a,i){const s=rn(n,t),c=e.positions.length/3;this.wVerts.length<c*3&&(this.wVerts=new Float64Array(c*3),this.wEta=new Float64Array(c));const r=n.quat.x,d=n.quat.y,l=n.quat.z,y=n.quat.w,h=1-2*(d*d+l*l),b=2*(r*d-l*y),u=2*(r*l+d*y),g=2*(r*d+l*y),m=1-2*(r*r+l*l),f=2*(d*l-r*y),w=2*(r*l-d*y),p=2*(d*l+r*y),S=1-2*(r*r+d*d),C=s.x,z=s.y,A=s.z,_=e.positions,W=this.wVerts,U=this.wEta;for(let Y=0;Y<c;Y++){const q=Y*3,V=_[q],ee=_[q+1],T=_[q+2],J=C+h*V+b*ee+u*T,P=z+g*V+m*ee+f*T,F=A+w*V+p*ee+S*T;W[q]=J,W[q+1]=P,W[q+2]=F,U[Y]=qn(J,P,i,a)}}splatFlux(e,n,t,a){const i=this.N,s=i-1,c=1/this.dx,r=a*c*c;let d=n*c%i,l=t*c%i;d<0&&(d+=i),l<0&&(l+=i);const y=d|0,h=l|0,b=y+1&s,u=h+1&s,g=d-y,m=l-h,f=1-g,w=1-m,p=h*i,S=u*i;e[p+y]+=r*f*w,e[p+b]+=r*g*w,e[S+y]+=r*f*m,e[S+b]+=r*g*m}sampleGrid(e,n,t){const a=this.N,i=a-1,s=1/this.dx;let c=n*s%a,r=t*s%a;c<0&&(c+=a),r<0&&(r+=a);const d=c|0,l=r|0,y=d+1&i,h=l+1&i,b=c-d,u=r-l,g=l*a,m=h*a,f=e[g+d],w=e[g+y],p=e[m+d],S=e[m+y];return(f*(1-b)+w*b)*(1-u)+(p*(1-b)+S*b)*u}sampleWakeAtDepth(e,n,t){const[a,i,s]=this.config.depthBands;let c=0,r=0,d=0;if(t<=a)c=1;else if(t<i){const y=(t-a)/Math.max(1e-5,i-a);c=1-y,r=y}else if(t<s){const y=(t-i)/Math.max(1e-5,s-i);r=1-y,d=y}else d=Math.exp(-(t-s)/Math.max(.5,s));let l=0;return c>1e-6&&(l+=c*this.sampleGrid(this.etaBands[0],e,n)),r>1e-6&&(l+=r*this.sampleGrid(this.etaBands[1],e,n)),d>1e-6&&(l+=d*this.sampleGrid(this.etaBands[2],e,n)),l}scatterHullSources(e,n,t,a,i){this.sourceBands[0].fill(0),this.sourceBands[1].fill(0),this.sourceBands[2].fill(0),this.transformVerticesOnce(e,n,t,a,i);const{indices:s,triangleCount:c}=e,[r,d,l]=this.config.depthBands,y=this.wVerts,h=this.wEta,b=this.sourceBands[0],u=this.sourceBands[1],g=this.sourceBands[2],m=n.posCG.x,f=n.posCG.y,w=n.posCG.z,p=n.velCG.x,S=n.velCG.y,C=n.velCG.z,z=n.omega.x,A=n.omega.y,_=n.omega.z;for(let W=0;W<c;W++){const U=s[W*3],Y=s[W*3+1],q=s[W*3+2],V=h[U],ee=h[Y],T=h[q],J=U*3,P=Y*3,F=q*3,M=y[J],B=y[J+1],k=y[J+2],H=y[P],R=y[P+1],te=y[P+2],re=y[F],pe=y[F+1],ae=y[F+2],se=V-k,oe=ee-te,le=T-ae;if(se<=0&&oe<=0&&le<=0)continue;const Z=se>0&&oe>0&&le>0?1:Math.max(0,Math.min(1,(Math.max(0,se)+Math.max(0,oe)+Math.max(0,le))/(Math.abs(se)+Math.abs(oe)+Math.abs(le)+1e-9))),D=H-M,$=R-B,fe=te-k,O=re-M,E=pe-B,G=ae-k,ve=$*G-fe*E,ne=fe*O-D*G,ye=D*E-$*O,we=Math.sqrt(ve*ve+ne*ne+ye*ye);if(we<1e-10)continue;const de=.5*we*Z,ie=1/we,Ae=ve*ie,ge=ne*ie,ze=ye*ie,Pe=(M+H+re)/3,Q=(B+R+pe)/3,me=(k+te+ae)/3,Fe=Math.max(0,(V+ee+T)/3-me),he=Pe-m,Te=Q-f,Ge=me-w,xe=Ua(Pe,Q,i,a),ke=p+(A*Ge-_*Te)-xe.x,Ne=S+(_*he-z*Ge)-xe.y,Le=C+(z*Te-A*he)-xe.z,nt=(ke*Ae+Ne*ge+Le*ze)*de;let He=0,je=0,X=0;if(Fe<=r)He=1;else if(Fe<d){const N=(Fe-r)/Math.max(1e-5,d-r);He=1-N,je=N}else if(Fe<l){const N=(Fe-d)/Math.max(1e-5,l-d);je=1-N,X=N}else X=Math.exp(-(Fe-l)/Math.max(.5,l));He>1e-6&&this.splatFlux(b,Pe,Q,nt*He),je>1e-6&&this.splatFlux(u,Pe,Q,nt*je),X>1e-6&&this.splatFlux(g,Pe,Q,nt*X)}}stepSpectral(e,n,t){const a=this.N,i=a*a,s=this.config.domainSize;if(Math.abs(e-this.cachedDt)>1e-9){this.cachedDt=e;const P=this.config.viscosity,F=this.kArr,M=this.omegaArr;for(let B=1;B<i;B++){const k=F[B],H=M[B],R=Math.cos(H*e),te=Math.sin(H*e);this.cosWdt[B]=R,this.sinWdt[B]=te,this.dampArr[B]=Math.exp(-2*P*k*k*e),this.sEtaArr[B]=te/H,this.sPhiArr[B]=Xt*(1-R)/(H*H)}}const c=this.sourceBands[0],r=this.sourceBands[1],d=this.sourceBands[2],l=this.tmpC0,y=this.tmpC1;for(let P=0;P<i;P++){const F=P*2;l[F]=c[P],l[F+1]=r[P],y[F]=d[P],y[F+1]=0}An(l,a,!1),An(y,a,!1);const h=this.etaHat,b=this.phiHat,u=this.negIdxArr,g=this.att0Arr,m=this.att1Arr,f=this.att2Arr,w=this.cosWdt,p=this.sinWdt,S=this.dampArr,C=this.kOverWArr,z=this.gOverWArr,A=this.sEtaArr,_=this.sPhiArr;h[0]=0,h[1]=0,b[0]=0,b[1]=0;for(let P=1;P<i;P++){const F=P*2,M=u[P]*2,B=l[F],k=l[F+1],H=l[M],R=l[M+1],te=g[P],re=m[P],pe=f[P],ae=.5*(B+H)*te+.5*(k+R)*re+y[F]*pe,se=.5*(k-R)*te+.5*(H-B)*re+y[F+1]*pe,oe=w[P],le=p[P],Z=S[P],D=C[P],$=z[P],fe=A[P],O=_[P],E=h[F],G=h[F+1],ve=b[F],ne=b[F+1];h[F]=(E*oe+D*ve*le+ae*fe)*Z,h[F+1]=(G*oe+D*ne*le+se*fe)*Z,b[F]=(ve*oe-$*E*le-ae*O)*Z,b[F+1]=(ne*oe-$*G*le-se*O)*Z}for(let P=0;P<i;P++){const F=P*2;l[F]=h[F]-b[F+1],l[F+1]=h[F+1]+b[F]}An(l,a,!0);const W=s*.5,U=W*this.config.spongeStartFrac,Y=1/Math.max(1e-5,W-U),q=this.config.spongeStrength,V=this.etaSurface;for(let P=0;P<a;P++){let F=(P*this.dx-t)%s;F>W&&(F-=s),F<-W&&(F+=s);const M=Math.abs(F),B=P*a;for(let k=0;k<a;k++){let H=(k*this.dx-n)%s;H>W&&(H-=s),H<-W&&(H+=s);const R=Math.abs(H),te=R>M?R:M,re=B+k,pe=re*2,ae=l[pe],se=l[pe+1];let oe=Number.isFinite(ae)?Math.max(-8,Math.min(8,ae)):0,le=Number.isFinite(se)?Math.max(-40,Math.min(40,se)):0;if(te>U){const Z=Math.min(1,(te-U)*Y),D=Math.exp(-q*Z*Z*e);oe*=D,le*=D}l[pe]=oe,l[pe+1]=le,V[re]=oe}}An(l,a,!1);for(let P=0;P<i;P++){const F=P*2,M=u[P]*2,B=l[F],k=l[F+1],H=l[M],R=l[M+1];h[F]=.5*(B+H),h[F+1]=.5*(k-R),b[F]=.5*(k+R),b[F+1]=.5*(H-B)}for(let P=0;P<i;P++){const F=P*2,M=h[F],B=h[F+1],k=g[P],H=m[P],R=f[P];l[F]=k*M-H*B,l[F+1]=k*B+H*M,y[F]=R*M,y[F+1]=R*B}An(l,a,!0),An(y,a,!0);const ee=this.etaBands[0],T=this.etaBands[1],J=this.etaBands[2];for(let P=0;P<i;P++){const F=P*2;ee[P]=l[F],T[P]=l[F+1],J[P]=y[F]}}gatherWakeForces(e,n,t,a,i){this.transformVerticesOnce(e,n,t,a,i);const{indices:s,triangleCount:c}=e,r=this.wVerts,d=this.wEta,l=n.posCG.x,y=n.posCG.y,h=n.posCG.z;let b=0,u=0,g=0,m=0,f=0,w=0;for(let S=0;S<c;S++){const C=s[S*3],z=s[S*3+1],A=s[S*3+2],_=d[C],W=d[z],U=d[A],Y=C*3,q=z*3,V=A*3,ee=r[Y],T=r[Y+1],J=r[Y+2],P=r[q],F=r[q+1],M=r[q+2],B=r[V],k=r[V+1],H=r[V+2],R=_-J,te=W-M,re=U-H;if(R<=0&&te<=0&&re<=0)continue;const pe=R>0&&te>0&&re>0?1:Math.max(0,Math.min(1,(Math.max(0,R)+Math.max(0,te)+Math.max(0,re))/(Math.abs(R)+Math.abs(te)+Math.abs(re)+1e-9))),ae=P-ee,se=F-T,oe=M-J,le=B-ee,Z=k-T,D=H-J,$=se*D-oe*Z,fe=oe*le-ae*D,O=ae*Z-se*le,E=Math.sqrt($*$+fe*fe+O*O);if(E<1e-10)continue;const G=.5*E*pe,ve=1/E,ne=$*ve,ye=fe*ve,we=O*ve,de=(ee+P+B)/3,ie=(T+F+k)/3,Ae=(J+M+H)/3,ge=Math.max(0,(_+W+U)/3-Ae),Pe=-10051.81625*this.sampleWakeAtDepth(de,ie,ge)*G,Q=Pe*ne,me=Pe*ye,Fe=Pe*we,he=de-l,Te=ie-y,Ge=Ae-h;b+=Q,u+=me,g+=Fe,m+=Te*Fe-Ge*me,f+=Ge*Q-he*Fe,w+=he*me-Te*Q}let p=0;for(let S=0;S<this.etaSurface.length;S++){const C=Math.abs(this.etaSurface[S]);C>p&&(p=C)}return{waveForceWorld:x(b,u,g),waveTorqueWorld:x(m,f,w),maxWakeHeight:p}}}const vr=`// GPU 2D Spectral Deep-Water Kelvin Wake Compute Shaders (N = 128 x 128).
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
`,vn=128,pn=vn*vn,xa=64,yr=`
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
`;class Jr{constructor(e,n){v(this,"gridSize",vn);v(this,"config");v(this,"etaBandsBuffer");v(this,"device");v(this,"uniformBuffer");v(this,"uniformData",new Float32Array(xa));v(this,"waveScratch",new Float32Array(32));v(this,"sourceAtomicBuffer");v(this,"etaHatBuffer");v(this,"phiHatBuffer");v(this,"fftBuf0");v(this,"fftBuf1");v(this,"vertexBuffer");v(this,"triIndexBuffer");v(this,"triangleCount",0);v(this,"mainLayout");v(this,"fftLayout");v(this,"mainBindGroup");v(this,"fftBGs",{});v(this,"pClear");v(this,"pScatter");v(this,"pPackSrc");v(this,"pFFT");v(this,"pSpectralStep");v(this,"pPackEtaPhi");v(this,"pSponge");v(this,"pUnpackSponge");v(this,"pPackBands");v(this,"pStoreBands");this.device=e,this.config={...n,gridSize:vn};const t=e.createShaderModule({label:"Kelvin Wake Compute Shaders",code:vr});t.getCompilationInfo().then(d=>{for(const l of d.messages)l.type==="error"&&console.error(`[WGSL kelvinWake.wgsl:${l.lineNum}:${l.linePos}] ${l.message}`)});const a=e.createShaderModule({label:"Radix-2 128-pt FFT Compute Shader",code:yr});a.getCompilationInfo().then(d=>{for(const l of d.messages)l.type==="error"&&console.error(`[WGSL FFT128:${l.lineNum}:${l.linePos}] ${l.message}`)}),this.uniformBuffer=e.createBuffer({label:"Wake Uniforms",size:xa*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.sourceAtomicBuffer=e.createBuffer({label:"Wake Source Atomics",size:3*pn*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});const i=pn*2*4;this.etaHatBuffer=e.createBuffer({label:"Wake etaHat",size:i,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.phiHatBuffer=e.createBuffer({label:"Wake phiHat",size:i,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.fftBuf0=e.createBuffer({label:"Wake FFT Buf0",size:i,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.fftBuf1=e.createBuffer({label:"Wake FFT Buf1",size:i,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.etaBandsBuffer=e.createBuffer({label:"Wake etaBands (band0, band1, band2, surface)",size:pn*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.mainLayout=e.createBindGroupLayout({label:"Wake Main Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:8,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.fftLayout=e.createBindGroupLayout({label:"Wake FFT Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});const s=e.createPipelineLayout({bindGroupLayouts:[this.mainLayout]}),c=e.createPipelineLayout({bindGroupLayouts:[this.fftLayout]}),r=(d,l=t,y=s)=>e.createComputePipeline({label:`Wake:${d}`,layout:y,compute:{module:l,entryPoint:d}});this.pClear=r("clearSources"),this.pScatter=r("scatterHullSources"),this.pPackSrc=r("packSourcesToFFT"),this.pFFT=r("fftPass128",a,c),this.pSpectralStep=r("spectralStep"),this.pPackEtaPhi=r("packEtaPhi"),this.pSponge=r("applySponge"),this.pUnpackSponge=r("unpackSponge"),this.pPackBands=r("packDepthBands"),this.pStoreBands=r("storeDepthBands");for(const[d,l]of[["b0",this.fftBuf0],["b1",this.fftBuf1]])for(const y of[0,1])for(const h of[0,1]){const b=e.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});e.queue.writeBuffer(b,0,new Uint32Array([y,h,0,0]));const u=`${d}_${y}_${h}`;this.fftBGs[u]=e.createBindGroup({label:`FFT_${u}`,layout:this.fftLayout,entries:[{binding:0,resource:{buffer:b}},{binding:1,resource:{buffer:l}}]})}}setConfig(e){this.config={...e,gridSize:vn},this.reset()}reset(){const e=new Float32Array(pn*2),n=new Float32Array(pn*4);this.device.queue.writeBuffer(this.etaHatBuffer,0,e),this.device.queue.writeBuffer(this.phiHatBuffer,0,e),this.device.queue.writeBuffer(this.etaBandsBuffer,0,n)}updateVertexPositions(e){if(!this.vertexBuffer)return;const n=e.positions.length/3,t=new Float32Array(n*4);for(let a=0;a<n;a++)t[a*4+0]=e.positions[a*3+0],t[a*4+1]=e.positions[a*3+1],t[a*4+2]=e.positions[a*3+2];this.device.queue.writeBuffer(this.vertexBuffer,0,t)}uploadMesh(e){var i,s;(i=this.vertexBuffer)==null||i.destroy(),(s=this.triIndexBuffer)==null||s.destroy();const n=e.positions.length/3;this.triangleCount=e.triangleCount;const t=new Float32Array(n*4);for(let c=0;c<n;c++)t[c*4+0]=e.positions[c*3+0],t[c*4+1]=e.positions[c*3+1],t[c*4+2]=e.positions[c*3+2];const a=new Uint32Array(this.triangleCount*4);for(let c=0;c<this.triangleCount;c++)a[c*4+0]=e.indices[c*3+0],a[c*4+1]=e.indices[c*3+1],a[c*4+2]=e.indices[c*3+2];this.vertexBuffer=this.device.createBuffer({label:"Wake Hull Vertices",size:t.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.vertexBuffer,0,t),this.triIndexBuffer=this.device.createBuffer({label:"Wake Hull Tris",size:a.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.triIndexBuffer,0,a),this.mainBindGroup=this.device.createBindGroup({label:"Wake Main BindGroup",layout:this.mainLayout,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertexBuffer}},{binding:2,resource:{buffer:this.triIndexBuffer}},{binding:3,resource:{buffer:this.sourceAtomicBuffer}},{binding:4,resource:{buffer:this.etaHatBuffer}},{binding:5,resource:{buffer:this.phiHatBuffer}},{binding:6,resource:{buffer:this.fftBuf0}},{binding:7,resource:{buffer:this.fftBuf1}},{binding:8,resource:{buffer:this.etaBandsBuffer}}]})}uploadBandsPacked(e){const n=Math.min(pn*4,e.length);this.device.queue.writeBuffer(this.etaBandsBuffer,0,e.subarray(0,n))}uploadBandsFromCPU(e,n,t,a){const i=new Float32Array(pn*4);for(let s=0;s<pn;s++)i[s*4+0]=e[s],i[s*4+1]=n[s],i[s*4+2]=t[s],i[s*4+3]=a[s];this.device.queue.writeBuffer(this.etaBandsBuffer,0,i)}step(e,n,t,a,i){if(!this.mainBindGroup)return;const s=rn(e,n),c=this.config.domainSize/vn,r=this.uniformData;r[0]=s.x,r[1]=s.y,r[2]=s.z,r[3]=a,r[4]=e.quat.x,r[5]=e.quat.y,r[6]=e.quat.z,r[7]=e.quat.w,r[8]=e.posCG.x,r[9]=e.posCG.y,r[10]=e.posCG.z,r[11]=i,r[12]=e.velCG.x,r[13]=e.velCG.y,r[14]=e.velCG.z,r[15]=Xt,r[16]=e.omega.x,r[17]=e.omega.y,r[18]=e.omega.z,r[19]=this.triangleCount,r[20]=this.config.domainSize,r[21]=c,r[22]=this.config.viscosity,r[23]=this.config.kCutoffFrac,r[24]=this.config.depthBands[0],r[25]=this.config.depthBands[1],r[26]=this.config.depthBands[2],r[27]=this.config.spongeStrength,r[28]=e.posCG.x,r[29]=e.posCG.y,r[30]=this.config.spongeStartFrac,r[31]=0,ra(t,this.waveScratch),r.set(this.waveScratch,32),this.device.queue.writeBuffer(this.uniformBuffer,0,r);const d=this.device.createCommandEncoder({label:"Kelvin Wake Step"}),l=d.beginComputePass();l.setBindGroup(0,this.mainBindGroup);const y=pn/64,h=Math.max(1,Math.ceil(this.triangleCount/64)),b=(u,g)=>{l.setPipeline(this.pFFT),l.setBindGroup(0,this.fftBGs[`${u}_0_${g}`]),l.dispatchWorkgroups(vn),l.setBindGroup(0,this.fftBGs[`${u}_1_${g}`]),l.dispatchWorkgroups(vn)};l.setPipeline(this.pClear),l.dispatchWorkgroups(y*3),l.setPipeline(this.pScatter),l.dispatchWorkgroups(h),l.setPipeline(this.pPackSrc),l.dispatchWorkgroups(y),b("b0",0),b("b1",0),l.setBindGroup(0,this.mainBindGroup),l.setPipeline(this.pSpectralStep),l.dispatchWorkgroups(y),l.setPipeline(this.pPackEtaPhi),l.dispatchWorkgroups(y),b("b0",1),l.setBindGroup(0,this.mainBindGroup),l.setPipeline(this.pSponge),l.dispatchWorkgroups(y),b("b0",0),l.setBindGroup(0,this.mainBindGroup),l.setPipeline(this.pUnpackSponge),l.dispatchWorkgroups(y),l.setPipeline(this.pPackBands),l.dispatchWorkgroups(y),b("b0",1),b("b1",1),l.setBindGroup(0,this.mainBindGroup),l.setPipeline(this.pStoreBands),l.dispatchWorkgroups(y),l.end(),this.device.queue.submit([d.finish()])}}function es(o){let e=0,n=0,t=0,a=0;for(const u of o)!u.enabled||u.massKg<=0||(e+=u.massKg,n+=u.massKg*u.position.x,t+=u.massKg*u.position.y,a+=u.massKg*u.position.z);if(e<=1e-6){const u=new Float32Array([1,0,0,0,1,0,0,0,1]);return{totalMassKg:1,cgLocal:x(0,0,0),inertiaBody:u,invInertiaBody:new Float32Array(u)}}const i=x(n/e,t/e,a/e);let s=0,c=0,r=0,d=0,l=0,y=0;for(const u of o){if(!u.enabled||u.massKg<=0)continue;const g=u.massKg,m=Math.max(u.size.x,.05),f=Math.max(u.size.y,.05),w=Math.max(u.size.z,.05),p=g*(f*f+w*w)/12,S=g*(m*m+w*w)/12,C=g*(m*m+f*f)/12,z=u.position.x-i.x,A=u.position.y-i.y,_=u.position.z-i.z;s+=p+g*(A*A+_*_),c+=S+g*(z*z+_*_),r+=C+g*(z*z+A*A),d-=g*z*A,l-=g*z*_,y-=g*A*_}const h=new Float32Array([s,d,l,d,c,y,l,y,r]),b=Ha(h);return{totalMassKg:e,cgLocal:i,inertiaBody:h,invInertiaBody:b}}const wr=`// GPU 3D Morino Source-Doublet Boundary Element Method (Panel Hydrodynamics)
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
`,xr=`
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
`,on=1600,Kn=128,ba=Math.ceil(on/64),_n=32,Vn=16,Sa=20,Ca=1/(4*Math.PI);class ts{constructor(e){v(this,"triCpBuffer");v(this,"device");v(this,"uniformBuffer");v(this,"uniformData",new Float32Array(Sa));v(this,"panelsBuffer");v(this,"kuttaBuffer");v(this,"matABuffer");v(this,"matBSigmaBuffer");v(this,"workVecsBuffer");v(this,"scalarsBuffer");v(this,"wgOutBuffer");v(this,"wgReadbackBuffer");v(this,"phiReadbackBuffer");v(this,"bg0");v(this,"bgForce");v(this,"pAssemble");v(this,"pFinalizeRows");v(this,"pBicgInit");v(this,"pBicgInitScalars");v(this,"pBicgUpdateP");v(this,"pBicgMatvecV");v(this,"pBicgReduceAlpha");v(this,"pBicgUpdateS");v(this,"pBicgMatvecT");v(this,"pBicgReduceOmega");v(this,"pBicgStepXR");v(this,"pBicgReduceRho");v(this,"pClearCp");v(this,"pComputeForces");v(this,"panelUploadF32",new Float32Array(on*_n));v(this,"panelUploadI32",new Int32Array(this.panelUploadF32.buffer));v(this,"kuttaUploadF32",new Float32Array(Kn*Vn));v(this,"kuttaUploadU32",new Uint32Array(this.kuttaUploadF32.buffer));v(this,"prevPhiByMeshTri",new Float32Array(0));v(this,"phiSeedScratch",new Float32Array(on));v(this,"maxMeshTris",4096);v(this,"solveQueue",Promise.resolve());this.device=e;const n=e.createShaderModule({label:"PanelHydro BEM Shaders",code:wr}),t=e.createShaderModule({label:"PanelHydro Force Shader",code:xr});for(const[l,y]of[["panelHydro.wgsl",n],["PANEL_FORCE_WGSL",t]])y.getCompilationInfo().then(h=>{for(const b of h.messages)b.type==="error"&&console.error(`[WGSL ${l}:${b.lineNum}:${b.linePos}] ${b.message}`)});const a=(l,y,h)=>e.createBuffer({label:l,size:y,usage:h});this.uniformBuffer=a("Panel Uniforms",Sa*4,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),this.panelsBuffer=a("Panel Active",on*_n*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.kuttaBuffer=a("Panel Kutta",Kn*Vn*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.matABuffer=a("Panel MatA",on*on*4,GPUBufferUsage.STORAGE),this.matBSigmaBuffer=a("Panel MatBSigma",on*on*4,GPUBufferUsage.STORAGE),this.workVecsBuffer=a("Panel WorkVecs (9xN)",9*on*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.scalarsBuffer=a("Panel BiCG Scalars",32,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.triCpBuffer=a("Panel triCp",this.maxMeshTris*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.wgOutBuffer=a("Panel WG Out",ba*8*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),this.wgReadbackBuffer=a("Panel WG Readback",ba*8*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.phiReadbackBuffer=a("Panel phi Readback",on*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const i=e.createBindGroupLayout({label:"Panel BG0 Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),s=e.createBindGroupLayout({label:"Panel Force Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});this.bg0=e.createBindGroup({layout:i,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.kuttaBuffer}},{binding:3,resource:{buffer:this.matABuffer}},{binding:4,resource:{buffer:this.matBSigmaBuffer}},{binding:5,resource:{buffer:this.workVecsBuffer}},{binding:6,resource:{buffer:this.scalarsBuffer}}]}),this.bgForce=e.createBindGroup({layout:s,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.panelsBuffer}},{binding:2,resource:{buffer:this.workVecsBuffer}},{binding:3,resource:{buffer:this.triCpBuffer}},{binding:4,resource:{buffer:this.wgOutBuffer}}]});const c=e.createPipelineLayout({bindGroupLayouts:[i]}),r=e.createPipelineLayout({bindGroupLayouts:[s]}),d=(l,y,h)=>e.createComputePipeline({label:`Panel:${y}`,layout:h,compute:{module:l,entryPoint:y}});this.pAssemble=d(n,"assembleMatrix",c),this.pFinalizeRows=d(n,"finalizeRows",c),this.pBicgInit=d(n,"bicgInit",c),this.pBicgInitScalars=d(n,"bicgInitScalars",c),this.pBicgUpdateP=d(n,"bicgUpdateP",c),this.pBicgMatvecV=d(n,"bicgMatvecV",c),this.pBicgReduceAlpha=d(n,"bicgReduceAlpha",c),this.pBicgUpdateS=d(n,"bicgUpdateS",c),this.pBicgMatvecT=d(n,"bicgMatvecT",c),this.pBicgReduceOmega=d(n,"bicgReduceOmega",c),this.pBicgStepXR=d(n,"bicgStepXR",c),this.pBicgReduceRho=d(n,"bicgReduceRho",c),this.pClearCp=d(t,"clearTriCp",r),this.pComputeForces=d(t,"computeForces",r)}reset(){this.prevPhiByMeshTri.fill(0),this.device.queue.writeBuffer(this.triCpBuffer,0,new Float32Array(this.maxMeshTris))}uploadCpuCp(e){const n=Math.min(this.maxMeshTris,e.length);this.device.queue.writeBuffer(this.triCpBuffer,0,e.subarray(0,n))}solve(e,n,t,a=na(!0),i=16){const s=async()=>{const r=e.triangleCount;this.prevPhiByMeshTri.length!==r&&(this.prevPhiByMeshTri=new Float32Array(r));const d=rn(n,t),l=Math.hypot(n.velCG.x,n.velCG.y,n.velCG.z),y=Math.hypot(n.omega.x,n.omega.y,n.omega.z),h=Math.max(l,y*i*.25);if(h<.04)return{forceWorld:x(0,0,0),torqueWorld:x(0,0,0),potentialForceWorld:x(0,0,0),separationForceWorld:x(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:new Float32Array(0)};const b=e.positions.length/3,u=new Array(b);for(let ne=0;ne<b;ne++){const ye=x(e.positions[ne*3],e.positions[ne*3+1],e.positions[ne*3+2]);u[ne]=Be(d,Qe(n.quat,ye))}const g=a.waterLevelZ,m=new Int32Array(r);m.fill(-1);const f=[],w=[],p=[];let S=0;for(let ne=0;ne<r&&S<on;ne++){const ye=e.indices[ne*3],we=e.indices[ne*3+1],de=e.indices[ne*3+2];let ie=u[ye],Ae=u[we],ge=u[de];if(a.freeSurfaceMirror){if((ie.z+Ae.z+ge.z)/3>=g-1e-4)continue;ie.z>g&&(ie=x(ie.x,ie.y,g)),Ae.z>g&&(Ae=x(Ae.x,Ae.y,g)),ge.z>g&&(ge=x(ge.x,ge.y,g))}const ze=ft(be(Ae,ie),be(ge,ie)),Pe=Ve(ze);if(Pe<1e-8)continue;const Q=.5*Pe,me=x(ze.x/Pe,ze.y/Pe,ze.z/Pe),Fe=x((ie.x+Ae.x+ge.x)/3,(ie.y+Ae.y+ge.y)/3,(ie.z+Ae.z+ge.z)/3),he=be(Fe,n.posCG),Te=Be(n.velCG,ft(n.omega,he)),Ge=$e(Te,me),xe=S*_n;this.panelUploadF32[xe+0]=ie.x,this.panelUploadF32[xe+1]=ie.y,this.panelUploadF32[xe+2]=ie.z,this.panelUploadF32[xe+3]=Q,this.panelUploadF32[xe+4]=Ae.x,this.panelUploadF32[xe+5]=Ae.y,this.panelUploadF32[xe+6]=Ae.z,this.panelUploadF32[xe+7]=Ge,this.panelUploadF32[xe+8]=ge.x,this.panelUploadF32[xe+9]=ge.y,this.panelUploadF32[xe+10]=ge.z,this.panelUploadF32[xe+11]=ne,this.panelUploadF32[xe+12]=Fe.x,this.panelUploadF32[xe+13]=Fe.y,this.panelUploadF32[xe+14]=Fe.z,this.panelUploadF32[xe+15]=0,this.panelUploadF32[xe+16]=me.x,this.panelUploadF32[xe+17]=me.y,this.panelUploadF32[xe+18]=me.z,this.panelUploadF32[xe+19]=0,this.panelUploadF32[xe+20]=Te.x,this.panelUploadF32[xe+21]=Te.y,this.panelUploadF32[xe+22]=Te.z,this.panelUploadF32[xe+23]=0,this.phiSeedScratch[S]=this.prevPhiByMeshTri[ne],m[ne]=S,f.push(ne),w.push(me),p.push(Q),S++}if(S===0)return{forceWorld:x(0,0,0),torqueWorld:x(0,0,0),potentialForceWorld:x(0,0,0),separationForceWorld:x(0,0,0),clrLocalX:Number.NaN,activePanelCount:0,kuttaEdges:[],triCp:new Float32Array(0)};for(let ne=0;ne<S;ne++){const ye=f[ne],we=ne*_n;let de=3;for(let ie=0;ie<8;ie++)this.panelUploadI32[we+24+ie]=-1;for(let ie=0;ie<3;ie++){const Ae=e.smoothNeighbors[ye*3+ie],ge=Ae>=0?m[Ae]:-1;if(this.panelUploadI32[we+24+ie]=ge,ge>=0)for(let ze=0;ze<3&&de<8;ze++){const Pe=e.smoothNeighbors[Ae*3+ze];if(Pe>=0&&Pe!==ye){const Q=m[Pe];Q>=0&&Q!==ne&&(this.panelUploadI32[we+24+de]=Q,de++)}}}}const C=Qe(n.quat,x(1,0,0)),z=Qe(n.quat,x(0,1,0)),A=l>.1?yt(x(-n.velCG.x,-n.velCG.y,-n.velCG.z)):yt(x(-C.x,-C.y,-C.z)),_=[];let W=0,U=0,Y=0,q=0,V=0,ee=0;for(const ne of e.edges){if(!ne.isSharp)continue;const ye=m[ne.triL],we=m[ne.triR];if(ye<0||we<0)continue;let de=u[ne.vA],ie=u[ne.vB];if(a.freeSurfaceMirror){if(de.z>g&&ie.z>g)continue;de.z>g&&(de=x(de.x,de.y,g)),ie.z>g&&(ie=x(ie.x,ie.y,g))}const Ae=be(ie,de),ge=Ve(Ae);if(ge<1e-4)continue;const ze=x(Ae.x/ge,Ae.y/ge,Ae.z/ge),Pe=w[ye],Q=w[we],me=yt(Be(Pe,Q)),Fe=x(.5*(de.x+ie.x),.5*(de.y+ie.y),.5*(de.z+ie.z)),he=be(Fe,n.posCG),Te=Be(n.velCG,ft(n.omega,he)),Ge=x(-Te.x,-Te.y,-Te.z),xe=Ve(Ge),ke=xe>.05?qe(Ge,1/xe):A,Ne=Math.abs(ze.z)>.55,Le=$e(Pe,Q)<-.15,nt=$e(me,ke)>.15;if(Ne&&Le&&nt&&_.length<Kn){let He=ye,je=we,X=yt(be(Pe,Q));$e(X,z)<0&&(He=we,je=ye,X=x(-X.x,-X.y,-X.z));let N=de,Oe=ie;const Ce=yt(x(ke.x,ke.y,0)),L=ft(be(Oe,N),Ce);$e(L,X)<0&&(N=ie,Oe=de);const K=_.length*Vn,ce=.08*ge+.035;this.kuttaUploadF32[K+0]=N.x,this.kuttaUploadF32[K+1]=N.y,this.kuttaUploadF32[K+2]=N.z,this.kuttaUploadF32[K+3]=ce,this.kuttaUploadF32[K+4]=Oe.x,this.kuttaUploadF32[K+5]=Oe.y,this.kuttaUploadF32[K+6]=Oe.z,this.kuttaUploadF32[K+7]=0,this.kuttaUploadF32[K+8]=Ce.x,this.kuttaUploadF32[K+9]=Ce.y,this.kuttaUploadF32[K+10]=Ce.z,this.kuttaUploadF32[K+11]=0,this.kuttaUploadU32[K+12]=He,this.kuttaUploadU32[K+13]=je,this.kuttaUploadU32[K+14]=0,this.kuttaUploadU32[K+15]=0,_.push({pA:N,pB:Oe,panelL:He,panelR:je,wakeNormal:X,wakeDir:Ce,gamma:0})}else if(a.enableSharpEdgeSeparation&&xe>.05&&$e(me,ke)>-.45){const He=yt(ft(ze,me)),je=$e(Te,He),X=1.35*Math.sqrt(p[ye]*p[we])/ge,N=ge*Math.min(X,.85),Oe=Math.max(0,$e(me,ke)),Ce=a.sharpEdgeCd*(1-.82*Oe*Oe),L=Math.sin(.5*ne.dihedralRad),I=-.5*dn*Ce*L*Math.abs(je)*je*N,K=I*He.x,ce=I*He.y,j=I*He.z;W+=K,U+=ce,Y+=j,q+=he.y*j-he.z*ce,V+=he.z*K-he.x*j,ee+=he.x*ce-he.y*K}}const T=Math.max(8,i*a.wakeLengthFactor),J=.5*dn*h*h,P=this.uniformData;P[0]=S,P[1]=_.length,P[2]=a.freeSurfaceMirror?1:0,P[3]=g,P[4]=n.posCG.x,P[5]=n.posCG.y,P[6]=n.posCG.z,P[7]=dn,P[8]=d.x,P[9]=d.y,P[10]=d.z,P[11]=T,P[12]=C.x,P[13]=C.y,P[14]=C.z,P[15]=J,P[16]=z.x,P[17]=z.y,P[18]=z.z,P[19]=Math.min(this.maxMeshTris,r),this.device.queue.writeBuffer(this.uniformBuffer,0,P),this.device.queue.writeBuffer(this.panelsBuffer,0,this.panelUploadF32.subarray(0,S*_n)),_.length>0&&this.device.queue.writeBuffer(this.kuttaBuffer,0,this.kuttaUploadF32.subarray(0,_.length*Vn)),this.device.queue.writeBuffer(this.workVecsBuffer,0,this.phiSeedScratch.subarray(0,S));const F=this.device.createCommandEncoder({label:"PanelHydro 3D BEM"}),M=F.beginComputePass(),B=Math.ceil(S/64),k=Math.ceil(S/8);M.setBindGroup(0,this.bg0),M.setPipeline(this.pAssemble),M.dispatchWorkgroups(k,k),M.setPipeline(this.pFinalizeRows),M.dispatchWorkgroups(B),M.setPipeline(this.pBicgInit),M.dispatchWorkgroups(B),M.setPipeline(this.pBicgInitScalars),M.dispatchWorkgroups(1);const H=Math.min(18,Math.max(8,a.solverIterations));for(let ne=0;ne<H;ne++)M.setPipeline(this.pBicgUpdateP),M.dispatchWorkgroups(B),M.setPipeline(this.pBicgMatvecV),M.dispatchWorkgroups(B),M.setPipeline(this.pBicgReduceAlpha),M.dispatchWorkgroups(1),M.setPipeline(this.pBicgUpdateS),M.dispatchWorkgroups(B),M.setPipeline(this.pBicgMatvecT),M.dispatchWorkgroups(B),M.setPipeline(this.pBicgReduceOmega),M.dispatchWorkgroups(1),M.setPipeline(this.pBicgStepXR),M.dispatchWorkgroups(B),M.setPipeline(this.pBicgReduceRho),M.dispatchWorkgroups(1);M.setBindGroup(0,this.bgForce),M.setPipeline(this.pClearCp),M.dispatchWorkgroups(Math.ceil(Math.min(this.maxMeshTris,r)/64)),M.setPipeline(this.pComputeForces),M.dispatchWorkgroups(B),M.end();const R=B*8*4,te=S*4;F.copyBufferToBuffer(this.wgOutBuffer,0,this.wgReadbackBuffer,0,R),F.copyBufferToBuffer(this.workVecsBuffer,0,this.phiReadbackBuffer,0,te),this.device.queue.submit([F.finish()]),await Promise.all([this.wgReadbackBuffer.mapAsync(GPUMapMode.READ,0,R),this.phiReadbackBuffer.mapAsync(GPUMapMode.READ,0,te)]);const re=new Float32Array(this.wgReadbackBuffer.getMappedRange(0,R)),pe=new Float32Array(this.phiReadbackBuffer.getMappedRange(0,te));let ae=0,se=0,oe=0,le=0,Z=0,D=0,$=0,fe=0;for(let ne=0;ne<B;ne++){const ye=ne*8;ae+=re[ye+0],se+=re[ye+1],oe+=re[ye+2],le+=re[ye+3],Z+=re[ye+4],D+=re[ye+5],$+=re[ye+6],fe+=re[ye+7]}let O=Number.isFinite(ae)&&Number.isFinite(se)&&Number.isFinite(oe)&&Number.isFinite(Z)&&Number.isFinite(D)&&Number.isFinite($);this.prevPhiByMeshTri.fill(0);for(let ne=0;ne<S;ne++){const ye=pe[ne];Number.isFinite(ye)&&Math.abs(ye)<1e4?this.prevPhiByMeshTri[f[ne]]=ye:O=!1}O||(this.prevPhiByMeshTri.fill(0),ae=0,se=0,oe=0,le=0,Z=0,D=0,$=0,fe=0);for(const ne of _){const ye=O?pe[ne.panelL]-pe[ne.panelR]:0;ne.gamma=Number.isFinite(ye)?Math.max(-200,Math.min(200,ye)):0}if(this.wgReadbackBuffer.unmap(),this.phiReadbackBuffer.unmap(),l>.1){let ne=0;for(const de of _){const ie=Ve(be(de.pB,de.pA)),Ae=x(.5*(de.pA.x+de.pB.x),.5*(de.pA.y+de.pB.y),.5*(de.pA.z+de.pB.z));let ge=0;for(const ze of _){const Pe=be(Ae,ze.pA),Q=be(Ae,ze.pB),me=ft(ze.wakeDir,Pe),Fe=ft(ze.wakeDir,Q),he=.08*ie+.03,Te=$e(me,me)+he*he,Ge=$e(Fe,Fe)+he*he,xe=qe(me,ze.gamma*Ca/Te),ke=qe(Fe,-ze.gamma*Ca/Ge);ge+=$e(Be(xe,ke),de.wakeNormal)}ne+=.5*dn*Math.abs(de.gamma*ge)*ie}const ye=ae*A.x+se*A.y+oe*A.z,we=ne-ye;ae+=A.x*we,se+=A.y*we,oe+=A.z*we}const E=W*z.x+U*z.y+Y*z.z,G=le+E,ve=Math.abs(G)>50?fe/G:Number.NaN;return{forceWorld:x(ae+W,se+U,oe+Y),torqueWorld:x(Z+q,D+V,$+ee),potentialForceWorld:x(ae,se,oe),separationForceWorld:x(W,U,Y),clrLocalX:ve,activePanelCount:S,kuttaEdges:_,triCp:new Float32Array(0)}},c=this.solveQueue.then(s,s);return this.solveQueue=c.catch(()=>{}),c}}function sa(){return{substeps:10,aeroRelax:.62,rayleighDamp:.985,enableCollisions:!0}}function Va(o){const e=new Int32Array(o.vertCount*4);e.fill(-1);for(const n of o.sails){if(n.vertCount===0)continue;const t=n.cNu+1;for(let a=0;a<=n.cNv;a++)for(let i=0;i<=n.cNu;i++){const s=n.vertStart+a*t+i;e[s*4+0]=i>0?s-1:-1,e[s*4+1]=i<n.cNu?s+1:-1,e[s*4+2]=a>0?s-t:-1,e[s*4+3]=a<n.cNv?s+t:-1}}return e}function oa(o){const e=[];for(const n of o.sparTracks){const t=n.vertIndices.length;for(let a=0;a<t;a++)e.push({vertIdx:n.vertIndices[a],startVert:n.startVert,endVert:n.endVert,tFrac:(a+1)/(t+1),looseMaxSag:n.looseMaxSag})}return e}function Ga(o,e,n,t){const a=o.sails.map(i=>i.evalCorners(e));for(let i=0;i<n.vertCount;i++){if(!n.isPinned[i])continue;const s=n.vertSailIdx[i],c=a[s],r=n.vertU[i],d=n.vertV[i],l=Xe(c.luffFoot,c.leechFoot,r),y=Xe(c.luffHead,c.leechHead,r),h=Xe(l,y,d);t[i*4+0]=h.x,t[i*4+1]=h.y,t[i*4+2]=h.z,t[i*4+3]=1}}function Na(o,e,n,t,a=.016,i){var c;let s=0;for(let r=0;r<o.sails.length;r++){const d=o.sails[r];if(!d.evalRigging||((c=n.sails[r])==null?void 0:c.vertCount)===0)continue;const l=d.evalRigging(e);for(const y of l.cables){if(s<n.cables.length){const h=!!y.bilateral;let b=y.restLen,u=y.restLen;if(!h&&t&&s<t.length&&t[s]>1e-4){const g=t[s];if(b=g,u<g){const w=(y.corner==="leechHead"?1.8:Math.min(7.5,Math.max(4.8,g*.85)))*Math.max(.004,a);u=Math.max(u,g-w)}}n.cables[s].anchor={...y.anchor},n.cables[s].restLen=u,n.cables[s].bilateral=h,n.cables[s].compliance=y.compliance??6e-7,n.cables[s].visualBoomFrac=y.visualBoomFrac,i&&s<i.length&&(i[s]=b),t&&s<t.length&&(t[s]=u)}s++}}o.buildCapsules&&(n.capsules=o.buildCapsules(e))}function Oa(o,e,n,t,a,i,s){const c=e.vertCount,r=new Float32Array(c*3),d=new Float32Array(c),l=new Float32Array(c),y=ta(n.quat);if(t&&t.length>=o.panels.length*4){const h=(b,u,g,m,f,w)=>{b<0||b>=c||(r[b*3+0]+=u*w,r[b*3+1]+=g*w,r[b*3+2]+=m*w,d[b]+=f*w,l[b]+=w)};for(let b=0;b<o.panels.length;b++){const u=o.panels[b],g=x(t[b*4+0],t[b*4+1],t[b*4+2]),m=t[b*4+3];if(!Number.isFinite(g.x)||!Number.isFinite(g.y)||!Number.isFinite(g.z))continue;const f=Qe(y,g),w=e.sails[u.sailIndex];let p=1;if(w&&w.loadRouteMode!=="none"){const S=u.vCenter>=0?e.vertU[u.vCenter]:.5*(e.vertU[u.v00]+e.vertU[u.v10]),C=u.vCenter>=0?e.vertV[u.vCenter]:.5*(e.vertV[u.v00]+e.vertV[u.v01]),z=.48*S;if(p=1-z,w.loadRouteMode==="clewAndPeak"){const A=C*C;h(w.vLeechFoot,f.x,f.y,f.z,m,z*(1-A)),h(w.vLeechHead,f.x,f.y,f.z,m,z*A)}else h(w.vClew,f.x,f.y,f.z,m,z)}u.vCenter>=0?(h(u.v00,f.x,f.y,f.z,m,.0625*p),h(u.v10,f.x,f.y,f.z,m,.0625*p),h(u.v11,f.x,f.y,f.z,m,.0625*p),h(u.v01,f.x,f.y,f.z,m,.0625*p),h(u.vMidFoot,f.x,f.y,f.z,m,.125*p),h(u.vMidLeech,f.x,f.y,f.z,m,.125*p),h(u.vMidHead,f.x,f.y,f.z,m,.125*p),h(u.vMidLuff,f.x,f.y,f.z,m,.125*p),h(u.vCenter,f.x,f.y,f.z,m,.25*p)):(h(u.v00,f.x,f.y,f.z,m,.25*p),h(u.v10,f.x,f.y,f.z,m,.25*p),h(u.v11,f.x,f.y,f.z,m,.25*p),h(u.v01,f.x,f.y,f.z,m,.25*p))}}for(let h=0;h<c;h++){const b=i,u=a[h*3+0]*(1-b)+r[h*3+0]*b,g=a[h*3+1]*(1-b)+r[h*3+1]*b,m=a[h*3+2]*(1-b)+r[h*3+2]*b;a[h*3+0]=u,a[h*3+1]=g,a[h*3+2]=m;const f=l[h]>1e-5?d[h]/l[h]:0,w=Math.max(.02,e.vertArea[h]),p=e.sails[e.vertSailIdx[h]],S=!!p&&(h===p.vLuffFoot&&(p.riggedCornerMask&1)!==0||h===p.vLeechFoot&&(p.riggedCornerMask&2)!==0||h===p.vLeechHead&&(p.riggedCornerMask&4)!==0||h===p.vLuffHead&&(p.riggedCornerMask&8)!==0||h===p.vClew&&(p.riggedCornerMask&16)!==0),C=p?p.charLength*p.charLength:w,z=w+.08*C,A=S?.28*un*f*z+.18*z:1.65*un*f*w+.85*w;s[h*4+0]=u,s[h*4+1]=g,s[h*4+2]=m,s[h*4+3]=A}}function br(o,e,n,t){for(let a=0;a<n;a++){const i=o[a*3],s=o[a*3+1],c=o[a*3+2],r=e[a*4+0],d=e[a*4+1],l=e[a*4+2],y=e[a*4+3];let h=0,b=0,u=0;const g=(f,w)=>{if(f<0||w<0)return;const p=o[f*3]-i,S=o[f*3+1]-s,C=o[f*3+2]-c,z=o[w*3]-i,A=o[w*3+1]-s,_=o[w*3+2]-c;h+=S*_-C*A,b+=C*z-p*_,u+=p*A-S*z};g(d,y),g(y,r),g(r,l),g(l,d);const m=Math.sqrt(h*h+b*b+u*u);m>1e-8?(t[a*3+0]=h/m,t[a*3+1]=b/m,t[a*3+2]=u/m):(t[a*3+0]=0,t[a*3+1]=1,t[a*3+2]=0)}}class ns{constructor(){v(this,"prevPos",new Float32Array(0));v(this,"vel",new Float32Array(0));v(this,"pinTargets",new Float32Array(0));v(this,"vertsExt",new Float32Array(0));v(this,"prevAeroLocal",new Float32Array(0));v(this,"gridNeighbors",new Int32Array(0));v(this,"flatTracks",[]);v(this,"prevCableLens",new Float32Array(0));v(this,"startCableLens",new Float32Array(0));v(this,"initPositions",new Float32Array(0));v(this,"cachedVertCount",0)}reset(){this.cachedVertCount=0,this.prevCableLens=new Float32Array(0),this.startCableLens=new Float32Array(0)}initFromMesh(e){const n=e.clothTopology;if(!n)return;const t=n.vertCount;this.cachedVertCount=t,this.prevPos=new Float32Array(e.positions),this.initPositions=new Float32Array(e.positions),this.vel=new Float32Array(t*3),this.pinTargets=new Float32Array(t*4),this.vertsExt=new Float32Array(t*4),this.prevAeroLocal=new Float32Array(t*3),this.gridNeighbors=Va(n),this.flatTracks=oa(n),this.prevCableLens=new Float32Array(n.cables.length),this.startCableLens=new Float32Array(n.cables.length);for(let a=0;a<n.cables.length;a++)this.prevCableLens[a]=n.cables[a].restLen,this.startCableLens[a]=n.cables[a].restLen;!e.velocities||e.velocities.length!==t*3?e.velocities=new Float32Array(t*3):e.velocities.fill(0)}step(e,n,t,a,i,s,c=sa()){const r=t.clothTopology;if(!r||r.vertCount===0)return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0};this.cachedVertCount!==r.vertCount&&this.initFromMesh(t);const d=r.vertCount,l=t.positions,y=t.normals,h=this.vel,b=this.prevPos,u=r.invMass,g=r.addedMass,m=r.isPinned,f=Math.min(.033,Math.max(.001,s)),w=Math.max(4,Math.min(16,Math.round(c.substeps))),p=f/w,S=1/p,C=S*S;Ga(e,n,r,this.pinTargets),Na(e,n,r,this.prevCableLens,f,this.startCableLens),Oa(t,r,a,i,this.prevAeroLocal,c.aeroRelax,this.vertsExt);const z=ta(a.quat),A=Qe(z,x(0,0,-Xt)),_=Qe(z,a.omega);for(let ee=0;ee<d;ee++)m[ee]&&(h[ee*3+0]=(this.pinTargets[ee*4+0]-l[ee*3+0])/w,h[ee*3+1]=(this.pinTargets[ee*4+1]-l[ee*3+1])/w,h[ee*3+2]=(this.pinTargets[ee*4+2]-l[ee*3+2])/w);let W=0;for(let ee=0;ee<w;ee++){for(let M=0;M<d;M++){const B=M*3,k=l[B],H=l[B+1],R=l[B+2];if(b[B]=k,b[B+1]=H,b[B+2]=R,m[M]){l[B]=k+h[B],l[B+1]=H+h[B+1],l[B+2]=R+h[B+2];continue}const te=u[M];if(te<=0)continue;const re=1/te,pe=re+g[M],ae=y[B],se=y[B+1],oe=y[B+2],le=_.x,Z=_.y,D=_.z,$=Z*R-D*H,fe=D*k-le*R,O=le*H-Z*k;let E=-(Z*O-D*fe),G=-(D*$-le*O),ve=-(le*fe-Z*$);const ne=Math.sqrt(E*E+G*G+ve*ve);if(ne>18){const Ce=18/ne;E*=Ce,G*=Ce,ve*=Ce}const ye=re*(A.x+E)+this.vertsExt[M*4+0],we=re*(A.y+G)+this.vertsExt[M*4+1],de=re*(A.z+ve)+this.vertsExt[M*4+2],ie=this.vertsExt[M*4+3],Ae=h[B],ge=h[B+1],ze=h[B+2],Pe=Ae*ae+ge*se+ze*oe,Q=ye*ae+we*se+de*oe,me=Ae-Pe*ae,Fe=ge-Pe*se,he=ze-Pe*oe,Te=ye-Q*ae,Ge=we-Q*se,xe=de-Q*oe,ke=(Pe+p/pe*Q)/(1+p/pe*ie),Ne=1+p/re*(.08*ie),Le=(me+p/re*Te)/Ne,nt=(Fe+p/re*Ge)/Ne,He=(he+p/re*xe)/Ne;let je=ke*ae+Le,X=ke*se+nt,N=ke*oe+He;const Oe=Math.sqrt(je*je+X*X+N*N);if(Oe>32){const Ce=32/Oe;je*=Ce,X*=Ce,N*=Ce}l[B]=k+je*p,l[B+1]=H+X*p,l[B+2]=R+N*p}for(let M=0;M<8;M++){const B=r.cstColorOffsets[M],k=r.cstColorOffsets[M+1];for(let H=B;H<k;H++){const R=r.cstTris[H],te=R.i0,re=R.i1,pe=R.i2,ae=u[te],se=u[re],oe=u[pe];if(ae+se+oe<=0)continue;const le=te*3,Z=re*3,D=pe*3;let $=l[le],fe=l[le+1],O=l[le+2],E=l[Z],G=l[Z+1],ve=l[Z+2],ne=l[D],ye=l[D+1],we=l[D+2];const de=R.invDm00,ie=R.invDm10,Ae=-(de+ie),ge=R.invDm01,ze=R.invDm11,Pe=-(ge+ze),Q=C/Math.max(1e-5,R.restArea);let me=E-$,Fe=G-fe,he=ve-O,Te=ne-$,Ge=ye-fe,xe=we-O,ke=de*me+ie*Te,Ne=de*Fe+ie*Ge,Le=de*he+ie*xe,nt=Math.sqrt(ke*ke+Ne*Ne+Le*Le);if(nt>1){const Oe=R.stretchCompliance*Q,Ce=ae*Ae*Ae+se*de*de+oe*ie*ie+Oe,L=-(nt-1)/Ce,I=1/nt,K=ke*I,ce=Ne*I,j=Le*I,Me=ae*Ae*L,De=se*de*L,We=oe*ie*L;$+=Me*K,fe+=Me*ce,O+=Me*j,E+=De*K,G+=De*ce,ve+=De*j,ne+=We*K,ye+=We*ce,we+=We*j}me=E-$,Fe=G-fe,he=ve-O,Te=ne-$,Ge=ye-fe,xe=we-O;let He=ge*me+ze*Te,je=ge*Fe+ze*Ge,X=ge*he+ze*xe,N=Math.sqrt(He*He+je*je+X*X);if(N>1){const Oe=R.stretchCompliance*Q,Ce=ae*Pe*Pe+se*ge*ge+oe*ze*ze+Oe,L=-(N-1)/Ce,I=1/N,K=He*I,ce=je*I,j=X*I,Me=ae*Pe*L,De=se*ge*L,We=oe*ze*L;$+=Me*K,fe+=Me*ce,O+=Me*j,E+=De*K,G+=De*ce,ve+=De*j,ne+=We*K,ye+=We*ce,we+=We*j}if(me=E-$,Fe=G-fe,he=ve-O,Te=ne-$,Ge=ye-fe,xe=we-O,ke=de*me+ie*Te,Ne=de*Fe+ie*Ge,Le=de*he+ie*xe,He=ge*me+ze*Te,je=ge*Fe+ze*Ge,X=ge*he+ze*xe,nt=Math.sqrt(ke*ke+Ne*Ne+Le*Le),N=Math.sqrt(He*He+je*je+X*X),nt>.65&&N>.65){const Oe=ke*He+Ne*je+Le*X,Ce=Ae*He+Pe*ke,L=Ae*je+Pe*Ne,I=Ae*X+Pe*Le,K=de*He+ge*ke,ce=de*je+ge*Ne,j=de*X+ge*Le,Me=ie*He+ze*ke,De=ie*je+ze*Ne,We=ie*X+ze*Le,Ye=R.shearCompliance*Q,vt=ae*(Ce*Ce+L*L+I*I)+se*(K*K+ce*ce+j*j)+oe*(Me*Me+De*De+We*We)+Ye;if(vt>1e-10){const at=-Oe/vt;$+=ae*at*Ce,fe+=ae*at*L,O+=ae*at*I,E+=se*at*K,G+=se*at*ce,ve+=se*at*j,ne+=oe*at*Me,ye+=oe*at*De,we+=oe*at*We}}l[le]=$,l[le+1]=fe,l[le+2]=O,l[Z]=E,l[Z+1]=G,l[Z+2]=ve,l[D]=ne,l[D+1]=ye,l[D+2]=we}}for(let M=0;M<6;M++){const B=r.distColorOffsets[M],k=r.distColorOffsets[M+1];for(let H=B;H<k;H++){const R=r.distConstraints[H],te=u[R.i0],re=u[R.i1],pe=te+re;if(pe<=0)continue;const ae=R.i0*3,se=R.i1*3,oe=l[se]-l[ae],le=l[se+1]-l[ae+1],Z=l[se+2]-l[ae+2],D=Math.sqrt(oe*oe+le*le+Z*Z);if(D<1e-6)continue;const $=D-R.restLen;if(R.unilateral>.5&&$<=0)continue;const O=-$/(pe+R.compliance*C)/D;l[ae]-=te*O*oe,l[ae+1]-=te*O*le,l[ae+2]-=te*O*Z,l[se]+=re*O*oe,l[se+1]+=re*O*le,l[se+2]+=re*O*Z}}for(const M of this.flatTracks){const B=u[M.vertIdx],k=u[M.startVert],H=u[M.endVert],R=M.tFrac,te=1-R,re=B+te*te*k+R*R*H;if(re<=1e-12)continue;const pe=M.vertIdx*3,ae=M.startVert*3,se=M.endVert*3,oe=l[ae]+(l[se]-l[ae])*R,le=l[ae+1]+(l[se+1]-l[ae+1])*R,Z=l[ae+2]+(l[se+2]-l[ae+2])*R;let D=0,$=0,fe=0;if(M.looseMaxSag<=1e-5)D=oe-l[pe],$=le-l[pe+1],fe=Z-l[pe+2];else{const O=l[pe]-oe,E=l[pe+1]-le,G=l[pe+2]-Z,ve=Math.sqrt(O*O+E*E+G*G);if(ve>M.looseMaxSag){const ne=M.looseMaxSag/ve-1;D=O*ne,$=E*ne,fe=G*ne}}if(D!==0||$!==0||fe!==0){const O=1/re,E=B*O;if(l[pe]+=D*E,l[pe+1]+=$*E,l[pe+2]+=fe*E,H>0){const G=R*H*O;l[se]-=D*G,l[se+1]-=$*G,l[se+2]-=fe*G}if(k>0){const G=te*k*O;l[ae]-=D*G,l[ae+1]-=$*G,l[ae+2]-=fe*G}}}let T=0;const J=(ee+1)/w;for(let M=0;M<2;M++)for(let B=0;B<r.cables.length;B++){const k=r.cables[B],H=u[k.vertIdx];if(H<=0)continue;const R=k.vertIdx*3,te=l[R]-k.anchor.x,re=l[R+1]-k.anchor.y,pe=l[R+2]-k.anchor.z,ae=Math.sqrt(te*te+re*re+pe*pe);if(ae<1e-6)continue;const se=B<this.startCableLens.length?this.startCableLens[B]:k.restLen,oe=k.bilateral||se<=1e-4?k.restLen:se+(k.restLen-se)*J,le=ae-oe;if(!k.bilateral&&le<=0)continue;const Z=-le/(H+k.compliance*C),D=H*Z/ae;l[R]+=D*te,l[R+1]+=D*re,l[R+2]+=D*pe,k.bilateral||(T+=Math.abs(Z)*C)}W+=T/w;const P=c.enableCollisions?r.capsules:[],F=c.rayleighDamp;for(let M=0;M<d;M++){if(m[M])continue;const B=M*3;let k=l[B],H=l[B+1],R=l[B+2];for(let te=0;te<P.length;te++){const re=P[te],pe=re.p1.x-re.p0.x,ae=re.p1.y-re.p0.y,se=re.p1.z-re.p0.z,oe=pe*pe+ae*ae+se*se;if(oe<1e-8)continue;const le=k-re.p0.x,Z=H-re.p0.y,D=R-re.p0.z,$=Math.max(0,Math.min(1,(le*pe+Z*ae+D*se)/oe)),fe=re.p0.x+pe*$,O=re.p0.y+ae*$,E=re.p0.z+se*$,G=k-fe,ve=H-O,ne=R-E,ye=G*G+ve*ve+ne*ne,we=re.radius*re.radius;if(ye<we){const de=Math.sqrt(ye);if(de>1e-6){const ie=re.radius/de;k=fe+G*ie,H=O+ve*ie,R=E+ne*ie}else k=fe+re.radius}}l[B]=k,l[B+1]=H,l[B+2]=R,h[B]=(k-b[B])*S*F,h[B+1]=(H-b[B+1])*S*F,h[B+2]=(R-b[B+2])*S*F}}let U=0,Y=0,q=!0;const V=t.velocities;for(let ee=0;ee<d;ee++){const T=ee*3;if(m[ee]){const J=this.pinTargets[ee*4+0],P=this.pinTargets[ee*4+1],F=this.pinTargets[ee*4+2];V[T]=(J-b[T])*S,V[T+1]=(P-b[T+1])*S,V[T+2]=(F-b[T+2])*S,l[T]=J,l[T+1]=P,l[T+2]=F}else{(!Number.isFinite(l[T])||!Number.isFinite(l[T+1])||!Number.isFinite(l[T+2]))&&(q=!1,l[T]=this.initPositions[T],l[T+1]=this.initPositions[T+1],l[T+2]=this.initPositions[T+2],h[T]=0,h[T+1]=0,h[T+2]=0),V[T]=h[T],V[T+1]=h[T+1],V[T+2]=h[T+2];const J=Math.sqrt(h[T]*h[T]+h[T+1]*h[T+1]+h[T+2]*h[T+2]);J>U&&(U=J);const P=l[T]-this.initPositions[T],F=l[T+1]-this.initPositions[T+1],M=l[T+2]-this.initPositions[T+2];Y+=Math.sqrt(P*P+F*F+M*M)}}return br(l,this.gridNeighbors,d,y),{totalSheetTensionN:W,maxClothSpeed:U,meanDisplacementM:d>0?Y/d:0,allFinite:q}}}const Sr=`// GPU Substepped XPBD Sail Cloth Solver (Unilateral CST Membrane + Boltrope/Battens + Rigging Cables + Capsules)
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
`,en=1280,Gn=16384,Aa=44;class as{constructor(e){v(this,"device");v(this,"uniformBuffer");v(this,"uniformF32",new Float32Array(Aa));v(this,"uniformU32",new Uint32Array(this.uniformF32.buffer));v(this,"vertsPosBuffer");v(this,"vertsPrevBuffer");v(this,"vertsVelBuffer");v(this,"vertsExtBuffer");v(this,"pinTargetsBuffer");v(this,"packedDataBuffer");v(this,"vertsNormalBuffer");v(this,"posReadbackBuffer");v(this,"velReadbackBuffer");v(this,"normReadbackBuffer");v(this,"bg0");v(this,"pInitPins");v(this,"pPredict");v(this,"pCst");v(this,"pDist");v(this,"pRigging");v(this,"pCollideVel");v(this,"pFinalizePins");v(this,"pComputeNormals");v(this,"vertCount",0);v(this,"cstOffset",0);v(this,"distOffset",0);v(this,"cableOffset",0);v(this,"trackOffset",0);v(this,"capsuleOffset",0);v(this,"nbOffset",0);v(this,"cstColorOffsets",new Uint32Array(9));v(this,"distColorOffsets",new Uint32Array(7));v(this,"cableCount",0);v(this,"trackCount",0);v(this,"capsuleCount",0);v(this,"pinTargetsScratch",new Float32Array(en*4));v(this,"vertsExtScratch",new Float32Array(en*4));v(this,"prevAeroLocal",new Float32Array(en*3));v(this,"initPositions",new Float32Array(0));v(this,"dynamicCableScratch",new Float32Array(512));v(this,"dynamicCapScratch",new Float32Array(256));v(this,"prevCableLens",new Float32Array(0));v(this,"startCableLens",new Float32Array(0));v(this,"flatTracks",[]);v(this,"stepQueue",Promise.resolve());v(this,"destroyed",!1);this.device=e;const n=e.createShaderModule({label:"SailCloth XPBD Shaders",code:Sr});n.getCompilationInfo().then(c=>{for(const r of c.messages)r.type==="error"&&console.error(`[WGSL sailCloth.wgsl:${r.lineNum}:${r.linePos}] ${r.message}`)});const t=(c,r,d)=>e.createBuffer({label:c,size:r,usage:d});this.uniformBuffer=t("Cloth Uniforms",Aa*4,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),this.vertsPosBuffer=t("Cloth Pos",en*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.vertsPrevBuffer=t("Cloth Prev",en*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.vertsVelBuffer=t("Cloth Vel",en*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.vertsExtBuffer=t("Cloth ExtAero",en*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.pinTargetsBuffer=t("Cloth PinTargets",en*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.packedDataBuffer=t("Cloth PackedConstraints",Gn*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),this.vertsNormalBuffer=t("Cloth Normals",en*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC),this.posReadbackBuffer=t("Cloth Pos Readback",en*16,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.velReadbackBuffer=t("Cloth Vel Readback",en*16,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.normReadbackBuffer=t("Cloth Norm Readback",en*16,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const a=e.createBindGroupLayout({label:"SailCloth Layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});this.bg0=e.createBindGroup({layout:a,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.vertsPosBuffer}},{binding:2,resource:{buffer:this.vertsPrevBuffer}},{binding:3,resource:{buffer:this.vertsVelBuffer}},{binding:4,resource:{buffer:this.vertsExtBuffer}},{binding:5,resource:{buffer:this.pinTargetsBuffer}},{binding:6,resource:{buffer:this.packedDataBuffer}},{binding:7,resource:{buffer:this.vertsNormalBuffer}}]});const i=e.createPipelineLayout({bindGroupLayouts:[a]}),s=c=>e.createComputePipeline({label:`Cloth:${c}`,layout:i,compute:{module:n,entryPoint:c}});this.pInitPins=s("initPinnedSteps"),this.pPredict=s("predictPass"),this.pCst=[0,1,2,3,4,5,6,7].map(c=>s(`solveCst${c}`)),this.pDist=[0,1,2,3,4,5].map(c=>s(`solveDist${c}`)),this.pRigging=s("solveRiggingAndTracks"),this.pCollideVel=s("collideAndUpdateVel"),this.pFinalizePins=s("finalizePinsPass"),this.pComputeNormals=s("computeNormalsPass")}reset(){this.prevAeroLocal.fill(0),this.prevCableLens=new Float32Array(0),this.startCableLens=new Float32Array(0)}uploadMeshTopology(e){const n=e.clothTopology;if(!n||n.vertCount===0){this.vertCount=0;return}const t=Math.min(en,n.vertCount);this.vertCount=t,this.initPositions=new Float32Array(e.positions),this.prevAeroLocal.fill(0),this.pinTargetsScratch.fill(0);const a=new Float32Array(t*4),i=new Float32Array(t*4),s=new Float32Array(t*4),c=new Float32Array(t*4),r=new Float32Array(t*4);for(let f=0;f<t;f++){const w=e.positions[f*3],p=e.positions[f*3+1],S=e.positions[f*3+2];a[f*4+0]=w,a[f*4+1]=p,a[f*4+2]=S,a[f*4+3]=n.invMass[f],i[f*4+0]=w,i[f*4+1]=p,i[f*4+2]=S,i[f*4+3]=n.vertArea[f],s[f*4+0]=0,s[f*4+1]=0,s[f*4+2]=0,s[f*4+3]=n.addedMass[f],c[f*4+0]=e.normals[f*3],c[f*4+1]=e.normals[f*3+1],c[f*4+2]=e.normals[f*3+2],c[f*4+3]=0,r[f*4+0]=w,r[f*4+1]=p,r[f*4+2]=S,r[f*4+3]=n.isPinned[f]}this.flatTracks=oa(n);const d=Va(n),l=n.cstTris.length*3,y=n.distConstraints.length*2,h=Math.min(64,Math.max(1,n.cables.length)),b=Math.min(32,Math.max(1,n.capsules.length+4)),u=this.flatTracks.length*2;this.cstOffset=0,this.distOffset=this.cstOffset+l,this.cableOffset=this.distOffset+y,this.trackOffset=this.cableOffset+h*2,this.capsuleOffset=this.trackOffset+u,this.nbOffset=this.capsuleOffset+b*2;const g=this.nbOffset+t;g>Gn&&console.warn(`[SailClothGPU] Packed constraint buffer exceeded (${g} > ${Gn}).`);const m=new Float32Array(Math.min(Gn,g)*4);for(let f=0;f<n.cstTris.length;f++){const w=n.cstTris[f],p=(this.cstOffset+f*3)*4;m[p+0]=w.i0,m[p+1]=w.i1,m[p+2]=w.i2,m[p+3]=w.restArea,m[p+4]=w.invDm00,m[p+5]=w.invDm01,m[p+6]=w.invDm10,m[p+7]=w.invDm11,m[p+8]=w.stretchCompliance,m[p+9]=w.shearCompliance,m[p+10]=0,m[p+11]=0}for(let f=0;f<9;f++)this.cstColorOffsets[f]=n.cstColorOffsets[f]??0;for(let f=0;f<n.distConstraints.length;f++){const w=n.distConstraints[f],p=(this.distOffset+f*2)*4;m[p+0]=w.i0,m[p+1]=w.i1,m[p+2]=w.restLen,m[p+3]=w.compliance,m[p+4]=w.unilateral,m[p+5]=0,m[p+6]=0,m[p+7]=0}for(let f=0;f<7;f++)this.distColorOffsets[f]=n.distColorOffsets[f]??0;this.cableCount=Math.min(h,n.cables.length),this.prevCableLens=new Float32Array(n.cables.length),this.startCableLens=new Float32Array(n.cables.length);for(let f=0;f<n.cables.length;f++)this.prevCableLens[f]=n.cables[f].restLen,this.startCableLens[f]=n.cables[f].restLen;for(let f=0;f<this.cableCount;f++){const w=n.cables[f],p=(this.cableOffset+f*2)*4;m[p+0]=w.anchor.x,m[p+1]=w.anchor.y,m[p+2]=w.anchor.z,m[p+3]=w.restLen,m[p+4]=w.vertIdx,m[p+5]=w.bilateral?1:0,m[p+6]=w.compliance,m[p+7]=w.restLen}this.trackCount=this.flatTracks.length;for(let f=0;f<this.trackCount;f++){const w=this.flatTracks[f],p=(this.trackOffset+f*2)*4;m[p+0]=w.vertIdx,m[p+1]=w.startVert,m[p+2]=w.endVert,m[p+3]=w.tFrac,m[p+4]=w.looseMaxSag,m[p+5]=0,m[p+6]=0,m[p+7]=0}this.capsuleCount=Math.min(b,n.capsules.length);for(let f=0;f<this.capsuleCount;f++){const w=n.capsules[f],p=(this.capsuleOffset+f*2)*4;m[p+0]=w.p0.x,m[p+1]=w.p0.y,m[p+2]=w.p0.z,m[p+3]=w.radius,m[p+4]=w.p1.x,m[p+5]=w.p1.y,m[p+6]=w.p1.z,m[p+7]=0}for(let f=0;f<t;f++){const w=(this.nbOffset+f)*4;m[w+0]=d[f*4+0],m[w+1]=d[f*4+1],m[w+2]=d[f*4+2],m[w+3]=d[f*4+3]}this.device.queue.writeBuffer(this.vertsPosBuffer,0,a),this.device.queue.writeBuffer(this.vertsPrevBuffer,0,i),this.device.queue.writeBuffer(this.vertsVelBuffer,0,s),this.device.queue.writeBuffer(this.vertsNormalBuffer,0,c),this.device.queue.writeBuffer(this.pinTargetsBuffer,0,r),this.device.queue.writeBuffer(this.packedDataBuffer,0,m)}syncStateFromMesh(e){const n=e.clothTopology;if(!n||n.vertCount===0){this.vertCount=0;return}if(this.vertCount!==n.vertCount){this.uploadMeshTopology(e);return}const t=this.vertCount,a=new Float32Array(t*4),i=new Float32Array(t*4),s=new Float32Array(t*4),c=e.velocities;for(let r=0;r<t;r++)a[r*4+0]=e.positions[r*3+0],a[r*4+1]=e.positions[r*3+1],a[r*4+2]=e.positions[r*3+2],a[r*4+3]=n.invMass[r],i[r*4+0]=c?c[r*3+0]:0,i[r*4+1]=c?c[r*3+1]:0,i[r*4+2]=c?c[r*3+2]:0,i[r*4+3]=n.addedMass[r],s[r*4+0]=e.normals[r*3+0],s[r*4+1]=e.normals[r*3+1],s[r*4+2]=e.normals[r*3+2],s[r*4+3]=0;this.device.queue.writeBuffer(this.vertsPosBuffer,0,a),this.device.queue.writeBuffer(this.vertsVelBuffer,0,i),this.device.queue.writeBuffer(this.vertsNormalBuffer,0,s)}step(e,n,t,a,i,s,c=sa()){const r=async()=>{const l=t.clothTopology;if(this.destroyed||!l||l.vertCount===0)return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0};this.vertCount!==l.vertCount&&this.uploadMeshTopology(t);const y=this.vertCount;(!t.velocities||t.velocities.length!==y*3)&&(t.velocities=new Float32Array(y*3));const h=Math.min(.033,Math.max(.001,s)),b=Math.max(4,Math.min(16,Math.round(c.substeps))),u=h/b,g=1/(u*u);if(this.pinTargetsScratch.fill(0,0,y*4),Ga(e,n,l,this.pinTargetsScratch),Na(e,n,l,this.prevCableLens,h,this.startCableLens),Oa(t,l,a,i,this.prevAeroLocal,c.aeroRelax,this.vertsExtScratch),this.device.queue.writeBuffer(this.pinTargetsBuffer,0,this.pinTargetsScratch.subarray(0,y*4)),this.device.queue.writeBuffer(this.vertsExtBuffer,0,this.vertsExtScratch.subarray(0,y*4)),this.cableCount>0){for(let P=0;P<this.cableCount;P++){const F=l.cables[P],M=P*8;this.dynamicCableScratch[M+0]=F.anchor.x,this.dynamicCableScratch[M+1]=F.anchor.y,this.dynamicCableScratch[M+2]=F.anchor.z,this.dynamicCableScratch[M+3]=F.restLen,this.dynamicCableScratch[M+4]=F.vertIdx,this.dynamicCableScratch[M+5]=F.bilateral?1:0,this.dynamicCableScratch[M+6]=F.compliance,this.dynamicCableScratch[M+7]=P<this.startCableLens.length?this.startCableLens[P]:F.restLen}this.device.queue.writeBuffer(this.packedDataBuffer,this.cableOffset*16,this.dynamicCableScratch.subarray(0,this.cableCount*8))}const m=Math.min(32,l.capsules.length);if(this.capsuleCount=m,m>0){for(let P=0;P<m;P++){const F=l.capsules[P],M=P*8;this.dynamicCapScratch[M+0]=F.p0.x,this.dynamicCapScratch[M+1]=F.p0.y,this.dynamicCapScratch[M+2]=F.p0.z,this.dynamicCapScratch[M+3]=F.radius,this.dynamicCapScratch[M+4]=F.p1.x,this.dynamicCapScratch[M+5]=F.p1.y,this.dynamicCapScratch[M+6]=F.p1.z,this.dynamicCapScratch[M+7]=0}this.device.queue.writeBuffer(this.packedDataBuffer,this.capsuleOffset*16,this.dynamicCapScratch.subarray(0,m*8))}const f=ta(a.quat),w=Qe(f,x(0,0,-Xt)),p=Qe(f,a.omega),S=this.uniformF32,C=this.uniformU32;S[0]=y,S[1]=b,S[2]=u,S[3]=c.rayleighDamp,S[4]=w.x,S[5]=w.y,S[6]=w.z,S[7]=c.enableCollisions?1:0,S[8]=p.x,S[9]=p.y,S[10]=p.z,S[11]=g,C[12]=this.cstOffset,C[13]=this.distOffset,C[14]=this.cableOffset,C[15]=this.trackOffset,C[16]=this.capsuleOffset,C[17]=this.nbOffset,C[18]=this.cableCount,C[19]=this.trackCount,C[20]=this.capsuleCount,C[21]=0,C[22]=0,C[23]=0,C[24]=this.cstColorOffsets[0],C[25]=this.cstColorOffsets[1],C[26]=this.cstColorOffsets[2],C[27]=this.cstColorOffsets[3],C[28]=this.cstColorOffsets[4],C[29]=this.cstColorOffsets[5],C[30]=this.cstColorOffsets[6],C[31]=this.cstColorOffsets[7],C[32]=this.cstColorOffsets[8],C[33]=0,C[34]=0,C[35]=0,C[36]=this.distColorOffsets[0],C[37]=this.distColorOffsets[1],C[38]=this.distColorOffsets[2],C[39]=this.distColorOffsets[3],C[40]=this.distColorOffsets[4],C[41]=this.distColorOffsets[5],C[42]=this.distColorOffsets[6],C[43]=0,this.device.queue.writeBuffer(this.uniformBuffer,0,S);const z=this.device.createCommandEncoder({label:"SailCloth XPBD Step"}),A=z.beginComputePass();A.setBindGroup(0,this.bg0);const _=Math.ceil(y/64);A.setPipeline(this.pInitPins),A.dispatchWorkgroups(_);for(let P=0;P<b;P++){A.setPipeline(this.pPredict),A.dispatchWorkgroups(_);for(let F=0;F<8;F++){const M=this.cstColorOffsets[F+1]-this.cstColorOffsets[F];M>0&&(A.setPipeline(this.pCst[F]),A.dispatchWorkgroups(Math.ceil(M/64)))}for(let F=0;F<6;F++){const M=this.distColorOffsets[F+1]-this.distColorOffsets[F];M>0&&(A.setPipeline(this.pDist[F]),A.dispatchWorkgroups(Math.ceil(M/64)))}(this.cableCount>0||this.trackCount>0)&&(A.setPipeline(this.pRigging),A.dispatchWorkgroups(1)),A.setPipeline(this.pCollideVel),A.dispatchWorkgroups(_)}A.setPipeline(this.pFinalizePins),A.dispatchWorkgroups(_),A.setPipeline(this.pComputeNormals),A.dispatchWorkgroups(_),A.end();const W=y*16;z.copyBufferToBuffer(this.vertsPosBuffer,0,this.posReadbackBuffer,0,W),z.copyBufferToBuffer(this.vertsVelBuffer,0,this.velReadbackBuffer,0,W),z.copyBufferToBuffer(this.vertsNormalBuffer,0,this.normReadbackBuffer,0,W),this.device.queue.submit([z.finish()]);try{await Promise.all([this.posReadbackBuffer.mapAsync(GPUMapMode.READ,0,W),this.velReadbackBuffer.mapAsync(GPUMapMode.READ,0,W),this.normReadbackBuffer.mapAsync(GPUMapMode.READ,0,W)])}catch{return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0}}if(this.destroyed){try{this.posReadbackBuffer.unmap()}catch{}try{this.velReadbackBuffer.unmap()}catch{}try{this.normReadbackBuffer.unmap()}catch{}return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0}}const U=new Float32Array(this.posReadbackBuffer.getMappedRange(0,W)),Y=new Float32Array(this.velReadbackBuffer.getMappedRange(0,W)),q=new Float32Array(this.normReadbackBuffer.getMappedRange(0,W)),V=Number.isFinite(q[3])?q[3]:0;let ee=0,T=0,J=!0;for(let P=0;P<y;P++){const F=U[P*4+0],M=U[P*4+1],B=U[P*4+2],k=Y[P*4+0],H=Y[P*4+1],R=Y[P*4+2],te=q[P*4+0],re=q[P*4+1],pe=q[P*4+2];if(Number.isFinite(F)&&Number.isFinite(M)&&Number.isFinite(B)?(t.positions[P*3+0]=F,t.positions[P*3+1]=M,t.positions[P*3+2]=B):(J=!1,t.positions[P*3+0]=this.initPositions[P*3+0],t.positions[P*3+1]=this.initPositions[P*3+1],t.positions[P*3+2]=this.initPositions[P*3+2]),t.velocities[P*3+0]=Number.isFinite(k)?k:0,t.velocities[P*3+1]=Number.isFinite(H)?H:0,t.velocities[P*3+2]=Number.isFinite(R)?R:0,t.normals[P*3+0]=Number.isFinite(te)?te:0,t.normals[P*3+1]=Number.isFinite(re)?re:1,t.normals[P*3+2]=Number.isFinite(pe)?pe:0,!l.isPinned[P]){const ae=Math.hypot(t.velocities[P*3],t.velocities[P*3+1],t.velocities[P*3+2]);ae>ee&&(ee=ae),T+=Math.hypot(t.positions[P*3+0]-this.initPositions[P*3+0],t.positions[P*3+1]-this.initPositions[P*3+1],t.positions[P*3+2]-this.initPositions[P*3+2])}}return this.posReadbackBuffer.unmap(),this.velReadbackBuffer.unmap(),this.normReadbackBuffer.unmap(),J||this.syncStateFromMesh(t),{totalSheetTensionN:V,maxClothSpeed:ee,meanDisplacementM:y>0?T/y:0,allFinite:J}},d=this.stepQueue.then(r,r);return this.stepQueue=d.catch(()=>{}),d}destroy(){this.destroyed=!0}}const za=dr(0),Ma=La(!1);function Xn(o,e,n,t=0){const a=e.totalMassKg*Xt,i=or(n,t,0),s=Math.max(4,o.bounds.max.z-o.bounds.min.z+4);let c=-s,r=s;for(let h=0;h<34;h++){const b=.5*(c+r),u=ua(x(0,0,b),i,e);ma(o,u,e,za,0,Ma).buoyancyForceZ>a?c=b:r=b}const d=.5*(c+r),l=ua(x(0,0,d),i,e),y=ma(o,l,e,za,0,Ma);return{zEq:d,hydro:y}}function rs(o,e,n=160,t=5){var m;const a=e.totalMassKg*Xt,i=[];for(let f=0;f<=n;f+=t){const w=f*Math.PI/180,{zEq:p,hydro:S}=Xn(o,e,w,0),C=-S.torqueWorld.x/a;i.push({heelDeg:f,gzMeters:C,eqZOffset:p,submergedVolume:S.submergedVolume})}const s=1.5*Math.PI/180,c=Xn(o,e,s,0),r=Xn(o,e,-s,0),d=-c.hydro.torqueWorld.x/a,l=-r.hydro.torqueWorld.x/a,y=(d-l)/(2*s);let h=-1/0,b=0,u=n,g=!1;for(let f=0;f<i.length;f++){const w=i[f];if(w.gzMeters>h&&(h=w.gzMeters,b=w.heelDeg),!g&&f>0&&w.gzMeters<=0&&i[f-1].gzMeters>0){const p=i[f-1],S=p.gzMeters/(p.gzMeters-w.gzMeters);u=p.heelDeg+S*(w.heelDeg-p.heelDeg),g=!0}}return{equilibriumZ:((m=i[0])==null?void 0:m.eqZOffset)??0,gmMeters:y,maxGZ:h,angleOfMaxGZDeg:b,vanishingAngleDeg:u,curve:i}}class Cr{constructor(e,n){v(this,"mod");v(this,"targetName");v(this,"isMultiThreaded");v(this,"numThreads");this.mod=e,this.targetName=e.UTF8ToString(e._ws_get_target_name()),this.isMultiThreaded=e._ws_is_multithreaded()!==0,this.isMultiThreaded&&n>1&&e._ws_set_num_threads(n),this.numThreads=e._ws_get_num_threads()}get readyWorkers(){return this.mod._ws_get_ready_workers()}get label(){return this.isMultiThreaded?`WASM ${this.targetName} (${this.numThreads}T)`:`WASM ${this.targetName} (1T)`}get shortLabel(){return this.isMultiThreaded?`WASM ${this.numThreads}T`:"WASM 1T"}createVessel(){return new Mr(this)}}let Nn=null;function Ar(){return typeof globalThis.SharedArrayBuffer>"u"?!1:typeof window<"u"?!!window.crossOriginIsolated:!0}function zr(){if(typeof window>"u"||window.crossOriginIsolated||!("serviceWorker"in navigator)||!window.isSecureContext)return;const o=new URL("./coi-serviceworker.js",window.location.href);navigator.serviceWorker.register(o).then(e=>{e.active&&!navigator.serviceWorker.controller?sessionStorage.getItem("windsim_coi_reloaded")||(sessionStorage.setItem("windsim_coi_reloaded","1"),window.location.reload()):e.installing&&e.installing.addEventListener("statechange",function(){this.state==="activated"&&!sessionStorage.getItem("windsim_coi_reloaded")&&(sessionStorage.setItem("windsim_coi_reloaded","1"),window.location.reload())})}).catch(()=>{})}async function ss(o={}){const e=!o.forceSingleThread&&!o.forceMultiThread&&o.threads===void 0&&o.wasmBaseUrl===void 0;if(e&&Nn)return Nn;const t=(async()=>{const a=typeof window<"u"&&typeof document<"u";a&&!o.forceSingleThread&&zr();const i=o.forceSingleThread?!1:o.forceMultiThread?!0:a?Ar():!1,s=a?Math.max(1,Math.min(4,navigator.hardwareConcurrency||4)):4,c=i?Math.max(1,Math.min(4,o.threads??s)):1,r=async d=>{const l=d?"windsim_physics_mt.mjs":"windsim_physics_st.mjs";let y;if(o.wasmBaseUrl)y=`${o.wasmBaseUrl}${l}`;else if(a)y=`${new URL("./",window.location.href).href}wasm/${l}`;else{const u="../../public/wasm/"+l;y=new URL(u,import.meta.url).href}const b=await(await import(y)).default();return new Cr(b,d?c:1)};if(i)try{return await r(!0)}catch(d){return console.warn("[WindSim WASM] Multi-threaded pthreads load failed; falling back to 1T SIMD128:",d),await r(!1)}return await r(!1)})();return e&&(Nn=t.catch(a=>{throw Nn=null,a})),t}class zn{constructor(e){v(this,"ptr",0);v(this,"capBytes",0);this.mod=e}ensure(e){const n=Math.max(16,e);return n>this.capBytes&&(this.ptr!==0&&this.mod._ws_free(this.ptr),this.capBytes=Math.max(n,this.capBytes*2),this.ptr=this.mod._ws_alloc(this.capBytes)),this.ptr}free(){this.ptr!==0&&(this.mod._ws_free(this.ptr),this.ptr=0,this.capBytes=0)}}class Mr{constructor(e){v(this,"runtime");v(this,"mod");v(this,"handle");v(this,"destroyed",!1);v(this,"statePtr");v(this,"seaPtr");v(this,"resultPtr");v(this,"hullPosScratch");v(this,"clothCornersScratch");v(this,"clothCableFScratch");v(this,"clothCableIScratch");v(this,"clothCapScratch");v(this,"extPanelForcesScratch");v(this,"triCount",0);v(this,"wakeGridSize",128);v(this,"triCpOut",new Float32Array(0));v(this,"triMetricsOut",new Float32Array(0));v(this,"panelCpOut",new Float32Array(0));v(this,"panelForcesOut",new Float32Array(0));v(this,"gammasOut",new Float32Array(0));v(this,"wakePackedOut",new Float32Array(0));v(this,"wakeSurfOut",new Float32Array(0));this.runtime=e,this.mod=e.mod,this.handle=this.mod._ws_create_vessel(),this.statePtr=this.mod._ws_get_state_buf(this.handle),this.seaPtr=this.mod._ws_get_sea_buf(this.handle),this.resultPtr=this.mod._ws_get_result_buf(this.handle),this.hullPosScratch=new zn(this.mod),this.clothCornersScratch=new zn(this.mod),this.clothCableFScratch=new zn(this.mod),this.clothCableIScratch=new zn(this.mod),this.clothCapScratch=new zn(this.mod),this.extPanelForcesScratch=new zn(this.mod)}destroy(){this.destroyed||(this.destroyed=!0,this.hullPosScratch.free(),this.clothCornersScratch.free(),this.clothCableFScratch.free(),this.clothCableIScratch.free(),this.clothCapScratch.free(),this.extPanelForcesScratch.free(),this.mod._ws_destroy_vessel(this.handle),this.handle=0)}reset(){this.destroyed||this.mod._ws_reset_vessel(this.handle)}resetPanel(){this.destroyed||this.mod._ws_reset_panel(this.handle)}resetAero(){this.destroyed||this.mod._ws_reset_aero(this.handle)}resetFreeWake(){this.destroyed||this.mod._ws_reset_free_wake(this.handle)}resetWake(){this.destroyed||this.mod._ws_reset_wake(this.handle)}memBuf(){return this.mod.wasmMemory.buffer}writeStateAndMass(e,n){const t=new Float64Array(this.memBuf(),this.statePtr,40);t[0]=e.posCG.x,t[1]=e.posCG.y,t[2]=e.posCG.z,t[3]=e.quat.x,t[4]=e.quat.y,t[5]=e.quat.z,t[6]=e.quat.w,t[7]=e.velCG.x,t[8]=e.velCG.y,t[9]=e.velCG.z,t[10]=e.angMom.x,t[11]=e.angMom.y,t[12]=e.angMom.z,t[13]=e.omega.x,t[14]=e.omega.y,t[15]=e.omega.z,t[16]=n.totalMassKg,t[17]=n.cgLocal.x,t[18]=n.cgLocal.y,t[19]=n.cgLocal.z;for(let a=0;a<9;a++)t[20+a]=n.inertiaBody[a],t[29+a]=n.invInertiaBody[a]}writeSea(e){const n=new Float32Array(this.memBuf(),this.seaPtr,24),t=Math.min(4,e.waves.length);n[0]=e.waveScale,n[1]=t;for(let a=0;a<t;a++){const i=e.waves[a],s=2+a*5;n[s+0]=i.dirX,n[s+1]=i.dirY,n[s+2]=i.amplitude,n[s+3]=i.wavelength,n[s+4]=i.phase}}uploadHullMesh(e){const n=e.positions.length/3,t=e.triangleCount,a=e.edges.filter(y=>y.isSharp),i=a.length;this.triCount=t,this.triCpOut.length!==t&&(this.triCpOut=new Float32Array(t)),this.triMetricsOut.length!==t*4&&(this.triMetricsOut=new Float32Array(t*4));const s=this.hullPosScratch.ensure(e.positions.byteLength),c=this.mod._ws_alloc(Math.max(4,e.indices.byteLength)),r=this.mod._ws_alloc(Math.max(4,e.smoothNeighbors.byteLength)),d=this.mod._ws_alloc(Math.max(4,i*5*4)),l=this.mod._ws_alloc(Math.max(4,i*4));try{const y=this.memBuf();if(new Float32Array(y,s,e.positions.length).set(e.positions),new Uint32Array(y,c,e.indices.length).set(e.indices),new Int32Array(y,r,e.smoothNeighbors.length).set(e.smoothNeighbors),i>0){const h=new Int32Array(y,d,i*5),b=new Float32Array(y,l,i);for(let u=0;u<i;u++){const g=a[u];h[u*5+0]=g.vA,h[u*5+1]=g.vB,h[u*5+2]=g.triL,h[u*5+3]=g.triR,h[u*5+4]=1,b[u]=g.dihedralRad}}this.mod._ws_set_hull_mesh(this.handle,n,t,i,s,c,r,d,l)}finally{this.mod._ws_free(c),this.mod._ws_free(r),this.mod._ws_free(d),this.mod._ws_free(l)}}updateHullPositions(e){const n=e.positions.length/3,t=this.hullPosScratch.ensure(e.positions.byteLength);new Float32Array(this.memBuf(),t,e.positions.length).set(e.positions),this.mod._ws_update_hull_positions(this.handle,n,t)}setWakeConfig(e){this.wakeGridSize=e.gridSize;const n=e.gridSize*e.gridSize;this.wakePackedOut.length!==n*4&&(this.wakePackedOut=new Float32Array(n*4)),this.wakeSurfOut.length!==n&&(this.wakeSurfOut=new Float32Array(n)),this.mod._ws_set_wake_config(this.handle,e.gridSize,e.domainSize,e.depthBands[0],e.depthBands[1],e.depthBands[2],e.viscosity,e.spongeStrength,e.spongeStartFrac,e.kCutoffFrac)}uploadSailMesh(e){const n=e.positions.length/3,t=e.panels.length;this.panelCpOut.length!==t&&(this.panelCpOut=new Float32Array(t)),this.panelForcesOut.length!==t*4&&(this.panelForcesOut=new Float32Array(t*4)),this.gammasOut.length!==t&&(this.gammasOut=new Float32Array(t));const a=this.mod._ws_alloc(Math.max(4,e.positions.byteLength)),i=this.mod._ws_alloc(Math.max(4,t*17*4));try{const m=this.memBuf();if(n>0&&new Float32Array(m,a,e.positions.length).set(e.positions),t>0){const f=new Int32Array(m,i,t*17);for(let w=0;w<t;w++){const p=e.panels[w],S=w*17;f[S+0]=p.sailIndex,f[S+1]=p.iu,f[S+2]=p.iv,f[S+3]=p.nu,f[S+4]=p.nv,f[S+5]=p.v00,f[S+6]=p.v10,f[S+7]=p.v11,f[S+8]=p.v01,f[S+9]=p.vMidFoot,f[S+10]=p.vMidLeech,f[S+11]=p.vMidHead,f[S+12]=p.vMidLuff,f[S+13]=p.vCenter,f[S+14]=p.upstreamPanel,f[S+15]=p.isTrailingEdge?1:0,f[S+16]=p.isSquare?1:0}}this.mod._ws_set_sail_vlm_topology(this.handle,n,t,e.rigWindageArea,e.rigWindageZ,n>0?a:0,t>0?i:0)}finally{this.mod._ws_free(a),this.mod._ws_free(i)}const s=e.clothTopology;if(!s||s.vertCount===0){this.mod._ws_set_cloth_topology(this.handle,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);return}!e.velocities||e.velocities.length!==s.vertCount*3?e.velocities=new Float32Array(s.vertCount*3):e.velocities.fill(0);const c=s.vertCount,r=s.sails.length,d=s.cstTris.length,l=s.distConstraints.length,y=oa(s),h=y.length,b=s.cables.length,u=[],g=m=>{const f=this.mod._ws_alloc(Math.max(4,m));return u.push(f),f};try{const m=g(c*3*4),f=g(c*3*4),w=g(c*4),p=g(c*4),S=g(c*4),C=g(c),z=g(c*2),A=g(c*4),_=g(c*4),W=g(r*12*4),U=g(r*4),Y=g(d*3*4),q=g(d*7*4),V=g(36),ee=g(l*2*4),T=g(l*3*4),J=g(28),P=g(h*3*4),F=g(h*2*4),M=g(b*4),B=this.memBuf();new Float32Array(B,m,c*3).set(e.positions.subarray(0,c*3)),new Float32Array(B,f,c*3).set(e.normals.subarray(0,c*3)),new Float32Array(B,w,c).set(s.invMass),new Float32Array(B,p,c).set(s.vertArea),new Float32Array(B,S,c).set(s.addedMass),new Uint8Array(B,C,c).set(s.isPinned),new Uint16Array(B,z,c).set(s.vertSailIdx),new Float32Array(B,A,c).set(s.vertU),new Float32Array(B,_,c).set(s.vertV);const k=new Int32Array(B,W,r*12),H=new Float32Array(B,U,r);for(let D=0;D<r;D++){const $=s.sails[D],fe=D*12;k[fe+0]=$.sailIndex,k[fe+1]=$.vertStart,k[fe+2]=$.vertCount,k[fe+3]=$.cNu,k[fe+4]=$.cNv,k[fe+5]=$.vLuffFoot,k[fe+6]=$.vLeechFoot,k[fe+7]=$.vLeechHead,k[fe+8]=$.vLuffHead,k[fe+9]=$.vClew,k[fe+10]=$.loadRouteMode==="clewAndPeak"?2:$.loadRouteMode==="clew"?1:0,k[fe+11]=$.riggedCornerMask,H[D]=$.charLength}const R=new Int32Array(B,Y,d*3),te=new Float32Array(B,q,d*7);for(let D=0;D<d;D++){const $=s.cstTris[D];R[D*3+0]=$.i0,R[D*3+1]=$.i1,R[D*3+2]=$.i2,te[D*7+0]=$.invDm00,te[D*7+1]=$.invDm01,te[D*7+2]=$.invDm10,te[D*7+3]=$.invDm11,te[D*7+4]=$.restArea,te[D*7+5]=$.stretchCompliance,te[D*7+6]=$.shearCompliance}const re=new Int32Array(B,V,9);for(let D=0;D<9;D++)re[D]=s.cstColorOffsets[D]??d;const pe=new Int32Array(B,ee,l*2),ae=new Float32Array(B,T,l*3);for(let D=0;D<l;D++){const $=s.distConstraints[D];pe[D*2+0]=$.i0,pe[D*2+1]=$.i1,ae[D*3+0]=$.restLen,ae[D*3+1]=$.compliance,ae[D*3+2]=$.unilateral}const se=new Int32Array(B,J,7);for(let D=0;D<7;D++)se[D]=s.distColorOffsets[D]??l;const oe=new Int32Array(B,P,h*3),le=new Float32Array(B,F,h*2);for(let D=0;D<h;D++){const $=y[D];oe[D*3+0]=$.vertIdx,oe[D*3+1]=$.startVert,oe[D*3+2]=$.endVert,le[D*2+0]=$.tFrac,le[D*2+1]=$.looseMaxSag}const Z=new Float32Array(B,M,b);for(let D=0;D<b;D++)Z[D]=s.cables[D].restLen;this.mod._ws_set_cloth_topology(this.handle,c,m,f,w,p,S,C,z,A,_,r,W,U,d,Y,q,V,l,ee,T,J,h,P,F,b,M)}finally{for(const m of u)this.mod._ws_free(m)}}syncSailPositions(e){const n=e.positions.length/3;if(n<=0)return;const t=this.mod._ws_alloc(n*3*4),a=this.mod._ws_alloc(n*3*4),i=!!(e.velocities&&e.velocities.length===n*3),s=i?this.mod._ws_alloc(n*3*4):0;try{const c=this.memBuf();new Float32Array(c,t,n*3).set(e.positions),new Float32Array(c,a,n*3).set(e.normals),i&&e.velocities&&new Float32Array(c,s,n*3).set(e.velocities),this.mod._ws_update_sail_positions(this.handle,n,t,s),this.mod._ws_sync_cloth_state(this.handle,t,a,s)}finally{this.mod._ws_free(t),this.mod._ws_free(a),s&&this.mod._ws_free(s)}}solvePanelHydro(e,n,t=na(!0),a=16){this.writeStateAndMass(e,n),this.mod._ws_solve_panel_hydro(this.handle,t.freeSurfaceMirror?1:0,t.waterLevelZ,t.solverIterations,t.enableSharpEdgeSeparation?1:0,t.sharpEdgeCd,t.wakeLengthFactor,a);const i=this.memBuf(),s=new Float64Array(i,this.resultPtr,16),c=s[13]|0,r=s[14]|0,d=this.mod._ws_get_panel_tri_cp_ptr(this.handle);d&&this.triCount>0?this.triCpOut.set(new Float32Array(i,d,this.triCount)):this.triCpOut.fill(0);const l=new Array(r);if(r>0){const y=this.mod._ws_get_kutta_edges_ptr(this.handle),h=new Float32Array(i,y,r*13);for(let b=0;b<r;b++){const u=b*13;l[b]={pA:x(h[u+0],h[u+1],h[u+2]),pB:x(h[u+3],h[u+4],h[u+5]),panelL:0,panelR:0,wakeNormal:x(h[u+6],h[u+7],h[u+8]),wakeDir:x(h[u+9],h[u+10],h[u+11]),gamma:h[u+12]}}}return{forceWorld:x(s[0],s[1],s[2]),torqueWorld:x(s[3],s[4],s[5]),potentialForceWorld:x(s[6],s[7],s[8]),separationForceWorld:x(s[9],s[10],s[11]),clrLocalX:s[12],activePanelCount:c,kuttaEdges:l,triCp:this.triCpOut}}solveAeroVlm(e,n,t,a=aa(!0),i=0,s=!0){this.writeStateAndMass(e,n),this.mod._ws_solve_aero_vlm(this.handle,t.trueWindSpeed10,t.trueWindFromRad,t.shearExponent,a.freeSurfaceMirror?1:0,a.enableStallSeparation?1:0,a.enableWindShadow?1:0,a.enableRigWindage?1:0,a.enableFreeWake?1:0,a.freeWakeRows,a.wakeLength,a.solverIterations,i,s?1:0);const c=this.memBuf(),r=new Float64Array(c,this.resultPtr,18),d=r[15]|0,l=r[16]|0;if(d>0){const h=this.mod._ws_get_aero_panel_cp_ptr(this.handle),b=this.mod._ws_get_aero_panel_forces_ptr(this.handle),u=this.mod._ws_get_aero_gammas_ptr(this.handle);h&&this.panelCpOut.set(new Float32Array(c,h,d)),b&&this.panelForcesOut.set(new Float32Array(c,b,d*4)),u&&this.gammasOut.set(new Float32Array(c,u,d))}const y=[];if(l>0){const h=this.mod._ws_get_wake_ribbons_floats_len(this.handle),b=this.mod._ws_get_wake_ribbons_ptr(this.handle);if(b&&h>0){const u=new Float32Array(c,b,h);let g=0;for(;g+2<=h;){const m=u[g]|0,f=u[g+1];g+=2;const w=new Array(m);for(let p=0;p<m&&g+3<=h;p++)w[p]=x(u[g],u[g+1],u[g+2]),g+=3;y.push({points:w,gamma:f})}}}return{forceWorld:x(r[0],r[1],r[2]),torqueWorld:x(r[3],r[4],r[5]),sailForceWorld:x(r[6],r[7],r[8]),rigWindageForceWorld:x(r[9],r[10],r[11]),panelCp:this.panelCpOut,panelForces:this.panelForcesOut,gammas:this.gammasOut,apparentWindSpeed:r[12],apparentWindAngleRad:r[13],attachedFraction:r[14],panelCount:d,wakeRibbons:y}}stepSailCloth(e,n,t,a,i,s,c,r=sa()){var T;const d=t.clothTopology;if(!d||d.vertCount===0)return{totalSheetTensionN:0,maxClothSpeed:0,meanDisplacementM:0,allFinite:!0};this.writeStateAndMass(a,i);const l=e.sails.length,y=this.clothCornersScratch.ensure(l*12*4),h=new Float32Array(this.memBuf(),y,l*12);for(let J=0;J<l;J++){const P=e.sails[J].evalCorners(n),F=J*12;h[F+0]=P.luffFoot.x,h[F+1]=P.luffFoot.y,h[F+2]=P.luffFoot.z,h[F+3]=P.leechFoot.x,h[F+4]=P.leechFoot.y,h[F+5]=P.leechFoot.z,h[F+6]=P.leechHead.x,h[F+7]=P.leechHead.y,h[F+8]=P.leechHead.z,h[F+9]=P.luffHead.x,h[F+10]=P.luffHead.y,h[F+11]=P.luffHead.z}const b=d.cables.length,u=this.clothCableFScratch.ensure(Math.max(1,b)*5*4),g=this.clothCableIScratch.ensure(Math.max(1,b)*3*4),m=this.memBuf(),f=new Float32Array(m,u,Math.max(1,b)*5),w=new Int32Array(m,g,Math.max(1,b)*3);let p=0;for(let J=0;J<l;J++){const P=e.sails[J];if(!P.evalRigging||((T=d.sails[J])==null?void 0:T.vertCount)===0)continue;const F=P.evalRigging(n);for(const M of F.cables){if(p<b){const B=d.cables[p];B.anchor={...M.anchor},B.restLen=M.restLen,B.bilateral=!!M.bilateral,B.compliance=M.compliance??6e-7,B.visualBoomFrac=M.visualBoomFrac;const k=p*5,H=p*3;f[k+0]=M.anchor.x,f[k+1]=M.anchor.y,f[k+2]=M.anchor.z,f[k+3]=M.restLen,f[k+4]=B.compliance,w[H+0]=B.vertIdx,w[H+1]=B.bilateral?1:0,w[H+2]=M.corner==="leechHead"?1:0}p++}}const S=Math.min(p,b);e.buildCapsules&&(d.capsules=e.buildCapsules(n));const C=d.capsules,z=C.length,A=this.clothCapScratch.ensure(Math.max(1,z)*7*4);if(z>0){const J=new Float32Array(this.memBuf(),A,z*7);for(let P=0;P<z;P++){const F=C[P],M=P*7;J[M+0]=F.p0.x,J[M+1]=F.p0.y,J[M+2]=F.p0.z,J[M+3]=F.p1.x,J[M+4]=F.p1.y,J[M+5]=F.p1.z,J[M+6]=F.radius}}let _=0;s&&s.length>0&&(_=this.extPanelForcesScratch.ensure(s.byteLength),new Float32Array(this.memBuf(),_,s.length).set(s)),this.mod._ws_step_sail_cloth(this.handle,l,y,S,u,g,z,A,_,c,r.substeps,r.aeroRelax,r.rayleighDamp,r.enableCollisions?1:0);const W=d.vertCount,U=this.memBuf(),Y=this.mod._ws_get_cloth_pos_ptr(this.handle),q=this.mod._ws_get_cloth_norm_ptr(this.handle),V=this.mod._ws_get_cloth_vel_ptr(this.handle);Y&&t.positions.set(new Float32Array(U,Y,W*3)),q&&t.normals.set(new Float32Array(U,q,W*3)),(!t.velocities||t.velocities.length!==W*3)&&(t.velocities=new Float32Array(W*3)),V&&t.velocities.set(new Float32Array(U,V,W*3));const ee=new Float64Array(U,this.resultPtr,4);return{totalSheetTensionN:ee[0],maxClothSpeed:ee[1],meanDisplacementM:ee[2],allFinite:ee[3]>.5}}stepKelvinWake(e,n,t,a,i){this.writeStateAndMass(e,n),this.writeSea(t),this.mod._ws_step_kelvin_wake(this.handle,a,i);const s=this.mod._ws_get_wake_eta_packed_ptr(this.handle),c=this.wakeGridSize*this.wakeGridSize*4;return s&&c>0&&this.wakePackedOut.set(new Float32Array(this.memBuf(),s,c)),this.wakePackedOut}getWakeEtaSurface(){const e=this.mod._ws_get_wake_eta_surface_ptr(this.handle),n=this.wakeGridSize*this.wakeGridSize;return e&&n>0&&this.wakeSurfOut.set(new Float32Array(this.memBuf(),e,n)),this.wakeSurfOut}computeHydrostatics(e,n,t,a,i,s=!1){this.writeStateAndMass(e,n),this.writeSea(t),this.mod._ws_compute_hydrostatics(this.handle,a,i.enabled?1:0,i.cnPush,i.cnPull,i.cLinNormal,i.cfTangent,i.cLinTangent,i.wakeEnabled?1:0,i.longitudinalFormScale,s?1:0);const c=this.memBuf(),r=new Float64Array(c,this.resultPtr,18);let d;if(s&&this.triCount>0){const l=this.mod._ws_get_hydro_tri_metrics_ptr(this.handle);l&&this.triMetricsOut.set(new Float32Array(c,l,this.triCount*4)),d=this.triMetricsOut}return{forceWorld:x(r[0],r[1],r[2]),torqueWorld:x(r[3],r[4],r[5]),buoyancyForceZ:r[6],waveForceWorld:x(r[7],r[8],r[9]),viscousDragN:r[10],submergedVolume:r[11],wettedArea:r[12],centerOfBuoyancyWorld:x(r[13],r[14],r[15]),submergedTriCount:r[16]|0,triMetrics:d}}stepRigidBodyStabilized(e,n,t,a,i){this.writeStateAndMass(e,n),this.mod._ws_step_rigid_body_stabilized(this.handle,t.x,t.y,t.z,a.x,a.y,a.z,i);const s=new Float64Array(this.memBuf(),this.statePtr,16);e.posCG.x=s[0],e.posCG.y=s[1],e.posCG.z=s[2],e.quat.x=s[3],e.quat.y=s[4],e.quat.z=s[5],e.quat.w=s[6],e.velCG.x=s[7],e.velCG.y=s[8],e.velCG.z=s[9],e.angMom.x=s[10],e.angMom.y=s[11],e.angMom.z=s[12],e.omega.x=s[13],e.omega.y=s[14],e.omega.z=s[15]}}class os{constructor(e){v(this,"yaw",-.65);v(this,"pitch",.28);v(this,"distance",45);v(this,"targetOffset",x(0,0,1.5));v(this,"followTarget",x(0,0,0));v(this,"isDragging",!1);v(this,"isPanning",!1);v(this,"lastX",0);v(this,"lastY",0);v(this,"onPointerDown",e=>{this.isDragging=!0,this.isPanning=e.button===2||e.shiftKey,this.lastX=e.clientX,this.lastY=e.clientY,this.canvas.setPointerCapture(e.pointerId)});v(this,"onPointerMove",e=>{if(!this.isDragging)return;const n=e.clientX-this.lastX,t=e.clientY-this.lastY;if(this.lastX=e.clientX,this.lastY=e.clientY,this.isPanning){const a=this.distance*.0014,i=Math.sin(this.yaw),s=Math.cos(this.yaw);this.targetOffset.x+=i*n*a,this.targetOffset.y-=s*n*a,this.targetOffset.z+=t*a}else this.yaw-=n*.0065,this.pitch=Math.max(-1.25,Math.min(1.45,this.pitch+t*.0065))});v(this,"onPointerUp",()=>{this.isDragging=!1});v(this,"onWheel",e=>{e.preventDefault();const n=Math.exp(e.deltaY*.0011);this.distance=Math.max(4,Math.min(220,this.distance*n))});this.canvas=e,e.addEventListener("pointerdown",this.onPointerDown),window.addEventListener("pointermove",this.onPointerMove),window.addEventListener("pointerup",this.onPointerUp),e.addEventListener("wheel",this.onWheel,{passive:!1}),e.addEventListener("contextmenu",n=>n.preventDefault())}setFrameForVessel(e){this.distance=Math.max(14,e*1.45),this.yaw=-.68,this.pitch=.26,this.targetOffset=x(0,0,e*.05)}getEye(){const e=Math.cos(this.pitch),n=Math.sin(this.pitch),t=Math.cos(this.yaw),a=Math.sin(this.yaw),i=this.followTarget.x+this.targetOffset.x,s=this.followTarget.y+this.targetOffset.y,c=this.followTarget.z+this.targetOffset.z;return x(i+this.distance*e*t,s+this.distance*e*a,c+this.distance*n)}getViewProj(e){const n=this.getEye(),t=x(this.followTarget.x+this.targetOffset.x,this.followTarget.y+this.targetOffset.y,this.followTarget.z+this.targetOffset.z),a=ja(n,t,x(0,0,1)),i=Ka(48*Math.PI/180,e,.2,800);return{viewProj:Xa(i,a),eye:n}}}const Pr=`// Minimal raw WebGPU render shaders (Z-up right-handed coordinates):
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
`,Pa=84,Ba=24e3,Fa=8e3;class is{constructor(e){v(this,"device");v(this,"context");v(this,"format");v(this,"msaaTexture");v(this,"depthTexture");v(this,"width",1);v(this,"height",1);v(this,"sceneUniformBuffer");v(this,"sceneData",new Float32Array(Pa));v(this,"waveScratch",new Float32Array(32));v(this,"bindGroupLayout");v(this,"sceneBindGroup");v(this,"hullPipeline");v(this,"rigPipeline");v(this,"payloadPipeline");v(this,"sailPipeline");v(this,"waterPipeline");v(this,"linePipeline");v(this,"xrayLinePipeline");v(this,"hullVertexBuffer");v(this,"hullVertexCount",0);v(this,"rigVertexBuffer");v(this,"rigIndexBuffer");v(this,"rigIndexCount",0);v(this,"payloadVertexBuffer");v(this,"payloadIndexBuffer");v(this,"payloadIndexCount",0);v(this,"sailVertexBuffer");v(this,"sailVertexCount",0);v(this,"sailUploadScratch",new Float32Array(0));v(this,"currentSailMesh");v(this,"waterVertexBuffer");v(this,"waterIndexBuffer");v(this,"waterIndexCount",0);v(this,"lineVertexBuffer");v(this,"lineData",new Float32Array(Ba*6));v(this,"lineVertCount",0);v(this,"xrayLineVertexBuffer");v(this,"xrayLineData",new Float32Array(Fa*6));v(this,"xrayLineVertCount",0);v(this,"currentHullMesh");this.canvas=e}async init(){if(!navigator.gpu)throw new Error("WebGPU is not supported in this browser. Please use Chrome or Edge with WebGPU enabled.");const e=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!e)throw new Error("Failed to acquire a WebGPU GPUAdapter.");this.device=await e.requestDevice(),this.device.addEventListener("uncapturederror",c=>{console.error("[WebGPU Uncaptured Error]",c.error.message)});const n=this.canvas.getContext("webgpu");if(!n)throw new Error("Failed to create WebGPU canvas context.");this.context=n,this.format=navigator.gpu.getPreferredCanvasFormat(),this.context.configure({device:this.device,format:this.format,alphaMode:"premultiplied"}),this.sceneUniformBuffer=this.device.createBuffer({label:"Scene Uniforms",size:Pa*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.bindGroupLayout=this.device.createBindGroupLayout({label:"Scene BindGroupLayout",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]});const t=this.device.createShaderModule({label:"WindSim Render Shaders",code:Pr}),a=await t.getCompilationInfo();for(const c of a.messages)c.type==="error"&&console.error(`[WGSL Render Error] L${c.lineNum}:${c.linePos} ${c.message}`);const i=this.device.createPipelineLayout({bindGroupLayouts:[this.bindGroupLayout]}),s=4;this.hullPipeline=this.device.createRenderPipeline({label:"Hull Pipeline",layout:i,vertex:{module:t,entryPoint:"vsHull",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsHull",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:s}}),this.rigPipeline=this.device.createRenderPipeline({label:"Rig Pipeline",layout:i,vertex:{module:t,entryPoint:"vsRig",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsRig",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:s}}),this.payloadPipeline=this.device.createRenderPipeline({label:"Payload (Cannons & Cargo) Pipeline",layout:i,vertex:{module:t,entryPoint:"vsPayload",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsPayload",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:s}}),this.sailPipeline=this.device.createRenderPipeline({label:"Sail Cloth Pipeline",layout:i,vertex:{module:t,entryPoint:"vsSail",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsSail",targets:[{format:this.format}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"},multisample:{count:s}}),this.waterPipeline=this.device.createRenderPipeline({label:"Ocean Pipeline",layout:i,vertex:{module:t,entryPoint:"vsWater",buffers:[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}]},fragment:{module:t,entryPoint:"fsWater",targets:[{format:this.format,blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less"},multisample:{count:s}}),this.linePipeline=this.device.createRenderPipeline({label:"Debug Lines Pipeline",layout:i,vertex:{module:t,entryPoint:"vsLines",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsLines",targets:[{format:this.format}]},primitive:{topology:"line-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"less-equal"},multisample:{count:s}}),this.lineVertexBuffer=this.device.createBuffer({label:"Debug Lines VB",size:this.lineData.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.xrayLinePipeline=this.device.createRenderPipeline({label:"X-Ray Overlay Lines Pipeline",layout:i,vertex:{module:t,entryPoint:"vsLines",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:t,entryPoint:"fsXrayLines",targets:[{format:this.format,blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"line-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!1,depthCompare:"always"},multisample:{count:s}}),this.xrayLineVertexBuffer=this.device.createBuffer({label:"X-Ray Lines VB",size:this.xrayLineData.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.buildWaterGrid(160,340),this.resizeIfNeeded()}buildWaterGrid(e,n){const t=[],a=[],i=n*.5;for(let d=0;d<=e;d++)for(let l=0;l<=e;l++){const y=l/e*2-1,h=d/e*2-1,b=Math.sign(y)*Math.pow(Math.abs(y),1.55)*i,u=Math.sign(h)*Math.pow(Math.abs(h),1.55)*i;t.push(b,u)}const s=e+1;for(let d=0;d<e;d++)for(let l=0;l<e;l++){const y=d*s+l,h=y+1,b=y+s+1,u=y+s;a.push(y,h,b,y,b,u)}const c=new Float32Array(t),r=new Uint32Array(a);this.waterIndexCount=r.length,this.waterVertexBuffer=this.device.createBuffer({label:"Water Grid VB",size:c.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.waterVertexBuffer,0,c),this.waterIndexBuffer=this.device.createBuffer({label:"Water Grid IB",size:r.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.waterIndexBuffer,0,r)}updateHullVertices(e){if(!this.hullVertexBuffer)return;const n=e.triangleCount,t=new Float32Array(n*3*9),a=[[1,0,0],[0,1,0],[0,0,1]];for(let i=0;i<n;i++)for(let s=0;s<3;s++){const c=e.indices[i*3+s],r=(i*3+s)*9;t[r+0]=e.positions[c*3+0],t[r+1]=e.positions[c*3+1],t[r+2]=e.positions[c*3+2],t[r+3]=e.normals[c*3+0],t[r+4]=e.normals[c*3+1],t[r+5]=e.normals[c*3+2],t[r+6]=a[s][0],t[r+7]=a[s][1],t[r+8]=a[s][2]}this.device.queue.writeBuffer(this.hullVertexBuffer,0,t)}updateRigMesh(e){var t,a;const n=e.positions.length/3;if(this.rigIndexCount=e.indices.length,n>0&&this.rigIndexCount>0){const i=new Float32Array(n*6);for(let s=0;s<n;s++)i[s*6+0]=e.positions[s*3+0],i[s*6+1]=e.positions[s*3+1],i[s*6+2]=e.positions[s*3+2],i[s*6+3]=e.normals[s*3+0],i[s*6+4]=e.normals[s*3+1],i[s*6+5]=e.normals[s*3+2];(!this.rigVertexBuffer||this.rigVertexBuffer.size!==i.byteLength)&&((t=this.rigVertexBuffer)==null||t.destroy(),this.rigVertexBuffer=this.device.createBuffer({label:"Rig VB",size:i.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.rigVertexBuffer,0,i),(!this.rigIndexBuffer||this.rigIndexBuffer.size!==e.indices.byteLength)&&((a=this.rigIndexBuffer)==null||a.destroy(),this.rigIndexBuffer=this.device.createBuffer({label:"Rig IB",size:e.indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.rigIndexBuffer,0,e.indices)}else this.rigIndexCount=0}updatePayloadMesh(e){var a,i;if(!e||e.positions.length===0||e.indices.length===0){this.payloadIndexCount=0;return}const n=e.positions.length/3;this.payloadIndexCount=e.indices.length;const t=new Float32Array(n*9);for(let s=0;s<n;s++){const c=s*9,r=s*3;t[c+0]=e.positions[r+0],t[c+1]=e.positions[r+1],t[c+2]=e.positions[r+2],t[c+3]=e.normals[r+0],t[c+4]=e.normals[r+1],t[c+5]=e.normals[r+2],t[c+6]=e.colors[r+0],t[c+7]=e.colors[r+1],t[c+8]=e.colors[r+2]}(!this.payloadVertexBuffer||this.payloadVertexBuffer.size!==t.byteLength)&&((a=this.payloadVertexBuffer)==null||a.destroy(),this.payloadVertexBuffer=this.device.createBuffer({label:"Payload VB",size:t.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.payloadVertexBuffer,0,t),(!this.payloadIndexBuffer||this.payloadIndexBuffer.size!==e.indices.byteLength)&&((i=this.payloadIndexBuffer)==null||i.destroy(),this.payloadIndexBuffer=this.device.createBuffer({label:"Payload IB",size:e.indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.payloadIndexBuffer,0,e.indices)}updateSailClothVertices(e){var y;this.currentSailMesh=e;const n=e.indices.length/3;if(this.sailVertexCount=n*3,n<=0)return;const t=this.sailVertexCount*9;this.sailUploadScratch.length<t&&(this.sailUploadScratch=new Float32Array(t));const a=this.sailUploadScratch,i=e.positions,s=e.normals,c=e.indices,r=e.triToPanel,d=e.uvs;for(let h=0;h<n;h++){const b=r[h];for(let u=0;u<3;u++){const g=c[h*3+u],m=(h*3+u)*9;a[m+0]=i[g*3+0],a[m+1]=i[g*3+1],a[m+2]=i[g*3+2],a[m+3]=s[g*3+0],a[m+4]=s[g*3+1],a[m+5]=s[g*3+2],a[m+6]=b,a[m+7]=d[g*2+0],a[m+8]=d[g*2+1]}}const l=t*4;(!this.sailVertexBuffer||this.sailVertexBuffer.size!==l)&&((y=this.sailVertexBuffer)==null||y.destroy(),this.sailVertexBuffer=this.device.createBuffer({label:"Sail Cloth VB",size:l,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})),this.device.queue.writeBuffer(this.sailVertexBuffer,0,a.subarray(0,t))}updateRigAndSailMeshes(e,n){this.updateRigMesh(e),this.updateSailClothVertices(n)}setVesselMeshes(e,n,t,a,i,s,c){var d;this.currentHullMesh=e,(d=this.hullVertexBuffer)==null||d.destroy();const r=e.triangleCount;this.hullVertexCount=r*3,this.hullVertexBuffer=this.device.createBuffer({label:"Hull Expanded VB",size:this.hullVertexCount*9*4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.updateHullVertices(e),this.updateRigAndSailMeshes(n,t),this.sceneBindGroup=this.device.createBindGroup({label:"Scene BindGroup",layout:this.bindGroupLayout,entries:[{binding:0,resource:{buffer:this.sceneUniformBuffer}},{binding:1,resource:{buffer:a}},{binding:2,resource:{buffer:i}},{binding:3,resource:{buffer:s}},{binding:4,resource:{buffer:c}}]})}resizeIfNeeded(){var a,i;const e=Math.min(window.devicePixelRatio||1,2),n=Math.max(1,Math.floor(this.canvas.clientWidth*e)),t=Math.max(1,Math.floor(this.canvas.clientHeight*e));n===this.width&&t===this.height&&this.depthTexture&&this.msaaTexture||(this.width=n,this.height=t,this.canvas.width=n,this.canvas.height=t,(a=this.msaaTexture)==null||a.destroy(),(i=this.depthTexture)==null||i.destroy(),this.msaaTexture=this.device.createTexture({label:"MSAA Color",size:[n,t],sampleCount:4,format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),this.depthTexture=this.device.createTexture({label:"Depth Texture",size:[n,t],sampleCount:4,format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT}))}pushLine(e,n,t,a,i){if(this.lineVertCount+2>Ba)return;const s=this.lineVertCount*6;this.lineData[s+0]=e.x,this.lineData[s+1]=e.y,this.lineData[s+2]=e.z,this.lineData[s+3]=t,this.lineData[s+4]=a,this.lineData[s+5]=i,this.lineData[s+6]=n.x,this.lineData[s+7]=n.y,this.lineData[s+8]=n.z,this.lineData[s+9]=t,this.lineData[s+10]=a,this.lineData[s+11]=i,this.lineVertCount+=2}pushCross(e,n,t,a,i){this.pushLine(x(e.x-n,e.y,e.z),x(e.x+n,e.y,e.z),t,a,i),this.pushLine(x(e.x,e.y-n,e.z),x(e.x,e.y+n,e.z),t,a,i),this.pushLine(x(e.x,e.y,e.z-n),x(e.x,e.y,e.z+n),t,a,i)}pushOrientedBox(e,n,t,a,i,s,c){const r=a.x*.5,d=a.y*.5,l=a.z*.5,h=[x(t.x-r,t.y-d,t.z-l),x(t.x+r,t.y-d,t.z-l),x(t.x+r,t.y+d,t.z-l),x(t.x-r,t.y+d,t.z-l),x(t.x-r,t.y-d,t.z+l),x(t.x+r,t.y-d,t.z+l),x(t.x+r,t.y+d,t.z+l),x(t.x-r,t.y+d,t.z+l)].map(u=>Be(e,Qe(n,u))),b=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];for(const[u,g]of b)this.pushLine(h[u],h[g],i,s,c)}buildDebugLines(e,n,t,a,i,s,c,r,d){var h,b;this.lineVertCount=0;const l=rn(e,n),y=Math.max(2,d*.16);if(r.showVectors){this.pushCross(e.posCG,d*.035,1,.78,.15);const u=Be(e.posCG,x(0,0,-y));this.pushLine(e.posCG,u,.98,.25,.22);const g=a.centerOfBuoyancyWorld;this.pushCross(g,d*.035,.12,.92,.98);const m=Math.min(2.2,a.buoyancyForceZ/Math.max(1,n.totalMassKg*9.80665)),f=Be(g,x(0,0,y*m));this.pushLine(g,f,.12,.92,.98),this.pushLine(e.posCG,x(g.x,g.y,e.posCG.z),.95,.95,.4);const w=Be(l,Qe(e.quat,x(d*.55,0,0))),p=Be(l,Qe(e.quat,x(0,d*.2,0)));if(this.pushLine(l,w,1,.35,.35),this.pushLine(l,p,.3,.95,.45),i&&Number.isFinite(i.clrLocalX)){const S=Be(l,Qe(e.quat,x(i.clrLocalX,0,-d*.04)));this.pushCross(S,d*.03,.95,.42,.98);const C=Math.hypot(i.forceWorld.x,i.forceWorld.y);if(C>50){const z=y*1.4/Math.max(C,n.totalMassKg*.5),A=Be(S,x(i.forceWorld.x*z,i.forceWorld.y*z,0));this.pushLine(S,A,.95,.42,.98)}}if(c&&c.trueWindSpeed10>.2){const S=Math.max(8,d*.62),C=x(l.x,l.y,S),z=yn(10,c),A=yt(z),_=Math.max(3.5,d*.28),W=Be(C,qe(A,_));this.pushLine(C,W,.35,.78,1);const U=x(-A.y,A.x,0),Y=qe(A,-_*.22);this.pushLine(W,Be(Be(W,Y),qe(U,_*.12)),.35,.78,1),this.pushLine(W,Be(Be(W,Y),qe(U,-_*.12)),.35,.78,1);const q=be(z,e.velCG),V=Math.hypot(q.x,q.y,q.z);if(V>.2){const ee=qe(q,1/V),T=_*Math.min(1.5,V/Math.max(1,c.trueWindSpeed10)),J=Be(C,qe(ee,T));this.pushLine(C,J,1,.84,.22)}}if(s&&s.panelCount>0){const S=Math.hypot(s.sailForceWorld.x,s.sailForceWorld.y);if(S>20){const C=Be(l,Qe(e.quat,x(0,0,Math.max(4.5,d*.3)))),z=y*1.6/Math.max(S,n.totalMassKg*.25),A=Be(C,x(s.sailForceWorld.x*z,s.sailForceWorld.y*z,s.sailForceWorld.z*z));this.pushLine(C,A,.18,.94,.52)}}}if((r.showRiggingLines??!0)&&((h=this.currentSailMesh)!=null&&h.standingStays))for(const u of this.currentSailMesh.standingStays){const g=Be(l,Qe(e.quat,u.p0)),m=Be(l,Qe(e.quat,u.p1));this.pushLine(g,m,.64,.72,.8)}if((r.showRiggingLines??!0)&&((b=this.currentSailMesh)!=null&&b.clothTopology)){const u=this.currentSailMesh.clothTopology,g=this.currentSailMesh.positions;for(const m of u.cables){if(m.bilateral)continue;const f=m.vertIdx*3,w=x(g[f],g[f+1],g[f+2]),S=Math.hypot(w.x-m.anchor.x,w.y-m.anchor.y,w.z-m.anchor.z)>=m.restLen*.96;let C=w;if(m.visualBoomFrac!==void 0&&m.sailIndex<u.sails.length&&u.sails[m.sailIndex].vLuffFoot>=0){const _=u.sails[m.sailIndex].vLuffFoot*3,W=x(g[_],g[_+1],g[_+2]);C=Xe(W,w,m.visualBoomFrac)}const z=Be(l,Qe(e.quat,m.anchor)),A=Be(l,Qe(e.quat,C));S?m.visualBoomFrac!==void 0?this.pushLine(z,A,.96,.72,.24):this.pushLine(z,A,.88,.78,.54):this.pushLine(z,A,.42,.46,.52)}}if(r.showWakeRibbons&&s&&s.wakeRibbons.length>0)for(const u of s.wakeRibbons){const g=u.points;if(g.length<2)continue;const m=Math.abs(u.gamma),f=Math.min(1,m/18),w=u.gamma>=0?.25+.72*f:.14+.22*f,p=.76+.16*f,S=u.gamma>=0?.88-.52*f:.95;for(let C=0;C<g.length-1;C++){const z=1-C/g.length*.55;this.pushLine(g[C],g[C+1],w*z,p*z,S*z)}}if(r.showWakeRibbons&&i&&i.kuttaEdges.length>0){const u=Math.max(4,d*.65);for(const g of i.kuttaEdges){const m=Math.abs(g.gamma),f=Math.min(1,m/1.5),w=g.gamma>=0?.15+.85*f:.08+.12*f,p=g.gamma>=0?.65+.1*f:.65+.3*f,S=g.gamma>=0?.7-.55*f:.85+.15*f,C=Be(g.pA,qe(g.wakeDir,u)),z=Be(g.pB,qe(g.wakeDir,u));this.pushLine(g.pA,g.pB,w,p,S),this.pushLine(g.pA,C,w,p,S),this.pushLine(g.pB,z,w,p,S);const A=Be(g.pA,qe(g.wakeDir,u*.45)),_=Be(g.pB,qe(g.wakeDir,u*.45));this.pushLine(A,_,w*.75,p*.75,S*.75)}}if(r.showMassBoxes)for(const u of t){if(!u.enabled||u.massKg<=0||u.category==="hull"||u.category==="rig")continue;let g=.95,m=.78,f=.2;u.category==="cannons"?(g=.98,m=.26,f=.24):u.category==="ballast"&&(g=.45,m=.75,f=1),this.pushOrientedBox(l,e.quat,u.position,u.size,g,m,f)}if(r.showSharpEdges&&this.currentHullMesh){const{positions:u,sharpEdges:g}=this.currentHullMesh;for(let m=0;m<g.length;m+=2){const f=g[m],w=g[m+1],p=Be(l,Qe(e.quat,x(u[f*3],u[f*3+1],u[f*3+2]))),S=Be(l,Qe(e.quat,x(u[w*3],u[w*3+1],u[w*3+2])));this.pushLine(p,S,1,.85,.12)}}if(r.customLines)for(const u of r.customLines)this.pushLine(u.a,u.b,u.r,u.g,u.bl);if(this.lineVertCount>0&&this.device.queue.writeBuffer(this.lineVertexBuffer,0,this.lineData.subarray(0,this.lineVertCount*6)),this.xrayLineVertCount=0,r.xrayLines&&r.xrayLines.length>0){for(const u of r.xrayLines){if(this.xrayLineVertCount+2>Fa)break;const g=this.xrayLineVertCount*6;this.xrayLineData[g+0]=u.a.x,this.xrayLineData[g+1]=u.a.y,this.xrayLineData[g+2]=u.a.z,this.xrayLineData[g+3]=u.r,this.xrayLineData[g+4]=u.g,this.xrayLineData[g+5]=u.bl,this.xrayLineData[g+6]=u.b.x,this.xrayLineData[g+7]=u.b.y,this.xrayLineData[g+8]=u.b.z,this.xrayLineData[g+9]=u.r,this.xrayLineData[g+10]=u.g,this.xrayLineData[g+11]=u.bl,this.xrayLineVertCount+=2}this.xrayLineVertCount>0&&this.device.queue.writeBuffer(this.xrayLineVertexBuffer,0,this.xrayLineData.subarray(0,this.xrayLineVertCount*6))}}render(e,n,t,a,i,s,c,r,d,l,y,h,b){if(this.resizeIfNeeded(),!this.hullVertexBuffer||!this.sceneBindGroup)return;const u=rn(n,t);(h.cameraFollowHull??!0)&&(e.followTarget=x(u.x,u.y,0));const g=this.width/this.height,{viewProj:m,eye:f}=e.getViewProj(g),w=Ya(n.quat,u),p=this.sceneData;p.set(m,0),p.set(w,16),p[32]=f.x,p[33]=f.y,p[34]=f.z,p[35]=y,p[36]=.55,p[37]=.35,p[38]=.76,p[39]=h.vizMode,p[40]=h.waterAlpha,p[41]=h.maxPressureScalePa,p[42]=Math.round(u.x/5)*5,p[43]=Math.round(u.y/5)*5,p[44]=l.domainSize,p[45]=l.domainSize/l.gridSize,p[46]=h.wakeHeatmap?1:0,p[47]=h.wakeEnabled?1:0,p[48]=n.posCG.x,p[49]=n.posCG.y,p[50]=Math.max(.18,b*.016),p[51]=0,ra(d,this.waveScratch),p.set(this.waveScratch,52),this.device.queue.writeBuffer(this.sceneUniformBuffer,0,p),this.buildDebugLines(n,t,a,i,s,c,r,h,b);const S=this.device.createCommandEncoder({label:"Frame Render"}),C=h.clearColor??{r:.06,g:.11,b:.18,a:1},z=S.beginRenderPass({colorAttachments:[{view:this.msaaTexture.createView(),resolveTarget:this.context.getCurrentTexture().createView(),clearValue:C,loadOp:"clear",storeOp:"discard"}],depthStencilAttachment:{view:this.depthTexture.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}});z.setBindGroup(0,this.sceneBindGroup),z.setPipeline(this.hullPipeline),z.setVertexBuffer(0,this.hullVertexBuffer),z.draw(this.hullVertexCount),this.rigVertexBuffer&&this.rigIndexBuffer&&this.rigIndexCount>0&&(z.setPipeline(this.rigPipeline),z.setVertexBuffer(0,this.rigVertexBuffer),z.setIndexBuffer(this.rigIndexBuffer,"uint32"),z.drawIndexed(this.rigIndexCount)),this.payloadVertexBuffer&&this.payloadIndexBuffer&&this.payloadIndexCount>0&&(z.setPipeline(this.payloadPipeline),z.setVertexBuffer(0,this.payloadVertexBuffer),z.setIndexBuffer(this.payloadIndexBuffer,"uint32"),z.drawIndexed(this.payloadIndexCount)),this.sailVertexBuffer&&this.sailVertexCount>0&&(z.setPipeline(this.sailPipeline),z.setVertexBuffer(0,this.sailVertexBuffer),z.draw(this.sailVertexCount)),h.hideWater||(z.setPipeline(this.waterPipeline),z.setVertexBuffer(0,this.waterVertexBuffer),z.setIndexBuffer(this.waterIndexBuffer,"uint32"),z.drawIndexed(this.waterIndexCount)),this.lineVertCount>0&&(z.setPipeline(this.linePipeline),z.setVertexBuffer(0,this.lineVertexBuffer),z.draw(this.lineVertCount)),this.xrayLineVertCount>0&&(z.setPipeline(this.xrayLinePipeline),z.setVertexBuffer(0,this.xrayLineVertexBuffer),z.draw(this.xrayLineVertCount)),z.end(),this.device.queue.submit([S.finish()])}}function cs(o,e,n,t=x(0,0,0)){const a=o*.5,i=e*.5,s=n*.5,c=t.x,r=t.y,d=t.z,l=new Float32Array([c-a,r-i,d-s,c+a,r-i,d-s,c+a,r+i,d-s,c-a,r+i,d-s,c-a,r-i,d+s,c+a,r-i,d+s,c+a,r+i,d+s,c-a,r+i,d+s]),y=new Uint32Array([0,3,2,0,2,1,4,5,6,4,6,7,1,2,6,1,6,5,0,4,7,0,7,3,3,7,6,3,6,2,0,1,5,0,5,4]);return ea(l,y)}function Tn(o){const e=o.length,n=o[0].length,t=[],a=[];for(let g=0;g<e;g++)for(let m=0;m<n;m++){const f=o[g][m];t.push(f.x,f.y,f.z)}const i=Math.floor(n/2);for(let g=0;g<e-1;g++){const m=g*n,f=(g+1)*n;for(let w=0;w<n;w++){const p=(w+1)%n,S=m+w,C=f+w,z=f+p,A=m+p;w<i?(a.push(S,C,z),a.push(S,z,A)):(a.push(S,C,A),a.push(C,z,A))}}const s=t.length/3;let c=0,r=0,d=0;for(const g of o[0])c+=g.x,r+=g.y,d+=g.z;t.push(c/n,r/n,d/n);for(let g=0;g<n;g++){const m=(g+1)%n;a.push(s,g,m)}const l=(e-1)*n,y=t.length/3;let h=0,b=0,u=0;for(const g of o[e-1])h+=g.x,b+=g.y,u+=g.z;t.push(h/n,b/n,u/n);for(let g=0;g<n;g++){const m=(g+1)%n;a.push(y,l+m,l+g)}return ea(new Float32Array(t),new Uint32Array(a))}function Yn(o){const e=o.length*.5,n=o.beam*.5,t=[];for(let a=0;a<=o.stations;a++){const i=a/o.stations,s=-e+i*o.length;let c;if(i>=.55){const _=(i-.55)/.45;c=Math.pow(Math.max(0,1-Math.pow(_,o.bowExponent)),.72)}else{const _=(.55-i)/.55;c=o.transomFraction+(1-o.transomFraction)*Math.pow(Math.max(0,1-_*_),.75)}const r=Math.min(o.keelHalfWidth*.65,.06),d=Math.max(r*1.4,n*c),l=Math.max(0,(i-.5)*2),y=Math.max(0,(.5-i)*2),h=o.freeboard+o.bowSheer*l*l+o.sternSheer*y*y,b=.04*d,u=.35*o.draft*Math.pow(y,2.2),g=.55*o.draft*Math.pow(l,2.6),m=-o.draft+u+g;let f=o.keelDepth;if(i>.86){const _=(i-.86)/.14;f*=Math.max(.05,1-_*_)}else i<.06&&(f*=1);const w=m-f,p=Math.min(o.keelHalfWidth,d*.7),S=.35+.65*Math.pow(Math.abs(i-.52)*2,1.4),C=o.wineglass*S,z=[];o.keelDepth>.02&&(z.push({y:p,z:w}),z.push({y:p,z:m}));for(let _=1;_<=o.profileSteps;_++){const W=_/o.profileSteps,U=m+W*(h-m);let Y;if(W<.65){const V=W/.65,ee=Math.sin(V*Math.PI*.5),T=V*V*(3-2*V);Y=ee*(1-C)+T*C}else{const V=(W-.65)/.35;Y=1-o.tumblehome*(1-.65*l*l)*V*V}const q=p+(d-p)*Y;z.push({y:Math.max(r,q),z:U})}const A=[];A.push(x(s,0,o.keelDepth>.02?w:m));for(let _=0;_<z.length;_++)A.push(x(s,-z[_].y,z[_].z));A.push(x(s,0,h+b));for(let _=z.length-1;_>=0;_--)A.push(x(s,z[_].y,z[_].z));t.push(A)}return Tn(t)}function Zn(o){const t=[];for(let a=0;a<=6;a++){const i=a/6,s=o.zBottom+i*(o.zTop-o.zBottom),c=o.xLeadingEdge,r=[];for(let d=0;d<10;d++){const l=d/10,y=c-l*o.chord,h=5*(.2969*Math.sqrt(Math.max(.002,l))-.126*l-.3516*l*l+.2843*l*l*l-.1015*l*l*l*l),b=-Math.max(.006,o.halfThickness*(h/.6));r.push(x(y,d===0?0:b,s))}r.push(x(c-o.chord,0,s));for(let d=9;d>=1;d--){const l=d/10,y=c-l*o.chord,h=5*(.2969*Math.sqrt(Math.max(.002,l))-.126*l-.3516*l*l+.2843*l*l*l-.1015*l*l*l*l),b=Math.max(.006,o.halfThickness*(h/.6));r.push(x(y,b,s))}t.push(r)}return Tn(t)}function Br(o){const t=[],a=[];for(let y=0;y<=8;y++){const h=y/8,b=o.zBottom+h*(o.zTop-o.zBottom),u=o.tipChord+h*(o.rootChord-o.tipChord),g=o.xCenter+u*.42,m=u*o.thicknessRatio*.5,f=[];for(let w=0;w<12;w++){const p=w/12,S=g-p*u,C=5*(.2969*Math.sqrt(Math.max(.002,p))-.126*p-.3516*p*p+.2843*p*p*p-.1015*p*p*p*p),z=-Math.max(.006,m*(C/.6));f.push(x(S,w===0?0:z,b))}f.push(x(g-u,0,b));for(let w=11;w>=1;w--){const p=w/12,S=g-p*u,C=5*(.2969*Math.sqrt(Math.max(.002,p))-.126*p-.3516*p*p+.2843*p*p*p-.1015*p*p*p*p),z=Math.max(.006,m*(C/.6));f.push(x(S,z,b))}a.push(f)}const i=Tn(a);if(o.bulbRadius<=.02||o.bulbLength<=.05)return i;const s=12,c=12,r=o.xCenter-o.bulbLength*.55,d=o.zBottom-o.bulbRadius*.85;for(let y=0;y<=s;y++){const h=y/s,b=r+h*o.bulbLength,u=Math.max(.02,Math.sin(Math.pow(h,.78)*Math.PI)),g=o.bulbRadius*u,m=o.bulbRadius*.78*u,f=[];for(let w=0;w<c;w++){const p=w/c*Math.PI*2,S=-Math.sin(p)*g,C=d-Math.cos(p)*m;f.push(x(b,S,C))}t.push(f)}const l=Tn(t);return $a([i,l])}function Fr(o=16,e=1.6,n=1,t=.7,a=32,i=10){const s=o*.5,c=e*.5,r=[];for(let d=0;d<=a;d++){const l=d/a,y=-s+l*o,h=2*y/o,b=Math.max(.015,1-h*h),u=[];for(let m=1;m<=i;m++){const f=m/i,w=-n+f*(n+t),S=Math.min(0,w)/n,C=Math.max(.015,1-S*S),z=Math.max(.015,c*b*C);u.push({y:z,z:w})}const g=[];g.push(x(y,0,-n));for(let m=0;m<u.length;m++)g.push(x(y,-u[m].y,u[m].z));g.push(x(y,0,t+.03));for(let m=u.length-1;m>=0;m--)g.push(x(y,u[m].y,u[m].z));r.push(g)}return Tn(r)}function ls(){const o=Yn({length:36,beam:9.6,draft:3.1,freeboard:3.4,bowSheer:1.35,sternSheer:1.95,tumblehome:.22,transomFraction:.52,bowExponent:2.35,keelDepth:.65,keelHalfWidth:.22,wineglass:.68,stations:28,profileSteps:10}),e=Zn({xLeadingEdge:-18.08,chord:1.35,zTop:1.2,zBottom:-3.45,halfThickness:.16}),n=Wn([o,e]),t=n.mesh,a={...n.ranges[1],hingeX:-18.08,hingeZ:-1.1},i=[{id:"hull",name:"Oak Hull & Decks",category:"hull",massKg:31e4,position:x(-.3,0,1.05),size:x(32,8.2,5.4),enabled:!0},{id:"ballast",name:"Iron Pig Ballast (Bilge)",category:"ballast",massKg:115e3,position:x(.4,0,-2.55),size:x(18,3,.9),enabled:!0},{id:"rig",name:"3 Masts, Yards & Standing Rig",category:"rig",massKg:32e3,position:x(.5,0,10.5),size:x(24,1.5,22),enabled:!0},{id:"cannons_port",name:"Port Broadside (14 × 12-pdr)",category:"cannons",massKg:24e3,position:x(0,3.6,1.55),size:x(22,1.4,1),enabled:!0},{id:"cannons_stbd",name:"Starboard Broadside (14 × 12-pdr)",category:"cannons",massKg:24e3,position:x(0,-3.6,1.55),size:x(22,1.4,1),enabled:!0},{id:"cargo_fwd",name:"Forward Cargo & Stores",category:"cargo",massKg:28e3,position:x(6.5,0,-1.1),size:x(8,4.5,2),enabled:!0},{id:"cargo_aft",name:"Aft Cargo & Powder Magazine",category:"cargo",massKg:28e3,position:x(-6.5,0,-1.1),size:x(8,4.5,2),enabled:!0}],s=Yn({length:11.5,beam:3.65,draft:.92,freeboard:1.05,bowSheer:.35,sternSheer:.25,tumblehome:.04,transomFraction:.38,bowExponent:2.1,keelDepth:1.05,keelHalfWidth:.18,wineglass:.45,stations:24,profileSteps:10}),c=Zn({xLeadingEdge:-5.8,chord:.65,zTop:.35,zBottom:-1.8,halfThickness:.06}),r=Wn([s,c]),d=r.mesh,l={...r.ranges[1],hingeX:-5.8,hingeZ:-.7},y=[{id:"hull",name:"Timber Hull & Cabin",category:"hull",massKg:3800,position:x(-.15,0,-.15),size:x(10,3,1.5),enabled:!0},{id:"ballast",name:"Full-Keel Lead Ballast",category:"ballast",massKg:4800,position:x(.05,0,-1.62),size:x(5.6,.36,.6),enabled:!0},{id:"rig",name:"Spruce Mast & Gaff Rig",category:"rig",massKg:320,position:x(.6,0,4.4),size:x(1.5,.4,10.5),enabled:!0},{id:"cargo_fwd",name:"Cruising Stores & Anchor Chain",category:"cargo",massKg:500,position:x(2.2,0,-.35),size:x(2.2,1.4,.8),enabled:!0},{id:"cargo_aft",name:"Crew & Water Tanks",category:"cargo",massKg:500,position:x(-1.8,0,-.2),size:x(2,1.8,.7),enabled:!0}],h=Yn({length:12.2,beam:3.85,draft:.62,freeboard:1.18,bowSheer:.25,sternSheer:.12,tumblehome:0,transomFraction:.76,bowExponent:1.85,keelDepth:0,keelHalfWidth:.04,wineglass:.12,stations:24,profileSteps:9}),b=Br({xCenter:.25,rootChord:1.65,tipChord:1.15,zTop:-.65,zBottom:-2.25,thicknessRatio:.13,bulbLength:2.1,bulbRadius:.24}),u=Zn({xLeadingEdge:-4.75,chord:.55,zTop:-.54,zBottom:-1.85,halfThickness:.055}),g=Wn([h,b,u]),m=g.mesh,f={...g.ranges[2],hingeX:-4.85,hingeZ:-1},w=[{id:"hull",name:"Composite Canoe Hull & Deck",category:"hull",massKg:3500,position:x(-.35,0,.35),size:x(11.4,3.4,1.5),enabled:!0},{id:"ballast",name:"Deep Lead Keel Bulb",category:"ballast",massKg:2950,position:x(.25,0,-2.35),size:x(2.1,.48,.4),enabled:!0},{id:"rig",name:"Carbon Mast & Boom",category:"rig",massKg:280,position:x(.55,0,7.2),size:x(1.2,.3,16.5),enabled:!0},{id:"cargo_crew",name:"Crew on Rail (Movable)",category:"cargo",massKg:480,position:x(-1.4,0,1.15),size:x(2.5,.6,.9),enabled:!0}],p=Fr(16,1.6,1,.75,32,10),S=[{id:"hull",name:"Wigley Parabolic Hull (L/B=10)",category:"hull",massKg:5800,position:x(0,0,-.25),size:x(14,1.4,1.2),enabled:!0},{id:"ballast",name:"Keel Trim Ballast",category:"ballast",massKg:5860,position:x(0,0,-.86),size:x(10,.45,.25),enabled:!0}];return[{id:"frigate",name:"Age-of-Sail Frigate (36m)",subtitle:"Wineglass hull · Tumblehome · Timber bar keel · 28-gun broadside",mesh:t,basePositions:new Float32Array(t.positions),rudder:a,defaultMassItems:i,rigStyle:"frigate",dimensions:{length:36,beam:9.6,draftTotal:3.75,freeboard:3.4}},{id:"cutter",name:"Traditional Full-Keel Cutter (11.5m)",subtitle:"Deep S-frame wineglass · Integrated full keel · Gaff rig",mesh:d,basePositions:new Float32Array(d.positions),rudder:l,defaultMassItems:y,rigStyle:"cutter",dimensions:{length:11.5,beam:3.65,draftTotal:1.97,freeboard:1.05}},{id:"sloop",name:"Modern Fin-Keel Sloop (12.2m)",subtitle:"Wide canoe body · NACA fin keel + lead bulb · Spade rudder",mesh:m,basePositions:new Float32Array(m.positions),rudder:f,defaultMassItems:w,rigStyle:"sloop",dimensions:{length:12.2,beam:3.85,draftTotal:2.5,freeboard:1.18}},{id:"wigley",name:"Wigley Benchmark Hull (16m)",subtitle:"Canonical parabolic towing-tank hull (L/B=10, B/T=1.6) · Michell validation",mesh:p,basePositions:new Float32Array(p.positions),defaultMassItems:S,rigStyle:"none",dimensions:{length:16,beam:1.6,draftTotal:1,freeboard:.75}}]}export{Wr as $,Xr as A,as as B,ss as C,ma as D,Or as E,ns as F,Xt as G,Zr as H,Gr as I,Za as J,Jr as K,jr as L,or as M,La as N,os as O,ts as P,dr as Q,na as R,ka as S,aa as T,sa as U,rn as V,is as W,yn as X,Yr as Y,Mn as Z,qr as _,mn as a,Nr as a0,ls as a1,Ur as a2,Er as a3,Rr as a4,Lr as b,tr as c,Jt as d,Ir as e,Vr as f,Qa as g,Dn as h,cs as i,Br as j,Zn as k,la as l,Wn as m,dn as n,Tn as o,es as p,Qe as q,er as r,Dr as s,rs as t,ua as u,Tr as v,$r as w,Qr as x,Hr as y,Kr as z};
