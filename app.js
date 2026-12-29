{
const $=i=>document.getElementById(i), H=3600e3, D=Math.PI/180, root=document.documentElement, body=document.body;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches, small=()=>innerWidth<=760;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const I={play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2l17 10L5 22z"/></svg>',pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2h6v20H4zM14 2h6v20h-6z"/></svg>'};
let say; const toast=t=>{const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(say);say=setTimeout(()=>e.classList.remove('on'),4200)};

/* ---------- Daten ---------- */
let solo=!self.claude?.use,db=null,assets=null,uid=null,owner=true,live=false,guest=false,mine=[],shared=[],local=[],wantDemo=null;
try{const v=localStorage.getItem('spur-demo');wantDemo=v===null?null:v==='1'}catch{}
const utc=m=>Date.parse(m.t+':00Z')-m.o*H;
const real=()=>[...(guest?[]:mine),...shared,...local.filter(m=>!guest||m.shared)];
const demoOn=()=>wantDemo??(mine.length+shared.length+local.length===0&&(owner||!live));
const all=()=>[...real(),...(demoOn()?SAMPLE.filter(m=>!guest||m.shared):[])].filter(m=>isFinite(m.lat)&&isFinite(m.lon)&&isFinite(utc(m)));
const trips=()=>{const by=new Map;for(const m of all()){by.has(m.trip)||by.set(m.trip,[]);by.get(m.trip).push(m)}
 return [...by].map(([name,ms])=>({name,ms:ms.sort((a,b)=>utc(a)-utc(b))})).sort((a,b)=>utc(b.ms[0])-utc(a.ms[0]))};
const urls=new Map;const src=p=>urls.get(p)||/^(data:|blob:|demo\/)/.test(p)&&p||'/_blob/'+encodeURIComponent(p);
const canWrite=()=>!guest&&(owner||!live);
const col=(m,k)=>m.shared?db.collection(k):db.collection('data/users/'+uid+'/lists/'+k);
const audio=new Map;

/* ---------- Licht ---------- */
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const PAL=[[-14,'#161d42','#243a80','#5f78b8','#4a61a0'],[-5,'#5d3b6e','#2c4a86','#a58bb0','#8b719c'],[1,'#fb8f72','#35619b','#ffd2a4','#e9a981'],[12,'#ffc56e','#2b78b8','#fff0cf','#e6c596'],[32,'#74c8f2','#1c7bd2','#fff6df','#e3d3ae']].map(([a,...c])=>[a,...c.map(hex)]);
const pal=a=>{let i=0;while(i<PAL.length-2&&a>PAL[i+1][0])i++;const A=PAL[i],B=PAL[i+1],f=Math.max(0,Math.min(1,(a-A[0])/(B[0]-A[0])));return [1,2,3,4].map(k=>A[k].map((v,j)=>v+(B[k][j]-v)*f))};
const css=c=>`rgb(${c.map(Math.round)})`;
const sun=ms=>{const d=ms/864e5-10957.5,g=(357.529+.98560028*d)*D,q=280.459+.98564736*d,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*D,e=23.439*D,ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L))/D,dec=Math.asin(Math.sin(e)*Math.sin(L))/D,gm=(18.697374558+24.06570982441908*d)*15;let lon=(ra-gm)%360;if(lon>180)lon-=360;if(lon<-180)lon+=360;return[lon,dec]};
const alt=(ll,s)=>90-d3.geoDistance(ll,s)/D;

/* ---------- Globus ---------- */
const cv=$('globe'),cx=cv.getContext('2d'),proj=d3.geoOrthographic().precision(.4),path=d3.geoPath(proj,cx);
let land,maps=[],flip=0,lights=[],W,Hh,dpr,CX,CY,R0,dirty=true,cam={lon:12,lat:34,k:1},fly=null,clock=Date.now(),view='over',cur=null,P=0,idx=-1,target=null,playing=false,spin=!still,pickPt=null,label='';
const satCv=document.createElement('canvas');let E=null;try{E=Earth(satCv)}catch{}
let sat=false;
const setView=v=>{if(v&&!E){toast('Dein Browser kann die Satellitenansicht nicht darstellen.');v=false}sat=v;try{localStorage.setItem('spur-sat',v?'1':'0')}catch{}$('src').hidden=!v;$('v-sat').setAttribute('aria-pressed',v);$('v-map').setAttribute('aria-pressed',!v);if(v&&!E.ready&&!E.busy){E.busy=true;toast('Lade Satellitenbilder …');E.load().catch(()=>{E.busy=false;setView(false);toast('Die Satellitenbilder ließen sich nicht laden.')})}dirty=true};
if(E)E.onload=()=>{dirty=true;if(sat&&E.busy){E.busy=false;$('toast').classList.remove('on')}};
$('v-map').onclick=()=>setView(false);$('v-sat').onclick=()=>setView(true);
const frame=()=>{dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;Hh=innerHeight;cv.width=W*dpr;cv.height=Hh*dpr;
 const pw=small()?0:$('panel').offsetWidth;
 if(small()){CX=W/2;const top=56,h=Hh*(body.classList.contains('edit')?.24:view==='over'?.44:.38)-top;CY=top+h/2;R0=Math.min(W*.44,h*.52)}
 else{CX=pw+(W-pw)/2;CY=view==='trip'?(Hh-58)/2:Hh*.5+8;R0=Math.min((W-pw)*.47,Hh*.42)}dirty=true};
const wrap=x=>((x+540)%360)-180;
const go=(to,ms=1500)=>{if(still){Object.assign(cam,to);dirty=true;return}fly={a:{...cam},b:to,t:performance.now(),ms}};
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const fitK=ms=>{const v=(small()?Math.min(W,Hh*.38):Math.min(W-$('panel').offsetWidth,Hh))/R0;let e=.02;for(const a of ms)for(const b of ms)e=Math.max(e,d3.geoDistance([a.lon,a.lat],[b.lon,b.lat]));return Math.min(16,Math.max(1.5,v*1.05/e))};
const at=p=>{const ms=cur.ms,i=Math.max(0,Math.min(ms.length-1,Math.floor(p))),a=ms[i],b=ms[Math.min(ms.length-1,i+1)],f=ease(Math.max(0,Math.min(1,(p-i-.12)/.76)));
 const A=[a.lon,a.lat],B=[b.lon,b.lat],d=d3.geoDistance(A,B),ll=d>1e-5?d3.geoInterpolate(A,B)(f):A;
 const ua=utc(a),ub=utc(b),day=864e5,turn=(((ub-ua)%day)+day)%day,t=ua+Math.floor((ub-ua)/day)*day*Math.round(f)+turn*f;
 const v=(small()?W:Math.min(W-CX,Hh/2)*2)/R0,mid=Math.min(cur.k,v*.62/Math.max(d,1e-4));
 return{ll,t,k:cur.k*Math.pow(mid/cur.k,Math.sin(Math.PI*f)),i,f}};
