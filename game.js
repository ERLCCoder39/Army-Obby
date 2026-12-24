const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const ui = {
  startOverlay: document.getElementById('startOverlay'), startButton: document.getElementById('startButton'),
  coinCount: document.getElementById('coinCount'), stageLabel: document.getElementById('stageLabel'), rankLabel: document.getElementById('rankLabel'), checkpointLabel: document.getElementById('checkpointLabel'),
  timeLabel: document.getElementById('timeLabel'), progressBar: document.getElementById('progressBar'), progressPercent: document.getElementById('progressPercent'),
  healthLabel: document.getElementById('healthLabel'), threatLevel: document.getElementById('threatLevel'), missionTitle: document.getElementById('missionTitle'), missionCopy: document.getElementById('missionCopy'),
  messageToast: document.getElementById('messageToast'), healthBars: document.querySelectorAll('.health-bars i'), powerupButtons: document.querySelectorAll('.powerup-card'),
  devCodeInput: document.getElementById('devCodeInput'), devUnlockButton: document.getElementById('devUnlockButton'), devLockLabel: document.getElementById('devLockLabel'), devStatus: document.getElementById('devStatus'), devPanel: document.getElementById('devPanel'), devStageSelect: document.getElementById('devStageSelect'), devCheckpointSelect: document.getElementById('devCheckpointSelect'), devDeployButton: document.getElementById('devDeployButton'), devRankSelect: document.getElementById('devRankSelect'), devRankButton: document.getElementById('devRankButton'), devFreeFlyToggle: document.getElementById('devFreeFlyToggle'), devGodToggle: document.getElementById('devGodToggle'), devHealButton: document.getElementById('devHealButton'), devCoinsButton: document.getElementById('devCoinsButton'), devRespawnButton: document.getElementById('devRespawnButton'), devExtractButton: document.getElementById('devExtractButton'),
  hostRoomButton: document.getElementById('hostRoomButton'), joinRoomButton: document.getElementById('joinRoomButton'), callSignInput: document.getElementById('callSignInput'), roomCodeInput: document.getElementById('roomCodeInput'), roomCodeLabel: document.getElementById('roomCodeLabel'), networkStatus: document.getElementById('networkStatus'), networkMessage: document.getElementById('networkMessage')
};

const keys = {};
let running = false, cinematic = false, lastTime = 0, elapsed = 0, toastTimer = 0;
let helicopter = null;
const stageJumpVelocities = [-440, -430, -420, -410, -400];
const devFlags = { freeFly: false, godMode: false };
const network = { socket: null, playerId: null, roomCode: '', lastSent: 0, peers: new Map(), color: ['#dfaa32', '#b74e32', '#6d8f7e', '#8b6d9e'][Math.floor(Math.random() * 4)] };
const prices = { speed: 30, fly: 60, health: 90, skip: 150 };
const stageInfo = [
  { title: 'CLEAR THE OBSTACLE COURSE', copy: 'Traverse the range, collect field coins, and report to the flag.', threat: 'LOW' },
  { title: 'ADVANCE UNDER PRESSURE', copy: 'The range gets tighter. Clear every barbed-wire gap and keep your health intact.', threat: 'ELEVATED' },
  { title: 'HEIGHTS TRAINING', copy: 'Climb the staggered platforms and keep your momentum through the wire.', threat: 'HIGH' },
  { title: 'NIGHT RANGE', copy: 'The final approach gets longer, faster, and less forgiving.', threat: 'SEVERE' },
  { title: 'EXTRACTION RUN', copy: 'Clear the last course and signal the helicopter for pickup.', threat: 'CRITICAL' }
];
const rankInfo = [
  { name: 'PRIVATE', allowed: ['speed', 'fly', 'health', 'skip'] },
  { name: 'CORPORAL', allowed: ['speed', 'fly', 'health'] },
  { name: 'SERGEANT', allowed: ['speed', 'health'] },
  { name: 'LIEUTENANT', allowed: ['health'] }
];

const game = {
  stage: 0, rankIndex: 0, coins: 0, health: 2, checkpoint: 0, cameraX: 0, deathFlash: 0,
  power: { speed: 0, fly: 0 },
  player: { x: 85, y: 350, w: 27, h: 42, vx: 0, vy: 0, grounded: false, coyote: 0, spawnX: 85, spawnY: 350 },
  world: null
};

