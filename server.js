const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 4173);
const ROOT = __dirname;
const rooms = new Map();
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

function send(ws, message) {
  if (!ws.destroyed) ws.write(encodeFrame(JSON.stringify(message)));
}
function broadcast(room, message, exceptId = null) {
  for (const [id, client] of room.clients) if (id !== exceptId) send(client.socket, message);
}
function makeRoomCode() {
  let code;
  do code = crypto.randomBytes(3).toString('hex').slice(0, 6).toUpperCase(); while (rooms.has(code));
  return code;
}
function leaveRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  if (!room) return;
  room.clients.delete(client.id);
  broadcast(room, { type: 'playerLeft', id: client.id });
  if (!room.clients.size) rooms.delete(client.roomCode);
  client.roomCode = null;
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/ws')) return;
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname); } catch { res.writeHead(400); res.end('Bad request'); return; }
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.resolve(ROOT, `.${pathname}`);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(filePath).pipe(res);
});

function encodeFrame(text) {
  const payload = Buffer.from(text);
  if (payload.length < 126) return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
  if (payload.length < 65536) { const header = Buffer.alloc(4); header[0] = 0x81; header[1] = 126; header.writeUInt16BE(payload.length, 2); return Buffer.concat([header, payload]); }
  const header = Buffer.alloc(10); header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(payload.length), 2); return Buffer.concat([header, payload]);
}
function parseFrames(client, incoming) {
  client.buffer = Buffer.concat([client.buffer, incoming]);
  while (client.buffer.length >= 2) {
    const first = client.buffer[0], second = client.buffer[1], opcode = first & 0x0f, masked = (second & 0x80) !== 0;
    let length = second & 0x7f, offset = 2;
    if (length === 126) { if (client.buffer.length < 4) return; length = client.buffer.readUInt16BE(2); offset = 4; }
    else if (length === 127) { if (client.buffer.length < 10) return; length = Number(client.buffer.readBigUInt64BE(2)); offset = 10; }
    const maskEnd = offset + (masked ? 4 : 0); if (client.buffer.length < maskEnd + length) return;
    const mask = masked ? client.buffer.subarray(offset, maskEnd) : null, payloadStart = maskEnd, payload = Buffer.from(client.buffer.subarray(payloadStart, payloadStart + length));
    client.buffer = client.buffer.subarray(payloadStart + length);
    if (masked && mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
    if (opcode === 0x8) { client.socket.end(); return; }
    if (opcode === 0x9) { client.socket.write(Buffer.from([0x8a, payload.length, ...payload])); continue; }
    if (opcode === 0x1) handleMessage(client, payload.toString());
  }
}
function handleMessage(client, raw) {
  let message;
  try { message = JSON.parse(raw); } catch { return; }
  if (message.type === 'createRoom') {
    leaveRoom(client); const code = makeRoomCode(); const room = { code, clients: new Map() };
    rooms.set(code, room); room.clients.set(client.id, client); client.roomCode = code; send(client.socket, { type: 'roomCreated', code, id: client.id }); return;
  }
  if (message.type === 'joinRoom') {
    const code = String(message.code || '').trim().toUpperCase(), room = rooms.get(code);
    if (!room) return send(client.socket, { type: 'error', message: 'ROOM NOT FOUND' });
    if (room.clients.size >= 8) return send(client.socket, { type: 'error', message: 'ROOM FULL' });
    leaveRoom(client); client.roomCode = code; room.clients.set(client.id, client);
    send(client.socket, { type: 'roomJoined', code, id: client.id, players: [...room.clients.values()].filter(item => item.id !== client.id && item.state).map(item => item.state) });
    broadcast(room, { type: 'playerJoined', player: { id: client.id, name: message.name || 'RECRUIT' } }, client.id); return;
  }
  if (message.type === 'state' && client.roomCode) {
    const room = rooms.get(client.roomCode); if (!room) return;
    client.state = { ...message.state, id: client.id }; broadcast(room, { type: 'playerState', player: client.state }, client.id);
  }
}
server.on('upgrade', (req, socket) => {
  if (req.url !== '/ws' || !req.headers['sec-websocket-key']) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const client = { id: crypto.randomUUID(), socket, roomCode: null, state: null, buffer: Buffer.alloc(0) };
  send(socket, { type: 'welcome', id: client.id }); socket.on('data', data => parseFrames(client, data)); socket.on('close', () => leaveRoom(client)); socket.on('error', () => leaveRoom(client));
});

server.listen(PORT, () => console.log(`Iron March server running at http://localhost:${PORT}`));
