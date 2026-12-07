# TechZone HelpDesk AI

TechZone is a fictional electronics support portal with a React frontend, a Node.js backend, and a SQLite database. Each customer signs in to their own orders, receipts, returns, and support tickets.

## Run locally

Use Node.js 22.14 or later.

```powershell
npm install
npm run dev
```

Open [TechZone](http://127.0.0.1:3000). The server runs on the local loopback address. Use **Sign out** to try another sample account.

| Sample customer | Email | Demo password | Order IDs |
| --- | --- | --- | --- |
| Alex Morgan | `alex.morgan@example.test` | `TechZone-Alex-26!` | TZ-10482, TZ-10396, TZ-10211 |
| Jordan Lee | `jordan.lee@example.test` | `TechZone-Jordan-26!` | TZ-10501, TZ-10414 |
| Priya Patel | `priya.patel@example.test` | `TechZone-Priya-26!` | TZ-10496, TZ-10388 |
| Mia Rivera | `mia.rivera@example.test` | `TechZone-Mia-26!` | TZ-10479, TZ-10395 |
| Sam Taylor | `sam.taylor@example.test` | `TechZone-Sam-26!` | TZ-10502, TZ-10408 |
| Noah Brooks | `noah.brooks@example.test` | `TechZone-Noah-26!` | TZ-10492, TZ-10431 |

## Try the support workflows

- Sign in as Alex and track order `TZ-10482`, open its receipt, or follow the link to its product guide.
- Request a return for `TZ-10396`. **Demo settings → Preview return progress on** changes the displayed return timeline.
- Open Alex’s case `TK-2001` to read the seeded support reply. Use **Contact support** in chat to open a new ticket with recent messages attached.
- Ask “Show my support tickets” to list your cases or “What did support say on `TK-2001`?” to check a reply.
- Ask “Show my account details” to see the name, sign-in email, and customer ID on your TechZone profile.
- Ask “What is the return policy?” and follow the cited help article.

## Gemini

Set `GEMINI_API_KEY` in the project’s `.env` file and restart the server to enable **Live AI (Gemini)**. The default is `gemini-3.1-flash-lite`. Set `GEMINI_MODEL` to choose another model with function calling. Get an API key in [Google AI Studio](https://aistudio.google.com/apikey).

The chatbot uses the signed-in account’s orders, refund eligibility rules, and support tickets. Live Gemini receives recent chat messages, tool results, and relevant ticket details when you ask about a case, so keep the demo data fictional.

Use **Attach files** in **Live AI (Gemini)** to send up to four PDFs, JPEGs, PNGs, or WebP images, totaling up to 10 MB per message. TechZone sends the files to Gemini for that message and displays the filenames in chat. Attach the files again for another question that needs their contents.

## Data and validation

The first startup creates `data/techzone.sqlite` and seeds it with the accounts and orders in `server/fixtures.js`. New returns and ticket replies persist in that database across sign-ins and restarts. Return eligibility and shipment progress use the demo date of November 15, 2026. The frontend is in `frontend/`, and the server and assistant tools are in `server/`.

```powershell
npm test
npm run build
npm run validate
npm start
```
