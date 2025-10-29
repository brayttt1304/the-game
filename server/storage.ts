import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import {
  users,
  gameRooms,
  gameMoves,
  chatMessages,
  playerStats,
  type User,
  type InsertUser,
  type GameRoom,
  type InsertGameRoom,
  type GameMove,
  type InsertGameMove,
  type ChatMessage,
  type InsertChatMessage,
  type PlayerStats,
  type InsertPlayerStats,
} from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}

const sql = neon(process.env.DATABASE_URL);
export const db = drizzle(sql);

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Game room methods
  getGameRoom(code: string): Promise<GameRoom | undefined>;
  createGameRoom(room: InsertGameRoom): Promise<GameRoom>;
  updateGameRoom(code: string, updates: Partial<InsertGameRoom>): Promise<GameRoom | undefined>;
  deleteGameRoom(code: string): Promise<void>;

  // Game move methods
  getGameMoves(roomCode: string): Promise<GameMove[]>;
  addGameMove(move: InsertGameMove): Promise<GameMove>;

  // Chat methods
  getChatMessages(roomCode: string): Promise<ChatMessage[]>;
  addChatMessage(message: InsertChatMessage): Promise<ChatMessage>;

  // Player stats methods
  getPlayerStats(userId: number): Promise<PlayerStats | undefined>;
  createPlayerStats(userId: number): Promise<PlayerStats>;
  updatePlayerStats(userId: number, updates: Partial<Omit<InsertPlayerStats, 'userId'>>): Promise<PlayerStats | undefined>;
}

export class DbStorage implements IStorage {
  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  // Game room methods
  async getGameRoom(code: string): Promise<GameRoom | undefined> {
    const result = await db.select().from(gameRooms).where(eq(gameRooms.code, code)).limit(1);
    return result[0];
  }

  async createGameRoom(room: InsertGameRoom): Promise<GameRoom> {
    const result = await db.insert(gameRooms).values(room).returning();
    return result[0];
  }

  async updateGameRoom(code: string, updates: Partial<InsertGameRoom>): Promise<GameRoom | undefined> {
    const result = await db
      .update(gameRooms)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(gameRooms.code, code))
      .returning();
    return result[0];
  }

  async deleteGameRoom(code: string): Promise<void> {
    await db.delete(gameRooms).where(eq(gameRooms.code, code));
  }

  // Game move methods
  async getGameMoves(roomCode: string): Promise<GameMove[]> {
    return await db
      .select()
      .from(gameMoves)
      .where(eq(gameMoves.roomCode, roomCode))
      .orderBy(gameMoves.moveNumber);
  }

  async addGameMove(move: InsertGameMove): Promise<GameMove> {
    const result = await db.insert(gameMoves).values(move).returning();
    return result[0];
  }

  // Chat methods
  async getChatMessages(roomCode: string): Promise<ChatMessage[]> {
    return await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.roomCode, roomCode))
      .orderBy(chatMessages.timestamp);
  }

  async addChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const result = await db.insert(chatMessages).values(message).returning();
    return result[0];
  }

  // Player stats methods
  async getPlayerStats(userId: number): Promise<PlayerStats | undefined> {
    const result = await db.select().from(playerStats).where(eq(playerStats.userId, userId)).limit(1);
    return result[0];
  }

  async createPlayerStats(userId: number): Promise<PlayerStats> {
    const result = await db.insert(playerStats).values({ userId }).returning();
    return result[0];
  }

  async updatePlayerStats(userId: number, updates: Partial<Omit<InsertPlayerStats, 'userId'>>): Promise<PlayerStats | undefined> {
    const result = await db
      .update(playerStats)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(playerStats.userId, userId))
      .returning();
    return result[0];
  }
}

export const storage = new DbStorage();
