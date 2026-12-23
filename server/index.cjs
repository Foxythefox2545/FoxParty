const path = require("node:path");
const http = require("node:http");
const express = require("express");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false }, maxHttpBufferSize: 1e5 });
const PORT = process.env.PORT || 3000;
const rooms = new Map();

app.use(express.static(path.join(__dirname, "..", "public")));
app.get("/health", (_req, res) => res.json({ ok: true, game: "FOX PARTY", rooms: rooms.size }));

function cleanName(value) {
  return String(value || "Player").replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 16) || "Player";
}
function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}
function publicPlayers(room) {
  return [...room.players.values()].map(p => ({
    id: p.id, name: p.name, color: p.color, x: p.x, z: p.z, y: p.y,
    score: p.score, wobble: p.wobble, ready: p.ready
  }));
}
function snapshot(code, room) {
  io.to(code).emit("room:state", {
    code, hostId: room.hostId, mode: room.mode, started: room.started,
    roundEndsAt: room.roundEndsAt, players: publicPlayers(room)
  });
}
function sendNotice(code, message) { io.to(code).emit("notice", message); }

io.on("connection", socket => {
  socket.on("room:create", ({ name } = {}, done = () => {}) => {
    let code = makeCode();
    while (rooms.has(code)) code = makeCode();
    const room = { code, hostId: socket.id, mode: "wobble", started: false, roundEndsAt: 0, players: new Map() };
    rooms.set(code, room);
    addPlayer(socket, room, name);
    done({ ok: true, code });
  });

  socket.on("room:join", ({ code, name } = {}, done = () => {}) => {
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    const room = rooms.get(code);
    if (!room) return done({ ok: false, error: "Room not found. Check the code." });
    if (room.players.size >= 16) return done({ ok: false, error: "This room is full (16 players)." });
    addPlayer(socket, room, name);
    done({ ok: true, code });
    sendNotice(code, socket.data.player.name + " joined the party!");
  });

  socket.on("player:input", input => {
    const room = rooms.get(socket.data.room);
    const player = room?.players.get(socket.id);
    if (!player || !room.started || !input) return;
    const dx = Math.max(-1, Math.min(1, Number(input.dx) || 0));
    const dz = Math.max(-1, Math.min(1, Number(input.dz) || 0));
    const len = Math.hypot(dx, dz) || 1;
    player.vx = dx / len * 0.18;
    player.vz = dz / len * 0.18;
    if (input.jump && player.y <= 0.01) player.vy = 0.22;
  });

  socket.on("player:ready", () => {
    const room = rooms.get(socket.data.room);
    const player = room?.players.get(socket.id);
    if (player) { player.ready = !player.ready; snapshot(room.code, room); }
  });

  socket.on("game:start", ({ mode } = {}, done = () => {}) => {
    const room = rooms.get(socket.data.room);
    if (!room || room.hostId !== socket.id) return done({ ok: false, error: "Only the host can start." });
    room.mode = ["wobble", "bumper", "pancake"].includes(mode) ? mode : "wobble";
    room.started = true;
    room.roundEndsAt = Date.now() + 90000;
    for (const p of room.players.values()) {
      p.x = (Math.random() - .5) * 5; p.z = (Math.random() - .5) * 5;
      p.y = 0; p.vx = 0; p.vy = 0; p.vz = 0; p.score = 0; p.wobble = 0;
    }
    io.to(room.code).emit("game:started", { mode: room.mode, roundEndsAt: room.roundEndsAt });
    snapshot(room.code, room);
    done({ ok: true });
  });

  socket.on("player:score", amount => {
    const room = rooms.get(socket.data.room);
    const player = room?.players.get(socket.id);
    if (!room || !player || !room.started) return;
    player.score += Math.max(0, Math.min(1, Number(amount) || 0));
  });

  socket.on("disconnect", () => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return;
    room.players.delete(socket.id);
    if (!room.players.size) rooms.delete(code);
    else {
      if (room.hostId === socket.id) room.hostId = room.players.keys().next().value;
      snapshot(code, room);
      sendNotice(code, "A player left the party.");
    }
  });
});

function addPlayer(socket, room, name) {
  socket.join(room.code);
  socket.data.room = room.code;
  socket.data.player = { name: cleanName(name) };
  const colors = ["#55d8ff", "#ffcb5c", "#ff6f91", "#a78bfa", "#69e6a6", "#ff9f43", "#f7f7ff"];
  room.players.set(socket.id, {
    id: socket.id, name: socket.data.player.name,
    color: colors[room.players.size % colors.length],
    x: (Math.random() - .5) * 3, z: (Math.random() - .5) * 3, y: 0,
    vx: 0, vy: 0, vz: 0, score: 0, wobble: 0, ready: false
  });
  snapshot(room.code, room);
}

setInterval(() => {
  for (const [code, room] of rooms) {
    if (!room.started) continue;
    for (const p of room.players.values()) {
      p.x += p.vx; p.z += p.vz;
      p.vx *= .82; p.vz *= .82;
      p.vy -= .012; p.y = Math.max(0, p.y + p.vy);
      if (p.y === 0) p.vy = 0;
      p.x = Math.max(-11, Math.min(11, p.x));
      p.z = Math.max(-11, Math.min(11, p.z));
      p.wobble = Math.min(1, Math.abs(p.vx) + Math.abs(p.vz));
    }
    const now = Date.now();
    if (now >= room.roundEndsAt) {
      room.started = false;
      const winner = [...room.players.values()].sort((a,b) => b.score - a.score)[0];
      io.to(code).emit("game:ended", { winner: winner?.name || "Nobody", scores: publicPlayers(room) });
    }
    snapshot(code, room);
  }
}, 50);

server.listen(PORT, "0.0.0.0", () => console.log("FOX PARTY listening on http://0.0.0.0:" + PORT));
