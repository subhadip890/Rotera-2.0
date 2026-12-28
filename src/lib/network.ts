/** Which network, contract and tokens the app talks to. The defaults work without a .env file. */
export const RPC_URL =
  import.meta.env.VITE_SOROBAN_RPC_URL || "https://soroban-testnet.stellar.org";
export const HORIZON_URL =
  import.meta.env.VITE_HORIZON_URL || "https://horizon-testnet.stellar.org";
export const NETWORK_PASSPHRASE =
  import.meta.env.VITE_SOROBAN_NETWORK_PASSPHRASE || "Test SDF Network ; September 2015";

/** The contract of August 2026. It can't seat the creator or close a circle, so a leftover setting for it is ignored. */
const RETIRED = "CDPLF2WY4NH57MYABBKLSPOJZVAMBFM5N2F5P7SPXS4KF2L6MRPMQ7TJ";
const ownContract = import.meta.env.VITE_SOROBAN_CONTRACT_ID;
export const CONTRACT_ID =
  (ownContract !== RETIRED && ownContract) ||
  "CCE2YTHUCZIUDODYSKB6V3HTEDJOCXWZXY7L2MLEIJPDOWRHHWHNCCE4";

/** A finished circle on the default contract: three members, one missed payment, all repaid. */
export const EXAMPLE_CIRCLE = 1;

/** What a circle can save in: the token's code and its Stellar Asset Contract on testnet. */
export const TOKENS = {
  USDC: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  XLM: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
} as const;
export type TokenCode = keyof typeof TOKENS;

/** Circle's testnet issuer. */
export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

/** The contract accepts any token, so a circle made outside this app may use one we don't know. */
export const tokenCode = (contract: string) =>
  (Object.keys(TOKENS) as TokenCode[]).find((code) => TOKENS[code] === contract) ?? "tokens";

export const explorerUrl = (kind: "tx" | "contract", id: string) =>
  `https://stellar.expert/explorer/testnet/${kind}/${id}`;
