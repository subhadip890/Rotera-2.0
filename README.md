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

- **Without a wallet:** scroll the home page, then open [`/circle?circleId=22`](http://localhost:5173/circle?circleId=22) and **Record** for a finished circle, read live from the chain.
- **With a wallet:** switch it to testnet and press **Start a circle**. A new wallet gets test XLM by itself, and the app swaps some of it for USDC where you need it. Set the period to "4 minutes" to see a whole rotation in one sitting. A circle needs at least three wallets.

## Who it is for

Families, friends and coworkers who already save this way, often across borders, and trust each other but not a spreadsheet and a shared bank account. They keep their circle. What changes is that nobody has to hold the money, nobody can change the order, and everybody sees the same record.

## How a circle works

1. **Start.** Name, amount, USDC or XLM, weekly, every two weeks, monthly or a period of your own, 3 to 12 seats, and the payout order: order of joining, or shuffled by the contract.
2. **Join.** Open the invite link, read the terms, take a seat. Each seat locks a deposit of a tenth of a share.
3. **Pay.** The circle starts by itself when the last seat is taken. Everyone pays before the cutoff.
4. **Take your turn.** After the cutoff anyone, member or not, can send the payout. The pot goes to the seat whose turn it is.
5. **Miss one?** The pot still goes out, smaller. The contract records the debt and keeps the deposit until it is repaid.
6. **Finish.** After the last payout everyone who owes nothing takes the deposit back.

| Join, with the swap to USDC                        | A cycle in progress                                    | The record                                             |
| -------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| ![Join page](docs/screenshots/full-orbit/join.jpg) | ![Circle page](docs/screenshots/full-orbit/circle.jpg) | ![Record page](docs/screenshots/full-orbit/record.jpg) |

## Proof on testnet

Contract: [`CDPLF2WY4NH57MYABBKLSPOJZVAMBFM5N2F5P7SPXS4KF2L6MRPMQ7TJ`](https://stellar.expert/explorer/testnet/contract/CDPLF2WY4NH57MYABBKLSPOJZVAMBFM5N2F5P7SPXS4KF2L6MRPMQ7TJ)

Circle #22 is a complete USDC circle, run through this interface on 28 December 2026. The three wallets are our own test wallets, signed for by a script that stood in for the wallet extension. One of them misses the second cycle on purpose.

| Step                                     | Transaction                                                                                                                |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Start the circle                         | [`4b8810bb…`](https://stellar.expert/explorer/testnet/tx/4b8810bbb0c437f435116853ae4c9b83b62d9e35a2b68ea096fb31c5b0fbbd42) |
| Swap XLM for USDC, trustline included    | [`6faaf185…`](https://stellar.expert/explorer/testnet/tx/6faaf185d6ba9f6ae3418830146511c238796fd6ece20f81ed6871561265ec05) |
| Take a seat                              | [`ce55a0e7…`](https://stellar.expert/explorer/testnet/tx/ce55a0e7f91a2debc835471dbfc8b6c69107e4705789d449d33192aa00d07dc6) |
| Pay a share                              | [`f6706ceb…`](https://stellar.expert/explorer/testnet/tx/f6706cebeae9298a62d2a2c04a4cd787364a7a78f40a35ce20d32aeb60ec7152) |
| First payout, 6 USDC                     | [`9ea9e181…`](https://stellar.expert/explorer/testnet/tx/9ea9e1818406755f9a90cea76c411f9c72a5d3e6200658691764084bdcc62d4e) |
| Second payout, 4 USDC, one share missing | [`fdce05b7…`](https://stellar.expert/explorer/testnet/tx/fdce05b79dc2f6cd85549c3e6fbb0f0f4d7a8958eca346131167d20038e530df) |
| Repay the debt                           | [`a69a6d67…`](https://stellar.expert/explorer/testnet/tx/a69a6d67de833d04f75844c2fe6a85be293ac71a901e64f21a6e198f65d48c4a) |
| Third payout, 6 USDC                     | [`07bf2a79…`](https://stellar.expert/explorer/testnet/tx/07bf2a796de5de7bf4793613cdd4db8ba502ca214dccf8c33e91587329f16c8c) |
| Take the deposit back                    | [`b05b3a1d…`](https://stellar.expert/explorer/testnet/tx/b05b3a1dd8739bc88ef4a0a663dc65140c887e5e0264613b001ada376bdafa61) |

## What is new for Stellar Hacks: Full Orbit

Rotera existed before this hackathon. The contract and a first interface are from August 2026 (see [`docs/GREEN_BELT_SUBMISSION.md`](docs/GREEN_BELT_SUBMISSION.md) for that version and its user tests). The contract has not changed since. Built inside the hackathon window, on 26 to 28 December 2026:

- **USDC circles.** The contract always took a token, but the app only offered XLM. Now people save in dollars.
- **XLM to USDC in place.** Short of USDC? One signature opens the trustline and buys the exact amount on Stellar's exchange, on the page where you pay.
- **Your own wallet.** Varial (formerly Freighter), MetaMask, xBull, Albedo, Hana and Rabet, through Stellar Wallets Kit. Before, it was Freighter only.
- **Real schedules.** Weekly, every two weeks and monthly work on the live contract. The old app only offered test cycles of seconds.
- **Payments that don't collide.** When members paid in the same ledger, the later ones ran out of resources. Transactions now leave room for that.
- **A new interface.** Every circle is a table in a 3D toy theatre. Lamps light up as people pay, the pot moves to whoever's turn it is, and the home page tells the whole idea as one scroll. It falls back to drawings without WebGL and to stills with reduced motion.

## What is under it

| Part         | Built with                                                                 |
| ------------ | -------------------------------------------------------------------------- |
| Contract     | Rust, Soroban SDK, 47 tests (`contracts/rosca`)                            |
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
| `VITE_SOROBAN_CONTRACT_ID`                                                    | Your own deployment of the contract                                                                                         |
| `VITE_SOROBAN_RPC_URL`, `VITE_HORIZON_URL`, `VITE_SOROBAN_NETWORK_PASSPHRASE` | Other endpoints                                                                                                             |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`                                 | Feedback form, a list of transactions on the record page, instant updates. Tables: [`docs/supabase.sql`](docs/supabase.sql) |
| `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`                                       | Product analytics                                                                                                           |
| `VITE_SENTRY_DSN`                                                             | Error reports                                                                                                               |

## What it does not do yet

- **Testnet only.** The contract has had no outside audit. Don't use it with real money.
- **The deposit covers a tenth of a share.** Somebody who takes an early pot can still walk away owing more than that. Rotera records the debt for everyone to see; it can't collect it. Circles are for people who know each other.
- **Nobody presses the button for you.** A contract can't wake itself up. After the cutoff somebody has to send the payout. Any wallet can.
- **The shuffle is fair enough, not perfect.** It is drawn from the ledger's time and number when the last seat is taken, so a determined last member could time it. Use the order of joining if that matters.
- **Not every wallet has been tried.** The run above used a stand-in for the Varial extension. The other wallets go through the same kit, but we have not clicked through each of them.
- **The swap depends on who is selling.** If nobody on testnet sells enough USDC, the app sends you to Circle's faucet.
