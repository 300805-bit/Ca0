Ca0-site

This directory contains the Phase 1 frontend for Ca0Gambling: the Game Center (Plinko + Chicken Cross placeholder) with the 3-round session rules you requested.

How to view locally:
- Open ca0-site/index.html in a browser (static files only).

Notes:
- This frontend currently uses localStorage for balances and session state. It includes manual deposit/withdraw flows and is ready to be connected to the backend API when Phase 2 is deployed.
- Plugin integration: when the Minecraft plugin is installed and configured, in-game /pay minjoondagreat <amount> transfers will be credited automatically. Until then, deposit/withdraw are manual mocks.
