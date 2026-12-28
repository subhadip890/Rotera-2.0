# Rotera

**Savings circles that run themselves, on Stellar.**

A group pays in the same amount every week. Every week one of them takes the whole pot home. After everyone has had a turn, the circle is done. People call it a chit fund, susu, tanda, ajo or stokvel, and it normally depends on one organizer who holds the money and chases whoever is late.

Rotera replaces the organizer with a Soroban contract. It holds the pot, fixes the order, records who paid and who owes, and pays out when the time is up. Circles save in **USDC** or XLM.

![The opening of the site](docs/screenshots/full-orbit/home.jpg)

## Try it

```bash
git clone https://github.com/subhadip890/Rotera-2.0.git
cd Rotera-2.0
npm ci
npm run dev
```

Open http://localhost:5173. You need Node 22 or newer and nothing else: without a `.env` file the app talks to the live contract on Stellar testnet.

- **Without a wallet:** scroll the home page, then open [`/circle?circleId=2`](http://localhost:5173/circle?circleId=2) and **Record** for a finished circle, read live from the chain.
- **With a wallet:** switch it to testnet and press **Start a circle**. A new wallet gets test XLM by itself, and the app swaps some of it for USDC where you need it. Set the period to "4 minutes" to see a whole rotation in one sitting. A circle needs at least three wallets.

## Who it is for

Families, friends and coworkers who already save this way, often across borders, and trust each other but not a spreadsheet and a shared bank account. They keep their circle. What changes is that nobody has to hold the money, nobody can change the order, and everybody sees the same record.

## How a circle works

1. **Start.** Name, amount, USDC or XLM, weekly, every two weeks, monthly or a period of your own, and 3 to 12 seats. Whoever starts the circle takes seat 1 and gets the first pot. The others follow in the order they join, or shuffled by the contract.
2. **Join.** Open the invite link, read the terms, take a seat. Each seat locks a deposit of a tenth of a share.
3. **Pay.** The circle starts by itself when the last seat is taken. Everyone pays before the cutoff.
4. **Take your turn.** After the cutoff anyone, member or not, can send the payout. The pot goes to the seat whose turn it is.
5. **Miss one?** The pot still goes out, smaller. The contract records the debt and keeps the deposit until it is repaid.
6. **Finish.** After the last payout everyone who owes nothing takes the deposit back.

The person who started a circle can also **close it early**, at any time. In one transaction the contract sends back every deposit and every share paid into the open cycle, and passes repaid debts on to the member whose pot was short. Pots that have already gone out stay where they are, so the app first shows who has had one and who never will.

| Join, with the swap to USDC                        | A cycle in progress                                    | The record                                             |
| -------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| ![Join page](docs/screenshots/full-orbit/join.jpg) | ![Circle page](docs/screenshots/full-orbit/circle.jpg) | ![Record page](docs/screenshots/full-orbit/record.jpg) |

## Proof on testnet

Contract: [`CA77VZEK4PYDI33ZZYOO6HTEW3D7QPMSI74NOQZG4BLU5MWPGSCXJO6H`](https://stellar.expert/explorer/testnet/contract/CA77VZEK4PYDI33ZZYOO6HTEW3D7QPMSI74NOQZG4BLU5MWPGSCXJO6H)

Circle #2 is a complete USDC circle, run through this interface on 28 December 2026. The three wallets are our own test wallets, signed for by a script that stood in for the wallet extension. The creator is paid first, and one of the others misses the second cycle on purpose. In circle #1 the creator closes the circle after the first payout.

| Step                                     | Transaction                                                                                                                |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Start the circle, deposit included       | [`5063daed…`](https://stellar.expert/explorer/testnet/tx/5063daed975b25f107d690974866ed34b892092884d7cb4c172496a30e04ed6e) |
| Swap XLM for USDC, trustline included    | [`79a4ea22…`](https://stellar.expert/explorer/testnet/tx/79a4ea22ce0384e7ae1a78292bf75e7b9184891c64b219b20015544ed4fe89b9) |
| Take a seat                              | [`ac941b2c…`](https://stellar.expert/explorer/testnet/tx/ac941b2c8f378dc9463f5a6d16c3ba52c94519e75963acd485ec06acb85fde37) |
| Pay a share                              | [`71ca1fef…`](https://stellar.expert/explorer/testnet/tx/71ca1fefdd5c00f5af3caaabe36bc456a2997bff1e9976abf05474062f8e683b) |
| First payout, 6 USDC to the creator      | [`11e49292…`](https://stellar.expert/explorer/testnet/tx/11e4929299e2bab25a5da659646b81b6fcd5e724303aeec0b7aeddf31f0363c0) |
| Second payout, 4 USDC, one share missing | [`c46a8e28…`](https://stellar.expert/explorer/testnet/tx/c46a8e286768098b6769e132ce0cf7b44d720bc5e199e558b934cabcbf885831) |
| Repay the debt                           | [`3dee91f5…`](https://stellar.expert/explorer/testnet/tx/3dee91f5d087c1918a44e42bf537a4d3655fec8e7fd3485185bc7f742898e601) |
| Third payout, 6 USDC                     | [`db3c1b29…`](https://stellar.expert/explorer/testnet/tx/db3c1b292c45432d91f54781926b6199974f455cb408211ae6d9b8cab0938f2e) |
| Take the deposit back                    | [`befb1674…`](https://stellar.expert/explorer/testnet/tx/befb1674a6e44aa9994d8300ce16ddf57ce5e1c802360da678c9f4215c8de3b0) |
| Close circle #1 early, refunds included  | [`bcc1df5c…`](https://stellar.expert/explorer/testnet/tx/bcc1df5c51a387ce007705eac9e2146004dfeac477e0c3d4e06c4a42221258e6) |

## What is new for Stellar Hacks: Full Orbit

Rotera existed before this hackathon. The contract and a first interface are from August 2026 (see [`docs/GREEN_BELT_SUBMISSION.md`](docs/GREEN_BELT_SUBMISSION.md) for that version and its user tests). Built inside the hackathon window, on 26 to 28 December 2026:

- **A new version of the contract.** The creator takes seat 1 in the same transaction that starts the circle and is paid first. `close_circle` lets them end it, with refunds to everybody. 13 new tests cover both.
- **USDC circles.** The contract always took a token, but the app only offered XLM. Now people save in dollars.
- **XLM to USDC in place.** Short of USDC? One signature opens the trustline and buys the exact amount on Stellar's exchange, on the page where you pay.
- **Your own wallet.** Varial (formerly Freighter), MetaMask, xBull, Albedo, Hana and Rabet, through Stellar Wallets Kit. Before, it was Freighter only.
- **Real schedules.** Weekly, every two weeks and monthly work. The old app only offered test cycles of seconds.
- **Payments that don't collide.** When members paid in the same ledger, the later ones ran out of resources. Transactions now leave room for that.
- **A new interface.** Every circle is a table in a 3D toy theatre. Lamps light up as people pay, the pot moves to whoever's turn it is, and the home page tells the whole idea as one scroll. It falls back to drawings without WebGL and to stills with reduced motion.

## What is under it

| Part         | Built with                                                                 |
| ------------ | -------------------------------------------------------------------------- |
| Contract     | Rust, Soroban SDK, 60 tests (`contracts/rosca`)                            |
| Chain access | `@stellar/stellar-sdk`: simulate, sign, send, wait (`src/lib/soroban.ts`)  |
| Swap         | Classic `pathPaymentStrictReceive` with `changeTrust` (`src/lib/funds.ts`) |
| Wallets      | `@creit.tech/stellar-wallets-kit` (`src/lib/wallet.ts`)                    |
| App          | TanStack Start with SSR, React 19, Tailwind 4                              |
| Stage        | three.js, one canvas behind every page ([`DESIGN.md`](DESIGN.md))          |
| Scrolling    | Lenis on top of native scroll                                              |

The chain is the only source of truth: every circle on screen is read from the contract. Contract functions are listed in [`contracts/README.md`](contracts/README.md).

## Checks

```bash
npm run verify         # typecheck, lint, build, contract tests
npm run test:contract  # only the contract, needs Rust
```

To deploy your own contract, run `./contracts/deploy.sh` with the Stellar CLI. To host the app, import the repository in Vercel. It needs no settings.

## Optional settings

All of these can be left out. Set them in `.env` or at your host.

| Variable                                                                      | What for                                                                                                                    |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `VITE_SOROBAN_CONTRACT_ID`                                                    | Your own deployment of the current contract                                                                                 |
| `VITE_SOROBAN_RPC_URL`, `VITE_HORIZON_URL`, `VITE_SOROBAN_NETWORK_PASSPHRASE` | Other endpoints                                                                                                             |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`                                 | Feedback form, a list of transactions on the record page, instant updates. Tables: [`docs/supabase.sql`](docs/supabase.sql) |
| `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`                                       | Product analytics                                                                                                           |
| `VITE_SENTRY_DSN`                                                             | Error reports                                                                                                               |

## What it does not do yet

- **Testnet only.** The contract has had no outside audit. Don't use it with real money.
- **The deposit covers a tenth of a share.** Somebody who takes an early pot can still walk away owing more than that. Rotera records the debt for everyone to see; it can't collect it. Circles are for people who know each other.
- **The creator has more power than the others.** They get the first pot and can close the circle after it. The contract can't take a pot back, so the others would lose what they paid into it. The invite says so before anyone takes a seat. A vote of the members would be the next step.
- **Nobody presses the button for you.** A contract can't wake itself up. After the cutoff somebody has to send the payout. Any wallet can.
- **The shuffle is fair enough, not perfect.** It is drawn from the ledger's time and number when the last seat is taken, so a determined last member could time it. Use the order of joining if that matters.
- **Not every wallet has been tried.** The run above used a stand-in for the Varial extension. The other wallets go through the same kit, but we have not clicked through each of them.
- **The swap depends on who is selling.** If nobody on testnet sells enough USDC, the app sends you to Circle's faucet.
