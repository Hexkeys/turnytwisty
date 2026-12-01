(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const SAVE = "turny-twisty-play-save-v2";
  const fresh = () => ({cash:0,visitors:0,blades:0,motors:0,entrance:0,angle:0,boostUntil:0});
  let s=fresh();
  try { const old=JSON.parse(localStorage.getItem(SAVE)||"null"); if(old&&typeof old==="object") for(const k of Object.keys(s)) if(Number.isFinite(old[k])&&old[k]>=0)s[k]=old[k]; } catch(_){}
  const rotor=$("rotor"), crowd=$("visitors-layer"), world=$("world"), assist=$("assist"), pauseButton=$("pause");
  const NS="http://www.w3.org/2000/svg";
  let paused=false,assistEnabled=false,assistHeld=false,pointerId=null,lastPointerAngle=null;
  let speed=0,turnProgress=0,last=performance.now(),lastUI=0,lastSave=0;
  let guests=[],arrivalTimes=[];
  const route=[{x:355,y:245},{x:415,y:278},{x:465,y:310},{x:500,y:325},{x:540,y:337},{x:590,y:360},{x:655,y:383}];
  const costs=()=>({blades:Math.floor(25*Math.pow(1.55,s.blades)),motor:Math.floor(60*Math.pow(1.8,s.motors)),entrance:Math.floor(80*Math.pow(1.65,s.entrance))});
  const fmt=n=>Math.floor(n).toLocaleString();
  function save(){try{localStorage.setItem(SAVE,JSON.stringify(s));}catch(_){}}
  function ui(){
    const c=costs();
    $("cash").textContent=fmt(s.cash); $("visitors").textContent=fmt(s.visitors);
    arrivalTimes=arrivalTimes.filter(t=>performance.now()-t<60000);
    $("rate").textContent=fmt(arrivalTimes.length);
    $("humanity").textContent=(s.visitors/8000000000*100).toFixed(6)+"%";
    $("blades-cost").textContent=fmt(c.blades); $("motor-cost").textContent=fmt(c.motors); $("entrance-cost").textContent=fmt(c.entrance);
    $("blades").disabled=s.cash<c.blades; $("motor").disabled=s.cash<c.motor; $("entrance").disabled=s.cash<c.entrance;
    $("boost").disabled=s.cash<100||Date.now()<s.boostUntil;
    $("boost").querySelector("small").textContent=Date.now()<s.boostUntil?Math.ceil((s.boostUntil-Date.now())/1000)+"s":"100";
    assist.setAttribute("aria-pressed",String(assistEnabled));
  }
  function say(message){
    const el=$("float"); el.textContent=message; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  }
  function makeGuest(){
    const g=document.createElementNS(NS,"g");
    g.setAttribute("fill","#111");g.setAttribute("stroke","#111");g.setAttribute("stroke-linecap","round");
    const head=document.createElementNS(NS,"circle");head.setAttribute("cy","-10");head.setAttribute("r","5.5");
    const body=document.createElementNS(NS,"path");body.setAttribute("d","M0 -3 L0 10 M0 2 L-6 7 M0 2 L6 7 M0 10 L-4 18 M0 10 L4 18");body.setAttribute("fill","none");body.setAttribute("stroke-width","3.5");
    g.append(head,body);crowd.appendChild(g);return g;
  }
  function spawnGuest(){
    if(guests.length>=18)return;
    const node=makeGuest(); const guest={node,progress:0,duration:3.2+Math.random()*.8};
    guests.push(guest);positionGuest(guest);
  }
  function positionGuest(guest){
    const scaled=guest.progress*(route.length-1),i=Math.min(route.length-2,Math.floor(scaled)),t=scaled-i;
    const a=route[i],b=route[i+1],x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
    const bob=Math.sin(guest.progress*route.length*Math.PI*2)*1.4;
    guest.node.setAttribute("transform",`translate(${x} ${y+bob}) scale(.85)`);
  }
  function admitGuest(guest){
    s.visitors++;s.cash+=1+s.blades*.12;arrivalTimes.push(performance.now());
    guest.node.remove();say("+ "+fmt(1+s.blades*.12)+" coins");ui();
  }
  function rotate(degrees){
    s.angle=(s.angle+degrees)%360000;
    rotor.setAttribute("transform",`translate(510 310) rotate(${s.angle})`);
  }
  function addSpeed(amount){speed=Math.min(520,speed+amount*(1+s.blades*.05)*(Date.now()<s.boostUntil?1.4:1));}
  function pointerAngle(e){const r=world.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))*180/Math.PI;}
  world.addEventListener("pointerdown",e=>{
    if(paused)return;pointerId=e.pointerId;lastPointerAngle=pointerAngle(e);
    world.setPointerCapture(pointerId);world.classList.add("dragging");
  });
  world.addEventListener("pointermove",e=>{
    if(e.pointerId!==pointerId||lastPointerAngle===null)return;
    const a=pointerAngle(e);let d=a-lastPointerAngle;if(d>180)d-=360;if(d< -180)d+=360;
    lastPointerAngle=a;addSpeed(Math.abs(d)*2.2);
  });
  function endPointer(e){if(e.pointerId!==pointerId)return;pointerId=null;lastPointerAngle=null;world.classList.remove("dragging");}
  world.addEventListener("pointerup",endPointer);world.addEventListener("pointercancel",endPointer);
  world.addEventListener("lostpointercapture",()=>{pointerId=null;lastPointerAngle=null;world.classList.remove("dragging");});
  $("spin").addEventListener("click",()=>addSpeed(190));
  $("blades").addEventListener("click",()=>{const c=costs().blades;if(s.cash<c)return;s.cash-=c;s.blades++;ui();save();});
  $("motor").addEventListener("click",()=>{const c=costs().motors;if(s.cash<c)return;s.cash-=c;s.motors++;ui();save();});
  $("entrance").addEventListener("click",()=>{const c=costs().entrance;if(s.cash<c)return;s.cash-=c;s.entrance++;ui();save();});
  $("boost").addEventListener("click",()=>{if(s.cash<100||Date.now()<s.boostUntil)return;s.cash-=100;s.boostUntil=Date.now()+30000;addSpeed(250);ui();save();});
  assist.addEventListener("click",()=>{assistEnabled=!assistEnabled;ui();});
  function setPaused(v){paused=v;$("paused-cover").hidden=!v;pauseButton.textContent=v?"▶":"Ⅱ";pauseButton.setAttribute("aria-label",v?"Resume game":"Pause game");if(v)assistHeld=false;}
  pauseButton.addEventListener("click",()=>setPaused(!paused));$("resume").addEventListener("click",()=>setPaused(false));
  window.addEventListener("keydown",e=>{if(e.code==="Space"&&assistEnabled&&!paused&&!e.repeat){e.preventDefault();assistHeld=true;}if(e.code==="Escape")setPaused(!paused);});
  window.addEventListener("keyup",e=>{if(e.code==="Space")assistHeld=false;});window.addEventListener("blur",()=>assistHeld=false);
  function frame(now){
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(!paused){
      if(assistHeld)speed=Math.min(520,speed+170*dt);
      else if(s.motors>0)speed=Math.min(520,speed+(24+s.motors*26)*dt);
      else speed=Math.max(0,speed-65*dt);
      if(speed>0.5){
        rotate(speed*dt);turnProgress+=speed*dt*(1+s.entrance*.15);
        while(turnProgress>=300){turnProgress-=300;spawnGuest();}
      }
      for(let i=guests.length-1;i>=0;i--){
        const g=guests[i];g.progress+=dt/g.duration;positionGuest(g);
        if(g.progress>=1){admitGuest(g);guests.splice(i,1);}
      }
      if(now-lastUI>200){ui();lastUI=now;}
      if(now-lastSave>3000){save();lastSave=now;}
    }
    requestAnimationFrame(frame);
  }
  ui();requestAnimationFrame(frame);window.addEventListener("beforeunload",save);
})();