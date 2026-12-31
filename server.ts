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
  type MoneyRequestPayload,
  type NetPlayer,
  type NetVehicle,
  sanitizeDisplayName,
  type ServerToClientMessage,
  type TradeSessionPayload,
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
const pendingMoneyRequests = new Map<string, MoneyRequestPayload>();
const tradeSessions = new Map<string, TradeSessionPayload>();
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
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore broken socket write; close/error handler will clean up
    }
  }
}

function broadcast(payload: ServerToClientMessage, excludeClientId?: string): void {
  const data = JSON.stringify(payload);
  sockets.forEach((sock, cid) => {
    if (cid !== excludeClientId && sock.readyState === WebSocket.OPEN) {
      try {
        sock.send(data);
      } catch {
        // Ignore broken socket write; close/error handler will clean up
      }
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
          if (!msg.profile || typeof msg.profile !== 'object') return;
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
            bodySize: msg.profile.bodySize,
            skinTone: msg.profile.skinTone,
            faceShape: msg.profile.faceShape,
            hairStyle: msg.profile.hairStyle,
            hairColor: msg.profile.hairColor,
            shirtColor: msg.profile.shirtColor,
            pantsColor: msg.profile.pantsColor,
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
          if (!player || !msg.profile || typeof msg.profile !== 'object') return;
          const ag = AGENCY_MAP[msg.profile.agency];
          if (!ag) return;
          player.name = sanitizeDisplayName(msg.profile.name) || player.name;
          player.gender = msg.profile.gender === 'female' ? 'female' : 'male';
          player.agency = msg.profile.agency;
          player.uniformStyle = msg.profile.uniformStyle;
          player.hijab = player.gender === 'female' ? Boolean(msg.profile.hijab) : false;
          player.bodySize = msg.profile.bodySize;
          player.skinTone = msg.profile.skinTone;
          player.faceShape = msg.profile.faceShape;
          player.hairStyle = msg.profile.hairStyle;
          player.hairColor = msg.profile.hairColor;
          player.shirtColor = msg.profile.shirtColor;
          player.pantsColor = msg.profile.pantsColor;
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

        case 'money:request': {
          const from = players.get(clientId);
          const to = players.get(msg.targetClientId);
          const toSock = sockets.get(msg.targetClientId);
          if (!from || !to || !toSock || from.clientId === to.clientId) return;
          const amount = Math.round(Number(msg.amount));
          if (!Number.isFinite(amount) || amount < 1000 || amount > 5000000) return;
          const req: MoneyRequestPayload = {
            id: makeId('mreq'),
            fromClientId: from.clientId,
            fromName: from.name,
            fromAgency: from.agency,
            toClientId: to.clientId,
            toName: to.name,
            amount,
            note: msg.note ? String(msg.note).slice(0, 80) : undefined,
            createdAt: Date.now(),
          };
          pendingMoneyRequests.set(req.id, req);
          send(toSock, { type: 'money:incoming', request: req });
          break;
        }

        case 'money:respond': {
          const req = pendingMoneyRequests.get(msg.requestId);
          if (!req || req.toClientId !== clientId) return;
          pendingMoneyRequests.delete(req.id);
          const accepted = Boolean(msg.accepted);
          const fromSock = sockets.get(req.fromClientId);
          const toSock = sockets.get(req.toClientId);
          const payload: ServerToClientMessage = {
            type: 'money:resolved',
            requestId: req.id,
            accepted,
            amount: req.amount,
            fromClientId: req.fromClientId,
            fromName: req.fromName,
            toClientId: req.toClientId,
            toName: req.toName,
          };
          if (fromSock) send(fromSock, payload);
          if (toSock) send(toSock, payload);
          break;
        }

        case 'trade:invite': {
          const from = players.get(clientId);
          const toSock = sockets.get(msg.targetClientId);
          if (!from || !toSock || clientId === msg.targetClientId) return;
          send(toSock, {
            type: 'trade:invited',
            fromClientId: from.clientId,
            fromName: from.name,
            fromAgency: from.agency,
          });
          break;
        }

        case 'trade:respondInvite': {
          const me = players.get(clientId);
          const other = players.get(msg.fromClientId);
          const otherSock = sockets.get(msg.fromClientId);
          if (!me || !other || !otherSock) return;
          if (!msg.accepted) {
            send(otherSock, {
              type: 'trade:cancelled',
              tradeId: '',
              reason: `${me.name} menolak ajakan tukar barang.`,
            });
            return;
          }
          const session: TradeSessionPayload = {
            id: makeId('trd'),
            a: { clientId: other.clientId, name: other.name, agency: other.agency, items: [], confirmed: false },
            b: { clientId: me.clientId, name: me.name, agency: me.agency, items: [], confirmed: false },
            updatedAt: Date.now(),
          };
          tradeSessions.set(session.id, session);
          send(otherSock, { type: 'trade:state', session });
          send(ws, { type: 'trade:state', session });
          break;
        }

        case 'trade:update': {
          const session = tradeSessions.get(msg.tradeId);
          if (!session) return;
          const cleanItems = Array.isArray(msg.items)
            ? msg.items.filter((x): x is string => typeof x === 'string').slice(0, 8)
            : [];
          if (session.a.clientId === clientId) {
            session.a.items = cleanItems;
            session.a.confirmed = false;
            session.b.confirmed = false;
          } else if (session.b.clientId === clientId) {
            session.b.items = cleanItems;
            session.a.confirmed = false;
            session.b.confirmed = false;
          } else {
            return;
          }
          session.updatedAt = Date.now();
          const sA = sockets.get(session.a.clientId);
          const sB = sockets.get(session.b.clientId);
          if (sA) send(sA, { type: 'trade:state', session });
          if (sB) send(sB, { type: 'trade:state', session });
          break;
        }

        case 'trade:confirm': {
          const session = tradeSessions.get(msg.tradeId);
          if (!session) return;
          if (session.a.clientId === clientId) session.a.confirmed = Boolean(msg.confirmed);
          else if (session.b.clientId === clientId) session.b.confirmed = Boolean(msg.confirmed);
          else return;
          session.updatedAt = Date.now();
          const sA = sockets.get(session.a.clientId);
          const sB = sockets.get(session.b.clientId);

          if (session.a.confirmed && session.b.confirmed) {
            // Atomic completion: delete session first to prevent double swap
            tradeSessions.delete(session.id);
            if (sA) {
              send(sA, {
                type: 'trade:complete',
                tradeId: session.id,
                givenItems: session.a.items,
                receivedItems: session.b.items,
                partnerName: session.b.name,
              });
            }
            if (sB) {
              send(sB, {
                type: 'trade:complete',
                tradeId: session.id,
                givenItems: session.b.items,
                receivedItems: session.a.items,
                partnerName: session.a.name,
              });
            }
          } else {
            if (sA) send(sA, { type: 'trade:state', session });
            if (sB) send(sB, { type: 'trade:state', session });
          }
          break;
        }

        case 'trade:cancel': {
          const session = tradeSessions.get(msg.tradeId);
          if (!session) return;
          if (session.a.clientId !== clientId && session.b.clientId !== clientId) return;
          tradeSessions.delete(session.id);
          const canceller = players.get(clientId)?.name || 'Pemain';
          const sA = sockets.get(session.a.clientId);
          const sB = sockets.get(session.b.clientId);
          const payload: ServerToClientMessage = {
            type: 'trade:cancelled',
            tradeId: session.id,
            reason: `${canceller} membatalkan pertukaran.`,
          };
          if (sA) send(sA, payload);
          if (sB) send(sB, payload);
          break;
        }
      }
    });

    let cleaned = false;
    const pingTimer = setInterval(() => {
      if (!isAlive) {
        clearInterval(pingTimer);
        try {
          ws.terminate();
        } catch {
          // ignore
        }
        return;
      }
      isAlive = false;
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.ping();
        } catch {
          // ignore
        }
      }
    }, 30000);

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      clearInterval(pingTimer);
      const player = players.get(clientId);
      releaseVehiclesOwnedBy(clientId);
      pendingMoneyRequests.forEach((req, rid) => {
        if (req.fromClientId === clientId || req.toClientId === clientId) {
          pendingMoneyRequests.delete(rid);
        }
      });
      tradeSessions.forEach((session, tid) => {
        if (session.a.clientId === clientId || session.b.clientId === clientId) {
          tradeSessions.delete(tid);
          const otherId = session.a.clientId === clientId ? session.b.clientId : session.a.clientId;
          const otherSock = sockets.get(otherId);
          if (otherSock) {
            send(otherSock, {
              type: 'trade:cancelled',
              tradeId: tid,
              reason: 'Pasangan tukar barang terputus.',
            });
          }
        }
      });
      players.delete(clientId);
      sockets.delete(clientId);
      lastChatAt.delete(clientId);
      if (player) {
        broadcast({ type: 'player:left', clientId });
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    if (!process.env.DISABLE_HMR) process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // In Vite 8 behind a port-3000 proxy with HMR disabled, /@vite/client still calls
    // transport.connect() against port 24678 and throws "WebSocket closed without opened."
    // Serve Vite's real client module (preserving CSS updateStyle/removeStyle) with that
    // single HMR socket connect call guarded off. The game's own /ws socket is unaffected.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const mod = await vite.transformRequest('/@vite/client');
        if (!mod?.code) return next();
        const patched = mod.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled behind proxy */'
        );
        res.type('application/javascript').send(patched);
      } catch {
        next();
      }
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
