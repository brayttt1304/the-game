import type { Express, Request, Response } from "express";
import bcrypt from "bcrypt";
import { storage } from "./storage";
import "./types";

const SALT_ROUNDS = 10;

export function registerAuthRoutes(app: Express) {
  // Signup endpoint
  app.post("/api/auth/signup", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      if (username.length < 3) {
        return res.status(400).json({ error: "Username must be at least 3 characters" });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }

      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        return res.status(400).json({ error: "Username already taken" });
      }

      const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
      const user = await storage.createUser({
        username,
        password: hashedPassword,
      });

      await storage.createPlayerStats(user.id);

      const playerId = `player_${user.id}_${Math.random().toString(36).substring(7)}`;
      req.session.userId = user.id;
      req.session.playerId = playerId;
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      res.json({
        user: {
          id: user.id,
          username: user.username,
        },
        playerId,
      });
    } catch (error) {
      console.error("Signup error:", error);
      res.status(500).json({ error: "Server error during signup" });
    }
  });

  // Login endpoint
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ error: "Invalid username or password" });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return res.status(401).json({ error: "Invalid username or password" });
      }

      const playerId = `player_${user.id}_${Math.random().toString(36).substring(7)}`;
      req.session.userId = user.id;
      req.session.playerId = playerId;
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      res.json({
        user: {
          id: user.id,
          username: user.username,
        },
        playerId,
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Server error during login" });
    }
  });

  // Logout endpoint
  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ error: "Server error during logout" });
      }
      res.clearCookie("connect.sid");
      res.json({ success: true });
    });
  });

  // Get current user endpoint
  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      const stats = await storage.getPlayerStats(user.id);

      if (!req.session.playerId) {
        req.session.playerId = `player_${user.id}_${Math.random().toString(36).substring(7)}`;
        await new Promise<void>((resolve, reject) => {
          req.session.save((err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      }

      res.json({
        user: {
          id: user.id,
          username: user.username,
        },
        playerId: req.session.playerId,
        stats: stats || { wins: 0, losses: 0, gamesPlayed: 0 },
      });
    } catch (error) {
      console.error("Get current user error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  const playerIdToUserId = new Map<string, number>();
  const userIdToPlayerId = new Map<number, string>();

  app.post("/api/auth/validate-player", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId || !req.session.playerId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      playerIdToUserId.set(req.session.playerId, req.session.userId);
      userIdToPlayerId.set(req.session.userId, req.session.playerId);

      res.json({ playerId: req.session.playerId });
    } catch (error) {
      console.error("Validate player error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  app.set("playerIdToUserId", playerIdToUserId);
}

export function getPlayerUserId(app: any, playerId: string): number | undefined {
  const mapping = app.get("playerIdToUserId") as Map<string, number>;
  return mapping?.get(playerId);
}
