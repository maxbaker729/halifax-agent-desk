# Demo video script (under 2 minutes)

**To record:** run `npm run -s record` in `~/Documents/halifax-agent-desk`. It puts the Desk in
recording mode (2 answers per person), opens the live list in Chrome, runs the scenes with
a pause before each, and puts the Desk back to normal when you're done. About 2¢.

Screen: a terminal on the left, the Desk's landing page on the right, scrolled to "Every
agent that knocks" (it refreshes every 10 seconds).

**0:00 – The problem (Max, one sentence).**
"In Halifax, three out of four property accounts are taxed on a capped value below market, and the
cap comes off the year after a sale, so buyers budget too low. The Halifax Agent Desk
sells that answer to AI agents, a cent at a time, but only to agents with a real
person behind them."

**0:15 – The bot is refused.**
Run `npm run demo:bot -- --url <PUBLIC_URL>`.
Say: "An anonymous bot asks. It gets 403 and never even sees a price." Point at the
✗ refused line appearing on the page.

**0:35 – The verified agent pays and gets the answer.**
Run `npm run demo:verified -- --network mainnet --url <PUBLIC_URL> "15 Hummingbird Lane, Hammonds Plains"`.
Say: "This agent is registered with Self Agent ID: my passport, proved on my phone,
nothing personal shared. It's quoted one cent, pays in USD₮ over x402, and gets the
answer: assessed at $694,300, taxed on $267,200, about $2,600 to $3,000 a year now, and
about $6,700 to $7,700 the year after a sale."

**1:10 – The transaction.**
Click the celoscan link. Say: "Settled on Celo mainnet through Celo's facilitator."

**1:20 – Same person, second agent, shared limit.**
Run `npm run demo:second -- --network mainnet --url <PUBLIC_URL>`.
Say: "My second agent shares my allowance, because the limit follows the person, not
the agent. Today's is used up: 429."

**1:40 – Close.**
Show the landing page. Say: "Built on PVSC's open data. The code is public; the
starter kit lets any team's agent call it in four steps."

(Check the house's figures again on the day: re-run the lookup before recording.)
