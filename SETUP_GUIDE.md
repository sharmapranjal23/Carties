# SETUP_GUIDE.md — Local & Docker Setup Guide

## Option A: Zero-Docker Local Development (Recommended for 8 GB RAM Windows Laptops)

### Prerequisites
- `.NET SDK 10` (`10.0.403` verified)
- `Node.js 24+` (`v26.13.1` verified) & `npm`

### Environment Variables
1. Copy `.env.example` if customizing keys (`GEMINI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`).
2. `frontend/web-app/.env.local` is pre-configured for `http://localhost:3000`, `http://localhost:5001`, and `http://localhost:6001`.

### Start & Stop
```powershell
# Start all 6 .NET microservices + Next.js
.\START.ps1

# Start backend services only
.\START.ps1 -BackendOnly

# Stop all services cleanly
.\STOP.ps1
```

Runtime SQLite databases are stored in `local-data/` and logs in `logs/`.

---

## Option B: Docker Compose (Full PostgreSQL + RabbitMQ + Meilisearch + Redis)

> Requires **Docker Desktop** with **WSL 2** enabled.

```powershell
# Full production-like stack
docker compose up -d --build

# Lightweight 8GB-optimized Docker profile (SQLite + HTTP Relay inside containers)
docker compose -f docker-compose.lightweight.yml up -d --build

# Stop containers (volumes preserved)
docker compose down
```