function rect(x, y, w, h, extra = {}) { return { x, y, w, h, ...extra }; }
function buildStage(index) {
  const data = [
    { width: 3150, checkpointXs: [810, 1880], platforms: [rect(0, 465, 430, 75), rect(545, 430, 230, 24), rect(880, 385, 195, 24), rect(1170, 445, 250, 24), rect(1510, 395, 195, 24), rect(1805, 340, 220, 24), rect(2140, 420, 260, 24), rect(2520, 365, 260, 24), rect(2890, 465, 260, 75)], wheels: [{x: 430,y:440,r:31,vx:32,min:370,max:535},{x:1420,y:420,r:27,vx:-38,min:1360,max:1520},{x:2405,y:395,r:27,vx:42,min:2350,max:2520}], coins: [[160,420],[250,420],[610,385],[940,340],[1245,400],[1575,350],[1885,295],[2200,375],[2590,320],[2980,420]], hazards: [[785, 458, 95, 7],[1075,458,95,7],[1705,458,100,7],[2025,458,115,7],[2405,458,115,7],[2780,458,110,7]] },
    { width: 3550, checkpointXs: [920, 2050, 2860], platforms: [rect(0,465,330,75),rect(430,420,190,24),rect(710,350,150,24),rect(1000,430,210,24),rect(1350,375,170,24),rect(1650,315,190,24),rect(2000,420,185,24),rect(2300,360,165,24),rect(2580,300,180,24),rect(2920,410,210,24),rect(3260,465,290,75)], wheels: [{x:330,y:435,r:28,vx:46,min:300,max:430},{x:1210,y:400,r:32,vx:-43,min:1160,max:1360},{x:2185,y:398,r:30,vx:48,min:2140,max:2300},{x:3130,y:430,r:27,vx:-50,min:3060,max:3260}], coins: [[105,420],[500,375],[760,305],[1070,385],[1405,330],[1710,270],[2070,375],[2360,315],[2640,255],[2980,365],[3350,420]], hazards: [[620,458,90,7],[860,458,140,7],[1210,458,140,7],[1520,458,130,7],[1840,458,160,7],[2180,458,120,7],[2465,458,115,7],[2760,458,160,7],[3130,458,130,7]] },
    { width: 4050, checkpointXs: [850, 1830, 2840, 3510], platforms: [rect(0,465,290,75),rect(390,405,145,24),rect(620,325,140,24),rect(900,400,170,24),rect(1210,330,130,24),rect(1480,260,150,24),rect(1760,390,170,24),rect(2040,310,150,24),rect(2310,245,140,24),rect(2580,370,155,24),rect(2860,290,160,24),rect(3130,220,145,24),rect(3390,365,165,24),rect(3670,300,160,24),rect(3890,465,160,75)], wheels: [{x:290,y:435,r:28,vx:50,min:275,max:390},{x:1070,y:375,r:25,vx:-55,min:1040,max:1195},{x:1630,y:370,r:30,vx:50,min:1580,max:1760},{x:2190,y:370,r:28,vx:-58,min:2120,max:2320},{x:2735,y:340,r:31,vx:56,min:2660,max:2860},{x:3555,y:340,r:28,vx:-62,min:3490,max:3690}], coins: [[70,420],[440,360],[665,280],[960,355],[1250,285],[1520,215],[1815,345],[2080,265],[2350,200],[2620,325],[2910,245],[3170,175],[3430,320],[3710,255],[3950,420]], hazards: [[535,458,85,7],[760,458,140,7],[1070,458,140,7],[1340,458,140,7],[1630,458,130,7],[1930,458,110,7],[2190,458,120,7],[2450,458,130,7],[2735,458,125,7],[3020,458,110,7],[3275,458,115,7],[3555,458,115,7],[3830,458,60,7]] }
    , { width: 4450, checkpointXs: [760, 1680, 2760, 3680], platforms: [rect(0,465,260,75),rect(350,410,135,24),rect(570,330,120,24),rect(800,400,140,24),rect(1070,300,125,24),rect(1320,380,140,24),rect(1570,250,130,24),rect(1840,360,135,24),rect(2100,290,120,24),rect(2350,410,140,24),rect(2610,320,125,24),rect(2860,230,140,24),rect(3150,370,130,24),rect(3410,260,125,24),rect(3690,350,150,24),rect(3990,250,135,24),rect(4250,465,200,75)], coins: [[90,420],[405,365],[610,285],[840,355],[1110,255],[1360,335],[1610,205],[1880,315],[2140,245],[2390,365],[2650,275],[2900,185],[3190,325],[3450,215],[3730,305],[4025,205],[4330,420]] },
    { width: 4950, checkpointXs: [720, 1580, 2500, 3420, 4200], platforms: [rect(0,465,250,75),rect(340,420,130,24),rect(520,340,125,24),rect(730,390,125,24),rect(950,300,135,24),rect(1180,375,125,24),rect(1410,255,130,24),rect(1640,350,135,24),rect(1880,280,125,24),rect(2120,400,130,24),rect(2360,315,130,24),rect(2600,235,130,24),rect(2850,370,125,24),rect(3100,285,135,24),rect(3350,205,125,24),rect(3600,350,135,24),rect(3850,265,125,24),rect(4100,390,135,24),rect(4400,300,140,24),rect(4600,465,350,75)], coins: [[80,420],[380,375],[560,295],[770,345],[990,255],[1220,330],[1450,210],[1680,305],[1920,235],[2160,355],[2400,270],[2640,190],[2890,325],[3140,240],[3390,160],[3640,305],[3890,220],[4140,345],[4450,255],[4750,420]] }
  ];
  const layoutIndex = index % data.length;
  const source = data[layoutIndex];
  const rankNumber = Math.floor(index / data.length);
  const platforms = source.platforms.map(platform => ({ ...platform }));
  if (layoutIndex === 0) platforms[1].x = 500;
  if (layoutIndex === 4) platforms[16].y = 335;
  const maxGap = [75, 90, 100, 110, 120][layoutIndex];
  const maxRise = Math.max(45, Math.floor((Math.abs(stageJumpVelocities[layoutIndex]) ** 2) / (2 * 980) - 10));
  for (let i = 1; i < platforms.length; i++) {
    const previous = platforms[i - 1];
    platforms[i].x = Math.min(platforms[i].x, previous.x + previous.w + maxGap);
    platforms[i].y = Math.max(platforms[i].y, previous.y - maxRise);
  }
  const checkpointPlatforms = source.checkpointXs.map(x => platforms.reduce((closest, platform) => {
    const center = platform.x + platform.w / 2;
    return Math.abs(center - x) < Math.abs((closest.x + closest.w / 2) - x) ? platform : closest;
  }));
  return { ...source, rankNumber, platforms, wheels: [], hazards: [], coins: source.coins.map(([x,y]) => ({x,y,r:9,collected:false,bob:Math.random()*6})), checkpoints: source.checkpointXs.map((x,i) => ({x: checkpointPlatforms[i].x + checkpointPlatforms[i].w / 2, active:false, label:`${String.fromCharCode(65+i)}-${String(index+1).padStart(2,'0')}`})), finishX: platforms[platforms.length - 1].x + platforms[platforms.length - 1].w - 35 };
}

function resetStage(index, keepProgress = true) {
  game.stage = index; game.world = buildStage(index); game.checkpoint = 0; game.cameraX = 0;
  const startPlatform = game.world.platforms[0], startX = startPlatform.x + 85, startY = startPlatform.y - 42;
  game.player = { x: startX, y: startY, w: 27, h: 42, vx: 0, vy: 0, grounded: true, coyote: 0, spawnX: startX, spawnY: startY };
  game.power.speed = 0; game.power.fly = 0;
  if (!keepProgress) { game.coins = 0; game.health = 2; }
  updateUI();
}

