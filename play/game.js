(() => {
"use strict";
const $=id=>document.getElementById(id), NS="http://www.w3.org/2000/svg";
const SAVE="turny-twisty-play-save-v4";
const fresh=()=>({cash:0,visitors:0,blades:0,motors:0,entrance:0,angle:0,boostUntil:0});
let s=fresh();
try{const v=JSON.parse(localStorage.getItem(SAVE)||"null");if(v&&typeof v==="object")for(const k of Object.keys(s))if(Number.isFinite(v[k])&&v[k]>=0)s[k]=v[k]}catch(_){}
const rotor=$("rotor"),crowd=$("visitors-layer"),world=$("world"),assist=$("assist"),pauseButton=$("pause");
const CX=500,CY=325;
let paused=false,assistEnabled=false,assistHeld=false,pointerId=null,lastPointerAngle=null;
let speed=0,turnProgress=0,last=performance.now(),lastUI=0,lastSave=0,guests=[],rateTimes=[];
const entry={x:365,y:375},exit={x:650,y:265},dir={x:.94,y:-.342};
const costs=()=>({blades:Math.floor(25*1.55**s.blades),motor:Math.floor(60*1.8**s.motors),entrance:Math.floor(80*1.65**s.entrance)});
const fmt=n=>Math.floor(n).toLocaleString();
function save(){try{localStorage.setItem(SAVE,JSON.stringify(s))}catch(_){}}
function ui(){
 const c=costs();$("cash").textContent=fmt(s.cash);$("visitors").textContent=fmt(s.visitors);
 rateTimes=rateTimes.filter(t=>performance.now()-t<60000);$("rate").textContent=fmt(rateTimes.length);
 $("humanity").textContent=(s.visitors/8e9*100).toFixed(6)+"%";
 $("blades-cost").textContent=fmt(c.blades);$("motor-cost").textContent=fmt(c.motor);$("entrance-cost").textContent=fmt(c.entrance);
 $("blades").disabled=s.cash<c.blades;$("motor").disabled=s.cash<c.motor;$("entrance").disabled=s.cash<c.entrance;
 $("boost").disabled=s.cash<100||Date.now()<s.boostUntil;
 $("boost").querySelector("small").textContent=Date.now()<s.boostUntil?Math.ceil((s.boostUntil-Date.now())/1000)+"s":"100";
 assist.setAttribute("aria-pressed",String(assistEnabled));
}
function say(t){const el=$("float");el.textContent=t;el.classList.remove("show");void el.offsetWidth;el.classList.add("show")}
function svg(tag,attrs){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n}
function makeGuest(){
 const g=svg("g",{fill:"#111",stroke:"#111","stroke-linecap":"round"});
 const shadow=svg("ellipse",{cx:"0",cy:"19",rx:"6",ry:"2",fill:"#000",opacity:".14",stroke:"none"});
 const pose=svg("g",{});
 const head=svg("circle",{cx:"0",cy:"-11",r:"5.3",fill:"#111",stroke:"none"});
 const body=svg("path",{d:"M0 -5 L0 8",fill:"none","stroke-width":"4.5"});
 const armL=svg("path",{d:"M0 -2 L-6 4",fill:"none","stroke-width":"2.5"});
 const armR=svg("path",{d:"M0 -2 L6 4",fill:"none","stroke-width":"2.5"});
 const legL=svg("path",{d:"M0 7 L-4 17",fill:"none","stroke-width":"3"});
 const legR=svg("path",{d:"M0 7 L4 17",fill:"none","stroke-width":"3"});
 pose.append(head,body,armL,armR,legL,legR);g.append(shadow,pose);crowd.appendChild(g);
 return {node:g,pose,limbs:[armL,armR,legL,legR],x:entry.x+(Math.random()-.5)*12,y:entry.y+(Math.random()-.5)*12,
  vx:0,vy:0,phase:Math.random()*6,fall:0,stun:0,walk:0,progress:0,side:1,hitCooldown:0};
}
function spawnGuest(){if(guests.length>=22)return;guests.push(makeGuest())}
function distToBlade(x,y,angle){
 const dx=x-CX,dy=y-CY,r=Math.hypot(dx,dy);
 if(r<25||r>138)return false;
 const a=Math.atan2(dy,dx),blade=angle*Math.PI/180;
 const diff=Math.atan2(Math.sin(a-blade),Math.cos(a-blade));
 return Math.abs(Math.sin(diff)*r)<11 && Math.cos(diff)>0;
}
function collide(g){
 // Four broad radial blades. The moving blade is a solid obstacle, not a decorative overlay.
 const theta=s.angle;
 for(let k=0;k<4;k++){
  const a=theta+k*90;
  if(distToBlade(g.x,g.y,a)){
   const dx=g.x-CX,dy=g.y-CY,r=Math.hypot(dx,dy)||1;
   const nx=dx/r,ny=dy/r;
   const tx=-ny,ty=nx;
   const bladeRad=(speed*Math.PI/180);
   const tangential=Math.max(-1,Math.min(1,bladeRad*.045));
   g.vx=nx*(38+speed*.17)+tx*tangential*75;
   g.vy=ny*(38+speed*.17)+ty*tangential*75;
   g.fall=.65;g.stun=.85;g.hitCooldown=.9;
   return true;
  }
 }
 return false;
}
function animateGuest(g,dt){
 g.phase+=dt*10;g.hitCooldown=Math.max(0,g.hitCooldown-dt);
 if(g.fall>0){
  g.fall=Math.max(0,g.fall-dt);
  g.vx*=Math.pow(.08,dt);g.vy*=Math.pow(.08,dt);
  g.x+=g.vx*dt;g.y+=g.vy*dt;
  g.pose.setAttribute("transform",`rotate(${78*(g.fall/.65)}) translate(0 4)`);
 }else{
  g.pose.removeAttribute("transform");
  if(g.stun>0)g.stun=Math.max(0,g.stun-dt);
  else{
   const target=g.side===0?entry:exit;
   const dx=target.x-g.x,dy=target.y-g.y,len=Math.hypot(dx,dy)||1;
   const pace=48+s.motors*3+s.entrance*2;
   g.vx+=(dx/len*pace-g.vx)*Math.min(1,dt*4);
   g.vy+=(dy/len*pace-g.vy)*Math.min(1,dt*4);
   g.x+=g.vx*dt;g.y+=g.vy*dt;
   if(g.side===0&&Math.hypot(g.x-CX,g.y-CY)<128)g.side=1;
  }
 }
 const walking=g.fall<=0&&g.stun<=0,sw=walking?Math.sin(g.phase)*18:0;
 g.limbs[0].setAttribute("d",`M0 -2 L${-5-sw*.1} ${4+sw*.08}`);
 g.limbs[1].setAttribute("d",`M0 -2 L${5+sw*.1} ${4-sw*.08}`);
 g.limbs[2].setAttribute("d",`M0 7 L${-4+sw*.18} 17`);
 g.limbs[3].setAttribute("d",`M0 7 L${4-sw*.18} 17`);
 g.node.setAttribute("transform",`translate(${g.x} ${g.y}) scale(.86)`);
 // The guest only earns admission after crossing the far side of the door.
 const along=(g.x-CX)*dir.x+(g.y-CY)*dir.y;
 const lateral=Math.abs((g.x-CX)*(-dir.y)+(g.y-CY)*dir.x);
 if(along>140&&lateral<60){
  s.visitors++;const reward=1+s.blades*.15;s.cash+=reward;rateTimes.push(performance.now());
  g.node.remove();say("+"+fmt(reward)+" coins");return true;
 }
 // Recover after being knocked down, then continue toward the exit.
 if(g.fall===0&&g.stun===0&&Math.hypot(g.x-CX,g.y-CY)<142&&g.hitCooldown===0)collide(g);
 // If hit back toward entrance, they get back up and rejoin the queue.
 if(g.fall===0&&g.side===1&&along< -115){g.side=0;g.x=entry.x;g.y=entry.y+(Math.random()-.5)*18;}
 return false;
}
function rotate(deg){s.angle=(s.angle+deg)%360000;rotor.setAttribute("transform",`translate(510 310) rotate(${s.angle})`)}
function addSpeed(n){speed=Math.min(560,speed+n*(1+s.blades*.05)*(Date.now()<s.boostUntil?1.4:1))}
function pointerAngle(e){const r=world.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height*.49),e.clientX-(r.left+r.width*.5))*180/Math.PI}
world.addEventListener("pointerdown",e=>{if(paused)return;pointerId=e.pointerId;lastPointerAngle=pointerAngle(e);world.setPointerCapture(pointerId);world.classList.add("dragging")});
world.addEventListener("pointermove",e=>{if(e.pointerId!==pointerId||lastPointerAngle===null)return;const a=pointerAngle(e);let d=a-lastPointerAngle;if(d>180)d-=360;if(d< -180)d+=360;lastPointerAngle=a;addSpeed(Math.abs(d)*2.2)});
function endPointer(e){if(e.pointerId!==pointerId)return;pointerId=null;lastPointerAngle=null;world.classList.remove("dragging")}
world.addEventListener("pointerup",endPointer);world.addEventListener("pointercancel",endPointer);world.addEventListener("lostpointercapture",()=>{pointerId=null;lastPointerAngle=null;world.classList.remove("dragging")});
$("spin").addEventListener("click",()=>addSpeed(190));
$("blades").addEventListener("click",()=>{const c=costs().blades;if(s.cash<c)return;s.cash-=c;s.blades++;ui();save()});
$("motor").addEventListener("click",()=>{const c=costs().motor;if(s.cash<c)return;s.cash-=c;s.motors++;ui();save()});
$("entrance").addEventListener("click",()=>{const c=costs().entrance;if(s.cash<c)return;s.cash-=c;s.entrance++;ui();save()});
$("boost").addEventListener("click",()=>{if(s.cash<100||Date.now()<s.boostUntil)return;s.cash-=100;s.boostUntil=Date.now()+30000;addSpeed(250);ui();save()});
assist.addEventListener("click",()=>{assistEnabled=!assistEnabled;ui()});
function setPaused(v){paused=v;$("paused-cover").hidden=!v;pauseButton.textContent=v?"▶":"Ⅱ";pauseButton.setAttribute("aria-label",v?"Resume game":"Pause game");if(v)assistHeld=false}
pauseButton.addEventListener("click",()=>setPaused(!paused));$("resume").addEventListener("click",()=>setPaused(false));
window.addEventListener("keydown",e=>{if(e.code==="Space"&&assistEnabled&&!paused&&!e.repeat){e.preventDefault();assistHeld=true}if(e.code==="Escape")setPaused(!paused)});
window.addEventListener("keyup",e=>{if(e.code==="Space")assistHeld=false});window.addEventListener("blur",()=>assistHeld=false);
function frame(now){
 const dt=Math.min(.04,(now-last)/1000);last=now;
 if(!paused){
  if(assistHeld)speed=Math.min(560,speed+175*dt);
  else if(s.motors>0)speed=Math.min(560,speed+(25+s.motors*27)*dt);
  else speed=Math.max(0,speed-72*dt);
  if(speed>.3){rotate(speed*dt);turnProgress+=speed*dt*(1+s.entrance*.12);while(turnProgress>260){turnProgress-=260;spawnGuest()}}
  // A gentle baseline queue ensures the entrance never looks abandoned.
  if(guests.length<Math.min(5+s.entrance*2,14)&&Math.random()<dt*.55)spawnGuest();
  for(let i=guests.length-1;i>=0;i--)if(animateGuest(guests[i],dt))guests.splice(i,1);
  if(now-lastUI>180){ui();lastUI=now}if(now-lastSave>3000){save();lastSave=now}
 }
 requestAnimationFrame(frame)
}
ui();requestAnimationFrame(frame);window.addEventListener("beforeunload",save);
})();