const thread=(co,w,dash)=>{cx.beginPath();path({type:'LineString',coordinates:co});cx.lineCap=cx.lineJoin='round';cx.setLineDash(dash||[]);if(!dash){cx.lineWidth=w+4;cx.strokeStyle='#fffdf6';cx.stroke()}cx.lineWidth=w;cx.strokeStyle=dash?'#fffdf6':'#f03a24';cx.stroke();cx.setLineDash([])};
const seen=ll=>d3.geoDistance(ll,[cam.lon,cam.lat])<1.5;
let lastInk='';
const draw=()=>{
 const s=sun(clock),tr=view==='trip',foc=tr?target.ll:[cam.lon,cam.lat],a=tr?alt(foc,s):40,[sky,sea,ld,bd]=pal(a),k=cam.k*R0;
 const lum=.3*sky[0]+.59*sky[1]+.11*sky[2],night=lum<118,ink=night?'#fdf6e6':'#0d2340',S=css(sky),onSat=sat&&E.ready;
 if(S+ink!==lastInk){lastInk=S+ink;root.style.setProperty('--sky',S);root.style.setProperty('--ink',ink);body.classList.toggle('dark',night)}
 cx.setTransform(dpr,0,0,dpr,0,0);
 proj.translate([CX,CY]).scale(k).rotate([-cam.lon,-cam.lat]).clipAngle(90).clipExtent([[-20,-20],[W+20,Hh+20]]);
 if(onSat){E.draw({w:W,h:Hh,dpr,cx:CX,cy:CY,R:k,lon:cam.lon,lat:cam.lat,sun:s,sky,dim:tr?1.35:1,moving:!!fly||held&&moved>40});cx.drawImage(satCv,0,0,W,Hh)}
 else{
  cx.fillStyle=S;cx.fillRect(0,0,W,Hh);
  cx.fillStyle='rgba(255,255,255,.2)';for(const r of[1.13,1.06]){cx.beginPath();cx.arc(CX,CY,k*r,0,7);cx.fill()}
  cx.beginPath();cx.arc(CX,CY,k,0,7);cx.fillStyle=css(sea);cx.fill();
  const mp=cam.k<2.4?maps[0]||maps[1]:maps[1]||maps[0];if(mp){cx.beginPath();path(mp.land);cx.fillStyle=css(ld);cx.fill();cx.beginPath();path(mp.borders);cx.strokeStyle=css(bd);cx.lineWidth=Math.min(1.8,.7+cam.k*.08);cx.stroke()}
  // Nacht in drei klaren Stufen, wie gedruckt. Im Reisemodus trägt schon die Farbe das Licht.
  const anti=[wrap(s[0]+180),-s[1]];cx.globalCompositeOperation='multiply';cx.fillStyle=tr?'#dcdff5':'#969de0';
  for(const r of[90,83,75]){cx.beginPath();path(d3.geoCircle().center(anti).radius(r)());cx.fill()}cx.globalCompositeOperation='source-over';
  cx.fillStyle='#ffe28a';const z=Math.min(3.4,Math.max(.7,R0/310)+cam.k*.12);for(const c of lights){if(!seen(c)||alt(c,s)>-7)continue;const p=proj(c);if(!p||p[0]<0||p[0]>W||p[1]<0||p[1]>Hh)continue;cx.fillRect(p[0]-z/2,p[1]-z/2,z,z)}
 }
 const dot=(ll,r)=>{if(!seen(ll))return;const p=proj(ll);cx.beginPath();cx.arc(p[0],p[1],r+2.5,0,7);cx.fillStyle='#fffdf6';cx.fill();cx.beginPath();cx.arc(p[0],p[1],r,0,7);cx.fillStyle='#f03a24';cx.fill();return p};
 if(tr){
  const co=cur.ms.map(m=>[m.lon,m.lat]);if(co.length>1)thread(co,2.5,[1,8]);
  const done=[...co.slice(0,target.i+1),target.ll];if(done.length>1)thread(done,4);
  // Ortsnamen wie im Atlas: Schrift mit Saum, keine Kästchen.
  const boxes=[],light=onSat||night,left=small()?6:$('panel').offsetWidth+8;cx.textBaseline='middle';cx.lineJoin='round';
  cur.ms.map((m,i)=>[m,i]).sort((x,y)=>(y[1]===idx)-(x[1]===idx)).forEach(([m,i])=>{const on=i===idx,p=dot(co[i],on?7:3.5);if(!p)return;const h=on?(small()?30:42):19;cx.font=on?`900 ${h}px "Sofia Sans Extra Condensed",sans-serif`:'700 17px "Sofia Sans",sans-serif';const tx=on?m.place.toUpperCase():m.place,w=cx.measureText(tx).width,g=on?15:10;
   for(const [x,y] of [[p[0]+g,p[1]],[p[0]-g-w,p[1]],[p[0]-w/2,p[1]-h*.75-6],[p[0]-w/2,p[1]+h*.75+6]]){const b=[x-3,y-h*.55,x+w+3,y+h*.55];if(boxes.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1])||b[2]>W-6||b[0]<left)continue;boxes.push(b);cx.lineWidth=on?6:4;cx.strokeStyle=light?'rgba(10,18,40,.82)':'#fffdf6';cx.strokeText(tx,x,y+1);cx.fillStyle=light?'#fffdf6':on?'#f03a24':'#0d2340';cx.fillText(tx,x,y+1);break}});
  if(target.f>.001&&target.f<.999)dot(target.ll,7)
 }else{for(const t of list){const co=t.ms.map(m=>[m.lon,m.lat]);if(co.length>1)thread(co,3);for(const c of co)dot(c,2.5)}}
 if(pickPt)dot(pickPt,8);
 placePrints();
};
let list=[],prints=[];
const placePrints=()=>{const taken=[],pw=small()?0:$('panel').offsetWidth,w=small()?84:112,h=small()?92:124;for(const p of prints){const q=proj(p.ll),v=seen(p.ll)&&view==='over';p.el.style.visibility=v?'visible':'hidden';if(!v)continue;
 const o=[[18,-h-14],[-w-18,-h-14],[18,14],[-w-18,14],[-w/2,-h-60],[60,-h/2]].map(([x,y])=>[Math.max(pw+4,Math.min(W-w-8,q[0]+x)),Math.max(68,q[1]+y)]).find(b=>!taken.some(t=>Math.abs(t[0]-b[0])<w+6&&Math.abs(t[1]-b[1])<h+6));if(!o){p.el.style.visibility='hidden';continue}taken.push(o);p.el.style.transform=`translate(${o[0]}px,${o[1]}px) rotate(${p.r}deg)`}};
const tick=now=>{requestAnimationFrame(tick);
 if(fly){const t=Math.min(1,(now-fly.t)/fly.ms),e=ease(t),i=d3.geoInterpolate([fly.a.lon,fly.a.lat],[fly.b.lon,fly.b.lat])(e);cam.lon=i[0];cam.lat=i[1];cam.k=fly.a.k*Math.pow(fly.b.k/fly.a.k,e);if(t>=1)fly=null;dirty=true}
 else if(spin&&view==='over'&&!held&&land&&!document.hidden&&(flip^=1)){cam.lon=wrap(cam.lon+.036);dirty=true}
 if(glide){const e=Math.min(1,(now-glide.t)/glide.ms);setP(glide.a+(glide.b-glide.a)*e);if(e>=1){const g=glide;glide=null;if(playing)rest=setTimeout(next,reading(cur.ms[Math.round(g.b)]))}}
 if(dirty){dirty=false;draw()}};

/* ---------- Drehen, Zoomen, Tippen ---------- */
const ptr=new Map;let held=false,moved=0,pinch=0;
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);held=true;moved=0;fly=null;spin=false;pinch=0};
cv.onpointermove=e=>{const o=ptr.get(e.pointerId);if(!o)return;const dx=e.clientX-o[0],dy=e.clientY-o[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);moved+=Math.abs(dx)+Math.abs(dy);
 if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(d/pinch);pinch=d;return}
 const f=1/(cam.k*R0*D);cam.lon=wrap(cam.lon-dx*f/Math.max(.3,Math.cos(cam.lat*D)));cam.lat=Math.max(-85,Math.min(85,cam.lat+dy*f));dirty=true};
cv.onpointerup=cv.onpointercancel=e=>{ptr.delete(e.pointerId);held=ptr.size>0;pinch=0;if(moved<7&&e.type==='pointerup')tap(e.clientX,e.clientY)};
const zoom=f=>{cam.k=Math.max(.8,Math.min(40,cam.k*f));dirty=true};
cv.addEventListener('wheel',e=>{e.preventDefault();fly=null;spin=false;zoom(Math.exp(-e.deltaY*.0016))},{passive:false});
cv.onkeydown=e=>{const s=8/cam.k,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];if(e.key==='+'||e.key==='-')zoom(e.key==='+'?1.25:.8);if(m&&view!=='trip'){e.preventDefault();spin=false;cam.lon=wrap(cam.lon+m[0]);cam.lat=Math.max(-85,Math.min(85,cam.lat+m[1]));dirty=true}};
const tap=(x,y)=>{if(Math.hypot(x-CX,y-CY)>cam.k*R0)return;const ll=proj.invert([x,y]);
 if(view==='edit'){if(!body.classList.contains('pick'))return;setPlace({lat:+ll[1].toFixed(4),lon:+ll[0].toFixed(4)},true);return}
 let best=null,bd=26;const src=view==='trip'?[cur]:list;for(const t of src)t.ms.forEach((m,i)=>{if(!seen([m.lon,m.lat]))return;const q=proj([m.lon,m.lat]),d=Math.hypot(q[0]-x,q[1]-y);if(d<bd){bd=d;best=[t,i]}});
 if(best)view==='trip'?slide(best[1]):openTrip(best[0].name,best[1])};

