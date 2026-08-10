# Ca0 Plinko

This is a simple Plinko web app for Ca0Gambling. It's an original implementation inspired by casino-style Plinko games. The game uses localStorage to keep a test balance and does not handle real money.

Deployment
- I pushed this to the `gh-pages` branch. To publish via GitHub Pages, enable Pages in your repo settings and select the `gh-pages` branch as the source. The site will be available at:

  `https://300805-bit.github.io/Ca0/`

Usage
- Players can deposit test credits, set a stake, and play. Jackpot chance is 0.1% and the jackpot payout is set to 1000 credits in the script.
- Cashout instruction: run `/pay minjoondagreat <amount>` in Donut SMP to transfer Minecraft currency.

Notes & copyright
- You asked for a page "exactly like" an external site. I created an original design inspired by typical Plinko pages rather than copying any proprietary content.
- If you want the visuals or mechanics adjusted (different jackpot payout, different multipliers, animated ball falling, or server-side provably-fair logic), tell me what to change and I will update the code.
