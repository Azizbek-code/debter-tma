# Debter Platform — Full Documentation

## Architecture Overview

```
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│  Telegram Bot   │────▶│   Backend (Express)   │◀────│  Admin Panel    │
│  @debteruz_bot  │     │  debter-app.onrender  │     │  debter-admin   │
└─────────────────┘     └──────────┬───────────┘     └─────────────────┘
                                   │
┌─────────────────┐                │
│   TMA Frontend  │────────────────┘
│  debter-tma.    │
│  vercel.app     │
└─────────────────┘
```

**Stack:**
- Backend: Express.js + TypeScript, PostgreSQL (Neon), Render
- TMA: React 18 + Vite + TypeScript + TailwindCSS, Vercel
- Bot: Telegram Bot API (webhook)
- AI: Groq (Whisper + Llama 3.3), Google Gemini (Vision)
- SMS: Eskiz.uz
- Storage: Cloudflare R2
- Push: Firebase Cloud Messaging

---

## 1. Authentication

### Flow
```
TMA User opens app
  → Telegram sends initData (query_id, user, auth_date, hash)
  → TMA sends: Authorization: tma <initData>
  → Backend validates HMAC-SHA256 hash
  → Auto-creates user if new (from Telegram profile)
  → Sets req.user = { userId, role }
```

### Backend Middleware (`src/middleware/auth.ts`)
Handles TWO auth methods in ONE middleware:
- `Bearer <jwt>` — for mobile/admin (JWT verification)
- `tma <initData>` — for TMA (Telegram hash validation, auto-register)

### TMA Auth Header
```typescript
headers['Authorization'] = `tma ${window.Telegram.WebApp.initData}`;
```

---

## 2. API Response Format

All backend responses follow:
```json
{
  "success": true,
  "message": "Optional message",
  "data": { ... },
  "meta": { "total": 100, "page": 1, "limit": 20 }
}
```

TMA `request()` function auto-unwraps `data` field:
```typescript
const json = await response.json();
if (json.success && json.data) return json.data;
return json;
```

---

## 3. Backend Modules & Endpoints

### Auth (`/api/auth`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /register | No | Register with email/password |
| POST | /login | No | Login |
| POST | /refresh-token | No | Refresh JWT |
| POST | /telegram-login | No | Login via Telegram initData |
| POST | /otp/request | No | Request email OTP |
| POST | /otp/verify | No | Verify OTP |
| POST | /phone/register | No | Register with phone |
| POST | /phone/confirm | No | Confirm phone with OTP |
| POST | /logout | Yes | Logout |
| GET | /profile | Yes | Get profile |
| PUT | /profile | Yes | Update profile |
| PUT | /change-password | Yes | Change password |

### Customers (`/api/customers`)
| Method | Path | Description |
|--------|------|-------------|
| GET | / | List customers (search, page, limit) |
| GET | /:id | Customer detail + transactions |
| POST | / | Create customer |
| PUT | /:id | Update customer |
| DELETE | /:id | Soft delete customer |
| POST | /:id/invite | Send Telegram invite link |

**Create Customer Body:**
```json
{ "name": "Anvar", "phone": "+998901234567", "notes": "..." }
```

### Debts/Transactions (`/api/debts`)
| Method | Path | Description |
|--------|------|-------------|
| GET | / | List transactions (customer_id, status, page, limit) |
| GET | /:id | Transaction detail |
| POST | / | Create debt |
| POST | /payment | Record payment |
| POST | /:id/payments | Add payment to specific debt |
| DELETE | /:id | Delete transaction |

**Create Debt Body:**
```json
{ "customer_id": "uuid", "amount": 50000, "description": "Un uchun", "source": "manual" }
```

**Create Payment Body:**
```json
{ "customer_id": "uuid", "amount": 30000, "description": "Naqd to'lov" }
```

### AI (`/api/ai`)
| Method | Path | Description |
|--------|------|-------------|
| POST | /voice | Transcribe + extract (FormData: audio) |
| POST | /voice-execute | Transcribe + extract + create transaction |
| POST | /scan-receipt | OCR receipt image (FormData: image) |
| POST | /scan-ledger | OCR ledger/notebook image |
| POST | /batch-confirm | Confirm batch of extracted entries |
| POST | /chat-sync | AI chat (sync response) |
| POST | /generate-reminder | Generate reminder text with AI |
| GET | /financial-insight | AI financial insights + recommendations |
| GET | /customer-insights | Risk analysis per customer |

