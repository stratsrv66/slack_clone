[← Back to Root](../README.md)

# Slack Clone — Frontend (Next.js)

A premium, responsive frontend for the Slack Clone project, built with **Next.js 14**, **Tailwind CSS**, and **TanStack Query**.

## 🛠️ Tech Stack

- **Next.js 14**: App Router, Server Components, and optimized routing.
- **TypeScript**: Full type safety for components and API interactions.
- **Tailwind CSS**: Modern, utility-first styling for a premium look and feel.
- **Zustand**: Lightweight and scalable global state management (Auth, Chat).
- **TanStack Query (v5)**: Efficient server-state management, caching, and synchronization.
- **Axios**: HTTP client with JWT interceptors for automatic token rotation.
- **Socket.io-client**: Real-time bidirectional communication.

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- A running backend instance (see [Backend Setup](../backend/README.md))

### Installation

```bash
# 1. Navigate to the frontend directory
cd frontend

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local

# 4. Start the development server
npm run dev
```

The application will be available at **http://localhost:5173**. This specific port is required by the backend CORS configuration.

## 🌐 Environment Variables

| Variable | Description | Default Value |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL for the REST API | `http://localhost:3000/api/v1` |
| `NEXT_PUBLIC_WS_URL` | URL for the WebSocket namespace | `http://localhost:3000/ws` |

## 📁 Architecture & Structure

```text
src/
├── app/            # Next.js App Router (pages & layouts)
├── components/     # Reusable UI components & Auth guards
├── lib/            # Utilities, API clients, and type definitions
├── store/          # Zustand stores for global state
└── hooks/          # Custom React hooks (if applicable)
```

## ✨ Features

- **Auth Flow**: Seamless Login/Register with JWT (Access + Refresh rotation).
- **Workspace Navigation**: Quickly switch between different workspaces.
- **Real-time Chat**: Messages appear instantly without refreshing.
- **Threaded Replies**: Depth-based conversations for organized discussions.
- **Presence & Typing**: Visual feedback on user status and activity.
- **Responsive Layout**: Optimized for both desktop and tablet views.

## 🧪 Development

To maintain code quality:
```bash
npm run lint    # Run ESLint
npm run build   # Build for production
```

## 📄 License

MIT
