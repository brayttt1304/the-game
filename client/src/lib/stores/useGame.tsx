import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

export type GamePhase = "menu" | "lobby" | "playing" | "ended";

export interface Player {
  id: string;
  name: string;
  symbol: string;
  color: string;
  score: number;
}

export interface Cell {
  row: number;
  col: number;
  playerId: string;
}

export interface GameRoom {
  code: string;
  players: Player[];
  currentPlayerIndex: number;
  grid: Cell[];
  started: boolean;
  winner: Player | null;
}

interface GameState {
  phase: GamePhase;
  playerId: string;
  roomCode: string | null;
  room: GameRoom | null;
  ws: WebSocket | null;
  error: string | null;
  
  setPhase: (phase: GamePhase) => void;
  setPlayerId: (id: string) => void;
  setRoomCode: (code: string | null) => void;
  setRoom: (room: GameRoom | null) => void;
  setWs: (ws: WebSocket | null) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useGame = create<GameState>()(
  subscribeWithSelector((set) => ({
    phase: "menu",
    playerId: Math.random().toString(36).substring(7),
    roomCode: null,
    room: null,
    ws: null,
    error: null,
    
    setPhase: (phase) => set({ phase }),
    setPlayerId: (playerId) => set({ playerId }),
    setRoomCode: (roomCode) => set({ roomCode }),
    setRoom: (room) => set({ room }),
    setWs: (ws) => set({ ws }),
    setError: (error) => set({ error }),
    reset: () => set({
      phase: "menu",
      roomCode: null,
      room: null,
      ws: null,
      error: null
    })
  }))
);