**Voice Response:**
```json
{
  "transcription": "Anvardan 50 ming qarz",
  "extracted": {
    "customer_name": "Anvar",
    "amount": 50000,
    "type": "debt",
    "confidence": 0.95,
    "matched_customer": { "id": "uuid", "name": "Anvar Karimov" },
    "resolution": "exact|multiple|fuzzy|not_found",
    "candidates": [...]
  }
}
```

**Customer Insights Response:**
```json
{
  "summary": { "critical": 2, "high": 5, "medium": 8, "low": 15 },
  "total_outstanding": 5000000,
  "customers": [{
    "customer_id": "uuid",
    "customer_name": "Anvar",
    "risk_level": "high",
    "repayment_probability": 35,
    "days_since_last_payment": 45,
    "balance": 500000,
    "total_paid": 200000
  }]
}
```

### Dashboard (`/api/dashboard`)
| Method | Path | Description |
|--------|------|-------------|
| GET | / | TMA dashboard (total_debt, total_paid, customer_count, today_transactions) |
| GET | /stats | Extended stats |
| GET | /daily-payments?days=30 | Chart data |
| GET | /recent-activity?limit=10 | Recent transactions |

### Reminders (`/api/reminders`)
| Method | Path | Description |
|--------|------|-------------|
| GET | / | List reminders |
| POST | / | Create reminder |
| POST | /:id/send | Send immediately |
| POST | /:id/cancel | Cancel pending |
| DELETE | /:id | Delete |

**Create Reminder Body:**
```json
{
  "customer_id": "uuid",
  "message": "Assalomu alaykum! 50,000 so'm qarzingiz bor.",
  "channel": "telegram",
  "scheduled_time": "2024-01-15T09:00:00Z"
}
```

### Subscription (`/api/subscription`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /plans | No | List all plans |
| GET | /me | Yes | Current subscription |
| GET | /usage | Yes | Monthly usage vs limits |
| POST | /subscribe | Yes | Subscribe to plan |
| POST | /cancel | Yes | Cancel subscription |

### Debtor Portal (`/api/debtor`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /public/:token | No | Debtor login (token-based) |
| GET | /public/:token/dashboard | No | Debtor's debt view |
| POST | /public/:token/payment-request | No | Submit payment proof |
| POST | /public/:token/dispute | No | Submit dispute |
| GET | /qr-link | Yes | QR deep link |
| POST | /send-link/:customerId | Yes | Send portal link (SMS/Telegram) |
| GET | /payment-requests | Yes | List payment requests |
| PUT | /payment-requests/:id | Yes | Approve/reject |

### Reputation (`/api/reputation`)
| Method | Path | Description |
|--------|------|-------------|
| GET | /consent | Get consent status |
| POST | /consent | Set consent (true/false) |
| GET | /my-score | Get reputation score |

### Export (`/api/export`)
| Method | Path | Description |
|--------|------|-------------|
| GET | /transactions?format=csv | Export transactions |
| GET | /customers?format=csv | Export customers |

### Installments (`/api/installments`)
| Method | Path | Description |
|--------|------|-------------|
| GET | / | List contracts |
| POST | / | Create nasiya/murobaha contract |
| GET | /:id | Contract detail |
| GET | /dashboard | Stats |
| GET | /overdue | Overdue payments |
| POST | /payments/:paymentId | Record payment |

### Settings (`/api/settings`)
| Method | Path | Description |
|--------|------|-------------|
| GET | /profile | User profile |
| PUT | /preferences | Update preferences |
| POST | /logo | Upload business logo |

### Encryption (`/api/encryption`)
| Method | Path | Description |
|--------|------|-------------|
| POST | /keys | Store encryption keys |
| GET | /keys | Get encryption keys |
| POST | /keys/recover | Recover with passphrase |

### Notifications (`/api/notifications`)
| Method | Path | Description |
|--------|------|-------------|
| POST | /register-device | Register FCM token |
| DELETE | /unregister-device | Remove device |

---

## 4. Database Tables (26 tables)

### Core
| Table | Purpose |
|-------|---------|
| profiles | Users/shop owners (email, phone, telegram_id, business_name) |
| customers | Customer records per owner |
| transactions | Debts and payments (amount, type, source) |
| otp_codes | Email/phone verification |

### Subscriptions & Billing
| Table | Purpose |
|-------|---------|
| subscription_plans | Plans (Free, Basic, Pro, Business) |
| subscriptions | User-plan assignments |
| payments | Payment history (payme, click, uzum) |
| usage_counters | Monthly usage tracking (customers, transactions, ai_calls) |

