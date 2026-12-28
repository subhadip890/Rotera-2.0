# Rotera — Smart Contract (Soroban/Rust)

## Overview

The ROSCA smart contract manages rotating savings circles on Stellar's Soroban platform. It enforces contribution rules, payout order, missed-payment tracking, and early-exit protection — removing the need for a trusted human organizer.

## Setup

### Prerequisites

- Rust toolchain (`rustup`)
- Soroban CLI: `cargo install --locked stellar-cli --features opt`
- Stellar Testnet account (use Friendbot for funding)

### Build

```bash
cd contracts/rosca
stellar contract build
```

### Test

```bash
cd contracts/rosca
cargo test
```

### Deploy

```bash
# See deploy.sh in this directory
./deploy.sh
```

## Contract Functions

| Function                      | Description                                                                                 | Access                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------- |
| `create_circle`               | Create a new savings circle (legacy day/sec format)                                         | Organizer                               |
| `create_circle_with_duration` | Create circle with explicit `cycle_duration_seconds`. Both take seat 1 and lock the deposit | Organizer                               |
| `join_circle`                 | Join an existing circle (pays 10% security deposit)                                         | Any member with invite                  |
| `contribute`                  | Pay your share for the current cycle                                                        | Circle member                           |
| `close_cycle`                 | Close the current cycle and release payout (safe retry on zero contributions)               | Anyone (permissionless, after deadline) |
| `close_circle`                | End the circle early and refund deposits and open shares                                    | Organizer                               |
| `withdraw_deposit`            | Withdraw security deposit after circle completion                                           | Member (with zero debt)                 |
| `repay_debt`                  | Settle missed contribution debt on-chain                                                    | Member with debt                        |
| `get_status`                  | Read current circle state                                                                   | Anyone                                  |
| `get_member_circles`          | List circle IDs for an address                                                              | Anyone                                  |

## Payout order

The organizer always has seat 1 and receives the first pot. `Manual` keeps the others in the order they joined. `RandomPending` shuffles seats 2 and up when the last one is taken.

## Late payments

A member who misses a cutoff owes that share to the recipient of that cycle. `repay_debt` passes the money straight on, oldest cycle first. Missing the cycle of your own pot only makes that pot smaller. If nobody paid, the cycle runs again and nobody is charged.

## Closing early

`close_circle` works while a circle is `Filling` or `Active` and sets it to `Closed` for good. It pays out exactly what the contract still holds for that circle:

- each deposit, to its member, also if they owe something;
- each share paid into the open cycle, to whoever paid it.

Pots that were already paid out are not touched, and open debts are dropped. If a member can't receive the token, the others still get their money and that member calls `withdraw_deposit` later.

## Architecture Decision: Permissionless Keeper

Soroban contracts cannot self-trigger. The `close_cycle` function is designed so that **any account** can call it once the cycle deadline has passed. The app shows everybody who opens the circle a button to send the payout, member or not. There is no automatic keeper yet.

This is a deliberate trade-off: a cycle stays open until somebody sends the payout. The contract validates that the deadline has actually passed before executing. If zero contributions were made in a cycle, the contract extends the deadline and retries the cycle without burning the recipient's payout turn.