function startGame() {
  cinematic = false; helicopter = null; game.rankIndex = 0; resetStage(0, false); running = true;
  ui.startOverlay.querySelector('h2').innerHTML = 'MAKE THE<br /><em>IRON MARCH.</em>';
  ui.startOverlay.querySelector('p').textContent = 'Reach the extraction flag. The grass is a live-fire death zone.';
  ui.startButton.innerHTML = 'BEGIN TRAINING <span>→</span>';
  ui.startButton.disabled = false;
  ui.startOverlay.classList.add('hidden'); lastTime = performance.now(); requestAnimationFrame(loop); showToast('TRAINING LIVE // MOVE OUT');
}
ui.startButton.addEventListener('click', startGame);
window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault(); if (e.key.toLowerCase() === 'r' && running) respawn(true); });
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
ui.powerupButtons.forEach(button => button.addEventListener('click', () => buyPower(button.dataset.power)));
let devUnlocked = false;
ui.devUnlockButton.addEventListener('click', unlockDeveloperMode);
ui.devCodeInput.addEventListener('keydown', e => { if (e.key === 'Enter') unlockDeveloperMode(); });
ui.devStageSelect.addEventListener('change', populateDeveloperCheckpoints);
ui.devDeployButton.addEventListener('click', deployDeveloperCheckpoint);
ui.devRankButton.addEventListener('click', () => { if (!devUnlocked) return; game.rankIndex = Number(ui.devRankSelect.value); updateUI(); showToast(`DEV RANK // ${getRank().name}`); });
ui.devFreeFlyToggle.addEventListener('change', () => { devFlags.freeFly = ui.devFreeFlyToggle.checked; showToast(devFlags.freeFly ? 'FREE FLY ENABLED' : 'FREE FLY DISABLED'); });
ui.devGodToggle.addEventListener('change', () => { devFlags.godMode = ui.devGodToggle.checked; if (devFlags.godMode) { devFlags.freeFly = true; ui.devFreeFlyToggle.checked = true; } showToast(devFlags.godMode ? 'GOD MODE ENABLED // DAMAGE IMMUNE' : 'GOD MODE DISABLED'); });
ui.devHealButton.addEventListener('click', () => { if (!devUnlocked) return; game.health = 2; updateUI(); showToast('DEVELOPER HEAL // HEALTH FULL'); });
ui.devCoinsButton.addEventListener('click', () => { if (!devUnlocked) return; game.coins += 500; updateUI(); showToast('DEVELOPER GRANT // +500 COINS'); });
ui.devRespawnButton.addEventListener('click', () => { if (!devUnlocked || !running) return showToast('START TRAINING FIRST'); respawn(); });
ui.devExtractButton.addEventListener('click', () => { if (!devUnlocked) return; cinematic = false; helicopter = null; resetStage(19, true); game.player.x = game.world.finishX; startExtraction({ final: true }); });
ui.hostRoomButton.addEventListener('click', () => connectNetwork(() => sendNetwork({ type: 'createRoom', name: getCallSign() })));
ui.joinRoomButton.addEventListener('click', () => { const code = ui.roomCodeInput.value.trim().toUpperCase(); if (code.length !== 6) { setNetworkMessage('Enter a 6-character room code.'); return; } connectNetwork(() => sendNetwork({ type: 'joinRoom', code, name: getCallSign() })); });

function unlockDeveloperMode() {
  const enteredCode = ui.devCodeInput.value.trim().replace(/\s+/g, '-');
  if (enteredCode !== 'Dev-2.1') { ui.devStatus.textContent = 'ACCESS DENIED // INVALID CODE'; showToast('DEVELOPER ACCESS DENIED'); return; }
  if (devUnlocked) {
    devUnlocked = false; devFlags.freeFly = false; devFlags.godMode = false; ui.devFreeFlyToggle.checked = false; ui.devGodToggle.checked = false;
    ui.devLockLabel.textContent = 'LOCKED'; ui.devStatus.textContent = 'Console locked.'; ui.devPanel.classList.add('hidden'); ui.devCodeInput.value = ''; showToast('DEVELOPER CONSOLE LOCKED'); return;
  }
  devUnlocked = true; ui.devLockLabel.textContent = 'UNLOCKED'; ui.devStatus.textContent = 'Authorized console online.'; ui.devPanel.classList.remove('hidden'); ui.devCodeInput.value = ''; populateDeveloperStages(); populateDeveloperRanks(); showToast('DEVELOPER CONSOLE UNLOCKED');
}
function populateDeveloperStages() {
  ui.devStageSelect.innerHTML = Array.from({ length: 20 }, (_, i) => { const rank = rankInfo[Math.floor(i / 5)], stageInRank = (i % 5) + 1; return `<option value="${i}">${rank.name} // STAGE ${stageInRank} / 05</option>`; }).join('');
  ui.devStageSelect.value = String(game.stage); populateDeveloperCheckpoints();
}
function populateDeveloperRanks() {
  ui.devRankSelect.innerHTML = rankInfo.map((rank, i) => `<option value="${i}">${rank.name}</option>`).join('');
  ui.devRankSelect.value = String(game.rankIndex);
}
function populateDeveloperCheckpoints() {
  const stage = Number(ui.devStageSelect.value), world = buildStage(stage);
  ui.devCheckpointSelect.innerHTML = ['START LINE', ...world.checkpoints.map(cp => cp.label)].map((label, i) => `<option value="${i}">${i === 0 ? 'START // ' : ''}${label}</option>`).join('');
}
function deployDeveloperCheckpoint() {
  if (!devUnlocked) return;
  const stage = Number(ui.devStageSelect.value), checkpointIndex = Number(ui.devCheckpointSelect.value);
  cinematic = false; helicopter = null; resetStage(stage, true); game.checkpoint = checkpointIndex;
  game.world.checkpoints.forEach((cp, i) => { cp.active = i < checkpointIndex; });
  if (checkpointIndex > 0) {
    const cp = game.world.checkpoints[checkpointIndex - 1], platform = getPlatformAt(cp.x), p = game.player;
    p.spawnX = Math.max(platform.x + 8, Math.min(cp.x - p.w / 2, platform.x + platform.w - p.w - 8)); p.spawnY = platform.y - p.h; p.x = p.spawnX; p.y = p.spawnY;
  }
  ui.startOverlay.classList.add('hidden');
  if (!running) { running = true; lastTime = performance.now(); requestAnimationFrame(loop); }
  showToast(`DEV DEPLOY // STAGE ${stage + 1}, ${checkpointIndex ? game.world.checkpoints[checkpointIndex - 1].label : 'START'}`); updateUI();
}