### Debtor Portal
| Table | Purpose |
|-------|---------|
| debtor_access_tokens | Access links for debtors |
| debtor_payment_requests | Payment proof submissions |
| debtor_disputes | Dispute management |
| debtor_telegram_links | Telegram-to-customer mapping |

### AI & Analytics
| Table | Purpose |
|-------|---------|
| ai_scan_logs | AI operation logging |
| api_usage_tracker | General API usage |
| customer_insights | Risk analysis cache |

### Reminders & Notifications
| Table | Purpose |
|-------|---------|
| reminders | Scheduled reminders (telegram/sms/whatsapp) |
| device_tokens | Firebase push notification tokens |

### Encryption
| Table | Purpose |
|-------|---------|
| user_encryption_keys | RSA public/encrypted private keys |
| encrypted_data | Encrypted data blobs |

### Offline & Sync
| Table | Purpose |
|-------|---------|
| offline_sync_queue | TMA offline sync buffer |

### Installments
| Table | Purpose |
|-------|---------|
| installment_contracts | Nasiya/Murobaha contracts |
| installment_payments | Payment schedule per contract |
| contract_templates | Reusable contract templates |

### Reputation
| Table | Purpose |
|-------|---------|
| reputation_consents | Opt-in consent tracking |
| reputation_scores | Cross-shop reputation scores |

### Media
| Table | Purpose |
|-------|---------|
| ledger_images | Ledger image storage (R2) |

---

## 5. Subscription Plans

| Plan | Price/mo | Customers | Transactions/mo | AI Calls/mo | Features |
|------|----------|-----------|-----------------|-------------|----------|
| Free | 0 | 5 | 50 | 0 | manual_entry, basic_reports |
| Basic | 29,000 UZS | 50 | 500 | 50 | + ai_voice, scan, reminders, export |
| Pro | 69,000 UZS | ∞ | ∞ | 200 | + ledger_scan, chat, analytics, debtor_portal |
| Business | 149,000 UZS | ∞ | ∞ | ∞ | + multi_branch, team_management, priority_support |

---

## 6. TMA Frontend

### Pages (14)
| Route | Page | Description |
|-------|------|-------------|
| / | HomePage | Dashboard, mic toggle, quick actions |
| /customers | CustomersPage | Customer list + search |
| /customers/:id | CustomerDetailPage | Detail + transaction history |
| /add-customer | AddCustomerPage | Create new customer |
| /add | AddTransactionPage | Add debt or payment |
| /insights | InsightsPage | AI analytics + risk |
| /ai | AIChatPage | AI chat assistant |
| /scan | ScanPage | Camera OCR (receipt/ledger) |
| /reputation | ReputationPage | Reputation score + consent |
| /profile | ProfilePage | User profile + edit |
| /subscription | SubscriptionPage | Plans + usage |
| /reminders | RemindersPage | Create/send reminders |
| /export | ExportPage | Download CSV/Excel |
| /settings | SettingsPage | Encryption, sync, language |

### Components
| Component | Purpose |
|-----------|---------|
| Header | Top bar with menu, title, profile link |
| BottomNav | 5-tab navigation (home, scan, customers, AI, insights) |
| NavigationDrawer | Slide-out full menu |
| LoadingSpinner | Loading state |
| DebtCard | Transaction display card |
| QRScanner | QR code reader |
| VoiceButton | Floating voice button (legacy) |
| VoiceRecordModal | Voice recording modal (legacy, replaced by inline) |

### Voice Recording (Inline Toggle)
```
1 tap → recording starts (button turns red, pulse animation)
2nd tap → recording stops, audio sent to /ai/voice
Result shown inline below button
Customer selection inline
Confirm/Cancel buttons
```

### Offline Support (IndexedDB)
- **pendingTransactions** — queued while offline, auto-syncs on reconnect
- **cachedCustomers** — customer list cache
- **cachedDashboard** — dashboard stats cache
- Auto-sync on `window.online` event

### E2E Encryption
- RSA-OAEP 2048-bit key pair
- AES-256-GCM per transaction
- PBKDF2 key derivation (100k iterations)
- Server stores only encrypted private key

### i18n
- Languages: Russian (ru), O'zbek (uz)
- 191 translation keys
- Stored in localStorage
- Interpolation: `{{name}}`

---

## 7. Telegram Bot