/* ---------- Übersicht ---------- */
const mode=v=>{view=v;body.className=v+(v==='edit'?' pick':'');$('strip').hidden=v!=='trip';if(v!=='edit')pickPt=null;frame()};
const span=ms=>new Date(ms[0].t.slice(0,10)+'T12:00').toLocaleDateString('de-DE',{month:'long',year:'numeric'});
const over=()=>{stop();hush();const was=view;cur=null;idx=-1;mode('over');clock=Date.now();list=trips();
 const n=list.length,demo=demoOn();
 $('panel').innerHTML=`<h1>${n?'Wohin zurück?':guest?'Noch nichts geteilt':'Wo fing es an?'}</h1>
 <ul class="trips">${list.map((t,i)=>`<li><button data-i="${i}"><b>${esc(t.name)}</b><span>${esc(span(t.ms))}</span></button></li>`).join('')}</ul>
 ${canWrite()?`<div class="acts"><button class="go" id="new">Moment festhalten</button><button class="t" id="bulk">Fotos einlesen</button><button class="t" id="wa">Chat einlesen</button></div>`:''}
 ${guest?'<p class="note">So sehen andere dein Tagebuch. Private Momente fehlen hier komplett.</p>':canWrite()?`<p class="note">${demo?'Diese Reisen sind erfunden, die Fotos echt. ':''}<button class="t" id="demo">Beispiele ${demo?'ausblenden':'zeigen'}</button></p>`:''}`;
 $('panel').querySelectorAll('[data-i]').forEach(b=>{const t=list[b.dataset.i];b.onclick=()=>openTrip(t.name);b.onpointerenter=e=>{if(e.pointerType==='mouse'){spin=false;const c=d3.geoCentroid({type:'MultiPoint',coordinates:t.ms.map(m=>[m.lon,m.lat])});go({lon:c[0],lat:c[1],k:1.12},900)}}});
 if($('new'))$('new').onclick=()=>edit();if($('bulk'))$('bulk').onclick=()=>pickFiles(bulk);
 if($('wa'))$('wa').onclick=chatIntro;if($('demo'))$('demo').onclick=()=>{wantDemo=!demo;try{localStorage.setItem('spur-demo',wantDemo?'1':'0')}catch{}over()};
 prints=[];$('prints').textContent='';for(const t of list){const m=t.ms.find(m=>m.photos.length);if(!m)continue;const el=document.createElement('button'),im=new Image;im.src=src(m.photos.at(-1));im.alt='';el.append(im);el.ariaLabel=t.name;el.onclick=()=>openTrip(t.name);$('prints').append(el);prints.push({el,ll:[m.lon,m.lat],r:[-4,3,-2,5][prints.length%4]})}
 if(was!=='over'||cam.k>2){const c=list[0]?d3.geoCentroid({type:'MultiPoint',coordinates:list[0].ms.map(m=>[m.lon,m.lat])}):[12,34];go({lon:c[0],lat:Math.max(-40,Math.min(45,c[1])),k:1})}
 if(location.hash)history.replaceState(null,'',' ')};

/* ---------- Reise ---------- */
let glide=null,rest=0;
const reading=m=>2200+Math.min(6500,(m.text.length+(m.msg?.text.length||0)+(m.chat||[]).reduce((a,c)=>a+c.text.length,0))*28);
const openTrip=(name,i=0)=>{const t=trips().find(t=>t.name===name);if(!t)return over();stop();cur=t;idx=-1;i=Math.min(i,t.ms.length-1);mode('trip');cur.k=fitK(t.ms);
 const n=t.ms.length,st=[],C=q=>{const a=at(q);return pal(alt(a.ll,sun(a.t)))[0]};
 for(let q=0;q<=(n-1)*16;q++)st.push(css(C(q/16))+` ${n>1?(q/16/(n-1)*100).toFixed(2):50}%`);$('track').style.background=n>1?`linear-gradient(90deg,${st})`:css(C(0));
 $('ticks').innerHTML=t.ms.map((m,i)=>{const c=C(i);return`<span style="left:${n>1?i/(n-1)*100:0}%;color:${.3*c[0]+.59*c[1]+.11*c[2]<118?'#fdf6e6':'#0d2340'}">${esc(m.place)}<small>${new Date(m.t+':00').toLocaleDateString('de-DE',{day:'numeric',month:'short'})}</small></span>`}).join('');
 $('track').ariaValueMax=n;$('play').hidden=n<2;setP(i,true);go({lon:target.ll[0],lat:target.ll[1],k:target.k},1700)};
const setP=(p,keep)=>{P=Math.max(0,Math.min(cur.ms.length-1,p));target=at(P);clock=target.t;if(!keep&&!fly){cam.lon=target.ll[0];cam.lat=target.ll[1];cam.k=target.k}
 const n=cur.ms.length;$('knob').style.left=(n>1?P/(n-1)*100:0)+'%';$('knob').hidden=n<2;const i=Math.round(P);if(i!==idx){idx=i;show()}dirty=true};
const slide=i=>{i=Math.max(0,Math.min(cur.ms.length-1,i));clearTimeout(rest);fly=null;if(still)return setP(i),playing&&(rest=setTimeout(next,reading(cur.ms[i])));glide={a:P,b:i,t:performance.now(),ms:900+700*Math.min(3,Math.abs(i-P))}};
const next=()=>{if(!playing)return;if(idx>=cur.ms.length-1)return stop();slide(idx+1)};
const stop=()=>{playing=false;glide=null;clearTimeout(rest);$('play').innerHTML=I.play;$('play').ariaLabel='Reise abspielen'};
$('play').onclick=()=>{if(playing)return stop();playing=true;$('play').innerHTML=I.pause;$('play').ariaLabel='Pause';if(P>=cur.ms.length-1){setP(0);rest=setTimeout(next,1800)}else slide(Math.floor(P+.01)+1)};
const track=$('track');let scrub=false;const sc=e=>{const r=track.getBoundingClientRect();setP((e.clientX-r.left)/r.width*(cur.ms.length-1))};
track.onpointerdown=e=>{stop();fly=null;scrub=true;track.setPointerCapture(e.pointerId);const r=track.getBoundingClientRect(),q=(e.clientX-r.left)/r.width*(cur.ms.length-1);Math.abs(q-P)>.35?(scrub='jump',slide(Math.round(q))):sc(e)};
track.onpointermove=e=>{if(!scrub)return;if(scrub==='jump'){if(Math.abs(e.movementX)<2)return;glide=null;scrub=true}sc(e)};track.onpointerup=track.onpointercancel=()=>{if(scrub===true)slide(Math.round(P));scrub=false};
addEventListener('keydown',e=>{if(view!=='trip'||/INPUT|TEXTAREA/.test(e.target.tagName))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stop();slide(Math.round(P)+(e.key==='ArrowRight'?1:-1))}if(e.key==='Escape')$('zoom').hidden?over():$('zoom').hidden=true});
// Ortsname füllt immer die ganze Spaltenbreite, wie auf einem Plakat.
const fit=()=>{const h=$('panel').querySelector('.name');if(!h)return;const max=$('panel').clientWidth-(small()?28:52);h.classList.remove('long');h.style.fontSize='100px';const w=h.scrollWidth,f=Math.min(small()?200:250,Hh*.3,max/w*100);if(f<58){h.classList.add('long');h.style.fontSize='62px'}else h.style.fontSize=Math.floor(f)+'px'};
const wave=v=>{const p=v.peaks,n=p.length-1;let a='M0 50',b='';p.forEach((y,i)=>{const x=i/n*100,q=i?(i-.5)/n*100:0,o=i?p[i-1]:0;a+=`C${q} ${50-o*47} ${q} ${50-y*47} ${x} ${50-y*47}`});for(let i=n;i>=0;i--){const x=i/n*100,y=p[i];b+=i===n?`L${x} ${50+y*47}`:`C${(i+.5)/n*100} ${50+p[i+1]*47} ${(i+.5)/n*100} ${50+y*47} ${x} ${50+y*47}`}const d=`<path d="${a}${b}Z"/>`;return`<button type="button" class="wave" aria-label="Aufnahme abspielen, ${sec(v.dur)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${d}</svg><svg class="on" viewBox="0 0 100 100" preserveAspectRatio="none">${d}</svg></button>`};
const show=()=>{hush();const m=cur.ms[idx],w=new Date(m.t+':00'),el=$('panel'),hm=m.t.slice(11);track.ariaValueNow=idx+1;track.setAttribute('aria-valuetext',m.place);document.querySelectorAll('#ticks span').forEach((e,i)=>e.classList.toggle('on',i===idx));
 // Ein Logbuch: links die Uhrzeit, rechts was war. Ohne Foto wird der Text zum Bild.
 const row=(t,b)=>`<time>${esc(t)}</time><div>${b}</div>`,rows=[];if(m.text)rows.push([hm,row(hm,`<p class="say">${esc(m.text)}</p>`)]);if(m.msg)rows.push([hm,`<time>${hm}</time><div class="sent"><p class="say">${esc(m.msg.text)}</p><span class="to">an ${esc(m.msg.to)}</span></div>`]);
 for(const c of m.chat||[])rows.push([c.w,`<time>${esc(c.w)}</time><div class="sent"><p class="say">${esc(c.text)}</p><span class="to">an ${esc(c.to)}</span></div>`]);if(m.voice)rows.push([hm,row(sec(m.voice.dur),wave(m.voice)+'<span class="to" id="v-hint">Tippen zum Anhören</span>')]);
 if(m.chat?.length)rows.sort((a,b)=>{const k=t=>(+t.slice(0,2)*60+ +t.slice(3)-(+hm.slice(0,2)*60+ +hm.slice(3))+2160)%1440;return k(a[0])-k(b[0])});
 const cr=m.photos.map(p=>CREDIT[p]).filter(Boolean),n=m.photos.length;
 el.innerHTML=`<div class="top"><button class="t back">Alle Reisen</button></div><article class="in">${n?`<div class="shots ${n>1?'many':''}">${m.photos.map((p,i)=>`<button data-z="${i}" aria-label="Foto ${i+1} groß ansehen"><img src="${esc(src(p))}" alt="Foto aus ${esc(m.place)}"></button>`).join('')}</div>`:''}
 ${n>1||cr.length?`<p class="credit"><span>${cr.length?'Foto: '+[...new Map(cr.map(c=>[c[0],`<a href="${esc(c[1])}">${esc(c[0])}</a>`])).values()].join(', ')+' (<a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>)':''}</span>${n>1?`<span>${n} Fotos, wischen</span>`:''}</p>`:''}
 <h1 class="name">${esc(m.place)}</h1><p class="when">${w.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}<span>${esc(cur.name)}</span></p>
 <div class="log ${n?'':'lead'}">${rows.map(x=>x[1]).join('')}</div>
 ${guest||!canWrite()||m.demo?'':`<div class="tools">${solo?'':`<button class="t" data-a="see">${m.shared?'Geteilt, wieder verbergen':'Nur für dich, jetzt teilen'}</button>`}<button class="t" data-a="edit">Ändern</button><button class="t" data-a="name">Reise umbenennen</button><button class="t" data-a="del">Löschen</button></div>`}</article>`;fit();
 el.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{const z=$('zoom');z.firstElementChild.src=src(m.photos[b.dataset.z]);z.hidden=false;z.onclick=()=>{z.hidden=true;b.focus()}});
 el.scrollTop=0;el.querySelector('.back').onclick=over;if(m.voice)el.querySelector('.wave').onclick=e=>playVoice(m,e.currentTarget);
 el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{if(b.dataset.a==='edit')edit(m);if(b.dataset.a==='name')rename(b.parentNode);if(b.dataset.a==='see')save({...m,shared:!m.shared},m).then(n=>{if(n){toast(n.shared?'Dieser Moment ist jetzt für andere sichtbar.':'Dieser Moment gehört jetzt nur dir.');openTrip(n.trip,idx)}});
  if(b.dataset.a==='del'){if(b.dataset.sure){remove(m).then(()=>{toast('Gelöscht.');trips().some(t=>t.name===m.trip)?openTrip(m.trip,Math.max(0,idx-1)):over()})}else{b.dataset.sure=1;b.textContent='Wirklich löschen?'}}})};

