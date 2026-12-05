# GutMind

Holistic wellness tracking for Western audiences, built on traditional Chinese medicine wisdom.

## Stack
- **Frontend**: static `index.html` + `gutmind-patch.js` (surgical runtime injection, no visual rewrites)
- **Backend**: Vercel Serverless Functions (`/api`)
- **Database / Auth**: Supabase (Postgres, Google / Apple / email magic-link)
- **Payments**: Stripe (subscription + wallet-based bamboo micro-purchases)

## Structure
```
gutmindapp/
├── index.html          # main page (original UI, untouched styling)
├── gutmind-patch.js    # runtime behavior injection
├── api/
│   └── report.js       # /api/report — AI report (compliance-safe prompt)
└── package.json
```

## Local dev
```bash
npm install -g vercel
vercel dev
```

## Environment variables
| Key | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | AI report generation |
| `OPENAI_MODEL` | optional, default `gpt-4o-mini` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase server-side access |
| `STRIPE_SECRET_KEY` | Stripe payments |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook verification |

> Wellness tool — not a medical device. No diagnosis, treatment, or cure claims.

<!-- deploy marker: env-vars 2026-12-05 -->