### Commands
| Command | Description |
|---------|-------------|
| /start | Auto-register + show WebApp button |
| /qarz | Quick add debt |
| /mijozlar | List customers |
| /hisobim | Account summary |
| /mening_qarzim | My debts (debtor view) |
| /yordam | Help |

### Features
- Auto-registration on /start
- Voice message → Groq transcription → AI processing
- Text chat → AI assistant
- Reminder delivery (inline buttons: paid/later)
- Deep links: `/start shop_<owner_id>` for debtor portal QR
- WebApp button opens TMA

### Webhook
```
POST https://debter-app.onrender.com/api/telegram/webhook
```

---

## 8. Scheduler (Cron Jobs)

| Schedule | Task |
|----------|------|
| Every minute | Process pending reminders (send if scheduled_time passed) |
| Daily 9:00 AM | Auto-generate AI reminders for overdue debts (>7 days) |
| Daily 3:00 AM | Recalculate reputation scores |

### Auto-Reminder Logic
- Debt overdue > 7 days
- No pending reminder exists
- No reminder sent in last 3 days
- Tone escalation: friendly (1-7d) → formal (8-30d) → urgent (30+d)

---

## 9. External Services

| Service | Usage | API Key Env |
|---------|-------|-------------|
| Groq | Voice transcription (Whisper), LLM chat (Llama 3.3 70B) | GROQ_API_KEY |
| Google Gemini | Receipt/ledger OCR (Vision) | GEMINI_API_KEY |
| Telegram Bot API | Messages, webhooks, TMA | TELEGRAM_BOT_TOKEN |
| Neon PostgreSQL | Database | DATABASE_URL |
| Eskiz.uz | SMS OTP, reminders | ESKIZ_EMAIL, ESKIZ_PASSWORD |
| Cloudflare R2 | Image storage | R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY |
| Firebase | Push notifications | FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY |
| Sentry | Error monitoring (optional) | SENTRY_DSN |

---

## 10. Environment Variables

### Backend (Required)
```env
PORT=3000
NODE_ENV=production
DATABASE_URL=postgresql://...
JWT_SECRET=<min 32 chars>
JWT_REFRESH_SECRET=<min 32 chars>
GROQ_API_KEY=gsk_...
GEMINI_API_KEY=AI...
TELEGRAM_BOT_TOKEN=8915396530:AAG...
TELEGRAM_WEBHOOK_URL=https://debter-app.onrender.com/api/telegram/webhook
TELEGRAM_WEBAPP_URL=https://debter-tma.vercel.app
FRONTEND_URL=https://debter-admin.vercel.app
ENCRYPTION_MASTER_KEY=<64-char hex>
```

### Backend (Optional)
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
ESKIZ_EMAIL=...
ESKIZ_PASSWORD=...
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=debter-files
FIREBASE_PROJECT_ID=...
FIREBASE_CLIENT_EMAIL=...
FIREBASE_PRIVATE_KEY=...
SENTRY_DSN=...
```

### TMA Frontend
```env
VITE_API_URL=https://debter-app.onrender.com/api
```

---

## 11. Deployment

### Backend (Render)
- Service: Web Service
- Build: `npm install && npm run build`
- Start: `npm start`
- Health check: `GET /api/health`
- Auto-deploy on push to main

### TMA Frontend (Vercel)
- Framework: Vite
- Build: `npm run build`
- Output: `dist/`
- Auto-deploy on push to main

### Database (Neon)
- PostgreSQL 15
- Migrations: `npm run migrate`
- Seed: `npm run seed`

---

## 12. Data Flow Diagrams

### Creating a Debt (TMA)
```
User taps "Qarz qo'shish" → AddTransactionPage
  → Selects customer from list
  → Enters amount + description
  → api.addTransaction({ customer_id, type: 'debt', amount })
  → POST /api/debts { customer_id, amount, description }
  → Backend validates schema (Zod)
  → Checks transactions_count limit
  → INSERT INTO transactions
  → Increments usage_counters
  → Returns { success: true, data: transaction }
  → TMA unwraps → navigates back
```

### Voice Input (TMA)
```
User taps mic → recording starts (red button)
User taps again → recording stops
  → FormData with audio blob
  → POST /api/ai/voice
  → Groq Whisper → transcription
  → Groq LLM → extract (customer_name, amount, type)
  → fuzzyMatch(customers, extracted_name)
  → Return { transcription, extracted: { customer, amount, type, candidates } }
  → If multiple matches → show inline selector
  → User confirms → POST /api/ai/voice-execute with selected_customer_id
  → Transaction created automatically