function getCallSign() { return (ui.callSignInput.value.trim() || 'RECRUIT').slice(0, 16).toUpperCase(); }
function setNetworkMessage(message, connected = false) { ui.networkMessage.textContent = message; ui.networkStatus.textContent = connected ? 'ONLINE' : 'OFFLINE'; }
function connectNetwork(onReady) {
  if (network.socket?.readyState === WebSocket.OPEN) { onReady(); return; }
  if (location.protocol === 'file:') { setNetworkMessage('Open through npm start, not file://'); showToast('RUN SERVER.JS FOR MULTIPLAYER'); return; }
  if (network.socket?.readyState === WebSocket.CONNECTING) { network.pending = onReady; return; }
  network.pending = onReady; setNetworkMessage('CONNECTING...');
  network.socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  network.socket.addEventListener('open', () => { setNetworkMessage('SERVER CONNECTED', true); network.pending?.(); network.pending = null; });
  network.socket.addEventListener('message', event => handleNetworkMessage(JSON.parse(event.data)));
  network.socket.addEventListener('error', () => setNetworkMessage('SERVER UNAVAILABLE'));
  network.socket.addEventListener('close', () => { network.roomCode = ''; network.peers.clear(); ui.roomCodeLabel.textContent = '------'; setNetworkMessage('DISCONNECTED'); });
}
function sendNetwork(message) { if (network.socket?.readyState === WebSocket.OPEN) network.socket.send(JSON.stringify(message)); }
function handleNetworkMessage(message) {
  if (message.type === 'welcome') network.playerId = message.id;
  if (message.type === 'roomCreated' || message.type === 'roomJoined') { network.roomCode = message.code; ui.roomCodeLabel.textContent = message.code; ui.roomCodeInput.value = message.code; setNetworkMessage(`ROOM ${message.code}`, true); (message.players || []).forEach(player => network.peers.set(player.id, player)); showToast(`CO-OP ROOM ${message.code}`); }
  if (message.type === 'playerJoined') setNetworkMessage('PLAYER JOINED // LINK LIVE', true);
  if (message.type === 'playerLeft') network.peers.delete(message.id);
  if (message.type === 'playerState' && message.player.id !== network.playerId) network.peers.set(message.player.id, { ...message.player, receivedAt: performance.now() });
  if (message.type === 'error') { setNetworkMessage(message.message); showToast(message.message); }
}
function sendNetworkState(now) {
  if (!network.roomCode || now - network.lastSent < 80) return;
  network.lastSent = now; const p = game.player;
  sendNetwork({ type: 'state', state: { name: getCallSign(), color: network.color, x: p.x, y: p.y, vx: p.vx, stage: game.stage, checkpoint: game.checkpoint, health: game.health } });
  for (const [id, peer] of network.peers) if (performance.now() - (peer.receivedAt || performance.now()) > 4000) network.peers.delete(id);
}

function buyPower(type) {
  const rank = getRank();
  if (!rank.allowed.includes(type)) { showToast(`${rank.name} RESTRICTION // UPGRADE LOCKED`); return; }
  if (!running || game.coins < prices[type]) { showToast(running ? 'INSUFFICIENT COINS' : 'BEGIN TRAINING FIRST'); return; }
  if (type === 'health' && running && game.health >= 2) { showToast('HEALTH ALREADY FULL'); return; }
  game.coins -= prices[type];
  if (type === 'speed') { game.power.speed = 12; showToast('OVERDRIVE DEPLOYED // 12 SEC'); }
  if (type === 'fly') { game.power.fly = 8; showToast('JET PACK DEPLOYED // 8 SEC'); }
  if (type === 'health') {
    game.health = Math.min(2, game.health + 1);
    showToast(`MEDIC KIT APPLIED // ${game.health} OF 2 HEALTH`);
  }
  if (type === 'skip') { showToast('FAST TRACK AUTHORIZED'); setTimeout(() => nextStage(true), 550); }
  updateUI();
}

function loop(now) {
  if (!running) return;
  const dt = Math.min((now - lastTime) / 1000, .034); lastTime = now; elapsed += dt;
  update(dt); sendNetworkState(now); draw(); updateUI(); requestAnimationFrame(loop);
}

