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

export interface User {
  id: number;
  username: string;
}

export interface PlayerStats {
  wins: number;
  losses: number;
  gamesPlayed: number;
}

interface GameState {
  phase: GamePhase;
  playerId: string | null;
  roomCode: string | null;
  room: GameRoom | null;
  ws: WebSocket | null;
  error: string | null;
  darkMode: boolean;
  user: User | null;
  stats: PlayerStats | null;
  
  setPhase: (phase: GamePhase) => void;
  setPlayerId: (id: string | null) => void;
  setRoomCode: (code: string | null) => void;
  setRoom: (room: GameRoom | null) => void;
  setWs: (ws: WebSocket | null) => void;
  setError: (error: string | null) => void;
  setDarkMode: (darkMode: boolean) => void;
  toggleDarkMode: () => void;
  setUser: (user: User | null) => void;
  setStats: (stats: PlayerStats | null) => void;
  fetchCurrentUser: () => Promise<void>;
  logout: () => Promise<void>;
  reset: () => void;
}

export const useGame = create<GameState>()(
  subscribeWithSelector((set, get) => ({
    phase: "menu",
    playerId: null,
    roomCode: null,
    room: null,
    ws: null,
    error: null,
    darkMode: localStorage.getItem('darkMode') === 'true' || false,
    user: null,
    stats: null,
    
    setPhase: (phase) => set({ phase }),
    setPlayerId: (playerId) => set({ playerId }),
    setRoomCode: (roomCode) => set({ roomCode }),
    setRoom: (room) => set({ room }),
    setWs: (ws) => set({ ws }),
    setError: (error) => set({ error }),
    setDarkMode: (darkMode) => {
      localStorage.setItem('darkMode', darkMode.toString());
      set({ darkMode });
    },
    toggleDarkMode: () => {
      const newDarkMode = !get().darkMode;
      localStorage.setItem('darkMode', newDarkMode.toString());
      set({ darkMode: newDarkMode });
    },
    setUser: (user) => set({ user }),
    setStats: (stats) => set({ stats }),
    fetchCurrentUser: async () => {
      try {
        const response = await fetch('/api/auth/me', {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          set({ user: data.user, stats: data.stats, playerId: data.playerId });
        } else {
          set({ user: null, stats: null, playerId: null });
        }
      } catch (error) {
        console.error('Failed to fetch current user:', error);
        set({ user: null, stats: null, playerId: null });
      }
    },
    logout: async () => {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'include',
        });
        set({ user: null, stats: null, playerId: null });
      } catch (error) {
        console.error('Logout failed:', error);
      }
    },
    reset: () => set({
      phase: "menu",
      roomCode: null,
      room: null,
      ws: null,
      error: null
    })
  }))
);