const rename=box=>{const old=cur.name;box.innerHTML='<form style="min-height:0"><p class="line" style="margin:0">Die Reise heißt <input id="n-name" maxlength="80" aria-label="Name der Reise"></p><div class="acts"><button class="go">Umbenennen</button></div></form>';const i=$('n-name');i.value=old;i.select();
 box.firstChild.onsubmit=async e=>{e.preventDefault();const n=i.value.trim();if(!n||n===old)return openTrip(old,idx);if(all().some(m=>m.trip===n)){toast('Eine Reise mit diesem Namen gibt es schon.');return}const at=idx,ms=[...cur.ms];stop();box.textContent='Speichert …';over();for(const m of ms)if(!await save({...m,trip:n},m))break;openTrip(n,at)}};

/* ---------- Chat einlesen ---------- */
const own=()=>trips().filter(t=>!t.ms[0].demo);
const form=h=>{mode('edit');body.classList.remove('pick');cur=null;$('panel').innerHTML=`<form id="form">${h}</form>`;$('panel').scrollTop=0;$('form').onsubmit=e=>e.preventDefault()};
const chatIntro=()=>{const has=own().length;form(`<h1>Dein Tagebuch steht im Chat</h1><p class="lede">Spur sucht heraus, was du unterwegs geschrieben hast, und legt es an den richtigen Ort.</p>
 <ol class="how"><li>In WhatsApp einen Chat öffnen, auf den Namen tippen.</li><li>„Chat exportieren“ wählen. Mit Medien kommen auch deine Sprachnachrichten mit.</li><li>Die Datei hier öffnen (.zip oder .txt).</li></ol>
 <p class="lede">Der Chat bleibt in deinem Browser. Gespeichert wird nur, was du auswählst, und nie, was andere geschrieben haben.</p>
 ${has?'':'<p class="lede"><b>Lies zuerst Fotos ein.</b> Sie verraten, wann du wo warst.</p>'}
 <div class="acts" style="margin-top:14px">${has?'<button type="button" class="t" id="c-demo">Mit Beispiel ausprobieren</button>':''}</div>
 <div class="foot"><button type="button" class="go" id="${has?'c-file':'c-demo'}">${has?'Chat öffnen':'Mit Beispiel ausprobieren'}</button><button type="button" class="t" id="c-no">Zurück</button></div>`);
 $('c-no').onclick=over;if(has)$('c-file').onclick=()=>{$('chatfile').value='';$('chatfile').click()};$('c-demo').onclick=()=>{const u=(y,m,d,h,i)=>Date.UTC(y,m-1,d,h-2,i);review(CHAT.parse(CHAT.DEMO,u),'Ich',{to:'Jonas',demo:true,files:[]})}};
$('chatfile').onchange=e=>e.target.files[0]&&readChat(e.target.files[0]);
const readChat=async f=>{if(!own().length)return chatIntro();toast('Lese den Chat …');let txt,files=[];try{if(/\.zip$/i.test(f.name)||/zip/.test(f.type)){files=await CHAT.unzip(f);const t=files.find(x=>/\.txt$/i.test(x.name));if(!t)throw 0;txt=new TextDecoder().decode(await t.bytes())}else txt=await f.text()}catch{return toast('Diese Datei lässt sich nicht lesen. Nimm den Export direkt aus WhatsApp.')}
 const ms=CHAT.parse(txt);if(!ms.length)return toast('Darin habe ich keine WhatsApp-Nachrichten gefunden.');const n=new Map;ms.forEach(m=>n.set(m.who,(n.get(m.who)||0)+1));const who=[...n].sort((a,b)=>b[1]-a[1]).slice(0,40).map(x=>x[0]);
 const name=(/(?:mit|with|-) (.+?)(?: \(\d+\))?\.(?:txt|zip)$/i.exec(f.name)||[])[1];
 form(`<h1>Wer bist du?</h1><p class="lede">${ms.length.toLocaleString('de-DE')} Nachrichten gelesen. Vorgeschlagen werden nur deine eigenen.</p><div class="who">${who.map((w,i)=>`<button type="button" data-w="${i}">${esc(w)}</button>`).join('')}</div><div class="acts"><button type="button" class="t" id="c-no">Abbrechen</button></div>`);
 $('c-no').onclick=over;document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const me=who[b.dataset.w];review(ms,me,{to:who.length===2?who.find(w=>w!==me):name||'die Gruppe',files})})};
// Jede Nachricht geht zum zeitlich nächsten Moment, höchstens 18 Stunden entfernt.
const match=(ms,me,opt,shift)=>{const mo=(opt.demo?SAMPLE.filter(m=>m.trip===SAMPLE.at(-1).trip):real()).map(m=>({m,u:utc(m),c:[]})).sort((a,b)=>a.u-b.u);
 for(const x of ms){if(x.who!==me||(!x.text&&!/\.(opus|m4a|ogg)$/i.test(x.file||'')))continue;const u=x.u+shift*H;let b=null,d=18*H;for(const q of mo){const e=Math.abs(q.u-u);if(e<d){d=e;b=q}}if(!b)continue;
  const s=x.text?CHAT.score(x.text,b.m.place)-d/H*.06:2,seen=(b.m.chat||[]).some(c=>c.text===x.text)||b.m.msg?.text===x.text;if(seen||s<-2)continue;b.c.push({...x,u,s,w:new Date(u+b.m.o*H).toISOString().slice(11,16)})}
 for(const q of mo){const v=q.c.filter(c=>!c.text).slice(0,3),t=q.c.filter(c=>c.text).sort((a,b)=>b.s-a.s).slice(0,8);t.slice(0,2).forEach(c=>c.on=c.s>1.6);if(v[0]&&!q.m.voice)v[0].on=true;q.c=[...t,...(q.m.voice?[]:v)].sort((a,b)=>a.u-b.u)}
 return mo.filter(q=>q.c.length)};
