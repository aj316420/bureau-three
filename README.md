# Bureau Three

A business workspace for strategy, creative work, and operations. Brief AJ, eONE, eTWO, or the whole team. The app includes sample workflows for music marketing, business launches, and goal planning. The soundtrack plays Odyssey, Sahara Bass 01, Sahara Bass 02 and For You in that order, then loops back to Odyssey.

## Run locally

Use Node.js 24 and run `npm run dev`. Open http://localhost:3000. Run `npm run check` to check JavaScript syntax.

## Use live AI

Open **Team personas** to attach a Markdown profile to AJ, eONE, or eTWO. Use the in-app prompt to turn expertise notes, a redacted CV, or a short interview into a profile. Each file supports up to 12,000 characters. Profiles are saved in the current browser and sent to the selected AI provider only when you submit a live brief for that teammate or the full team.

The demo runs without credentials. To use a model, click **Connect API key**, choose OpenAI, Google, or Anthropic, and paste your own key. OpenAI keys are available at [OpenAI API keys](https://platform.openai.com/api-keys) Gemini keys at [Google AI Studio](https://aistudio.google.com/apikey), and Claude developer keys in the [Claude Console](https://platform.claude.com/keys/api-keys). OpenAI keys can use GPT-6.2 Sol or GPT-6.2 Astra. Gemini keys can use Gemini 4 Hydrogen. Claude workspace keys can use Claude Opus 5.5 or Claude Fable 5.2. Fable 5.2 requires 30-day data retention with Anthropic. Model access depends on the visitor’s provider account. The provider applies its own usage and billing rules.

The app holds visitor keys in tab memory and clears them on disconnect, reload, or tab close. The server forwards the selected key and recent conversation to the provider over HTTPS. Conversations are saved separately in the browser and can be cleared with **New conversation**. The personas draft and guide in the workspace, with no access to external business accounts.

## Deploy on Vercel

Import the repository using the Other framework preset. Public pages and assets are in `public/` and the Node function is in `api/`.

To enable **Studio Claude**, add `BUREAU_ANTHROPIC_API_KEY` as a production **Secret** and redeploy. Claude Opus 5.5 with adaptive thinking at medium effort becomes the default for shared briefs. Anthropic bills usage to the key’s workspace.

To enable **Studio GPT**, add `BUREAU_OPENAI_API_KEY` as a production **Secret** in the Vercel project and redeploy. This makes GPT-6.2 Sol available for shared briefs, and OpenAI bills usage to the API key’s project. When neither Claude nor OpenAI is configured, a deployment with `BUREAU_GEMINI_API_KEY` offers Studio Gemini. Demo mode and visitor-provided keys are also available.
