Minimal Node.js log-watcher for servers that cannot install plugins.

This script tails a Minecraft server log file and looks for lines that indicate a player ran `/pay minjoondagreat <amount>`.
When it finds such a line it calls the backend plugin webhook to credit the player's web account.

Usage
1. Configure .env with your API url and API_KEY
2. Run: node log-watcher.js --log /path/to/latest.log

Note: This is a best-effort fallback. Using a real plugin is more reliable.
