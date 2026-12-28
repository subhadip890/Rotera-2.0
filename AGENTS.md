<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

# Rotera

Savings circles (ROSCA) on Stellar testnet. TanStack Start with SSR, React 19, Tailwind 4, three.js, and a Soroban contract in Rust.

## How to run

```bash
npm ci
npm run dev
```

Opens on http://localhost:5173. Node 22 or newer. No environment file is needed: the defaults point at the live testnet contract. The README lists the optional variables.

## Check your work

```bash
npm run verify   # typecheck, lint, build, contract tests (these need Rust)
```

`npm run test:contract` rewrites snapshots in `contracts/rosca/test_snapshots`. Restore them unless the contract changed.

## Where things are

| Path                             | What                                                    |
| -------------------------------- | ------------------------------------------------------- |
| `contracts/rosca/src/lib.rs`     | The contract. All money rules live here                 |
| `src/lib/network.ts`             | Network, contract ID, tokens                            |
| `src/lib/soroban.ts`             | Every contract read and transaction, and error messages |
| `src/lib/wallet.ts`              | Wallets, through Stellar Wallets Kit                    |
| `src/lib/funds.ts`               | USDC balance, price, and the XLM to USDC swap           |
| `src/hooks/useSorobanQueries.ts` | The above as React Query hooks                          |
| `src/routes/`                    | Pages                                                   |
| `src/components/stage/`          | The 3D stage. Read `DESIGN.md` before changing it       |

## Rules

- The chain is the source of truth. Never show a circle's state from anywhere else.
- Amounts are `bigint` in token units (seven decimals). Format them with `money()`.
- Heavy packages (three, the Stellar SDK, wallets, PostHog, Sentry, Supabase) are only loaded with `import()`.
