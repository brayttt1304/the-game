import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";

interface Player {
  id: string;
  name: string;
  symbol: string;
  color: string;
  score: number;
}

interface Cell {
  row: number;
  col: number;
  playerId: string;
}

interface GameRoom {
  code: string;
  players: Player[];
  currentPlayerIndex: number;
  grid: Cell[];
  started: boolean;
  winner: Player | null;
}

const gameRooms = new Map<string, GameRoom>();
const clientRooms = new Map<WebSocket, string>();
const clientPlayers = new Map<WebSocket, string>();

const SYMBOLS = ['X', 'O', '△', '☆', '●', '■'];
const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

function generateRoomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function checkForSquares(grid: Cell[], playerId: string): number {
  const cells = grid.filter(c => c.playerId === playerId);
  if (cells.length < 4) return 0;

  const cellSet = new Set(cells.map(c => `${c.row},${c.col}`));
  let squaresFound = 0;

  for (let size = 2; size <= 15; size++) {
    for (let startRow = 0; startRow <= 15 - size; startRow++) {
      for (let startCol = 0; startCol <= 15 - size; startCol++) {
        let isSquare = true;

        for (let r = startRow; r < startRow + size; r++) {
          for (let c = startCol; c < startCol + size; c++) {
            if (!cellSet.has(`${r},${c}`)) {
              isSquare = false;
              break;
            }
          }
          if (!isSquare) break;
        }

        if (isSquare) {
          squaresFound++;
        }
      }
    }
  }

  return squaresFound;
}

function broadcastToRoom(roomCode: string, message: any) {
  clientRooms.forEach((code, client) => {
    if (code === roomCode && client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
    }
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    if (request.url === '/game') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    console.log('Game client connected');

    ws.on('message', (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());

        switch (message.type) {
          case 'createRoom': {
            const roomCode = generateRoomCode();
            const playerId = message.playerId;
            const playerName = message.playerName || 'Player 1';

            const player: Player = {
              id: playerId,
              name: playerName,
              symbol: SYMBOLS[0],
              color: COLORS[0],
              score: 0
            };

            const room: GameRoom = {
              code: roomCode,
              players: [player],
              currentPlayerIndex: 0,
              grid: [],
              started: false,
              winner: null
            };

            gameRooms.set(roomCode, room);
            clientRooms.set(ws, roomCode);
            clientPlayers.set(ws, playerId);

            ws.send(JSON.stringify({
              type: 'roomCreated',
              roomCode,
              player,
              room
            }));
            break;
          }

          case 'joinRoom': {
            const roomCode = message.roomCode.toUpperCase();
            const room = gameRooms.get(roomCode);

            if (!room) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Room not found'
              }));
              break;
            }

            if (room.players.length >= 6) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Room is full'
              }));
              break;
            }

            if (room.started) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Game already started'
              }));
              break;
            }

            const playerId = message.playerId;
            const playerName = message.playerName || `Player ${room.players.length + 1}`;
            const playerIndex = room.players.length;

            const player: Player = {
              id: playerId,
              name: playerName,
              symbol: SYMBOLS[playerIndex],
              color: COLORS[playerIndex],
              score: 0
            };

            room.players.push(player);
            clientRooms.set(ws, roomCode);
            clientPlayers.set(ws, playerId);

            ws.send(JSON.stringify({
              type: 'roomJoined',
              roomCode,
              player,
              room
            }));

            broadcastToRoom(roomCode, {
              type: 'gameState',
              room
            });
            break;
          }

          case 'startGame': {
            const roomCode = clientRooms.get(ws);
            if (!roomCode) break;

            const room = gameRooms.get(roomCode);
            if (!room) break;

            if (room.players.length < 2) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Need at least 2 players to start'
              }));
              break;
            }

            room.started = true;
            broadcastToRoom(roomCode, {
              type: 'gameState',
              room
            });
            break;
          }

          case 'placeSymbol': {
            const roomCode = clientRooms.get(ws);
            if (!roomCode) break;

            const room = gameRooms.get(roomCode);
            if (!room || !room.started || room.winner) break;

            const { row, col, playerId } = message;
            const currentPlayer = room.players[room.currentPlayerIndex];

            if (currentPlayer.id !== playerId) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Not your turn'
              }));
              break;
            }

            const cellExists = room.grid.some(c => c.row === row && c.col === col);
            if (cellExists) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Cell already occupied'
              }));
              break;
            }

            room.grid.push({ row, col, playerId });

            const squaresCount = checkForSquares(room.grid, playerId);
            currentPlayer.score = squaresCount;

            if (squaresCount > 0) {
              room.winner = currentPlayer;
            } else {
              room.currentPlayerIndex = (room.currentPlayerIndex + 1) % room.players.length;
            }

            broadcastToRoom(roomCode, {
              type: 'gameState',
              room
            });
            break;
          }

          case 'resetGame': {
            const roomCode = clientRooms.get(ws);
            if (!roomCode) break;

            const room = gameRooms.get(roomCode);
            if (!room) break;

            room.grid = [];
            room.currentPlayerIndex = 0;
            room.winner = null;
            room.started = true;
            room.players.forEach(p => p.score = 0);

            broadcastToRoom(roomCode, {
              type: 'gameState',
              room
            });
            break;
          }
        }
      } catch (error) {
        console.error('Error handling message:', error);
      }
    });

    ws.on('close', () => {
      const roomCode = clientRooms.get(ws);
      const disconnectedPlayerId = clientPlayers.get(ws);
      
      if (roomCode && disconnectedPlayerId) {
        clientRooms.delete(ws);
        clientPlayers.delete(ws);
        console.log(`Client disconnected from room ${roomCode}`);

        const room = gameRooms.get(roomCode);
        if (room) {
          const disconnectedPlayerIndex = room.players.findIndex(p => p.id === disconnectedPlayerId);

          if (disconnectedPlayerIndex !== -1) {
            const disconnectedPlayer = room.players[disconnectedPlayerIndex];
            room.players.splice(disconnectedPlayerIndex, 1);

            if (room.currentPlayerIndex > disconnectedPlayerIndex) {
              room.currentPlayerIndex--;
            }

            if (room.players.length > 0 && room.currentPlayerIndex >= room.players.length) {
              room.currentPlayerIndex = 0;
            }

            if (room.players.length < 2 && room.started) {
              room.started = false;
              room.winner = null;
            }

            console.log(`Player ${disconnectedPlayer.name} removed from room ${roomCode}`);

            broadcastToRoom(roomCode, {
              type: 'gameState',
              room
            });

            if (room.players.length === 0) {
              gameRooms.delete(roomCode);
              console.log(`Room ${roomCode} deleted (empty)`);
            }
          }
        }
      }
    });
  });

  return httpServer;
}
