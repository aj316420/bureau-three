# Bureau Three

A business workspace with three AI personas. Kai handles strategy, Mira drafts creative work, and Eva turns goals into plans. Use the full team for a combined response or choose a teammate. Example briefs cover music marketing, business launches, and goal planning.

The app includes two user-supplied Sahara Bass tracks. The player starts only after a visitor presses play. Conversation history lives in the current browser, where it can be cleared with **New conversation**. Live generation sends the recent conversation and selected role to Vercel AI Gateway.

## Run locally

Use Node.js 24 and run `npm run dev`. Open http://localhost:3000. With no gateway credentials, the app runs in demo mode and returns clearly labeled sample plans. To test live mode locally, copy `.env.example` to `.env.local` and set `AI_GATEWAY_API_KEY`, or link the Vercel project and pull its environment for local development. Run `npm run check` to check JavaScript syntax.

## Deploy on Vercel

Import the repository using the Other framework preset. The public assets are in `public/` and the Node function is in `api/`. Enable project OIDC federation or set `AI_GATEWAY_API_KEY` in the Vercel project. Set `BUREAU_LIVE_AI=false` for a demo-only deployment.

Automatic routing starts with Gemini 3.5 Flash and can fall back to GPT 5.5. To change a model, set `BUREAU_GPT_MODEL` or `BUREAU_GEMINI_MODEL` to an available Vercel AI Gateway model ID. Both model labels reflect those settings. The personas share the selected language model and do not have access to external business accounts.

The API caps input and completion sizes and applies a best-effort rate limit per runtime instance. For broad public traffic, apply an account-level AI Gateway budget and distributed request limits.