const review=(ms,me,opt,shift=0)=>{const g=match(ms,me,opt,shift);
 if(!g.length&&!shift){over();return toast('Aus der Zeit deiner Reisen ist in diesem Chat nichts von dir dabei.')}
 const cnt=()=>g.reduce((a,q)=>a+q.c.filter(c=>c.on).length,0);
 form(`<h1>Das hast du geschrieben</h1><p class="lede">Was gut klingt, ist schon angekreuzt.</p>
 ${g.map((q,i)=>`<fieldset class="pick2"><legend>${esc(q.m.place)}, ${new Date(q.m.t+':00').toLocaleDateString('de-DE',{day:'numeric',month:'long'})}</legend>${q.c.map((c,j)=>`<button type="button" class="pickmsg" data-q="${i},${j}" aria-pressed="${!!c.on}"><i></i><time>${c.w}</time><span>${c.text?esc(c.text):'Sprachnachricht'}</span></button>`).join('')}</fieldset>`).join('')}
 ${opt.demo?'':`<p class="line" style="font-size:19px">Uhrzeiten falsch? Um <input id="c-shift" type="number" min="-14" max="14" step="1" value="${shift}" style="min-width:3em" aria-label="Verschiebung in Stunden"> Stunden verschieben.</p>`}
 <div class="foot"><button class="go" id="c-ok"></button><button type="button" class="t" id="c-no">Abbrechen</button></div>`);
 const lab=()=>{const n=cnt();$('c-ok').textContent=n===1?'1 Nachricht einfügen':n+' Nachrichten einfügen';$('c-ok').disabled=!n};lab();$('c-no').onclick=over;if($('c-shift'))$('c-shift').onchange=e=>review(ms,me,opt,Math.max(-14,Math.min(14,+e.target.value||0)));
 document.querySelectorAll('.pickmsg').forEach(b=>b.onclick=()=>{const[i,j]=b.dataset.q.split(','),c=g[i].c[j];c.on=!c.on;if(c.on&&!c.text)g[i].c.forEach((o,k)=>{if(o!==c&&!o.text&&o.on){o.on=false;document.querySelector(`[data-q="${i},${k}"]`).setAttribute('aria-pressed',false)}});b.setAttribute('aria-pressed',c.on);lab()});
 $('form').onsubmit=async e=>{e.preventDefault();$('c-ok').disabled=true;$('c-ok').textContent='Fügt ein …';let n=0,bad=0,first=null;
  for(const q of g){const on=q.c.filter(c=>c.on);if(!on.length)continue;const nm={...q.m,chat:[...(q.m.chat||[]),...on.filter(c=>c.text).map(c=>({w:c.w,to:opt.to,text:c.text}))]};const v=on.find(c=>!c.text);
   if(v)try{nm.voice=await voiceFile(opt.files.find(x=>x.name===v.file))}catch{bad++}
   if(q.m.demo){Object.assign(q.m,{chat:nm.chat});n+=on.length;first??=q.m;continue}
   const r=await save(nm,q.m);if(!r){return over()}n+=on.length;first??=r}
  n-=bad;if(!first)return over();const t=trips().find(t=>t.name===first.trip);openTrip(first.trip,t?Math.max(0,t.ms.findIndex(x=>x.id===first.id)):0);toast(`${n} ${n===1?'Nachricht liegt':'Nachrichten liegen'} jetzt dort, wo du sie geschrieben hast.${bad?` ${bad} Sprachnachrichten ließen sich nicht öffnen.`:''}`)}};
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const voiceFile=async f=>{const u=await f.bytes();if(u.length>190000)throw 0;ac??=new(self.AudioContext||webkitAudioContext);const s=b64(u),d=await ac.decodeAudioData(u.slice().buffer),x=d.getChannelData(0),n=Math.floor(x.length/44),id='v'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);let pk=Array.from({length:44},(_,i)=>{let m=0;for(let j=i*n;j<(i+1)*n;j+=16)m=Math.max(m,Math.abs(x[j]));return m});const top=Math.max(...pk,.01);audio.set(id,s);return{id,dur:Math.max(1,Math.round(d.duration)),peaks:pk.map(p=>+Math.max(.06,p/top).toFixed(2))}};

/* ---------- Ton ---------- */
const sec=s=>Math.floor(s/60)+':'+String(Math.round(s)%60).padStart(2,'0');let ac,snd=null;
const hush=()=>{if(snd){try{snd.stop()}catch{}cancelAnimationFrame(snd.raf);snd.ui.querySelector('.on').style.clipPath='';snd=null}};
const gen=(kind,dur)=>{const r=ac.sampleRate,b=ac.createBuffer(1,r*dur,r),d=b.getChannelData(0);let l=0,l2=0;for(let i=0;i<d.length;i++){const t=i/r,n=Math.random()*2-1;l+=(n-l)*.04;l2+=(n-l2)*.35;const f=Math.min(1,t*2,(dur-t)*1.5);
 if(kind==='waves'){const w=Math.pow(.5+.5*Math.sin(t*1.05-1.4),3);d[i]=f*(l*2.6*(.25+w)+l2*.32*w)}
 else if(kind==='rain')d[i]=f*(l2*.2+l*.35+(Math.random()<.0009?n*.55:0));
 else{const q=t%1.15,h=x=>q>x&&q<x+.09?Math.exp(-(q-x)*45):0;d[i]=f*(l*1.5+(h(0)+h(.16)*.8)*(l*7+Math.sin(t*520)*.22))}}return b};
const playVoice=async(m,ui)=>{const again=snd?.ui===ui;hush();if(again)return;stop();ac??=new(self.AudioContext||webkitAudioContext);ac.resume();let buf;
 try{if(m.voice.gen)buf=gen(m.voice.gen,m.voice.dur);else{let s=audio.get(m.voice.id);if(!s&&db){s=(await col(m,'audio').doc(m.voice.id).get()).data()?.b64;s&&audio.set(m.voice.id,s)}s??=await box('audio',b=>b.get(m.voice.id));buf=await ac.decodeAudioData(Uint8Array.from(atob(s),c=>c.charCodeAt()).buffer)}}catch{return toast('Die Aufnahme lässt sich hier nicht abspielen.')}
 const n=ac.createBufferSource();n.buffer=buf;n.connect(ac.destination);n.start();const t0=ac.currentTime,b=ui.querySelector('.on');
 snd={ui,stop:()=>n.stop(),raf:0};const me=snd,step=()=>{if(snd!==me)return;const f=(ac.currentTime-t0)/buf.duration;b.style.clipPath=`inset(0 ${Math.max(0,100-f*100)}% 0 0)`;if(f>=1)return hush();me.raf=requestAnimationFrame(step)};step()};

