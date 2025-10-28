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
- In-memory game state management using Maps (gameRooms, clientRooms, clientPlayers)
- Turn-based gameplay with server-side validation
- Square detection algorithm for scoring
- Support for up to 6 players per room with unique symbols and colors

**Session Management**
- In-memory storage implementation (`MemStorage` class)
- User management interface (`IStorage`) for potential database integration
- Player identification using randomly generated client-side IDs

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
- Users table with id (serial primary key), username (unique), and password fields
- Zod schema validation for user input via drizzle-zod integration
- Shared schema between client and server for type consistency

**Storage Strategy**
- Currently using in-memory storage for game state (ephemeral)
- Database configured for user authentication/persistence
- Game rooms and active sessions stored in-memory Maps
- No persistence of game history or active game state to database

### External Dependencies

**Third-Party Services**
- Neon Database: Serverless PostgreSQL hosting (configured via DATABASE_URL environment variable)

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