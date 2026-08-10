# Ca0 API (Phase 2)

This is a minimal Node.js + Express backend for Ca0Gambling. It provides a simple REST API and a SQLite database for persistent balances, sessions, and transactions. It also exposes a plugin webhook endpoint that the Minecraft plugin or a log-watcher can call to credit/debit player accounts.

Security note: This is a minimal MVP. Before production, secure HTTPS, environment secrets, input validation, rate limits, and auth hardening are required.

Quick start (local)
1. Install dependencies: npm install
2. Copy .env.example to .env and set API_KEY
3. Start the server: npm start
4. Default server: http://localhost:3000

Important endpoints
- POST /api/plugin/transfer
  - Description: Called by the plugin or log-watcher when an in-game /pay minjoondagreat <amount> transfer is detected.
  - Headers: x-api-key: <API_KEY>
  - Body: { "minecraftId": "player-uuid-or-name", "amount": 123 }

- POST /api/verify/request
  - Body: { "minecraftId": "playername" }
  - Returns: { code } — one-time code to display in-game for verification.

- POST /api/verify/confirm
  - Body: { "minecraftId": "playername", "code": "123456" }
  - Confirms linking of a web account to a Minecraft id.

- GET /api/account/:minecraftId
  - Returns account info (balance, sessions).

DB
- SQLite database file: data/ca0.sqlite
- Tables created automatically on first run: accounts, transactions, sessions, verify_codes

