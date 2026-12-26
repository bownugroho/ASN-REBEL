import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AgencyId,
  CharacterProfile,
  ChatMessage,
  ClientToServerMessage,
  NetPlayer,
  ServerToClientMessage,
  WorldEventState,
} from '../shared/types';
import type { Indramayu3DEngine } from './world3d';
import { gameAudio } from '../lib/audio';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

interface UseMultiplayerOptions {
  enabled: boolean;
  profile: CharacterProfile | null;
  engineRef: React.MutableRefObject<Indramayu3DEngine | null>;
  onNotice?: (message: string) => void;
  onWorldEvent?: (event: WorldEventState) => void;
}

export function useMultiplayer({
  enabled,
  profile,
  engineRef,
  onNotice,
  onWorldEvent,
}: UseMultiplayerOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const profileRef = useRef<CharacterProfile | null>(profile);
  const onNoticeRef = useRef(onNotice);
  const onWorldEventRef = useRef(onWorldEvent);
  const myClientIdRef = useRef('');
  const playersRef = useRef<Map<string, NetPlayer>>(new Map());
  const vehiclesRef = useRef<Map<string, import('../shared/types').NetVehicle>>(new Map());
  const [myClientId, setMyClientId] = useState('');
  const [connState, setConnState] = useState<ConnectionState>('offline');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState<NetPlayer[]>([]);
  const [worldEvent, setWorldEvent] = useState<WorldEventState>({
    kind: 'normal',
    title: 'Kota Indramayu Kondusif',
    description: 'Aktivitas warga berjalan normal.',
    endsAt: Date.now() + 60000,
  });

  profileRef.current = profile;
  onNoticeRef.current = onNotice;
  onWorldEventRef.current = onWorldEvent;

  const syncEngine = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !myClientIdRef.current) return;
    engine.syncWorldInit(
      myClientIdRef.current,
      Array.from(playersRef.current.values()),
      Array.from(vehiclesRef.current.values())
    );
  }, [engineRef]);

  const sendRaw = useCallback((msg: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const syncMove = useCallback(
    (payload: {
      x: number;
      y: number;
      angle: number;
      speed: number;
      moving: boolean;
      vehicleId: string | null;
    }) => {
      sendRaw({ type: 'player:move', ...payload });
    },
    [sendRaw]
  );

  const requestEnterVehicle = useCallback(
    (vehicleId: string) => sendRaw({ type: 'vehicle:enter', vehicleId }),
    [sendRaw]
  );

  const spawnOwnedVehicle = useCallback(
    (showroomId: string, x: number, y: number, angle: number) =>
      sendRaw({ type: 'vehicle:spawnOwned', showroomId, x, y, angle }),
    [sendRaw]
  );

  const exitVehicle = useCallback(
    (vehicleId: string, x: number, y: number, angle: number) =>
      sendRaw({ type: 'vehicle:exit', vehicleId, x, y, angle }),
    [sendRaw]
  );

  const sendHorn = useCallback(
    (vehicleId: string) => sendRaw({ type: 'action:horn', vehicleId }),
    [sendRaw]
  );

  const sendChat = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      sendRaw({ type: 'chat:send', text: cleaned });
      engineRef.current?.setLocalChatBubble(cleaned);
    },
    [sendRaw, engineRef]
  );

  const announceMissionComplete = useCallback(
    (missionTitle: string, agency: AgencyId) => {
      sendRaw({ type: 'mission:complete', missionTitle, agency });
    },
    [sendRaw]
  );

  const sendProfileUpdate = useCallback(
    (p: CharacterProfile) => {
      sendRaw({
        type: 'player:profileUpdate',
        profile: {
          uid: p.uid,
          name: p.name,
          gender: p.gender,
          agency: p.agency,
          uniformStyle: p.uniformStyle,
          hijab: p.hijab,
        },
      });
    },
    [sendRaw]
  );

  useEffect(() => {
    if (!enabled || !profile?.uid) {
      setConnState('offline');
      return;
    }

    let cancelled = false;
    let attempt = 0;

    const connect = () => {
      if (cancelled) return;
      setConnState(attempt === 0 ? 'connecting' : 'reconnecting');

      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const url = `${proto}://${window.location.host}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        attempt = 0;
        setConnState('connected');
        const currentProfile = profileRef.current;
        if (!currentProfile) return;
        const pos = engineRef.current?.getPosition() || { x: 1470, y: 1125, angle: 0 };
        sendRaw({
          type: 'player:join',
          profile: {
            uid: currentProfile.uid,
            name: currentProfile.name,
            gender: currentProfile.gender,
            agency: currentProfile.agency,
            uniformStyle: currentProfile.uniformStyle,
            hijab: currentProfile.hijab,
          },
          x: pos.x,
          y: pos.y,
          angle: pos.angle,
        });
      };

      ws.onmessage = (ev) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'world:init': {
            myClientIdRef.current = msg.clientId;
            setMyClientId(msg.clientId);
            playersRef.current = new Map(msg.players.map((p) => [p.clientId, p]));
            vehiclesRef.current = new Map(msg.vehicles.map((v) => [v.id, v]));
            engineRef.current?.syncWorldInit(msg.clientId, msg.players, msg.vehicles);
            setOnlinePlayers(msg.players);
            setChatMessages(msg.chatHistory);
            setWorldEvent(msg.worldEvent);
            engineRef.current?.setWorldEvent(msg.worldEvent);
            onWorldEventRef.current?.(msg.worldEvent);
            break;
          }
          case 'event:update': {
            setWorldEvent(msg.worldEvent);
            engineRef.current?.setWorldEvent(msg.worldEvent);
            onWorldEventRef.current?.(msg.worldEvent);
            break;
          }
          case 'player:joined': {
            playersRef.current.set(msg.player.clientId, msg.player);
            engineRef.current?.upsertRemotePlayer(msg.player);
            setOnlinePlayers(Array.from(playersRef.current.values()));
            if (msg.player.clientId !== myClientIdRef.current) {
              onNoticeRef.current?.(`${msg.player.name} bergabung ke Kota Indramayu.`);
            }
            break;
          }
          case 'player:updated': {
            playersRef.current.set(msg.player.clientId, msg.player);
            engineRef.current?.upsertRemotePlayer(msg.player);
            setOnlinePlayers(Array.from(playersRef.current.values()));
            break;
          }
          case 'player:left': {
            playersRef.current.delete(msg.clientId);
            engineRef.current?.removeRemotePlayer(msg.clientId);
            setOnlinePlayers(Array.from(playersRef.current.values()));
            break;
          }
          case 'vehicle:updated': {
            vehiclesRef.current.set(msg.vehicle.id, msg.vehicle);
            engineRef.current?.upsertVehicle(msg.vehicle);
            break;
          }
          case 'vehicle:enterDenied': {
            onNoticeRef.current?.(msg.reason);
            break;
          }
          case 'chat:message': {
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === msg.message.id)) return prev;
              const next = [...prev, msg.message];
              return next.length > 60 ? next.slice(next.length - 60) : next;
            });
            if (!msg.message.system) gameAudio.playChatPop();
            break;
          }
          case 'fx:horn': {
            engineRef.current?.addHornRing(msg.x, msg.y);
            break;
          }
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        wsRef.current = null;
        attempt += 1;
        setConnState('reconnecting');
        const delay = Math.min(5000, 900 * attempt);
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current !== null) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled, profile?.uid, engineRef, sendRaw]);

  return {
    myClientId,
    connState,
    chatMessages,
    onlinePlayers,
    worldEvent,
    syncEngine,
    syncMove,
    requestEnterVehicle,
    spawnOwnedVehicle,
    exitVehicle,
    sendHorn,
    sendChat,
    announceMissionComplete,
    sendProfileUpdate,
  };
}
