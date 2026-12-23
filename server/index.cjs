const path = require("node:path");
const http = require("node:http");
const express = require("express");
const { Server } = require("socket.io");
const app = express(), server = http.createServer(app);
const io = new Server(server,{cors:{origin:false},maxHttpBufferSize:1e5});
const PORT=process.env.PORT||3000,rooms=new Map();
app.use(express.static(path.join(__dirname,"..","public")));
app.get("/health",(_req,res)=>res.json({ok:true,game:"FOX PARTY",rooms:rooms.size}));
function cleanName(v){return String(v||"Player").replace(/[^\p{L}\p{N} _-]/gu,"").trim().slice(0,16)||"Player"}
function cleanColor(v){const c=String(v||"").toLowerCase();return /^#[0-9a-f]{6}$/.test(c)?c:"#55d8ff"}
function makeCode(){const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";let s="";for(let i=0;i<5;i++)s+=chars[Math.floor(Math.random()*chars.length)];return s}
function players(r){return [...r.players.values()].map(p=>({id:p.id,name:p.name,color:p.color,x:p.x,z:p.z,y:p.y,score:p.score,wobble:p.wobble,ready:p.ready}))}
function snapshot(r){io.to(r.code).emit("room:state",{code:r.code,hostId:r.hostId,mode:r.mode,started:r.started,roundEndsAt:r.roundEndsAt,players:players(r)})}
function addPlayer(s,r,name,color){s.join(r.code);s.data.room=r.code;r.players.set(s.id,{id:s.id,name:cleanName(name),color:cleanColor(color),x:(Math.random()-.5)*3,z:(Math.random()-.5)*3,y:0,vx:0,vy:0,vz:0,score:0,wobble:0,ready:false});snapshot(r)}
io.on("connection",s=>{
s.on("room:create",({name,color}={},done=()=>{})=>{let code=makeCode();while(rooms.has(code))code=makeCode();const r={code,hostId:s.id,mode:"wobble",started:false,roundEndsAt:0,players:new Map()};rooms.set(code,r);addPlayer(s,r,name,color);done({ok:true,code})});
s.on("room:join",({code,name,color}={},done=()=>{})=>{code=String(code||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,5);const r=rooms.get(code);if(!r)return done({ok:false,error:"Room not found. Check the code."});if(r.players.size>=16)return done({ok:false,error:"Room full (16 players)."});addPlayer(s,r,name,color);done({ok:true,code});io.to(code).emit("notice",cleanName(name)+" joined the party!")});
s.on("player:input",i=>{const r=rooms.get(s.data.room),p=r?.players.get(s.id);if(!p||!r.started||!i)return;let dx=Math.max(-1,Math.min(1,Number(i.dx)||0)),dz=Math.max(-1,Math.min(1,Number(i.dz)||0)),l=Math.hypot(dx,dz)||1;p.vx=dx/l*.18;p.vz=dz/l*.18;if(i.jump&&p.y<=.01)p.vy=.22});
s.on("player:score",n=>{const r=rooms.get(s.data.room),p=r?.players.get(s.id);if(r&&p&&r.started)p.score+=Math.max(0,Math.min(10,Number(n)||0))});
s.on("game:start",({mode}={},done=()=>{})=>{const r=rooms.get(s.data.room);if(!r||r.hostId!==s.id)return done({ok:false,error:"Only the host can start."});r.mode=["wobble","bumper","pancake","gem","lava","hoops"].includes(mode)?mode:"wobble";r.started=true;r.roundEndsAt=Date.now()+90000;for(const p of r.players.values()){p.x=(Math.random()-.5)*5;p.z=(Math.random()-.5)*5;p.y=p.vx=p.vy=p.vz=p.score=p.wobble=0}io.to(r.code).emit("game:started",{mode:r.mode,roundEndsAt:r.roundEndsAt});snapshot(r);done({ok:true})});
s.on("disconnect",()=>{const r=rooms.get(s.data.room);if(!r)return;r.players.delete(s.id);if(!r.players.size)rooms.delete(r.code);else{if(r.hostId===s.id)r.hostId=r.players.keys().next().value;snapshot(r);io.to(r.code).emit("notice","A player left the party.")}});
});
setInterval(()=>{for(const [code,r]of rooms){if(!r.started)continue;for(const p of r.players.values()){p.x+=p.vx;p.z+=p.vz;p.vx*=.82;p.vz*=.82;p.vy-=.012;p.y=Math.max(0,p.y+p.vy);if(!p.y)p.vy=0;p.x=Math.max(-11,Math.min(11,p.x));p.z=Math.max(-11,Math.min(11,p.z));p.wobble=Math.min(1,Math.abs(p.vx)+Math.abs(p.vz))}if(Date.now()>=r.roundEndsAt){r.started=false;const winner=[...r.players.values()].sort((a,b)=>b.score-a.score)[0];io.to(code).emit("game:ended",{winner:winner?.name||"Nobody",scores:players(r)})}snapshot(r)}},50);
server.listen(PORT,"0.0.0.0",()=>console.log("FOX PARTY listening on http://0.0.0.0:"+PORT));
