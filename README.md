# NEXARA

**GPU Cloud & Serverless AI Inference Platform** — GPU araştırma bulutu ve serverless AI çıkarım platformu.

A production-grade marketplace for GPU compute: rent on-demand GPU pods, deploy serverless AI endpoints, and attach persistent network storage. Hardware providers publish their machines and earn per-second payouts while the platform handles metering, isolation, and settlement.

RunPod tarzı GPU pazaryerinin daha hızlı, daha şeffaf ve daha güvenli hali:

- **Saniye bazlı faturalama** — sunucu-otoriter ölçüm, tam sayı mikro-dolar muhasebesi (yuvarlama kaybı sıfır).
- **Çift taraflı muhasebe defteri** — her işlem için borç/alacak satırları; bakiye-defter mutabakatı günlük doğrulanır.
- **Katmanlı komisyon** — Community %15, Secure %20, Serverless %20, Depolama %25; oranlar admin panelinden canlı yönetilir, geçmiş olaylara snapshot'lanır.
- **Sağlayıcı (Host) pazaryeri** — daemon challenge-response ile GPU/VRAM doğrulama, telemetri bazlı sapma tespiti, otomatik hakediş.
- **Admin operasyon paneli** — komisyon yönetimi, sağlayıcı onayları, abuse/SOC kuyruğu, mutabakat raporu, canlı güvenlik olay akışı.
- **Çoklu dil** — Türkçe, İngilizce, Almanca, İspanyolca (istemci tarafı, kalıcı seçim).

## Architecture

| Module | Path | Responsibility |
|---|---|---|
| Contracts | `src/contracts/` | Zod şemaları, hata kodları, olay tipleri — tek doğruluk kaynağı |
| Compute | `src/lib/pods/` + `api/pods/` | Pod yaşam döngüsü, stok, atomik tahsis |
| Billing | `src/lib/billing/` + `api/billing/` | Saniyelik sayaç, ledger, komisyon motoru |
| Payments | `api/billing/topup/` | Bakiye yükleme (idempotency-key zorunlu) |
| IAM | `src/lib/auth.ts`, `rate-limit.ts` | scrypt + sunucu tarafı oturum + RBAC + rate limit |
| Audit/SOC | `src/lib/audit.ts` | Append-only, hash zincirli güvenlik olay kaydı |
| Console | `src/components/console/` | Geliştirici paneli (pods, serverless, storage, billing) |
| Admin | `src/components/admin/` | Operasyon ve mutabakat paneli |
| Runtime | `mini-services/pod-runtime/` | WebSocket terminal ve yaşam döngüsü servisi |

## Getting Started

```bash
bun install
cp .env.example .env          # SESSION_SECRET değerini üretin
bun run db:push
bun run dev                   # http://localhost:3000
```

Environment variables:

| Variable | Description |
|---|---|
| `DATABASE_URL` | Prisma SQLite bağlantısı (`file:.../db/custom.db`) |
| `SESSION_SECRET` | Oturum imza anahtarı — 64 byte hex, zorunlu |
| `DEMO_MODE` | `true` iken sandbox ödeme akışı açılır; prod'da kapatın |

## Multi-Language

Arayüz dili console ve landing üzerinden anında değiştirilebilir; seçim tarayıcıda kalır.
Yeni dil eklemek için `src/lib/i18n/dictionaries/` altına aynı tipte bir sözlük ekleyin — tip sistemi eksik çevirileri derleme aşamasında yakalar.

## Security

- scrypt (16B salt, 64B key, `timingSafeEqual`) parola hash'i; HttpOnly + SameSite cookie.
- Sunucu tarafı oturum deposu: iptal edilebilir oturumlar, cihaz/IP görünürlüğü.
- Her yazma uç noktasında Zod doğrulama; IDOR koruması; admin uçlarında rol zorlaması.
- Endpoint + IP + kullanıcı bazlı hız sınırlama ve kilit lenme (brute-force lockout).
- Hash zincirli, ekle-yaz (append-only) denetim kayıtları.

## Roadmap

1. Postgres + migrations geçişi, Redis destekli rate limiting
2. Gerçek PSP entegrasyonu (webhook + idempotency), otomatik host hakedişleri
3. Serverless cold-start optimizasyonu ve sıcak worker havuzu
4. Genişletilmiş telemetri ve anomali tabanlı abuse tespiti

---

© 2025 NEXARA. Tüm hakları saklıdır. All rights reserved.