function update(dt) {
  const p = game.player, w = game.world;
  game.power.speed = Math.max(0, game.power.speed - dt); game.power.fly = Math.max(0, game.power.fly - dt); game.deathFlash = Math.max(0, game.deathFlash - dt);
  const move = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  const layoutIndex = game.stage % 5;
  const maxSpeed = game.power.speed ? 285 : [215, 205, 200, 195, 190][layoutIndex];
  const jumpVelocity = stageJumpVelocities[layoutIndex];
  const canFly = game.power.fly > 0 || devFlags.freeFly || devFlags.godMode;
  p.vx += (move * maxSpeed - p.vx) * Math.min(1, dt * 12); if (!move) p.vx *= .8;
  p.coyote = p.grounded ? .1 : Math.max(0, p.coyote - dt);
  const wantsJump = keys[' '] || keys['w'] || keys['arrowup'];
  if (wantsJump && !p.jumpLock && (p.grounded || p.coyote > 0 || canFly)) { p.vy = canFly ? -330 : jumpVelocity; p.grounded = false; p.coyote = 0; p.jumpLock = true; }
  if (!wantsJump) p.jumpLock = false;
  if (canFly && wantsJump) p.vy = -170;
  p.vy += 980 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.grounded = false;
  for (const platform of w.platforms) { if (p.vy >= 0 && p.x + p.w > platform.x && p.x < platform.x + platform.w && p.y + p.h >= platform.y && p.y + p.h - p.vy * dt <= platform.y + 5) { p.y = platform.y - p.h; p.vy = 0; p.grounded = true; } }
  for (const hazard of w.hazards) { if (p.x + p.w - 4 > hazard[0] && p.x + 4 < hazard[0]+hazard[2] && p.y+p.h > hazard[1]) { takeHit(); return; } }
  for (const coin of w.coins) { if (!coin.collected && Math.hypot(p.x+p.w/2-coin.x, p.y+p.h/2-(coin.y+Math.sin(elapsed*5+coin.bob)*4)) < 25) { coin.collected = true; game.coins += 10; showToast('+10 FIELD COINS'); } }
  for (const cp of w.checkpoints) {
    if (!cp.active && p.x > cp.x) {
      cp.active = true; game.checkpoint++;
      const checkpointPlatform = getPlatformAt(cp.x);
      p.spawnX = Math.max(checkpointPlatform.x + 8, Math.min(cp.x - p.w / 2, checkpointPlatform.x + checkpointPlatform.w - p.w - 8));
      p.spawnY = checkpointPlatform.y - p.h;
      showToast(`CHECKPOINT ${cp.label} SECURED`);
    }
  }
  if (p.y > H + 60) { takeHit(); return; }
  if (p.x + p.w > w.finishX) nextStage(false);
  game.cameraX += (Math.max(0, Math.min(p.x - 240, w.width - W) - game.cameraX)) * Math.min(1, dt * 5);
}

function takeHit() {
  if (devFlags.godMode) { showToast('GOD MODE // DAMAGE IGNORED'); return; }
  game.health--; game.deathFlash = .35;
  if (game.health <= 0) {
    game.health = 2; game.checkpoint = 0; game.world.checkpoints.forEach(cp => { cp.active = false; });
    const startPlatform = game.world.platforms[0]; game.player.spawnX = startPlatform.x + 85; game.player.spawnY = startPlatform.y - game.player.h;
    respawn(true); showToast('RECRUIT DOWN // LEVEL START RESET');
  } else { showToast('HIT TAKEN // RETURNING TO CHECKPOINT'); respawn(true); }
}
function respawn(quiet = false) { const p = game.player; p.x = p.spawnX; p.y = p.spawnY; p.vx = 0; p.vy = 0; game.cameraX = Math.max(0, p.x-240); if (!quiet) showToast('RESET TO CHECKPOINT'); }
function getRank() { return rankInfo[Math.min(3, game.rankIndex)]; }
function nextStage(skip) {
  if (game.stage >= 19) { startExtraction({ final: true }); return; }
  if (game.stage % 5 === 4) { startExtraction({ promotion: true, nextStage: game.stage + 1, skipped: skip }); return; }
  resetStage(game.stage + 1, true); showToast(skip ? 'STAGE BYPASSED // ADVANCING' : `STAGE ${(game.stage % 5) + 2} / 05 CLEAR`);
}
function startExtraction(mode = {}) {
  running = false; cinematic = true; helicopter = { ...mode, x: game.player.x + 180, y: 95, t: 0, anchorX: game.player.x, pickupStartX: game.player.x, pickupStartY: game.player.y, robotGone: false };
  game.player.vx = 0; game.player.vy = 0; ui.startOverlay.classList.add('hidden'); showToast('EXTRACTION INBOUND // HOLD POSITION');
  game.cameraX = Math.max(0, Math.min(game.player.x - 360, game.world.width - W));
  lastTime = performance.now(); requestAnimationFrame(cinematicLoop);
}
function cinematicLoop(now) {
  if (!cinematic) return;
  const dt = Math.min((now - lastTime) / 1000, .04); lastTime = now; helicopter.t += dt;
  const p = game.player, h = helicopter, t = h.t;
  if (t < 2) { h.x = h.anchorX + 180 - 80 * (t / 2); h.y = 95; }
  else if (t < 6) { h.x = h.anchorX + 20; h.y = 105; }
  else { h.x = h.anchorX + 20 + (t - 6) * 95; h.y = 105 - (t - 6) * 35; }
  if (t > 3.2 && t < 5.2) {
    const pickupProgress = Math.min(1, (t - 3.2) / 2), ease = pickupProgress * pickupProgress * (3 - 2 * pickupProgress);
    const targetX = h.x - p.w / 2, targetY = h.y - p.h / 2 + 4;
    p.x = h.pickupStartX + (targetX - h.pickupStartX) * ease; p.y = h.pickupStartY + (targetY - h.pickupStartY) * ease;
  }
  if (t >= 5.2) { h.robotGone = true; p.x = h.x - p.w / 2; p.y = h.y - p.h / 2 + 4; }
  draw();
  if (t > 8) {
    if (h.promotion) {
      const promoted = game.rankIndex < rankInfo.length - 1; if (promoted) game.rankIndex++;
      cinematic = false; helicopter = null; resetStage(h.nextStage, true); running = true; lastTime = performance.now(); showToast(promoted ? `PROMOTED // ${getRank().name}` : `STAGE ${h.nextStage + 1} READY`); requestAnimationFrame(loop); return;
    }
    cinematic = false; helicopter = null; ui.startOverlay.querySelector('h2').innerHTML = 'MISSION<br /><em>COMPLETE.</em>';
    ui.startOverlay.querySelector('p').textContent = `Excellent work, recruit. Final haul: ${game.coins} field coins.`;
    ui.startButton.textContent = 'REDEPLOY'; ui.startButton.disabled = false; ui.startOverlay.classList.remove('hidden'); showToast('EXTRACTION COMPLETE');
  } else requestAnimationFrame(cinematicLoop);
}

