# Bureau Three

A business workspace for strategy, creative work, and operations. Brief AJ, eONE, eTWO, or the whole team. The app includes sample workflows for music marketing, business launches, and goal planning, plus two user-supplied Sahara Bass soundtracks.

## Run locally

Use Node.js 24 and run `npm run dev`. Open http://localhost:3000. Run `npm run check` to check JavaScript syntax.

## Use live AI

To use your existing ChatGPT or Gemini allowance, enter a brief and choose **Open in ChatGPT** or **Open in Gemini**. The app copies the brief and opens the selected service so you can paste it there. This needs no API key, and the response appears in the selected service.

The demo runs without credentials. To use a model, click **Connect API key**, choose OpenAI or Google, and paste your own key. OpenAI keys are available at [OpenAI API keys](https://platform.openai.com/api-keys) and Gemini keys at [Google AI Studio](https://aistudio.google.com/apikey). OpenAI keys can use GPT-6.2 Sol or GPT-6.2 Astra. Gemini keys can use Gemini 4 Hydrogen. Model access depends on the visitor’s provider account. The provider applies its own usage and billing rules.

The app holds keys in tab memory and clears them on disconnect, reload, or tab close. The server forwards the submitted key and recent conversation to the selected provider over HTTPS. It does not store keys or use a shared account. Conversations are saved separately in the browser and can be cleared with **New conversation**. The personas draft and guide in the workspace, with no access to external business accounts.

## Deploy on Vercel

Import the repository using the Other framework preset. Public pages and assets are in `public/` and the Node function is in `api/`. The app requires no deployment secrets or project environment variables.
