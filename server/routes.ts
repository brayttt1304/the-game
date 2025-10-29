import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { getPlayerUserId } from "./auth";
import type { IncomingMessage } from "http";

interface Player {
  id: string;
  name: string;
  symbol: string;
  color: string;
  score: number;
  userId?: number;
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
  turnTimeLimit?: number;
  spectators?: string[];
}

const clientRooms = new Map<WebSocket, string>();
const clientPlayers = new Map<WebSocket, string>();
const clientIsSpectator = new Map<WebSocket, boolean>();
const clientAuthorizedPlayerIds = new Map<WebSocket, string>();
const turnTimers = new Map<string, NodeJS.Timeout>();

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

function isAdjacentToExistingCell(row: number, col: number, grid: Cell[]): boolean {
  if (grid.length === 0) return true;

  const directions = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

  for (const [dr, dc] of directions) {
    const newRow = row + dr;
    const newCol = col + dc;
    
    if (grid.some(c => c.row === newRow && c.col === newCol)) {
      return true;
    }
  }

  return false;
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

async function loadRoomFromDb(code: string): Promise<GameRoom | null> {
  const dbRoom = await storage.getGameRoom(code);
  if (!dbRoom) return null;

  return {
    code: dbRoom.code,
    players: dbRoom.players,
    currentPlayerIndex: dbRoom.currentPlayerIndex,
    grid: dbRoom.grid,
    started: dbRoom.started,
    winner: dbRoom.winner,
    turnTimeLimit: dbRoom.turnTimeLimit || 60,
    spectators: []
  };
}

async function saveRoomToDb(room: GameRoom): Promise<void> {
  const existing = await storage.getGameRoom(room.code);
  
  if (existing) {
    await storage.updateGameRoom(room.code, {
      players: room.players,
      currentPlayerIndex: room.currentPlayerIndex,
      grid: room.grid,
      started: room.started,
      winner: room.winner,
      turnTimeLimit: room.turnTimeLimit
    });
  } else {
    await storage.createGameRoom({
      code: room.code,
      players: room.players,
      currentPlayerIndex: room.currentPlayerIndex,
      grid: room.grid,
      started: room.started,
      winner: room.winner,
      turnTimeLimit: room.turnTimeLimit || 60
    });
  }
}

function startTurnTimer(roomCode: string, room: GameRoom) {
  clearTurnTimer(roomCode);
  
  const timeLimit = (room.turnTimeLimit || 60) * 1000;
  
  const timer = setTimeout(async () => {
    const currentRoom = await loadRoomFromDb(roomCode);
    if (!currentRoom || currentRoom.winner || !currentRoom.started) return;

    currentRoom.currentPlayerIndex = (currentRoom.currentPlayerIndex + 1) % currentRoom.players.length;
    await saveRoomToDb(currentRoom);

    broadcastToRoom(roomCode, {
      type: 'gameState',
      room: currentRoom
    });

    startTurnTimer(roomCode, currentRoom);
  }, timeLimit);

  turnTimers.set(roomCode, timer);
}

function clearTurnTimer(roomCode: string) {
  const timer = turnTimers.get(roomCode);
  if (timer) {
    clearTimeout(timer);
    turnTimers.delete(roomCode);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  function getUserIdForPlayer(playerId: string): number | undefined {
    return getPlayerUserId(app, playerId);
  }

  httpServer.on('upgrade', (request: IncomingMessage, socket, head) => {
    if (request.url === '/game') {
      const origin = request.headers.origin;
      const host = request.headers.host;
      
      const allowedOrigins = [
        `http://${host}`,
        `https://${host}`,
        'http://localhost:5000',
        'https://localhost:5000',
      ];
      
      if (origin && !allowedOrigins.includes(origin)) {
        console.log(`Rejected WebSocket from origin: ${origin}`);
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }

      const sessionParser = app.get('sessionParser');
      
      sessionParser(request as any, {} as any, () => {
        const req = request as any;
        
        if (!req.session || !req.session.userId || !req.session.playerId) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        wss.handleUpgrade(request, socket, head, (ws) => {
          clientAuthorizedPlayerIds.set(ws, req.session.playerId);
          wss.emit('connection', ws, request);
        });
      });
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    console.log('Game client connected');

    ws.on('message', async (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());

        switch (message.type) {
          case 'createRoom': {
            const roomCode = generateRoomCode();
            const playerId = clientAuthorizedPlayerIds.get(ws);
            if (!playerId) {
              ws.send(JSON.stringify({ type: 'error', message: 'Unauthorized' }));
              break;
            }
            const playerName = message.playerName || 'Player 1';
            const turnTimeLimit = message.turnTimeLimit || 60;
            const userId = getUserIdForPlayer(playerId);

            const player: Player = {
              id: playerId,
              name: playerName,
              symbol: SYMBOLS[0],
              color: COLORS[0],
              score: 0,
              userId
            };

            const room: GameRoom = {
              code: roomCode,
              players: [player],
              currentPlayerIndex: 0,
              grid: [],
              started: false,
              winner: null,
              turnTimeLimit,
              spectators: []
            };

            await saveRoomToDb(room);
            clientRooms.set(ws, roomCode);
            clientPlayers.set(ws, playerId);
            clientIsSpectator.set(ws, false);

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
            const room = await loadRoomFromDb(roomCode);

            if (!room) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Room not found'
              }));
              break;
            }

            const playerId = clientAuthorizedPlayerIds.get(ws);
            if (!playerId) {
              ws.send(JSON.stringify({ type: 'error', message: 'Unauthorized' }));
              break;
            }
            const playerName = message.playerName || `Player ${room.players.length + 1}`;
            const asSpectator = message.asSpectator || false;
            const userId = getUserIdForPlayer(playerId);

            if (asSpectator) {
              clientRooms.set(ws, roomCode);
              clientPlayers.set(ws, playerId);
              clientIsSpectator.set(ws, true);

              const chatHistory = await storage.getChatMessages(roomCode);

              ws.send(JSON.stringify({
                type: 'spectatorJoined',
                roomCode,
                room,
                chatHistory
              }));

              broadcastToRoom(roomCode, {
                type: 'gameState',
                room
              });
            } else {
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

              const playerIndex = room.players.length;

              const player: Player = {
                id: playerId,
                name: playerName,
                symbol: SYMBOLS[playerIndex],
                color: COLORS[playerIndex],
                score: 0,
                userId
              };

              room.players.push(player);
              await saveRoomToDb(room);

              clientRooms.set(ws, roomCode);
              clientPlayers.set(ws, playerId);
              clientIsSpectator.set(ws, false);

              const chatHistory = await storage.getChatMessages(roomCode);

              ws.send(JSON.stringify({
                type: 'roomJoined',
                roomCode,
                player,
                room,
                chatHistory
              }));

              broadcastToRoom(roomCode, {
                type: 'gameState',
                room
              });
            }
            break;
          }

          case 'startGame': {
            const roomCode = clientRooms.get(ws);
            if (!roomCode) break;

            const room = await loadRoomFromDb(roomCode);
            if (!room) break;

            if (room.players.length < 2) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Need at least 2 players to start'
              }));
              break;
            }

            room.started = true;
            await saveRoomToDb(room);

            startTurnTimer(roomCode, room);

            broadcastToRoom(roomCode, {
              type: 'gameState',
              room
            });
            break;
          }

          case 'placeSymbol': {
            const roomCode = clientRooms.get(ws);
            if (!roomCode) break;

            const room = await loadRoomFromDb(roomCode);
            if (!room || !room.started || room.winner) break;

            const playerId = clientAuthorizedPlayerIds.get(ws);
            if (!playerId) {
              ws.send(JSON.stringify({ type: 'error', message: 'Unauthorized' }));
              break;
            }

            const { row, col } = message;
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

            if (!isAdjacentToExistingCell(row, col, room.grid)) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Symbol must be adjacent to an existing symbol'
              }));
              break;
            }

            room.grid.push({ row, col, playerId });

            const moves = await storage.getGameMoves(roomCode);
            await storage.addGameMove({
              roomCode,
              playerId,
              playerName: currentPlayer.name,
              row,
              col,
              moveNumber: moves.length + 1
            });

            const squaresCount = checkForSquares(room.grid, playerId);
            currentPlayer.score = squaresCount;

            if (squaresCount > 0) {
              room.winner = currentPlayer;
              clearTurnTimer(roomCode);

              for (const player of room.players) {
                if (player.userId) {
                  const isWinner = player.id === currentPlayer.id;
                  let stats = await storage.getPlayerStats(player.userId);
                  
                  if (!stats) {
                    stats = await storage.createPlayerStats(player.userId);
                  }
                  
                  await storage.updatePlayerStats(player.userId, {
                    wins: stats.wins + (isWinner ? 1 : 0),
                    losses: stats.losses + (isWinner ? 0 : 1),
                    gamesPlayed: stats.gamesPlayed + 1,
                  });
                }
              }
            } else {
              room.currentPlayerIndex = (room.currentPlayerIndex + 1) % room.players.length;
              startTurnTimer(roomCode, room);
            }

            await saveRoomToDb(room);

            broadcastToRoom(roomCode, {
              type: 'gameState',
              room
            });
            break;
          }

          case 'resetGame': {
            const roomCode = clientRooms.get(ws);
            if (!roomCode) break;

            const room = await loadRoomFromDb(roomCode);
            if (!room) break;

            room.grid = [];
            room.currentPlayerIndex = 0;
            room.winner = null;
            room.started = true;
            room.players.forEach(p => p.score = 0);

            await saveRoomToDb(room);
            clearTurnTimer(roomCode);
            startTurnTimer(roomCode, room);

            broadcastToRoom(roomCode, {
              type: 'gameState',
              room
            });
            break;
          }

          case 'sendChat': {
            const roomCode = clientRooms.get(ws);
            const playerId = clientPlayers.get(ws);
            if (!roomCode || !playerId) break;

            const room = await loadRoomFromDb(roomCode);
            if (!room) break;

            const isSpectator = clientIsSpectator.get(ws) || false;
            let playerName = 'Unknown';
            
            if (isSpectator) {
              playerName = `Spectator ${playerId.substring(0, 4)}`;
            } else {
              const player = room.players.find(p => p.id === playerId);
              if (player) playerName = player.name;
            }

            const chatMessage = await storage.addChatMessage({
              roomCode,
              playerId,
              playerName,
              message: message.message
            });

            broadcastToRoom(roomCode, {
              type: 'chatMessage',
              message: {
                id: chatMessage.id,
                playerName: chatMessage.playerName,
                message: chatMessage.message,
                timestamp: chatMessage.timestamp
              }
            });
            break;
          }

          case 'requestHistory': {
            const roomCode = message.roomCode.toUpperCase();
            const moves = await storage.getGameMoves(roomCode);

            ws.send(JSON.stringify({
              type: 'gameHistory',
              roomCode,
              moves
            }));
            break;
          }
        }
      } catch (error) {
        console.error('Error handling message:', error);
      }
    });

    ws.on('close', async () => {
      const roomCode = clientRooms.get(ws);
      const disconnectedPlayerId = clientPlayers.get(ws);
      const wasSpectator = clientIsSpectator.get(ws) || false;
      
      if (roomCode && disconnectedPlayerId) {
        clientRooms.delete(ws);
        clientPlayers.delete(ws);
        clientIsSpectator.delete(ws);
        clientAuthorizedPlayerIds.delete(ws);
        console.log(`Client disconnected from room ${roomCode}`);

        if (!wasSpectator) {
          const room = await loadRoomFromDb(roomCode);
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
                clearTurnTimer(roomCode);
              }

              console.log(`Player ${disconnectedPlayer.name} removed from room ${roomCode}`);

              if (room.players.length === 0) {
                await storage.deleteGameRoom(roomCode);
                clearTurnTimer(roomCode);
                console.log(`Room ${roomCode} deleted (empty)`);
              } else {
                await saveRoomToDb(room);
                
                broadcastToRoom(roomCode, {
                  type: 'gameState',
                  room
                });
              }
            }
          }
        }
      }
    });
  });

  return httpServer;
}