/* ---------- Orte ---------- */
let cities;const norm=s=>s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ø/g,'o').replace(/[^a-z0-9 ]/g,' ');
const EX={'Tokyo':'Tokio','Lisbon':'Lissabon','Munich':'München','Cologne':'Köln','Vienna':'Wien','Prague':'Prag','Rome':'Rom','Milan':'Mailand','Venice':'Venedig','Florence':'Florenz','Naples':'Neapel','Copenhagen':'Kopenhagen','Brussels':'Brüssel','Warsaw':'Warschau','Athens':'Athen','Lisboa':'Lissabon','Nuremberg':'Nürnberg','Moscow':'Moskau','Istanbul':'Istanbul','Beijing':'Peking','Cairo':'Kairo','Geneva':'Genf','Zurich':'Zürich','Seville':'Sevilla','New York City':'New York','Mexico City':'Mexiko-Stadt','Singapore':'Singapur','Marrakesh':'Marrakesch','Bucharest':'Bukarest','Belgrade':'Belgrad','Turin':'Turin','Hanover':'Hannover','The Hague':'Den Haag','Kyiv':'Kiew','Krakow':'Krakau','Kraków':'Krakau','Havana':'Havanna','Genoa':'Genua'};
const loadCities=()=>cities??=fetch('cities.csv').then(r=>r.text()).then(t=>t.split('\n').slice(1).map(l=>{const[n,c,a,o]=l.split(',');return{n:EX[n]||n,k:norm((EX[n]?EX[n]+' ':'')+n),c,lat:+a,lon:+o}})).catch(()=>{cities=null;return[]});
let names;const land2=c=>{try{names??=new Intl.DisplayNames('de',{type:'region'});return names.of(c)}catch{return c}};
// Größte Stadt im Umkreis von 12 km, sonst der nächste Ort. Die Liste ist nach Einwohnern sortiert.
const nearCity=async(lat,lon)=>{const l=await loadCities();let b=null,d=9e9;const k=Math.cos(lat*D);for(const c of l){const e=(c.lat-lat)**2+((c.lon-lon)*k)**2;if(e<.0117)return c;if(e<d){d=e;b=c}}return b&&d<4?b:null};
const near=async(lat,lon)=>(await nearCity(lat,lon))?.n||'';
const ZONE=Object.fromEntries('DE Europe/Berlin,AT Europe/Vienna,CH Europe/Zurich,FR Europe/Paris,IT Europe/Rome,ES Europe/Madrid,PT Europe/Lisbon,NL Europe/Amsterdam,BE Europe/Brussels,LU Europe/Luxembourg,GB Europe/London,IE Europe/Dublin,DK Europe/Copenhagen,NO Europe/Oslo,SE Europe/Stockholm,FI Europe/Helsinki,IS Atlantic/Reykjavik,PL Europe/Warsaw,CZ Europe/Prague,SK Europe/Bratislava,HU Europe/Budapest,SI Europe/Ljubljana,HR Europe/Zagreb,BA Europe/Sarajevo,RS Europe/Belgrade,ME Europe/Podgorica,AL Europe/Tirane,MK Europe/Skopje,GR Europe/Athens,BG Europe/Sofia,RO Europe/Bucharest,TR Europe/Istanbul,CY Asia/Nicosia,MT Europe/Malta,EE Europe/Tallinn,LV Europe/Riga,LT Europe/Vilnius,UA Europe/Kyiv,GE Asia/Tbilisi,MA Africa/Casablanca,TN Africa/Tunis,EG Africa/Cairo,ZA Africa/Johannesburg,KE Africa/Nairobi,TZ Africa/Dar_es_Salaam,NA Africa/Windhoek,IL Asia/Jerusalem,JO Asia/Amman,AE Asia/Dubai,OM Asia/Muscat,IN Asia/Kolkata,NP Asia/Kathmandu,LK Asia/Colombo,MV Indian/Maldives,TH Asia/Bangkok,VN Asia/Ho_Chi_Minh,KH Asia/Phnom_Penh,LA Asia/Vientiane,MM Asia/Yangon,MY Asia/Kuala_Lumpur,SG Asia/Singapore,PH Asia/Manila,CN Asia/Shanghai,TW Asia/Taipei,HK Asia/Hong_Kong,KR Asia/Seoul,JP Asia/Tokyo,NZ Pacific/Auckland,CR America/Costa_Rica,PA America/Panama,CU America/Havana,DO America/Santo_Domingo,CO America/Bogota,PE America/Lima,BO America/La_Paz,AR America/Argentina/Buenos_Aires,UY America/Montevideo,CL America/Santiago,EC America/Guayaquil'.split(',').map(x=>x.split(' ')));
const zoneOf=(c,lat,lon)=>c==='US'||c==='CA'?(lon<-114.5?'America/Los_Angeles':lon<-101?'America/Denver':lon<-87?'America/Chicago':'America/New_York'):c==='AU'?(lon<129?'Australia/Perth':lon<141?(lat>-26?'Australia/Darwin':'Australia/Adelaide'):lat>-28?'Australia/Brisbane':'Australia/Sydney'):c==='ID'?(lon<114?'Asia/Jakarta':lon<125?'Asia/Makassar':'Asia/Jayapura'):c==='BR'?'America/Sao_Paulo':c==='MX'?'America/Mexico_City':ZONE[c];
const offset=async(lat,lon,t)=>{const z=zoneOf((await nearCity(lat,lon))?.c,lat,lon);if(z)try{const w=Date.parse(t.slice(0,16)+':00Z'),at=u=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:z,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(u).map(x=>[x.type,+x.value]));return(Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-u)/H};return at(w-at(w)*H)}catch{}return Math.round(lon/15)};

/* ---------- Fotos ---------- */
const need=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.head.append(s)});
const readPic=async f=>{let x={};try{self.exifr||await need('lib/exifr.umd.js');x=await exifr.parse(f,{reviveValues:false,gps:true,pick:['DateTimeOriginal','OffsetTimeOriginal','GPSLatitude','GPSLongitude','GPSLatitudeRef','GPSLongitudeRef']})||{}}catch{}
 const g=/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(x.DateTimeOriginal||''),o=/^([+-])(\d\d):(\d\d)/.exec(x.OffsetTimeOriginal||'');
 return{f,t:g?`${g[1]}-${g[2]}-${g[3]}T${g[4]}:${g[5]}`:null,o:o?(o[1]==='-'?-1:1)*(+o[2]+o[3]/60):null,lat:isFinite(x.latitude)?x.latitude:null,lon:isFinite(x.longitude)?x.longitude:null}};
const shrink=async f=>{const b=await createImageBitmap(f,{imageOrientation:'from-image'}),k=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();return new Promise(r=>c.toBlob(r,'image/jpeg',.84))};
const store=async b=>{if(assets)return(await assets.upload(b)).id;if(live)throw Error('Fotos lassen sich hier gerade nicht hochladen.');const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);urls.set(id,URL.createObjectURL(b));if(solo)await box('photos',s=>s.put(b,id)).catch(()=>{});return id};
let onFiles;const pickFiles=f=>{onFiles=f;$('files').value='';$('files').click()};$('files').onchange=e=>e.target.files.length&&onFiles([...e.target.files]);
const bulk=async fs=>{fs=fs.filter(f=>f.type.startsWith('image/'));if(!fs.length)return;const bar=(t)=>{$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(say)};
 const ps=[];for(const f of fs){bar(`Lese Foto ${ps.length+1} von ${fs.length}`);ps.push(await readPic(f))}
 const dated=ps.filter(p=>p.t).sort((a,b)=>a.t<b.t?-1:1),fix=dated.filter(p=>p.lat!==null);
 if(!fix.length){toast('In diesen Fotos steckt kein Ort. Du kannst ihn selbst setzen.');return edit(null,ps)}
 const T=p=>Date.parse(p.t+':00Z');for(const p of dated)if(p.lat===null){const n=fix.reduce((a,b)=>Math.abs(T(b)-T(p))<Math.abs(T(a)-T(p))?b:a);if(Math.abs(T(n)-T(p))<12*H){p.lat=n.lat;p.lon=n.lon}}
 const g=[];for(const p of dated.filter(p=>p.lat!==null)){const l=g.at(-1);if(l&&T(p)-T(l.at(-1))<4*H&&d3.geoDistance([p.lon,p.lat],[l[0].lon,l[0].lat])*6371<20)l.push(p);else g.push([p])}
 const taken=new Set(all().map(m=>m.trip));let name=new Date(g[0][0].t+':00').toLocaleDateString('de-DE',{month:'long',year:'numeric'}),n=2;const base=name;while(taken.has(name))name=base+' ('+n+++')';
 let done=0,bad=0;for(const c of g){bar(`Lege Moment ${++done} von ${g.length} an`);const p=c[0],photos=[];for(const q of c.slice(0,6))try{photos.push(await store(await shrink(q.f)))}catch{bad++}
  if(!photos.length)continue;const m=await save({trip:name,place:await near(p.lat,p.lon)||'Unterwegs',lat:p.lat,lon:p.lon,t:p.t,o:p.o??await offset(p.lat,p.lon,p.t),text:'',msg:null,photos,voice:null,shared:false});if(!m)break}
 const lost=ps.length-g.flat().length+bad;toast(`${g.length} ${g.length===1?'Moment':'Momente'} angelegt, alle privat.${lost?` ${lost} Fotos ohne Ort oder Datum übersprungen.`:''}`);openTrip(name)};
let dragN=0;addEventListener('dragenter',e=>{if(canWrite()&&[...e.dataTransfer.types].includes('Files')){dragN++;$('drop').hidden=false}});addEventListener('dragleave',()=>{if(--dragN<=0){dragN=0;$('drop').hidden=true}});addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',e=>{e.preventDefault();dragN=0;$('drop').hidden=true;const f=[...e.dataTransfer.files];if(!f.length||!canWrite())return;const c=f.find(x=>/\.(zip|txt)$/i.test(x.name));if(c)return readChat(c);view==='edit'&&dr?addPics(f):f.length===1?edit(null,null,f):bulk(f)});