function updateUI() {
  const rank = getRank();
  const stageInRank = (game.stage % 5) + 1;
  ui.coinCount.textContent = String(game.coins).padStart(3,'0'); ui.stageLabel.textContent = `${String(stageInRank).padStart(2,'0')} / 05`; ui.rankLabel.textContent = rank.name;
  const cp = game.world?.checkpoints[game.checkpoint-1]; ui.checkpointLabel.textContent = cp?.label || `A-${String(game.stage+1).padStart(2,'0')}`;
  const mins = Math.floor(elapsed/60), secs = Math.floor(elapsed%60); ui.timeLabel.textContent = `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
  const progress = game.world ? Math.min(100, Math.round((game.player.x / game.world.finishX) * 100)) : 0; ui.progressBar.style.width = `${progress}%`; ui.progressPercent.textContent = `${progress}%`;
  ui.healthLabel.textContent = `${String(game.health).padStart(2,'0')} / 02`; ui.healthBars.forEach((bar, i) => bar.classList.toggle('empty', i >= game.health));
  const info = stageInfo[game.stage % stageInfo.length]; ui.missionTitle.textContent = info.title; ui.missionCopy.textContent = info.copy; ui.threatLevel.textContent = info.threat;
  ui.powerupButtons.forEach(btn => { const type = btn.dataset.power; const available = rank.allowed.includes(type); btn.hidden = !available; btn.disabled = !running || game.coins < prices[type]; });
}
function showToast(message) { ui.messageToast.textContent = message; ui.messageToast.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => ui.messageToast.classList.remove('visible'), 1700); }

function draw() {
  ctx.clearRect(0,0,W,H); const cam = game.cameraX; drawSky(); ctx.save(); ctx.translate(-cam, 0); drawWorld(); drawRemotePlayers(); if (cinematic) drawHelicopter(); if (!cinematic || !helicopter.robotGone) drawPlayer(); ctx.restore(); if (cinematic) drawExtractionHud(); if (game.deathFlash > 0) { ctx.fillStyle = `rgba(183,78,50,${game.deathFlash*.42})`; ctx.fillRect(0,0,W,H); }
}
function drawRemotePlayers() {
  for (const peer of network.peers.values()) {
    if (peer.stage !== game.stage) continue;
    ctx.save(); ctx.translate(peer.x + 13, peer.y + 21); if (peer.vx < 0) ctx.scale(-1, 1); ctx.globalAlpha = .9;
    ctx.fillStyle = peer.color || '#6d8f7e'; ctx.fillRect(-12, -14, 24, 28); ctx.fillStyle = '#aeb5a0'; ctx.fillRect(-11, -22, 22, 10); ctx.fillStyle = '#26352f'; ctx.fillRect(-9, -18, 18, 5); ctx.fillStyle = '#f2c65a'; ctx.fillRect(-5, -17, 3, 2); ctx.fillRect(3, -17, 3, 2);
    ctx.fillStyle = '#4a5a49'; ctx.fillRect(-15, 14, 7, 9); ctx.fillRect(8, 14, 7, 9); ctx.fillStyle = '#202d27'; ctx.fillRect(-16, 22, 9, 3); ctx.fillRect(7, 22, 9, 3);
    ctx.fillStyle = '#f7f4e9'; ctx.font = '700 8px Space Mono'; ctx.textAlign = 'center'; ctx.fillText(peer.name || 'RECRUIT', 0, -31); ctx.restore();
  }
}
function drawExtractionHud() {
  const progress = Math.min(1, helicopter.t / 8); ctx.save();
  ctx.fillStyle = 'rgba(23,34,30,.88)'; ctx.fillRect(24, 22, 285, 48); ctx.fillStyle = '#f7f4e9'; ctx.font = '700 13px Space Mono'; ctx.fillText('EXTRACTION IN PROGRESS', 38, 43);
  ctx.fillStyle = '#6d7a57'; ctx.fillRect(38, 52, 250, 5); ctx.fillStyle = '#dfaa32'; ctx.fillRect(38, 52, 250 * progress, 5); ctx.restore();
}
function drawSky() { const g = ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#9caf9d'); g.addColorStop(1,'#d0cda9'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); ctx.fillStyle='rgba(247,244,233,.3)'; ctx.beginPath(); ctx.arc(770,90,50,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#87936d'; for (let i=0;i<10;i++) { const x=i*160-(game.cameraX*.15%160); ctx.beginPath(); ctx.moveTo(x,370); ctx.lineTo(x+85,190+(i%3)*30); ctx.lineTo(x+180,370); ctx.fill(); } ctx.fillStyle='rgba(28,49,39,.12)'; for(let i=0;i<22;i++){ const x=i*190-(game.cameraX*.28%190); ctx.fillRect(x,250+(i%5)*21,80,2); } }
function drawWorld() { const w=game.world; drawBackRecruits(); drawCourseFlags(); for(const platform of w.platforms) drawPlatform(platform); drawWireUnderlay(); for(const coin of w.coins) if(!coin.collected) drawCoin(coin); for(const cp of w.checkpoints) drawCheckpoint(cp); drawFinish(w.finishX); }
function drawBackRecruits() {
  for (let i = 0; i < 12; i++) {
    const recruit = getBackgroundRecruitPosition(i, 34 + (i % 4) * 7); if (!recruit) continue;
    const phase = elapsed * 2.8 + i * 1.7, failing = i % 5 === 0 && Math.sin(phase * .7) > .72;
    const stride = Math.sin(phase) * 5, stumble = failing ? 16 : 0;
    ctx.save(); ctx.translate(recruit.x, recruit.y + stumble); ctx.rotate(failing ? .28 : 0); ctx.globalAlpha = recruit.inGap ? .58 : .48;
    ctx.fillStyle = '#53634b'; ctx.fillRect(-9, -45, 18, 30); ctx.fillStyle = '#c5bfa0'; ctx.beginPath(); ctx.arc(0, -54, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#53634b'; ctx.fillRect(-11, -15, 7, 18); ctx.fillRect(4, -15 + stride, 7, 18); ctx.fillRect(-18, -39, 8, 5); ctx.fillRect(10, -37 - (failing ? 8 : 0), 8, 5);
    if (failing) { ctx.fillStyle = '#b74e32'; ctx.fillRect(-3, -64, 6, 3); }
    ctx.restore();
  }
}
function getBackgroundRecruitPosition(offset, speed) {
  const platforms = game.world.platforms, segments = [], returnLength = 260;
  for (let i = 0; i < platforms.length; i++) {
    const platform = platforms[i], runLength = Math.max(34, platform.w - 48);
    segments.push({ type: 'platform', platform, length: runLength });
    if (i < platforms.length - 1) {
      const next = platforms[i + 1], gapLength = Math.max(1, next.x - platform.x - platform.w);
      segments.push({ type: 'gap', platform, next, length: gapLength });
    }
  }
  segments.push({ type: 'return', length: returnLength });
  const total = segments.reduce((sum, segment) => sum + segment.length, 0), distance = (elapsed * speed + offset * 310) % total;
  let cursor = distance;
  for (const segment of segments) {
    if (cursor > segment.length) { cursor -= segment.length; continue; }
    if (segment.type === 'return') return null;
    if (segment.type === 'platform') {
      const phase = cursor / segment.length, localJump = Math.max(0, Math.sin(elapsed * 2.2 + offset)) * 9;
      return { x: segment.platform.x + 24 + cursor, y: segment.platform.y - 3 - localJump, inGap: false };
    }
    const t = cursor / segment.length, fromX = segment.platform.x + segment.platform.w - 24, toX = segment.next.x + 24;
    const groundY = segment.platform.y * (1 - t) + segment.next.y * t;
    return { x: fromX + (toX - fromX) * t, y: groundY - 3 - Math.sin(Math.PI * t) * 62, inGap: true };
  }
  return null;
}
function drawWireUnderlay() {
  const y = 510;
  ctx.save(); ctx.strokeStyle = '#4a4034'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(game.world.width, y); ctx.stroke();
  ctx.strokeStyle = '#7b674e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, y + 9); ctx.lineTo(game.world.width, y + 9); ctx.stroke();
  for (let x = 10; x < game.world.width; x += 24) {
    ctx.strokeStyle = '#4a4034'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 5, y - 6); ctx.lineTo(x + 5, y + 6); ctx.moveTo(x + 5, y - 6); ctx.lineTo(x - 5, y + 6); ctx.stroke();
  }
  ctx.restore();
}
function drawCourseFlags() {
  for (let i = 0; i < game.world.platforms.length; i += 2) {
    const platform = game.world.platforms[i]; if (platform.w < 100) continue;
    const x = platform.x + platform.w * .72, baseY = platform.y;
    ctx.fillStyle = '#4c5736'; ctx.fillRect(x, baseY - 62, 3, 62);
    ctx.fillStyle = '#b74e32'; ctx.beginPath(); ctx.moveTo(x + 3, baseY - 59); ctx.lineTo(x + 54, baseY - 47); ctx.lineTo(x + 3, baseY - 35); ctx.fill();
    ctx.fillStyle = '#f7f4e9'; ctx.font = '700 7px Space Mono'; ctx.fillText('TRAIN', x + 8, baseY - 49); ctx.fillText('HARD', x + 10, baseY - 40);
  }
}
function drawPlatform(p) { ctx.fillStyle='#5b693f'; ctx.fillRect(p.x,p.y,p.w,p.h); ctx.fillStyle='#7d8e53'; ctx.fillRect(p.x,p.y,p.w,6); ctx.fillStyle='#4b5837'; for(let x=p.x+10;x<p.x+p.w;x+=19){ctx.fillRect(x,p.y+10,2,p.h-10);} }
function drawHazard(h) {
  const x = h[0], y = h[1] - 6, width = h[2];
  ctx.save();
  ctx.strokeStyle = '#302e27'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + width, y); ctx.stroke();
  ctx.strokeStyle = '#665746'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x + width, y + 8); ctx.stroke();
  for (let barbX = x + 8; barbX < x + width; barbX += 22) {
    ctx.strokeStyle = '#302e27'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(barbX - 5, y - 6); ctx.lineTo(barbX + 5, y + 6); ctx.moveTo(barbX + 5, y - 6); ctx.lineTo(barbX - 5, y + 6); ctx.stroke();
    ctx.fillStyle = '#9b876a'; ctx.beginPath(); ctx.arc(barbX, y + 4, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawWheel(w) { ctx.save(); ctx.translate(w.x,w.y); ctx.rotate(elapsed*w.vx*.08); ctx.fillStyle='#3f4b39'; ctx.beginPath();ctx.arc(0,0,w.r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#bdad79';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#687351';ctx.lineWidth=3;for(let i=0;i<8;i++){ctx.rotate(Math.PI/4);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w.r-5,0);ctx.stroke();}ctx.restore(); }
function drawCoin(c) { const y=c.y+Math.sin(elapsed*5+c.bob)*4; ctx.save();ctx.translate(c.x,y);ctx.rotate(Math.sin(elapsed*3+c.bob)*.2);ctx.fillStyle='#aa7413';ctx.beginPath();ctx.arc(0,0,c.r+2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f0bd40';ctx.beginPath();ctx.arc(0,0,c.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffe48a';ctx.beginPath();ctx.arc(-3,-3,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#8c5a0a';ctx.font='700 10px Space Mono';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('$',0,1);ctx.restore(); }
function getPlatformAt(x) { return game.world.platforms.find(platform => x > platform.x + 8 && x < platform.x + platform.w - 8) || game.world.platforms[0]; }
function drawCheckpoint(cp) {
  const active = cp.active, platform = getPlatformAt(cp.x), baseY = platform.y;
  ctx.fillStyle = '#4c5736'; ctx.fillRect(cp.x, baseY - 155, 4, 155);
  ctx.fillStyle = active ? '#dfaa32' : '#b74e32'; ctx.beginPath(); ctx.moveTo(cp.x + 4, baseY - 150); ctx.lineTo(cp.x + 53, baseY - 137); ctx.lineTo(cp.x + 4, baseY - 123); ctx.fill();
  ctx.fillStyle = '#f7f4e9'; ctx.font = '700 8px Space Mono'; ctx.fillText(cp.label, cp.x + 9, baseY - 133);
  ctx.fillStyle = active ? '#f2c65a' : '#d2d5bd'; ctx.beginPath(); ctx.arc(cp.x + 2, baseY - 162, 8, 0, Math.PI * 2); ctx.fill();
}
function drawFinish(x) {
  const platform = getPlatformAt(x), baseY = platform.y;
  ctx.fillStyle = '#4c5736'; ctx.fillRect(x, baseY - 155, 5, 155);
  ctx.fillStyle = '#b74e32'; ctx.beginPath(); ctx.moveTo(x + 5, baseY - 149); ctx.lineTo(x + 70, baseY - 133); ctx.lineTo(x + 5, baseY - 117); ctx.fill();
  ctx.fillStyle = '#f7f4e9'; ctx.font = '700 9px Space Mono'; ctx.fillText('EXTRACT', x + 11, baseY - 128);
}
function drawHelicopter() {
  const h = helicopter, p = game.player; ctx.save(); ctx.translate(h.x, h.y);
  if (h.t > 2.2 && h.t < 6.6) { ctx.fillStyle = 'rgba(242,198,90,.14)'; ctx.beginPath(); ctx.moveTo(-10, 18); ctx.lineTo(-46, 190); ctx.lineTo(48, 190); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = '#26352f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -31); ctx.stroke();
  ctx.save(); ctx.translate(0, -31); ctx.rotate(elapsed * 8); ctx.fillStyle = '#26352f'; ctx.fillRect(-44, -2, 88, 4); ctx.fillRect(-2, -18, 4, 36); ctx.fillStyle = '#dfaa32'; ctx.fillRect(-35, -1, 15, 2); ctx.fillRect(20, -1, 15, 2); ctx.restore();
  ctx.fillStyle = '#657443'; ctx.fillRect(-30, -14, 60, 28); ctx.fillStyle = '#4a5a49'; ctx.fillRect(-14, -22, 28, 8);
  ctx.fillStyle = '#9ba88e'; ctx.fillRect(-5, -9, 18, 12); ctx.fillStyle = '#26352f'; ctx.fillRect(13, -8, 13, 10);
  ctx.fillStyle = '#657443'; ctx.beginPath(); ctx.moveTo(30, -4); ctx.lineTo(58, -18); ctx.lineTo(51, 2); ctx.lineTo(30, 8); ctx.fill();
  ctx.fillStyle = '#26352f'; ctx.fillRect(-25, 14, 8, 12); ctx.fillRect(17, 14, 8, 12);
  ctx.strokeStyle = '#dfaa32'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-12, -26); ctx.lineTo(12, -26); ctx.stroke();
  ctx.strokeStyle = '#b74e32'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-38, 0); ctx.lineTo(-50, 5); ctx.stroke();
  if (h.t > 2.2 && h.t < 5.2 && !h.robotGone) { ctx.strokeStyle = '#d3d0c2'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(p.x + p.w / 2 - h.x, p.y - h.y); ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
}
function drawPlayer() {
  const p = game.player; ctx.save(); ctx.translate(p.x + p.w / 2, p.y + p.h / 2); if (p.vx < 0) ctx.scale(-1, 1);
  if (game.power.speed) { ctx.globalAlpha = .3; ctx.fillStyle = '#f2c65a'; ctx.fillRect(-28, 2, 18, 3); ctx.fillRect(-35, 9, 25, 3); }
  if (game.power.fly || devFlags.freeFly || devFlags.godMode) { ctx.fillStyle = '#667f83'; ctx.fillRect(-22, -4, 8, 24); ctx.fillRect(14, -4, 8, 24); ctx.fillStyle = '#dfaa32'; ctx.fillRect(-25, -9, 10, 5); ctx.fillRect(15, -9, 10, 5); }
  // Angular metal recruit: visor, helmet, chest plate, utility limbs.
  ctx.strokeStyle = '#26352f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(0, -22); ctx.stroke(); ctx.fillStyle = '#dfaa32'; ctx.fillRect(-2, -30, 4, 4);
  ctx.fillStyle = '#4a5a49'; ctx.fillRect(-15, -23, 30, 8); ctx.fillRect(-10, -26, 20, 4);
  ctx.fillStyle = '#aeb5a0'; ctx.fillRect(-13, -16, 26, 20); ctx.fillStyle = '#26352f'; ctx.fillRect(-11, -11, 22, 7); ctx.fillStyle = '#f2c65a'; ctx.fillRect(-7, -9, 4, 2); ctx.fillRect(3, -9, 4, 2);
  ctx.fillStyle = '#657443'; ctx.fillRect(-13, 5, 26, 19); ctx.fillStyle = '#b7bd9c'; ctx.fillRect(-7, 8, 14, 7); ctx.fillStyle = '#b74e32'; ctx.fillRect(-2, 9, 4, 12);
  ctx.fillStyle = '#657443'; ctx.fillRect(-19, 4, 6, 17); ctx.fillRect(13, 4, 6, 17); ctx.fillStyle = '#4a5a49'; ctx.fillRect(-20, 18, 8, 5); ctx.fillRect(12, 18, 8, 5);
  ctx.fillStyle = '#4a5a49'; ctx.fillRect(-11, 24, 8, 9); ctx.fillRect(3, 24, 8, 9); ctx.fillStyle = '#202d27'; ctx.fillRect(-13, 31, 11, 3); ctx.fillRect(2, 31, 11, 3); ctx.restore();
}

resetStage(0, false); draw();
