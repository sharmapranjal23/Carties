---
title: APEXBID Backend
emoji: 🏎️
colorFrom: lime
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

# APEXBID — .NET 10 Microservices Backend

This Hugging Face Docker Space hosts all 6 APEXBID .NET 10 microservices (`IdentityService`, `AuctionService`, `BidService`, `SearchService`, `NotificationService`, `GatewayService`) behind an Nginx reverse proxy on port `7860`.

- **Healthcheck / Gateway:** `/health`
- **OIDC Discovery:** `/.well-known/openid-configuration`
- **SignalR Hub:** `/notifications`