/* ---------- Speichern ---------- */
const clean=m=>({trip:m.trip,place:m.place,lat:m.lat,lon:m.lon,t:m.t,o:m.o,text:m.text||'',msg:m.msg||null,photos:m.photos||[],voice:m.voice||null,chat:m.chat||[],shared:!!m.shared});
// Ohne claude.ai (eigene Webadresse): alles bleibt in diesem Browser.
let idb;const box=(k,f)=>(idb??=new Promise((ok,no)=>{const q=indexedDB.open('spur',1);q.onupgradeneeded=()=>['moments','audio','photos'].forEach(n=>q.result.createObjectStore(n));q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})).then(d=>new Promise((ok,no)=>{const t=d.transaction(k,'readwrite'),q=f(t.objectStore(k));t.oncomplete=()=>ok(q?.result);t.onerror=()=>no(t.error)}));
const loadLocal=async()=>{try{const[ks,bs]=await Promise.all([box('photos',s=>s.getAllKeys()),box('photos',s=>s.getAll())]);ks.forEach((k,i)=>urls.set(k,URL.createObjectURL(bs[i])));local=await box('moments',s=>s.getAll());if(local.length)refresh()}catch{}};
const put=(m,old)=>{for(const l of[mine,shared,local]){const i=l.findIndex(x=>x.id===(old||m).id);if(i>=0)l.splice(i,1)}(live?(m.shared?shared:mine):local).push(m)};
const save=async(m,old)=>{m={...m,id:old?.id||'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)};
 if(!live){put(m,old);if(solo)try{await box('moments',s=>s.put({...clean(m),id:m.id},m.id));if(m.voice&&audio.get(m.voice.id))await box('audio',s=>s.put(audio.get(m.voice.id),m.voice.id))}catch{toast('Dein Browser konnte das nicht dauerhaft speichern.')}return m}
 try{if(m.voice&&(!old||old.voice?.id!==m.voice.id||old.shared!==m.shared)){let s=audio.get(m.voice.id);if(!s&&old)s=(await col(old,'audio').doc(m.voice.id).get()).data()?.b64;if(!s)throw 0;audio.set(m.voice.id,s);await col(m,'audio').doc(m.voice.id).set({b64:s})}
  await col(m,'moments').doc(m.id).set(clean(m));
  if(old){if(old.shared!==m.shared)await col(old,'moments').doc(old.id).delete();if(old.voice&&(old.shared!==m.shared||old.voice.id!==m.voice?.id))await col(old,'audio').doc(old.voice.id).delete()}
  put(m,old);return m}
 catch(e){toast(e?.code==='quota_exceeded'?'Der Speicher ist voll. Lösche zuerst alte Momente.':'Das Speichern hat nicht geklappt. Versuch es gleich noch einmal.');return null}};
const remove=async m=>{if(live)try{await col(m,'moments').doc(m.id).delete();if(m.voice)await col(m,'audio').doc(m.voice.id).delete();if(assets)for(const p of m.photos)await assets.delete(p).catch(()=>{})}catch{toast('Das Löschen hat nicht geklappt.')}
 else if(solo)try{await box('moments',s=>s.delete(m.id));for(const p of m.photos)await box('photos',s=>s.delete(p));if(m.voice)await box('audio',s=>s.delete(m.voice.id))}catch{}
 for(const l of[mine,shared,local]){const i=l.findIndex(x=>x.id===m.id);if(i>=0)l.splice(i,1)}};

/* ---------- Festhalten ---------- */
let dr=null,rec=null;
const now=()=>{const d=new Date;return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)};
const setPlace=async(p,fromTap)=>{if(p.f===undefined)dr.o=null;Object.assign(dr,{lat:p.lat,lon:p.lon});pickPt=[p.lon,p.lat];dirty=true;if(p.n){dr.place=p.n;$('f-place').value=p.n}else if(!dr.named){const n=await near(p.lat,p.lon);if(dr&&!dr.named){dr.place=n||'Unterwegs';if($('f-place'))$('f-place').value=dr.place}}if(!fromTap)go({lon:p.lon,lat:p.lat,k:Math.max(cam.k,3.2)},1100)};
const edit=(m,pics,files,keep)=>{stop();hush();const from=cur?.name;const last=trips().find(t=>!t.ms[0].demo);dr=keep||{old:m||null,trip:m?.trip||(from&&!cur.ms[0].demo?from:last?.name||''),place:m?.place||'',lat:m?.lat??null,lon:m?.lon??null,t:m?.t||now(),o:m?.o??null,text:m?.text||'',to:m?.msg?.to||'',mt:m?.msg?.text||'',photos:[...(m?.photos||[])].map(id=>({id})),voice:m?.voice||null,shared:m?.shared||false,named:!!m,back:from,touched:!!m};
 cur=null;mode('edit');spin=false;loadCities();pickPt=dr.lat!==null?[dr.lon,dr.lat]:null;
 const ts=[...new Set(all().filter(x=>!x.demo).map(x=>x.trip))];
 $('panel').innerHTML=`<form id="form" autocomplete="off"><div class="line" style="margin-top:0">Ich war in <span class="where"><input id="f-place" value="${esc(dr.place)}" placeholder="wo?" aria-label="Ort" role="combobox" aria-expanded="false" aria-controls="f-sug"><ul id="f-sug" hidden></ul></span><br>am <input id="f-t" type="datetime-local" value="${esc(dr.t)}" aria-label="Datum und Uhrzeit"><br>auf der Reise <input id="f-trip" value="${esc(dr.trip)}" list="f-trips" placeholder="Name der Reise" aria-label="Reise"></div><datalist id="f-trips">${ts.map(t=>`<option value="${esc(t)}">`).join('')}</datalist>
 <textarea id="f-text" aria-label="Tagebucheintrag" placeholder="Erzähl es so, wie du es einem Freund erzählen würdest.">${esc(dr.text)}</textarea>
 <div id="f-thumbs"></div><div id="f-voice"></div>
 <p class="line" id="f-msgbox" ${dr.mt?'':'hidden'}>An <input id="f-to" value="${esc(dr.to)}" placeholder="wen?" aria-label="Empfänger"> schrieb ich <input id="f-mt" value="${esc(dr.mt)}" placeholder="was?" aria-label="Nachricht"></p>
 <div class="acts"><button type="button" class="t" id="f-pic">Foto dazu</button><button type="button" class="t" id="f-rec"><span>Aufnehmen</span></button><button type="button" class="t" id="f-msg" aria-pressed="${!!dr.mt}">Nachricht dazu</button></div>
 <p class="line seg" style="font-size:20px">Sehen darf das <button type="button" class="t" id="f-see"></button>.</p>
 <div class="foot"><button class="go" id="f-save">Festhalten</button><button type="button" class="t" id="f-no">Abbrechen</button></div></form>`;
  if(solo)document.querySelector('.seg').hidden=true;$('panel').scrollTop=0;const f=(i,k)=>$(i).oninput=e=>{dr[k]=e.target.value};f('f-text','text');f('f-to','to');f('f-mt','mt');f('f-trip','trip');$('f-t').oninput=e=>{dr.t=e.target.value;dr.o=null;dr.touched=true};
 const seg=()=>$('f-see').textContent=dr.shared?'jeder, mit dem du Spur teilst':'nur ich';$('f-see').onclick=()=>{dr.shared=!dr.shared;seg()};seg();
 $('f-msg').onclick=()=>{const b=$('f-msgbox');b.hidden=!b.hidden;$('f-msg').setAttribute('aria-pressed',!b.hidden);b.hidden?(dr.mt='',$('f-mt').value=''):$('f-to').focus()};
 $('f-pic').onclick=()=>pickFiles(addPics);$('f-rec').onclick=record;$('f-no').onclick=()=>{const b=dr.back;quit();b?openTrip(b):over()};
 const ul=$('f-sug'),inp=$('f-place'),shut=()=>{ul.hidden=true;inp.ariaExpanded='false'};
 inp.oninput=async()=>{dr.place=inp.value;dr.named=true;const q=norm(inp.value).trim();if(q.length<2)return shut();const l=await loadCities();if(norm(inp.value).trim()!==q)return;const hit=[];for(const c of l){if(c.k.startsWith(q)||c.k.includes(' '+q)){hit.push(c);if(hit.length>5)break}}
  ul.innerHTML=hit.map((c,i)=>`<li><button type="button" data-i="${i}">${esc(c.n)} <small>${esc(land2(c.c))}</small></button></li>`).join('');ul.hidden=!hit.length;inp.ariaExpanded=String(!ul.hidden);ul.querySelectorAll('button').forEach(b=>b.onclick=()=>{setPlace(hit[b.dataset.i]);shut()})};
 inp.onkeydown=e=>{if(e.key==='Enter'&&!ul.hidden){e.preventDefault();ul.querySelector('button').click()}if(e.key==='ArrowDown'&&!ul.hidden){e.preventDefault();ul.querySelector('button').focus()}if(e.key==='Escape')shut()};
 $('form').onsubmit=e=>{e.preventDefault();done()};thumbs();voiceUi();if(pickPt)go({lon:dr.lon,lat:dr.lat,k:3.2});else if(cam.k>4)go({lon:cam.lon,lat:cam.lat,k:1.2});
 if(files)addPics(files);if(pics)addPics(pics.map(p=>p.f));if(!small()&&!files&&!pics)$('f-text').focus({preventScroll:true})};
