(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const SAVE = "turny-twisty-play-save-v1";
  const fresh = () => ({cash:0,visitors:0,blades:0,motors:0,entrance:0,angle:0,flywheel:0,boostUntil:0,totalSpins:0});
  let s = fresh();
  try { const old = JSON.parse(localStorage.getItem(SAVE) || "null"); if (old && typeof old === "object") for (const k of Object.keys(s)) if (Number.isFinite(old[k]) && old[k] >= 0) s[k] = old[k]; } catch (_) {}
  const rotor = $("rotor"), world = $("world"), assistButton = $("assist"), pauseButton = $("pause");
  let paused = false, assistEnabled = false, assistHeld = false, pointerId = null, previousAngle = null, speed = 0, lastFrame = performance.now(), lastRender = 0, lastSave = 0, boostUsed = false;
  const costs = () => ({blades:Math.floor(25*Math.pow(1.55,s.blades)),motor:Math.floor(60*Math.pow(1.8,s.motors)),entrance:Math.floor(80*Math.pow(1.65,s.entrance))});
  const number = n => Math.floor(n).toLocaleString();
  function save(){ try{localStorage.setItem(SAVE,JSON.stringify(s));}catch(_){} }
  function update(){
    const c=costs();
    $("cash").textContent=number(s.cash);
    $("visitors").textContent=number(s.visitors);
    $("rate").textContent=number(s.motors*s.entrance*60);
    $("humanity").textContent=(s.visitors/8000000000*100).toFixed(6)+"%";
    $("blades-cost").textContent=number(c.blades);
    $("motor-cost").textContent=number(c.motor);
    $("entrance-cost").textContent=number(c.entrance);
    $("blades").disabled=s.cash<c.blades;
    $("motor").disabled=s.cash<c.motor;
    $("entrance").disabled=s.cash<c.entrance;
    $("boost").disabled=Date.now()<s.boostUntil || s.cash<100;
    $("boost").querySelector("small").textContent=Date.now()<s.boostUntil?Math.ceil((s.boostUntil-Date.now())/1000)+"s":"100";
    assistButton.setAttribute("aria-pressed",String(assistEnabled));
  }
  function popup(message){
    const el=$("float"); el.textContent=message; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  }
  function admit(amount){
    const count=Math.max(0,Math.floor(amount));
    if(!count)return;
    s.visitors+=count; s.cash+=count*(1+s.blades*.12);
    popup("+"+number(count)+" visitors"); update();
  }
  function spin(degrees,manual=true){
    if(!Number.isFinite(degrees)||Math.abs(degrees)<.03)return;
    const gear=1+s.blades*.05, boost=Date.now()<s.boostUntil?1.4:1;
    speed=Math.min(520,speed+Math.abs(degrees)*2.0*gear*boost);
    s.angle=(s.angle+degrees*gear)%360000;
    s.flywheel=Math.min(100,s.flywheel+Math.abs(degrees)*.28);
    rotor.setAttribute("transform","translate(510 310) rotate("+s.angle+")");
    if(manual){
      const visitors=Math.max(1,Math.floor(Math.abs(degrees)/45*(1+s.blades*.18)*(1+s.entrance)));
      admit(visitors); s.totalSpins++;
    }
  }
  function pointerAngle(e){
    const r=world.getBoundingClientRect();
    return Math.atan2(e.clientY-(r.top+r.height*.49),e.clientX-(r.left+r.width*.51))*180/Math.PI;
  }
  world.addEventListener("pointerdown",e=>{
    if(paused)return;
    pointerId=e.pointerId; previousAngle=pointerAngle(e);
    world.setPointerCapture(pointerId); world.classList.add("dragging");
  });
  world.addEventListener("pointermove",e=>{
    if(e.pointerId!==pointerId||previousAngle===null)return;
    const a=pointerAngle(e); let d=a-previousAngle;
    if(d>180)d-=360; if(d< -180)d+=360;
    previousAngle=a; spin(d,true);
  });
  function endPointer(e){if(e.pointerId!==pointerId)return;pointerId=null;previousAngle=null;world.classList.remove("dragging");}
  world.addEventListener("pointerup",endPointer); world.addEventListener("pointercancel",endPointer); world.addEventListener("lostpointercapture",()=>{pointerId=null;previousAngle=null;world.classList.remove("dragging");});
  $("spin").addEventListener("click",()=>spin(45*(1+s.blades*.1)*(1+s.entrance),true));
  $("blades").addEventListener("click",()=>{const c=costs().blades;if(s.cash<c)return;s.cash-=c;s.blades++;update();save();});
  $("motor").addEventListener("click",()=>{const c=costs().motor;if(s.cash<c)return;s.cash-=c;s.motors++;update();save();});
  $("entrance").addEventListener("click",()=>{const c=costs().entrance;if(s.cash<c)return;s.cash-=c;s.entrance++;update();save();});
  $("boost").addEventListener("click",()=>{if(s.cash<100||Date.now()<s.boostUntil)return;s.cash-=100;s.boostUntil=Date.now()+30000;speed*=1.4;update();save();});
  assistButton.addEventListener("click",()=>{assistEnabled=!assistEnabled;update();});
  function pause(value){paused=value;$("paused-cover").hidden=!paused;pauseButton.textContent=paused?"▶":"Ⅱ";pauseButton.setAttribute("aria-label",paused?"Resume game":"Pause game");if(paused){assistHeld=false;}}
  pauseButton.addEventListener("click",()=>pause(!paused)); $("resume").addEventListener("click",()=>pause(false));
  window.addEventListener("keydown",e=>{
    if(e.code==="Space"&&!e.repeat&&assistEnabled&&!paused&&!/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)){e.preventDefault();assistHeld=true;}
    if(e.code==="Escape")pause(!paused);
  });
  window.addEventListener("keyup",e=>{if(e.code==="Space")assistHeld=false;});
  window.addEventListener("blur",()=>{assistHeld=false;});
  function frame(now){
    const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now;
    if(!paused){
      if(assistHeld){speed=Math.min(520,speed+180*dt);s.flywheel=Math.min(100,s.flywheel+9*dt);}
      else if(s.motors){speed=Math.min(520,speed+(30+s.motors*24)*dt);}
      else if(s.flywheel>0){speed=Math.max(0,speed-48*dt);s.flywheel=Math.max(0,s.flywheel-6*dt);}
      else speed=Math.max(0,speed-95*dt);
      if(speed>.1){s.angle=(s.angle+speed*dt)%360000;rotor.setAttribute("transform","translate(510 310) rotate("+s.angle+")");}
      if(s.motors>0) {const earned=s.motors*(1+s.entrance)*dt; s.cash+=earned;s.visitors+=earned;}
      if(now-lastRender>200){update();lastRender=now;}
      if(now-lastSave>2500){save();lastSave=now;}
    }
    requestAnimationFrame(frame);
  }
  update();requestAnimationFrame(frame);
  window.addEventListener("beforeunload",save);
})();