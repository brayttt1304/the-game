import { pgTable, text, serial, integer, boolean, timestamp, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const gameRooms = pgTable("game_rooms", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  players: json("players").notNull().$type<Array<{
    id: string;
    name: string;
    symbol: string;
    color: string;
    score: number;
  }>>(),
  currentPlayerIndex: integer("current_player_index").notNull().default(0),
  grid: json("grid").notNull().$type<Array<{
    row: number;
    col: number;
    playerId: string;
  }>>(),
  started: boolean("started").notNull().default(false),
  winner: json("winner").$type<{
    id: string;
    name: string;
    symbol: string;
    color: string;
    score: number;
  } | null>(),
  turnTimeLimit: integer("turn_time_limit").default(60),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const gameMoves = pgTable("game_moves", {
  id: serial("id").primaryKey(),
  roomCode: text("room_code").notNull(),
  playerId: text("player_id").notNull(),
  playerName: text("player_name").notNull(),
  row: integer("row").notNull(),
  col: integer("col").notNull(),
  moveNumber: integer("move_number").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  roomCode: text("room_code").notNull(),
  playerId: text("player_id").notNull(),
  playerName: text("player_name").notNull(),
  message: text("message").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const playerStats = pgTable("player_stats", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  gamesPlayed: integer("games_played").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type GameRoom = typeof gameRooms.$inferSelect;
export type InsertGameRoom = typeof gameRooms.$inferInsert;
export type GameMove = typeof gameMoves.$inferSelect;
export type InsertGameMove = typeof gameMoves.$inferInsert;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = typeof chatMessages.$inferInsert;
export type PlayerStats = typeof playerStats.$inferSelect;
export type InsertPlayerStats = typeof playerStats.$inferInsert;