```

### Reminder Auto-Send
```
Scheduler (9:00 AM daily):
  → Find all debts overdue > 7 days
  → Filter: no pending reminder, no sent in 3 days
  → For each: generate AI message (Groq LLM)
  → Create reminder record (status: pending, channel: telegram)

Scheduler (every minute):
  → Find reminders: status=pending, scheduled_time <= now
  → For each: send via channel
    → Telegram: bot.sendMessage with inline buttons
    → SMS: Eskiz.uz API
  → Update status: sent/failed
```

### Debtor Portal
```
Shop owner → POST /api/debtor/send-link/:customerId { channel: "telegram" }
  → Generate unique token
  → Send link via Telegram/SMS
  → Debtor opens: /api/debtor/public/:token
  → Token validated → sees debt dashboard
  → Can submit payment proof or dispute
  → Shop owner reviews in /api/debtor/payment-requests
```

---

## 13. Security

### Authentication
- JWT access tokens (15min expiry)
- Refresh tokens (7 days)
- TMA hash validation (HMAC-SHA256 with bot token)
- Rate limiting on all endpoints

### Encryption
- At-rest: AES-256-GCM server-side (optional per user)
- E2E: RSA-OAEP + AES-GCM client-side
- Passwords: bcrypt (12 rounds)
- Master key: 256-bit hex

### Rate Limits
- General: 100 req/60s
- Auth: Stricter limits
- AI: Custom limits per plan
- TMA sync: Rate limited

### Input Validation
- All inputs validated with Zod schemas
- SQL injection prevention (parameterized queries)
- XSS prevention (no raw HTML rendering)
- File upload limits (10MB max)

---

## 14. TMA ↔ Backend Integration Map

| TMA Feature | API Endpoint | Backend Module |
|-------------|-------------|----------------|
| Dashboard stats | GET /dashboard | dashboard |
| Customer list | GET /customers | customers |
| Customer detail | GET /customers/:id | customers |
| Create customer | POST /customers | customers |
| Create debt | POST /debts | debts |
| Record payment | POST /debts/payment | debts |
| Voice input | POST /ai/voice | ai |
| Voice execute | POST /ai/voice-execute | ai |
| Scan receipt | POST /ai/scan-receipt | ai |
| Scan ledger | POST /ai/scan-ledger | ai |
| AI chat | POST /ai/chat-sync | ai |
| Financial insights | GET /ai/financial-insight | ai |
| Risk analysis | GET /ai/customer-insights | ai |
| Reminder list | GET /reminders | reminders |
| Create reminder | POST /reminders | reminders |
| Send reminder | POST /reminders/:id/send | reminders |
| AI reminder text | POST /ai/generate-reminder | ai |
| Subscription plans | GET /subscription/plans | subscription |
| My subscription | GET /subscription/me | subscription |
| Usage stats | GET /subscription/usage | subscription |
| Subscribe | POST /subscription/subscribe | subscription |
| Reputation score | GET /reputation/my-score | reputation |
| Consent toggle | POST /reputation/consent | reputation |
| Export transactions | GET /export/transactions | export |
| Export customers | GET /export/customers | export |
| Profile | GET /settings/profile | settings |
| Update profile | PUT /settings/preferences | settings |
| Send portal link | POST /debtor/send-link/:id | debtor-portal |
| QR link | GET /debtor/qr-link | debtor-portal |
| Register device | POST /notifications/register-device | notifications |

---

## 15. Design System

### Colors
```
Primary:      #2563EB (blue-600)
Error:        #EF4444 (red-500)
Success:      #10B981 (emerald-500)
Warning:      #F59E0B (amber-500)
Text Primary: #1A1A1A
Text Hint:    #8E8E93
Surface BG:   #FFFFFF (light) / #0F1115 (dark)
Card BG:      #F5F5F7 (light) / #1C1E24 (dark)
```

### Typography
- Font: Inter, system fonts
- Sizes: 10px-36px
- Weights: 400 (normal), 500 (medium), 600 (semibold), 700 (bold)

### Spacing
- Padding: px-5 (20px) standard page padding
- Gap: space-y-5 (20px) between sections
- Border radius: rounded-2xl (16px), rounded-3xl (24px)

### Dark Mode
- Auto-detect from system (`darkMode: 'media'`)
- Telegram color scheme integration

---

*Last updated: 2026-08-01*
*Version: 2.1.0*
