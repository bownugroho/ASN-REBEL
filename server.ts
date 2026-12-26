import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { INITIAL_VEHICLES, WORLD_HEIGHT, WORLD_WIDTH } from './src/shared/indramayuMap.ts';
import {
  AGENCY_MAP,
  CHAT_MAX_LENGTH,
  SHOWROOM_VEHICLES,
  type ChatMessage,
  type ClientToServerMessage,
  type NetPlayer,
  type NetVehicle,
  sanitizeDisplayName,
  type ServerToClientMessage,
  type WorldEventKind,
  type WorldEventState,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_CHAT_HISTORY = 50;
const CHAT_COOLDOWN_MS = 450;

const app = express();
app.use(express.json());

// Authoritative real-time world state
const players = new Map<string, NetPlayer>();
const sockets = new Map<string, WebSocket>();
const lastChatAt = new Map<string, number>();
const vehicles = new Map<string, NetVehicle>();
const chatHistory: ChatMessage[] = [];

for (const v of INITIAL_VEHICLES) {
  vehicles.set(v.id, {
    ...v,
    speed: 0,
    driverClientId: null,
  });
}

// Live Indramayu Dynamic Events cycle synced to all players
const EVENT_CYCLE: Array<Omit<WorldEventState, 'endsAt'> & { durationSec: number }> = [
  {
    kind: 'normal',
    title: 'Kota Indramayu Kondusif',
    description: 'Aktivitas warga dan pelayanan publik berjalan normal.',
    durationSec: 55,
  },
  {
    kind: 'kerusuhan',
    title: 'Kerusuhan / Unjuk Rasa Pendopo!',
    description: 'Massa berkumpul di depan Pemda Indramayu! Waspada kemacetan dan hindari keributan.',
    x: 1470,
    y: 1140,
    durationSec: 65,
  },
  {
    kind: 'festival_mangga',
    title: 'Festival Mangga Bunderan!',
    description: 'Bonus hadiah misi +35% selama perayaan di Bunderan Mangga!',
    x: 822,
    y: 1850,
    durationSec: 60,
  },
  {
    kind: 'banjir_rob',
    title: 'Hujan Deras & Banjir Rob Pesisir',
    description: 'Jalanan licin di sekitar Sungai Cimanuk. Kendalikan kecepatan kendaraan Anda.',
    durationSec: 60,
  },
  {
    kind: 'razia',
    title: 'Razia Tertib ASN · Jl. Sudirman',
    description: 'Pemeriksaan kedisiplinan dinas aktif. Pastikan kinerja & seragam rapi.',
    x: 1080,
    y: 1200,
    durationSec: 50,
  },
  {
    kind: 'apel_pagi',
    title: 'Apel Pagi Mendadak!',
    description: 'Segera mampir ke halaman instansi Anda sebelum waktu habis agar bebas potongan gaji.',
    durationSec: 55,
  },
];

let eventIdx = 0;
let currentWorldEvent: WorldEventState = buildEvent(0);

function buildEvent(idx: number): WorldEventState {
  const def = EVENT_CYCLE[idx % EVENT_CYCLE.length];
  return {
    kind: def.kind as WorldEventKind,
    title: def.title,
    description: def.description,
    x: def.x,
    y: def.y,
    endsAt: Date.now() + def.durationSec * 1000,
  };
}

function advanceWorldEvent(): void {
  eventIdx = (eventIdx + 1) % EVENT_CYCLE.length;
  currentWorldEvent = buildEvent(eventIdx);
  broadcast({ type: 'event:update', worldEvent: currentWorldEvent });
  if (currentWorldEvent.kind !== 'normal') {
    pushChat({
      id: makeId('evt'),
      clientId: 'system',
      uid: 'system',
      name: 'Info Kota',
      agency: 'pemda',
      text: `[KEJADIAN] ${currentWorldEvent.title} — ${currentWorldEvent.description}`,
      timestamp: Date.now(),
      system: true,
    });
  }
  const delayMs = Math.max(20000, currentWorldEvent.endsAt - Date.now());
  setTimeout(advanceWorldEvent, delayMs);
}

setTimeout(advanceWorldEvent, EVENT_CYCLE[0].durationSec * 1000);

function pushChat(msg: ChatMessage): void {
  chatHistory.push(msg);
  if (chatHistory.length > MAX_CHAT_HISTORY) {
    chatHistory.splice(0, chatHistory.length - MAX_CHAT_HISTORY);
  }
  broadcast({ type: 'chat:message', message: msg });
}

function send(ws: WebSocket, payload: ServerToClientMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(payload: ServerToClientMessage, excludeClientId?: string): void {
  const data = JSON.stringify(payload);
  sockets.forEach((sock, cid) => {
    if (cid !== excludeClientId && sock.readyState === WebSocket.OPEN) {
      sock.send(data);
    }
  });
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function releaseVehiclesOwnedBy(clientId: string): void {
  vehicles.forEach((veh) => {
    if (veh.driverClientId === clientId) {
      veh.driverClientId = null;
      veh.speed = 0;
      broadcast({ type: 'vehicle:updated', vehicle: veh });
    }
  });
}

let idCounter = 1;
function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${(idCounter++).toString(36)}`;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, onlinePlayers: players.size, event: currentWorldEvent.kind });
});

app.get('/api/server-stats', (_req, res) => {
  const byAgency: Record<string, number> = {};
  players.forEach((p) => {
    byAgency[p.agency] = (byAgency[p.agency] || 0) + 1;
  });
  res.json({
    onlinePlayers: players.size,
    totalVehicles: vehicles.size,
    byAgency,
    worldEvent: currentWorldEvent,
  });
});

app.get('/api/online-players', (_req, res) => {
  res.json({
    players: Array.from(players.values()),
    worldEvent: currentWorldEvent,
  });
});

async function bootstrap() {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = makeId('p');
    sockets.set(clientId, ws);
    let isAlive = true;

    ws.on('pong', () => {
      isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'player:join': {
          const ag = AGENCY_MAP[msg.profile.agency];
          if (!ag) return;

          const name = sanitizeDisplayName(msg.profile.name) || 'ASN Indramayu';
          const player: NetPlayer = {
            clientId,
            uid: String(msg.profile.uid).slice(0, 128),
            name,
            gender: msg.profile.gender === 'female' ? 'female' : 'male',
            agency: msg.profile.agency,
            uniformStyle: msg.profile.uniformStyle,
            hijab: msg.profile.gender === 'female' ? Boolean(msg.profile.hijab) : false,
            x: clamp(Number(msg.x) || ag.spawnX, 90, WORLD_WIDTH - 90),
            y: clamp(Number(msg.y) || ag.spawnY, 90, WORLD_HEIGHT - 90),
            angle: Number.isFinite(msg.angle) ? msg.angle : 0,
            speed: 0,
            vehicleId: null,
            moving: false,
          };

          players.set(clientId, player);

          send(ws, {
            type: 'world:init',
            clientId,
            players: Array.from(players.values()),
            vehicles: Array.from(vehicles.values()),
            chatHistory,
            worldEvent: currentWorldEvent,
          });

          broadcast({ type: 'player:joined', player }, clientId);

          pushChat({
            id: makeId('sys'),
            clientId: 'system',
            uid: 'system',
            name: 'Kota Indramayu',
            agency: player.agency,
            text: `${player.name} (${ag.shortName}) masuk ke kota.`,
            timestamp: Date.now(),
            system: true,
          });
          break;
        }

        case 'player:profileUpdate': {
          const player = players.get(clientId);
          if (!player) return;
          const ag = AGENCY_MAP[msg.profile.agency];
          if (!ag) return;
          player.name = sanitizeDisplayName(msg.profile.name) || player.name;
          player.gender = msg.profile.gender === 'female' ? 'female' : 'male';
          player.agency = msg.profile.agency;
          player.uniformStyle = msg.profile.uniformStyle;
          player.hijab = player.gender === 'female' ? Boolean(msg.profile.hijab) : false;
          broadcast({ type: 'player:updated', player });
          break;
        }

        case 'player:move': {
          const player = players.get(clientId);
          if (!player) return;
          const nx = clamp(Number(msg.x) || player.x, 90, WORLD_WIDTH - 90);
          const ny = clamp(Number(msg.y) || player.y, 90, WORLD_HEIGHT - 90);
          player.x = nx;
          player.y = ny;
          player.angle = Number.isFinite(msg.angle) ? msg.angle : player.angle;
          player.speed = clamp(Number(msg.speed) || 0, -560, 560);
          player.moving = Boolean(msg.moving);

          if (player.vehicleId && msg.vehicleId === player.vehicleId) {
            const veh = vehicles.get(player.vehicleId);
            if (veh && veh.driverClientId === clientId) {
              veh.x = nx;
              veh.y = ny;
              veh.angle = player.angle;
              veh.speed = player.speed;
              broadcast({ type: 'vehicle:updated', vehicle: veh }, clientId);
            }
          }

          broadcast({ type: 'player:updated', player }, clientId);
          break;
        }

        case 'vehicle:enter': {
          const player = players.get(clientId);
          if (!player) return;
          const veh = vehicles.get(msg.vehicleId);
          if (!veh) return;
          if (veh.driverClientId && veh.driverClientId !== clientId) {
            send(ws, {
              type: 'vehicle:enterDenied',
              vehicleId: veh.id,
              reason: 'Kendaraan sedang dipakai pemain lain.',
            });
            return;
          }
          releaseVehiclesOwnedBy(clientId);
          veh.driverClientId = clientId;
          player.vehicleId = veh.id;
          player.x = veh.x;
          player.y = veh.y;
          player.angle = veh.angle;
          broadcast({ type: 'vehicle:updated', vehicle: veh });
          broadcast({ type: 'player:updated', player });
          break;
        }

        case 'vehicle:spawnOwned': {
          const player = players.get(clientId);
          if (!player) return;
          const spec = SHOWROOM_VEHICLES.find((s) => s.id === msg.showroomId);
          if (!spec) return;
          const vid = `own_${player.uid.slice(0, 8)}_${spec.id}`;
          releaseVehiclesOwnedBy(clientId);
          const veh: NetVehicle = {
            id: vid,
            kind: spec.kind,
            label: spec.name,
            x: clamp(Number(msg.x) || 640, 120, WORLD_WIDTH - 120),
            y: clamp(Number(msg.y) || 2170, 120, WORLD_HEIGHT - 120),
            angle: Number.isFinite(msg.angle) ? msg.angle : 0,
            speed: 0,
            color: spec.color,
            isOfficial: spec.kind === 'suv_pejabat',
            ownerUid: player.uid,
            driverClientId: clientId,
          };
          vehicles.set(vid, veh);
          player.vehicleId = vid;
          player.x = veh.x;
          player.y = veh.y;
          player.angle = veh.angle;
          broadcast({ type: 'vehicle:updated', vehicle: veh });
          broadcast({ type: 'player:updated', player });
          break;
        }

        case 'vehicle:exit': {
          const player = players.get(clientId);
          if (!player) return;
          const veh = vehicles.get(msg.vehicleId);
          if (veh && veh.driverClientId === clientId) {
            veh.driverClientId = null;
            veh.x = clamp(Number(msg.x) || veh.x, 90, WORLD_WIDTH - 90);
            veh.y = clamp(Number(msg.y) || veh.y, 90, WORLD_HEIGHT - 90);
            veh.angle = Number.isFinite(msg.angle) ? msg.angle : veh.angle;
            veh.speed = 0;
            broadcast({ type: 'vehicle:updated', vehicle: veh });
          }
          player.vehicleId = null;
          broadcast({ type: 'player:updated', player });
          break;
        }

        case 'action:horn': {
          const player = players.get(clientId);
          if (!player) return;
          broadcast({ type: 'fx:horn', clientId, x: player.x, y: player.y }, clientId);
          break;
        }

        case 'chat:send': {
          const player = players.get(clientId);
          if (!player) return;
          const now = Date.now();
          const prevAt = lastChatAt.get(clientId) || 0;
          if (now - prevAt < CHAT_COOLDOWN_MS) return;

          const text = String(msg.text || '').trim().slice(0, CHAT_MAX_LENGTH);
          if (!text) return;

          lastChatAt.set(clientId, now);
          player.chatBubble = text;
          player.chatBubbleUntil = now + 5500;
          broadcast({ type: 'player:updated', player }, clientId);

          pushChat({
            id: makeId('msg'),
            clientId,
            uid: player.uid,
            name: player.name,
            agency: player.agency,
            text,
            timestamp: now,
          });
          break;
        }

        case 'mission:complete': {
          const player = players.get(clientId);
          if (!player) return;
          const ag = AGENCY_MAP[msg.agency];
          if (!ag) return;
          const safeTitle = String(msg.missionTitle || 'Misi').slice(0, 60);
          pushChat({
            id: makeId('sys'),
            clientId: 'system',
            uid: 'system',
            name: 'Kota Indramayu',
            agency: player.agency,
            text: `${player.name} (${ag.shortName}) menyelesaikan: ${safeTitle}.`,
            timestamp: Date.now(),
            system: true,
          });
          break;
        }
      }
    });

    const cleanup = () => {
      const player = players.get(clientId);
      releaseVehiclesOwnedBy(clientId);
      players.delete(clientId);
      sockets.delete(clientId);
      lastChatAt.delete(clientId);
      if (player) {
        broadcast({ type: 'player:left', clientId });
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);

    const pingTimer = setInterval(() => {
      if (!isAlive) {
        clearInterval(pingTimer);
        ws.terminate();
        return;
      }
      isAlive = false;
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, 30000);

    ws.on('close', () => clearInterval(pingTimer));
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ASN Rebel server running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
