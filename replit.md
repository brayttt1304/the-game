# Square Strategy - Multiplayer Grid Game

## Overview

Square Strategy is a real-time multiplayer grid-based game where players take turns placing symbols on a 15x15 grid to form squares and compete for the highest score. The application features a modern React frontend with 3D graphics capabilities, a WebSocket-powered Express backend for real-time gameplay, and PostgreSQL database integration using Drizzle ORM.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System**
- React 18 with TypeScript for type-safe component development
- Vite as the build tool and development server with HMR (Hot Module Replacement)
- Client-side rendering with root mounted to a single-page application

**UI Framework & Styling**
- Tailwind CSS for utility-first styling with custom theme configuration
- Radix UI primitives for accessible, unstyled component foundations
- shadcn/ui component library built on top of Radix UI
- Custom CSS variables for theming (colors, border radius, spacing)
- PostCSS with Autoprefixer for CSS processing

**State Management**
- Zustand for global state management with middleware support
- `useGame` store manages game state (phase, players, room, WebSocket connection)
- `useAudio` store handles sound effects and background music
- Zustand's `subscribeWithSelector` middleware for selective state subscriptions

**3D Graphics & Visual Effects**
- React Three Fiber for declarative 3D rendering with Three.js
- @react-three/drei for helpful Three.js abstractions and utilities
- @react-three/postprocessing for visual effects and shaders
- GLSL shader support via vite-plugin-glsl
- Support for GLTF/GLB 3D model formats

**Client-Side Routing**
- Path aliasing configured (`@/` for client/src, `@shared/` for shared)
- Single-page application structure with component-based navigation
- 404 fallback page for undefined routes

### Backend Architecture

**Server Framework**
- Express.js as the HTTP server framework
- WebSocket server (ws library) for real-time bidirectional communication
- HTTP and WebSocket servers run on the same port for simplicity

**Game Logic & Real-time Communication**
- WebSocket-based game rooms with unique 6-character alphanumeric codes
- Session-authenticated WebSocket connections (validates session during upgrade)
- Origin header validation to prevent cross-site WebSocket hijacking
- In-memory game state: gameRooms, clientRooms, clientPlayers, clientAuthorizedPlayerIds
- Server-authoritative player actions (playerId derived from authenticated session, not client-provided)
- Turn-based gameplay with server-side validation and adjacency requirement
- Square detection algorithm for scoring
- Support for up to 6 players per room with unique symbols and colors
- Automatic stats updates for authenticated users at game completion

**Authentication & Session Management**
- Bcrypt password hashing (10 salt rounds) for secure credential storage
- Express-session with PostgreSQL-backed session store (connect-pg-simple)
- Session cookies: httpOnly, secure (production), sameSite: 'lax' for CSRF protection
- Server-authoritative player identity: playerId generated server-side and stored in session
- WebSocket authentication: session validation during upgrade with Origin header checks
- Required environment variable: SESSION_SECRET (server fails to start if missing)

**Development Tooling**
- Vite middleware integration in development mode
- Custom request/response logging middleware
- Runtime error overlay plugin for better debugging
- TypeScript compilation checking without emitting files

### Data Storage & Schema

**Database Configuration**
- Drizzle ORM for type-safe database operations
- PostgreSQL as the primary database (via @neondatabase/serverless)
- Neon serverless PostgreSQL adapter for connection pooling
- Migration system with schema defined in `shared/schema.ts`

**Schema Design**
- Users table: id (serial), username (unique), password (bcrypt hashed)
- PlayerStats table: userId (foreign key), wins, losses, gamesPlayed
- Session table: auto-created by connect-pg-simple for persistent sessions
- Zod schema validation for user input via drizzle-zod integration
- Shared schema between client and server for type consistency

**Storage Strategy**
- In-memory storage for active game rooms (ephemeral)
- PostgreSQL for user accounts, sessions, and player statistics (persistent)
- Stats tracking: wins/losses updated at game end for authenticated users
- Lazy stats creation: player stats row created on first game completion if missing
- PlayerId→userId mapping validated against session to prevent impersonation

### External Dependencies

**Required Environment Variables**
- SESSION_SECRET: Cryptographic secret for session cookie signing (mandatory, no default)
- DATABASE_URL: PostgreSQL connection string (auto-configured on Replit)

**Third-Party Services**
- Neon Database: Serverless PostgreSQL hosting for user data and sessions

**Core Libraries**
- Express: Web application framework
- WebSocket (ws): Real-time bidirectional communication
- Drizzle ORM + Drizzle Kit: Database ORM and migration management
- React + React DOM: UI framework
- Vite: Build tool and development server
- TypeScript: Type safety across the stack

**UI Component Libraries**
- Radix UI: 30+ accessible component primitives
- Lucide React: Icon library
- class-variance-authority: Variant-based component styling
- clsx + tailwind-merge: Utility class management

**State & Data Management**
- Zustand: Lightweight state management
- TanStack Query (React Query): Server state management (configured but not heavily utilized)
- Zod: Runtime type validation

**3D Graphics Stack**
- Three.js: WebGL 3D graphics library
- React Three Fiber: React renderer for Three.js
- @react-three/drei: Three.js helpers
- @react-three/postprocessing: Visual effects

**Development Dependencies**
- tsx: TypeScript execution for server
- esbuild: Fast bundler for production server build
- @vitejs/plugin-react: React integration for Vite
- @replit/vite-plugin-runtime-error-modal: Error overlay plugin

**Build & Deployment**
- Production build bundles client (Vite) and server (esbuild) separately
- Server bundle targets Node.js with ESM format
- External packages not bundled with server
- Static assets served from dist/public in production