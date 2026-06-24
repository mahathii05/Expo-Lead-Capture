# Expo Lead Capture — Next.js (Task 14 · Team 1)

Mobile-first web app for capturing leads at an expo via QR codes.  
**No app download required.** Works on any smartphone browser.

---

## Task 14 Feature Coverage

| Section | Feature | File(s) |
|---------|---------|---------|
| **A** | Sign-up / Login | `app/(auth)/login/page.js` |
| **A** | Profile Setup (Name, Company, Designation, Email) | `app/(auth)/login/page.js` |
| **A** | Dynamic QR Generation (auto on register) | `supabase-schema.sql` (qr_code_token default) |
| **A** | My QR Code page + PNG download | `app/(app)/my-qr/page.js` |
| **B** | QR Scanner (camera, html5-qrcode) | `app/(app)/scanner/page.js` |
| **B** | Credit Check gate | `app/(app)/scanner/page.js` |
| **B** | Lead Dashboard | `app/(app)/leads/page.js` |
| **B** | Lead Enrichment (notes) | `app/(app)/leads/[id]/page.js` |
| **C** | Credit Balance in header | `components/Header.js` |
| **C** | Buy Credits → Razorpay Sandbox | `app/(app)/buy-credits/page.js` |
| **C** | Webhook → real-time credit update | `app/api/payments/webhook/route.js` + `hooks/useAuth.js` |
| **D** | CSV Export (single-click, mobile-ready) | `app/(app)/export/page.js` + `lib/exportCSV.js` |
| **D** | Leads marked as exported after download | `hooks/useLeads.js` → `markExported()` |

---

## Tech Stack (Free-Tier Build per Task 11 §1)

| Layer | Choice |
|-------|--------|
| Frontend | Next.js 14 + CSS (no Tailwind — pure CSS vars) |
| Backend | Next.js API routes (no separate Express) |
| Database | PostgreSQL via Supabase (free tier) |
| Auth | Custom email-based (no OTP for speed) |
| QR Scan | html5-qrcode (in-browser camera) |
| QR Display | qrcodejs (CDN, canvas-based) |
| Payment | Razorpay Sandbox (Test Mode) |
| Realtime | Supabase Realtime (postgres_changes) |

---

## Setup

### 1. Clone & install
```bash
npm install
```

### 2. Create `.env.local` (copy from `.env.local.example`)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

### 3. Apply Supabase schema
Run `supabase-schema.sql` in your Supabase SQL editor.

### 4. Configure Razorpay Webhook
In Razorpay Dashboard → Settings → Webhooks:
- URL: `https://your-domain.com/api/payments/webhook`
- Active events: `payment.captured`, `payment.failed`
- Copy the webhook secret to `RAZORPAY_WEBHOOK_SECRET`

### 5. Run
```bash
npm run dev
```

---

## User Flow Summary

```
Exhibitor                            Visitor
─────────                            ───────
Register (name/email/company/role)   Register → gets personal QR
         ↓
Buy credits (Razorpay Sandbox)       Show QR at expo booth
         ↓
Scan visitor's QR → 1 credit deducted
         ↓
Add note → Save lead
         ↓
Export all leads as CSV
```

---

## Key Design Decisions (from Task 11 §1)

- **Single Next.js API route for webhook** — avoids a separate Express server on free tier
- **Supabase Realtime** — credit balance updates without page refresh (PDF §5, Step 7)
- **Idempotent webhook handler** — safe against Razorpay retries (PDF §5, Step 6)
- **No denormalized visitor fields on connections** — contact details joined from users table at query time
- **qr_code_token auto-generated** — `encode(gen_random_bytes(32), 'hex')` at insert time in Postgres