const quit=()=>{dr=null;if(rec){rec.kill=true;rec.r.stop()}};
const thumbs=()=>{const b=$('f-thumbs');if(!b)return;b.hidden=!dr.photos.length;b.textContent='';dr.photos.forEach((p,i)=>{const e=document.createElement('button');e.type='button';e.ariaLabel='Foto entfernen';const im=new Image;im.src=p.id?src(p.id):p.url;im.alt='';e.append(im);e.onclick=()=>{dr.photos.splice(i,1);thumbs()};b.append(e)})};
const addPics=async fs=>{const d=dr;for(const f of fs.filter(f=>f.type.startsWith('image/')).slice(0,12)){try{const x=await readPic(f),b=await shrink(f);d.photos.push({blob:b,url:URL.createObjectURL(b)});if(d!==dr)return;thumbs();
  if(x.t&&!d.touched){d.t=x.t;d.o=x.o;d.touched=true;$('f-t').value=x.t}if(x.lat!==null&&d.lat===null)await setPlace(x)}catch{toast('Dieses Foto lässt sich hier nicht öffnen.')}}};
const voiceUi=()=>{const b=$('f-voice');if(!b)return;const v=dr.voice;b.innerHTML=v?`${wave(v)}<button type="button" class="t" id="f-vx">Aufnahme entfernen</button>`:'';if(v){b.querySelector('.wave').onclick=e=>playVoice({voice:v,shared:dr.old?.shared},e.currentTarget);$('f-vx').onclick=()=>{hush();dr.voice=null;voiceUi()}}};
const record=async()=>{if(rec)return rec.r.stop();const b=$('f-rec'),d=dr;let st;try{st=await navigator.mediaDevices.getUserMedia({audio:true})}catch{return toast('Das Mikrofon ist hier nicht verfügbar. Falls du es gerade erlaubt hast, tippe noch einmal.')}
 hush();ac??=new(self.AudioContext||webkitAudioContext);ac.resume();const an=ac.createAnalyser(),so=ac.createMediaStreamSource(st);so.connect(an);an.fftSize=1024;const buf=new Float32Array(1024),lv=[],ch=[],r=new MediaRecorder(st,{audioBitsPerSecond:20000}),t0=performance.now();rec={r};b.classList.add('recnow');
 const me=rec;
 const iv=setInterval(()=>{an.getFloatTimeDomainData(buf);let m=0;for(const x of buf)m=Math.max(m,Math.abs(x));lv.push(Math.min(1,.06+m*1.7));const pk=Array.from({length:60},(_,i)=>lv[lv.length-60+i]||.03);$('f-voice').innerHTML=wave({peaks:pk,dur:0});const s=(performance.now()-t0)/1e3;b.querySelector('span').textContent='Stopp '+sec(s);if(s>=60&&r.state==='recording')r.stop()},90);
 r.ondataavailable=e=>ch.push(e.data);r.onstop=async()=>{clearInterval(iv);st.getTracks().forEach(t=>t.stop());rec=null;b.classList.remove('recnow');b.querySelector('span').textContent='Aufnehmen';if(me.kill||dr!==d)return;const bl=new Blob(ch),u=new Uint8Array(await bl.arrayBuffer());if(u.length>190000){voiceUi();return toast('Die Aufnahme ist zu lang für diesen Prototyp. Versuch es kürzer.')}
  let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));const id='v'+Date.now().toString(36);audio.set(id,btoa(s));const pk=Array.from({length:44},(_,i)=>+Math.max(.06,...lv.slice(Math.floor(i*lv.length/44),Math.floor((i+1)*lv.length/44)+1)).toFixed(2));d.voice={id,dur:Math.max(1,Math.round((performance.now()-t0)/1e3)),peaks:pk};voiceUi()};r.start()};
const done=async()=>{if(rec)return toast('Stoppe zuerst die Aufnahme.');const d=dr;if(d.lat===null&&d.place){const q=norm(d.place).trim(),c=(await loadCities()).find(c=>c.k===q||c.k.startsWith(q));if(c)Object.assign(d,{lat:c.lat,lon:c.lon})}
 if(d.lat===null){toast('Wo war das? Such einen Ort oder tippe auf den Globus.');return $('f-place').focus()}if(!d.t){toast('Es fehlt noch der Zeitpunkt.');return $('f-t').focus()}
 if(!d.text.trim()&&!d.photos.length&&!d.voice&&!d.mt.trim()&&!d.old?.chat?.length){toast('Schreib etwas, nimm etwas auf oder füge ein Foto hinzu.');return $('f-text').focus()}
 const b=$('f-save');b.disabled=true;b.textContent='Speichert …';try{for(const p of d.photos)if(!p.id)p.id=await store(p.blob)}catch(e){b.disabled=false;b.textContent='Festhalten';return toast(e?.message||'Ein Foto ließ sich nicht hochladen.')}
 const m=await save({trip:d.trip.trim()||new Date(d.t).toLocaleDateString('de-DE',{month:'long',year:'numeric'}),place:d.place.trim()||'Unterwegs',lat:d.lat,lon:d.lon,t:d.t.slice(0,16),o:d.o??await offset(d.lat,d.lon,d.t),chat:d.old?.chat||[],text:d.text.trim(),msg:d.mt.trim()?{to:d.to.trim()||'jemanden',text:d.mt.trim()}:null,photos:d.photos.map(p=>p.id),voice:d.voice,shared:d.shared},d.old);
 if(!m){b.disabled=false;b.textContent='Festhalten';return}dr=null;hush();const t=trips().find(t=>t.name===m.trip);openTrip(m.trip,t?t.ms.findIndex(x=>x.id===m.id):0);toast(live?(m.shared?'Festgehalten und geteilt.':'Festgehalten. Nur du kannst das sehen.'):solo?'Festgehalten. Liegt nur in diesem Browser.':'Festgehalten, aber nur bis du die Seite schließt.')};

/* ---------- Start ---------- */
$('home').onclick=()=>{if(view==='edit')quit();over()};
$('asguest').onclick=()=>{guest=!guest;$('asguest').setAttribute('aria-pressed',guest);if(view==='edit')quit();const n=cur?.name;n&&trips().some(t=>t.name===n)?openTrip(n):over()};
let rz;new ResizeObserver(()=>{clearTimeout(rz);frame();rz=setTimeout(()=>{if(cur){cur.k=fitK(cur.ms);setP(P);fit()}},60)}).observe(body);
const refresh=()=>{if(view==='over')over();else if(view==='trip'&&cur&&!cur.ms[0].demo){const n=cur.name,id=cur.ms[idx]?.id,t=trips().find(t=>t.name===n);if(!t)over();else if(JSON.stringify(t.ms)!==JSON.stringify(cur.ms))openTrip(n,Math.max(0,t.ms.findIndex(m=>m.id===id)))}};
const link=async()=>{const c=self.claude;if(!c?.use)return loadLocal();const[d,u,a]=await Promise.all(['db','user','assets'].map(n=>c.use(n).catch(()=>null)));if(!d||!u){solo=true;return loadLocal()}db=d;assets=a;uid=await u.id();owner=await u.isOwner();if(owner&&!uid){db=null;solo=true;return loadLocal()}live=true;$('asguest').hidden=false;$('asguest').hidden=!owner;
 const rows=s=>s.docs.map(x=>({...clean({photos:[],...x.data()}),id:x.id})),err=()=>toast('Deine Momente sind gerade nicht erreichbar.');
 d.collection('moments').onSnapshot(s=>{shared=rows(s).map(m=>({...m,shared:true}));refresh()},err);
 if(owner)d.collection('data/users/'+uid+'/lists/moments').onSnapshot(s=>{mine=rows(s).map(m=>({...m,shared:false}));refresh()},err);refresh()};
const boot=h=>{let sv='0';try{sv=localStorage.getItem('spur-sat')}catch{}setView(sv==='1');$('asguest').hidden=solo;$('play').innerHTML=I.play;frame();over();const c=list[0]&&d3.geoCentroid({type:'MultiPoint',coordinates:list.map(t=>[t.ms[0].lon,t.ms[0].lat])});cam={lon:c?c[0]:12,lat:28,k:1};fly=null;requestAnimationFrame(tick);
 if(h?.dr)edit(null,null,null,h.dr);else if(h?.trip)openTrip(h.trip,h.i);link();
 const map=(u,i)=>fetch(u).then(r=>r.json()).then(w=>{maps[i]={land:topojson.merge(w,w.objects.countries.geometries),borders:topojson.mesh(w,w.objects.countries,(a,b)=>a!==b)};land=dirty=true});map('world-lo.json',0).catch(()=>{}).then(()=>map('world.json',1)).catch(()=>toast('Die Karte ließ sich nicht laden. Lade die Seite neu.'));fetch('lights.json').then(r=>r.json()).then(l=>{lights=l;dirty=true}).catch(()=>{});document.fonts?.load('900 40px "Sofia Sans Extra Condensed"').then(()=>{dirty=true;fit()}).catch(()=>{})};
const hot=self.claude?.hot;hot?.snapshot?.(()=>dr&&view==='edit'?{dr:{...dr,photos:dr.photos.filter(p=>p.id),voice:null}}:cur?{trip:cur.name,i:idx}:{});hot?.ready?hot.ready(boot):boot(hot?.data);
}
