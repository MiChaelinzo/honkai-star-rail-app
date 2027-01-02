# Astral Warp Archive

<img width="1536" height="1024" alt="Astral Warp Archive dashboard preview" src="https://github.com/user-attachments/assets/1ad67817-e069-43cb-8d47-ea841cef4cab" />

**Track every pull. Understand your odds. Plan your next warp.**

Astral Warp Archive is a fan-made gacha companion that brings pull tracking, pity and probability insights, planning tools, and community features together across 13 games. It pairs deterministic gacha forecasting with an AI-powered planning assistant, pull-history import for Honkai: Star Rail / Genshin Impact / Zenless Zone Zero, and a live one-time $5 PayPal supporter checkout.

> Built for the [PayPal AI Hackathon](https://paypalaihackathon.devpost.com/).

## Try it

- **Live demo:** [honkai-star-rail-app.vercel.app](https://honkai-star-rail-app.vercel.app/)
- **Hackathon:** [PayPal AI Hackathon on Devpost](https://paypalaihackathon.devpost.com/)

## The idea

Players often track pulls and plan for banners across separate games and tools. Astral Warp Archive offers one place to log banner history, keep an eye on pity and spending, estimate future outcomes, and compare progress with the community.

The app combines explainable, deterministic probability calculations with AI-assisted planning summaries. AI can help players interpret their plans, while the underlying pity and probability calculations remain app logic—not opaque AI-generated odds.

## PayPal + AI

- **Live $5 PayPal checkout:** Supporters can start checkout from the Settings supporter card or paywall. The server creates and captures PayPal orders; PayPal secrets are not handled in client-side code.
- **Checkout lifecycle:** The app handles successful and cancelled checkout flows.
- **Supporter unlock:** Supporter status unlocks automatically after a completed $5 payment (webhook-verified). Receipt upload remains only as a fallback for payments made another way.
- **AI planning assistance:** Google Cloud Vertex AI / Gemini is used for Warp Advisor-style summaries and planning assistance.
- **Clear separation of responsibilities:** AI assists with summaries and planning; deterministic application logic handles pity, probability, and forecasting.

Production checkout is live when `PAYPAL_ENV=live` with Live PayPal credentials and a configured webhook; otherwise it falls back to PayPal Sandbox so test credentials can never take real money.

## Features

### Pull tracking and analytics

- Track pulls by game and banner, with banner-specific history and totals
- Monitor soft pity, hard pity, and limited-banner 50/50 outcomes where applicable
- Review five-star totals, progress over time, and cost-per-five-star insights
- Import and export pull data with game-specific mappings and quick-log workflows

### Planning

- Estimate future outcomes over a selected number of pulls
- Plan banner-saving and spending timelines
- Use supporter utilities: Calculator, Forecast, Todo List, Timeline, and data exports

### Community and supporter tools

- Browse public leaderboards and shareable profiles
- Compare game profiles and luck percentiles
- Submit supporter receipts for admin review
- Review receipts with dedicated admin tools

## Supported games

- Honkai: Star Rail
- Genshin Impact
- Zenless Zone Zero
- Honkai Impact 3rd
- Wuthering Waves
- Arknights
- Arknights: Endfield
- Honkai: Nexus Anima
- Pokémon Masters EX
- EvoCreo
- Monster Hunter Stories
- Evertale
- Limbus Company

## Built with

- **App:** Next.js 16, React 19, TypeScript, Tailwind CSS
- **Data:** TiDB (MySQL-compatible) `astral_kv` key-value table
- **File storage:** Vercel Blob
- **AI:** Google Cloud Vertex AI / Gemini
- **Payments:** PayPal Orders API (live one-time $5 supporter checkout, webhook tracking)
- **Analytics and hosting:** Vercel Analytics and Vercel; Render-ready deployment architecture
- **Developer ecosystem:** Postman and APIMatic context tooling; AG Grid-compatible patterns, with Bryntum-ready planning experiences

## Run locally

### Requirements

- Node.js 20.9 or later
- npm or pnpm
- TiDB database configuration (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) and Vercel Blob credentials for the features that need them

### Install and start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build and lint

```bash
npm run build
npm run lint
```

## Environment configuration

Create `.env.local` for local development. Configure only the integrations you plan to run. The app requires TiDB database configuration, Vercel Blob access for receipt uploads, and admin configuration for protected review pages. PayPal checkout requires server-side credentials:

```bash
DB_HOST=your-tidb-host
DB_USER=your-tidb-user
DB_PASSWORD=your-tidb-password
DB_NAME=test
ADMIN_EMAILS=you@example.com
PAYPAL_ENV=live
PAYPAL_CLIENT_ID=your-live-client-id
PAYPAL_CLIENT_SECRET=your-live-client-secret
PAYPAL_WEBHOOK_ID=your-webhook-id
```

Keep all secrets out of source control. PayPal credentials must remain server-side, and local environment files should never be committed.

## Try the supporter checkout

1. Set `PAYPAL_ENV=live` with Live `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET` and `PAYPAL_WEBHOOK_ID` in the server environment (omit `PAYPAL_ENV=live` to test in Sandbox).
2. Open the Settings supporter card in the app.
3. Start checkout and complete or cancel the flow at PayPal.
4. Check the success or cancellation handling in the app.

For receipt-based verification, submit a receipt image or PDF through the supporter flow. An administrator can review the submission; approval unlocks the eligible premium utilities.

## Project layout

```text
app/                 # App routes and pages
components/          # Dashboard, dialogs, analytics, and UI shells
lib/                 # Game definitions, probability logic, auth, database access, and types
public/              # Static assets
next.config.mjs       # Next.js configuration
package.json         # Scripts and dependencies
README.md            # Project overview and setup
```

## Notes

Astral Warp Archive is a fan-made companion tool and is not affiliated with or endorsed by HoYoverse, Hypergryph, or their partners. Game names and assets remain the property of their respective owners.

## License

See [LICENSE](LICENSE) for the project license.
