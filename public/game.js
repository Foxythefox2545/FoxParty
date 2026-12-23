(() => {
  const $ = id => document.getElementById(id);
  const socket = typeof io === "function" ? io({ autoConnect: false }) : null;
  const canvas = $("game-canvas");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0a1d32");
  scene.fog = new THREE.Fog("#0a1d32", 17, 42);
  const camera = new THREE.PerspectiveCamera(48, 1, .1, 100);
  camera.position.set(0, 10, 15);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.HemisphereLight(0xbdeeff, 0x23344c, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-5, 12, 8); sun.castShadow = true; scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, .55, 64), new THREE.MeshStandardMaterial({color:"#163957",roughness:.82}));
  floor.position.y = -.35; floor.receiveShadow = true; scene.add(floor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(12.8,.12,8,80),new THREE.MeshStandardMaterial({color:"#5be0ff",emissive:"#126080",emissiveIntensity:.7}));
  ring.rotation.x=Math.PI/2; ring.position.y=-.02; scene.add(ring);
  const grid = new THREE.GridHelper(25,25,"#2b6684","#1b4562"); grid.position.y=-.06; scene.add(grid);
  const obstacles = new THREE.Group(); scene.add(obstacles);
  const playerMeshes = new Map();
  const pancakeMeshes = [];
  let myId = null, roomCode = null, hostId = null, selectedMode = "wobble";
  let isOnline = false, started = false, endAt = 0, score = 0, lastScoreAt = 0;
  let local = {x:0,z:0,y:0,vy:0,rot:0};
  const keys = new Set(), touch = {x:0,z:0,jump:false};
  const material = color => new THREE.MeshStandardMaterial({color,roughness:.5,metalness:.03});
  const makeAvatar = color => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.48,.65,5,10), material(color));
    body.position.y=.85; body.castShadow=true; group.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(.31,16,12),material("#f1f6ff"));
    belly.scale.set(1,.8,.42); belly.position.set(0,.82,.39); group.add(belly);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.42,20,16),material(color));
    head.position.y=1.55; head.castShadow=true; group.add(head);
    const earGeo = new THREE.ConeGeometry(.16,.48,5);
    for(const x of [-.25,.25]){const ear=new THREE.Mesh(earGeo,material(color));ear.position.set(x,1.94,0);ear.rotation.z=x<0?.16:-.16;group.add(ear);}
    const eyeMat=material("#10243a");
    for(const x of [-.14,.14]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),eyeMat);eye.position.set(x,1.58,.37);group.add(eye);}
    const tail=new THREE.Mesh(new THREE.ConeGeometry(.22,.62,8),material(color));tail.position.set(0,.68,-.57);tail.rotation.x=-1.05;group.add(tail);
    group.userData.body=body; return group;
  };
  function addPlayer(p) {
    let obj=playerMeshes.get(p.id);
    if(!obj){obj=makeAvatar(p.color);scene.add(obj);playerMeshes.set(p.id,obj);}
    obj.position.set(p.x,p.y,p.z);obj.rotation.z=Math.sin(performance.now()*.008+p.x)*p.wobble*.22;
    obj.userData.body.rotation.z=Math.sin(performance.now()*.01)*p.wobble*.12;
  }
  function clearObstacles(){while(obstacles.children.length){const o=obstacles.children.pop();o.geometry?.dispose();}}
  function buildMode(mode){
    selectedMode=mode; clearObstacles();
    for(const p of pancakeMeshes){scene.remove(p);p.geometry.dispose();} pancakeMeshes.length=0;
    if(mode==="wobble"){
      for(let i=0;i<8;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(1.6,.38,1.6),material(i%2?"#ffbb58":"#53cfff"));b.position.set(Math.sin(i*1.7)*5,.35,-7+i*2);b.rotation.y=i*.4;b.castShadow=true;obstacles.add(b);}
      for(let i=0;i<5;i++){const post=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,1.7,12),material("#ff718f"));post.position.set(Math.cos(i*1.25)*6,.8,Math.sin(i*1.25)*6);obstacles.add(post);}
    } else if(mode==="bumper"){
      for(let i=0;i<10;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.7,16,12),material(i%2?"#ff718f":"#ffbd55"));b.position.set(Math.sin(i*2.4)*7,.6,Math.cos(i*2.4)*7);obstacles.add(b);}
    } else {
      for(let i=0;i<12;i++){const p=new THREE.Mesh(new THREE.TorusGeometry(.35,.15,8,18),material("#ffca72"));p.rotation.x=Math.PI/2;p.position.set((Math.random()-.5)*18,.35+Math.random()*1.5,(Math.random()-.5)*18);p.userData.spin=Math.random()*.04;scene.add(p);pancakeMeshes.push(p);}
    }
    $("mode-title").textContent=mode==="wobble"?"Wobble Run":mode==="bumper"?"Bumper Buddies":"Pancake Panic";
  }
  buildMode("wobble");
  function resize(){const r=canvas.getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/Math.max(1,r.height);camera.updateProjectionMatrix();}
  new ResizeObserver(resize).observe(canvas); resize();
  function setMessage(msg){$("lobby-message").textContent=msg;}
  function connect(){if(!socket)return; if(!socket.connected)socket.connect();}
  function joinResult(result){if(!result?.ok){setMessage(result?.error||"Could not connect.");return;}roomCode=result.code;isOnline=true;$("connection").textContent="WI-FI CONNECTED";$("room-pill").textContent="ROOM "+roomCode;$("room-pill").classList.remove("hidden");setMessage("Room "+roomCode+" is ready. Share the code with your friends!");}
  if(socket){
    socket.on("connect",()=>{myId=socket.id;});
    socket.on("connect_error",()=>setMessage("Can't reach the game host. Check the Wi-Fi address and try again."));
    socket.on("room:state",state=>{
      roomCode=state.code;hostId=state.hostId;started=state.started;
      $("player-count").textContent=state.players.length+" / 16";
      $("player-list").innerHTML="";
      for(const p of state.players){addPlayer(p);const li=document.createElement("li");const dot=document.createElement("span");dot.className="player-dot";dot.style.background=p.color;li.append(dot,document.createTextNode(p.name));if(p.id===state.hostId){const b=document.createElement("b");b.textContent="HOST";li.append(b);} $("player-list").append(li);}
      for(const [id,obj] of playerMeshes){if(!state.players.some(p=>p.id===id)){scene.remove(obj);playerMeshes.delete(id);}}
      if(!started){$("start-game").textContent="START GAME";}
    });
    socket.on("notice",setMessage);
    socket.on("game:started",data=>{started=true;endAt=data.roundEndsAt;buildMode(data.mode);setMessage("GO GO GO! Have a ridiculous round.");});
    socket.on("game:ended",data=>{started=false;setMessage("Round over! Winner: "+data.winner+" — press START GAME for another round.");});
  }
  $("create-room").onclick=()=>{if(!socket)return setMessage("Multiplayer needs the Node.js host.");connect();socket.once("connect",()=>socket.emit("room:create",{name:$("player-name").value},joinResult));if(socket.connected)socket.emit("room:create",{name:$("player-name").value},joinResult);};
  $("join-room").onclick=()=>{if(!socket)return;connect();const join=()=>socket.emit("room:join",{name:$("player-name").value,code:$("room-code").value},joinResult);if(socket.connected)join();else socket.once("connect",join);};
  $("start-game").onclick=()=>{if(isOnline){if(!socket?.connected)return setMessage("Not connected to the room.");if(socket.id!==hostId)return setMessage("Only the room host can start the game.");socket.emit("game:start",{mode:selectedMode},r=>{if(!r?.ok)setMessage(r?.error||"Could not start.");});}else{started=true;endAt=Date.now()+90000;score=0;setMessage("Solo practice started. Go have fun!");}};
  $("practice").onclick=()=>{isOnline=false;started=true;endAt=Date.now()+90000;score=0;local={x:0,z:0,y:0,vy:0,rot:0};setMessage("Solo practice! Try to beat your best score.");$("connection").textContent="OFFLINE PRACTICE";$("room-pill").classList.add("hidden");};
  document.querySelectorAll(".mode-card").forEach(btn=>btn.onclick=()=>{document.querySelectorAll(".mode-card").forEach(x=>x.classList.remove("selected"));btn.classList.add("selected");buildMode(btn.dataset.mode);});
  window.addEventListener("keydown",e=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase());});
  window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  document.querySelectorAll("[data-dir]").forEach(btn=>{const d=btn.dataset.dir;const map={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};const begin=e=>{e.preventDefault();touch.x=map[d][0];touch.z=map[d][1];};const end=()=>{touch.x=0;touch.z=0;};btn.addEventListener("pointerdown",begin);btn.addEventListener("pointerup",end);btn.addEventListener("pointerleave",end);});
  $("jump").addEventListener("pointerdown",()=>touch.jump=true);$("jump").addEventListener("pointerup",()=>touch.jump=false);$("jump").addEventListener("pointerleave",()=>touch.jump=false);
  function inputState(){let dx=touch.x+(keys.has("a")||keys.has("arrowleft")?-1:0)+(keys.has("d")||keys.has("arrowright")?1:0);let dz=touch.z+(keys.has("w")||keys.has("arrowup")?-1:0)+(keys.has("s")||keys.has("arrowdown")?1:0);return {dx:Math.max(-1,Math.min(1,dx)),dz:Math.max(-1,Math.min(1,dz)),jump:touch.jump||keys.has(" ")};}
  let lastSend=0;
  function animate(now){
    requestAnimationFrame(animate);
    const inp=inputState();
    if(started){
      if(isOnline&&socket?.connected&&now-lastSend>45){socket.emit("player:input",inp);lastSend=now;}
      else if(!isOnline){const l=Math.hypot(inp.dx,inp.dz)||1;local.x+=inp.dx/l*.16;local.z+=inp.dz/l*.16;if(inp.jump&&local.y<=.01)local.vy=.22;local.vy-=.012;local.y=Math.max(0,local.y+local.vy);if(local.y===0)local.vy=0;local.x=Math.max(-11,Math.min(11,local.x));local.z=Math.max(-11,Math.min(11,local.z));}
      if(!isOnline){let obj=playerMeshes.get("solo");if(!obj){obj=makeAvatar("#5be0ff");scene.add(obj);playerMeshes.set("solo",obj);}obj.position.set(local.x,local.y,local.z);obj.rotation.z=Math.sin(now*.012)*Math.hypot(inp.dx,inp.dz)*.2;
        if(selectedMode==="pancake"&&now-lastScoreAt>250){for(let i=pancakeMeshes.length-1;i>=0;i--){if(pancakeMeshes[i].position.distanceTo(obj.position)<1.2){scene.remove(pancakeMeshes[i]);pancakeMeshes.splice(i,1);score+=10;$("score").textContent=score;lastScoreAt=now;}}}
        if(selectedMode==="wobble"&&Math.abs(local.x)<1.8&&local.z<-6){score+=1;$("score").textContent=score;}
      }
      const left=Math.max(0,Math.ceil((endAt-Date.now())/1000));$("timer").innerHTML=left+"<span>s</span>";
      if(left===0&&!isOnline){started=false;setMessage("Practice round finished! Score: "+score);}
    }
    for(const p of pancakeMeshes)p.rotation.z+=p.userData.spin;
    camera.position.x+=(local.x*.22-camera.position.x)*.025;camera.lookAt(local.x*.18,0,0);
    renderer.render(scene,camera);
  }
  requestAnimationFrame(animate);
  if(!socket){$("connection").textContent="SOLO MODE";}
})();
