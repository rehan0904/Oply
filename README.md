# Omegle 2.0 - Safe Social Discovery Platform

A secure, age-safe social discovery mobile app built with React Native (Expo) and Node.js.

## ✨ Features

- **JWT Authentication** - Secure sign-up/sign-in with token-based auth
- **Age-Safe Matching** - Teens (13-17) only match with teens, adults (18+) with adults
- **Real-time Chat** - WebSocket-powered instant messaging
- **Safety First** - Report, block, and auto-moderation systems
- **Premium UI** - Gradient styling and modern design

## 🛠 Tech Stack

| Layer | Technology |
|-------|------------|
| Mobile | Expo, React Native, TypeScript, Expo Router |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL (Neon), Drizzle ORM |
| Auth | JWT (jsonwebtoken, bcryptjs) |
| Real-time | WebSocket (ws) |

## 🚀 Setup

### 1. Environment Variables
```bash
cp .env.example .env
# Edit .env with your values:
# - DATABASE_URL (Neon PostgreSQL)
# - JWT_SECRET (random string, min 32 chars)
```

### 2. Backend
```bash
cd server
npm install
npm run db:push    # Push schema to Neon
npm run dev        # Start on http://localhost:3000
```

### 3. Mobile App
```bash
cd mobile
npm install
npx expo start     # Open in Expo Go
```

## 🔒 Safety Features

- **COPPA Compliant** - Under-13 users blocked at signup
- **Age Separation** - Strict teen/adult pool separation
- **Rate Limiting** - 5 matches/hour, 3 reports/day
- **Auto-Suspend** - 3+ reports = auto-ban pending review
- **Audit Logs** - All actions logged for moderation

## 📱 Screens

| Screen | Description |
|--------|-------------|
| Login | Email/password authentication |
| Register | Age verification (DOB required) |
| Discover | Find matches with safety info |
| Chat | Real-time messaging with report/block |
| Profile | User info, settings, safety status |

## 📄 License

MIT
