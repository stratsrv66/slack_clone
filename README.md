# Slack Clone — Plateforme de messagerie Full Stack

Un clone de Slack professionnel et prêt pour la production, construit avec une stack technique moderne. Ce projet propose une messagerie en temps réel, la gestion d'espaces de travail (workspaces), la communication par canaux, des réponses en fil de discussion (threads) et une architecture scalable prête pour les microservices.

## 🚀 Aperçu

Ce dépôt est un monorepo contenant à la fois le backend et le frontend pour l'application Slack Clone. Il est conçu pour démontrer les meilleures pratiques du développement web moderne, y compris la synchronisation en temps réel, le traitement de tâches en arrière-plan et une authentification sécurisée.

### Fonctionnalités Clés

- **Messagerie en Temps Réel** : Livraison instantanée des messages via WebSockets (Socket.IO).
- **Espaces de Travail & Canaux** : Créez plusieurs espaces de travail avec des canaux publics et privés.
- **Conversations par Fil (Threads)** : Répondez à des messages spécifiques pour garder les discussions organisées.
- **Indicateurs de Présence** : Voyez qui est en ligne en temps réel.
- **Indicateurs de Saisie** : Feedback en temps réel "en train d'écrire...".
- **Recherche plein texte** : Recherchez dans les messages grâce à la recherche plein texte de PostgreSQL.
- **Design Responsive** : Une interface élégante et premium construite avec Tailwind CSS et Next.js.
- **Authentification Sécurisée** : Authentification basée sur JWT avec rotation des tokens d'accès/rafraîchissement.
- **Tâches en arrière-plan** : Notifications et distribution gérées par BullMQ et Redis.

## 🛠️ Stack Technique

### Backend
- **Framework** : NestJS (Node.js)
- **Base de données** : PostgreSQL avec Prisma ORM
- **Temps Réel** : Socket.IO
- **Cache & File d'attente** : Redis + BullMQ
- **Authentification** : Passport.js (JWT & Local)
- **Documentation API** : Swagger (OpenAPI)

### Frontend
- **Framework** : Next.js 14 (App Router)
- **Langage** : TypeScript
- **Gestion d'état** : Zustand & TanStack Query
- **Stylisation** : Tailwind CSS
- **Icônes** : Lucide React

## 📁 Structure du Projet

```text
slack_clone/
├── backend/      # API NestJS, Schéma de base de données, Workers en arrière-plan
└── frontend/     # Application Next.js, Composants UI, Gestion d'état
```

## 🚥 Démarrage Rapide

### 1. Prérequis
- Docker & Docker Compose (Recommandé)
- Node.js 20+
- npm ou yarn

### 2. Installation & Lancement

La manière la plus simple de commencer est d'utiliser le fichier Docker Compose situé dans le répertoire `backend` pour lancer l'infrastructure.

#### Backend
```bash
cd backend
cp .env.example .env
docker compose up -d  # Lance Postgres & Redis
npm install
npx prisma migrate dev
npm run start:dev
```

#### Frontend
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Le frontend sera disponible sur [http://localhost:5173](http://localhost:5173).
La documentation de l'API backend est disponible sur [http://localhost:3000/api/docs](http://localhost:3000/api/docs).

## 📄 Documentation

Pour des informations plus détaillées, veuillez vous référer aux README individuels :

- [Documentation Backend](./backend/README.md)
- [Documentation Frontend](./frontend/README.md)

## 📝 Licence

Ce projet est sous licence MIT.
