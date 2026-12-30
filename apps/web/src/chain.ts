import {
  type Address,
  createPublicClient,
  createWalletClient,
  custom,
  type EIP1193Provider,
  formatEther,
  parseAbi,
  parseEventLogs,
} from "viem";
import { mainnet } from "viem/chains";

/** The contract of 2022, unchanged. Its `uri` argument is the bare metadata CID: it adds BASE_URI itself. */
export const CONTRACT: Address = "0x1Cab270555A15320fAc9326ce7ff05F5D8ddD4cA";
export const ABI = parseAbi([
  "function PRICE() view returns (uint256)",
  "function paused() view returns (bool)",
  "function safeMint(address to, string uri) payable",
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
]);

export interface Wallet {
  id: string;
  name: string;
  provider: EIP1193Provider;
}

/** Wallets that announce themselves (EIP-6963), or the single injected one of older wallets. */
export async function findWallets(wait = 150): Promise<Wallet[]> {
  const found = new Map<string, Wallet>();
  const listen = (event: Event) => {
    const { info, provider } = (
      event as CustomEvent<{ info: { uuid: string; name: string }; provider: EIP1193Provider }>
    ).detail;
    found.set(info.uuid, { id: info.uuid, name: info.name, provider });
  };
  addEventListener("eip6963:announceProvider", listen);
  dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((done) => setTimeout(done, wait));
  removeEventListener("eip6963:announceProvider", listen);
  const injected = (globalThis as { ethereum?: EIP1193Provider }).ethereum;
  if (found.size === 0 && injected)
    found.set("injected", { id: "injected", name: "Browser wallet", provider: injected });
  return [...found.values()];
}

export interface Connection {
  account: Address;
  price: bigint;
  priceLabel: string;
  paused: boolean;
  mint(cid: string): Promise<`0x${string}`>;
  /** Waits for the transaction and answers the new token's id. */
  confirm(hash: `0x${string}`): Promise<bigint>;
}

export async function connect(provider: EIP1193Provider): Promise<Connection> {
  const transport = custom(provider);
  const wallet = createWalletClient({ chain: mainnet, transport });
  const [account] = await wallet.requestAddresses();
  if (!account) throw new Error("no account");
  if ((await wallet.getChainId()) !== mainnet.id) await wallet.switchChain({ id: mainnet.id });
  const reader = createPublicClient({ chain: mainnet, transport });
  const contract = { address: CONTRACT, abi: ABI } as const;
  const [price, paused] = await Promise.all([
    reader.readContract({ ...contract, functionName: "PRICE" }),
    reader.readContract({ ...contract, functionName: "paused" }),
  ]);
  return {
    account,
    price,
    priceLabel: `${formatEther(price)} ETH`,
    paused,
    mint: (cid) =>
      wallet.writeContract({
        ...contract,
        functionName: "safeMint",
        args: [account, cid],
        value: price,
        account,
      }),
    async confirm(hash) {
      const receipt = await reader.waitForTransactionReceipt({ hash });
      const [transfer] = parseEventLogs({ abi: ABI, eventName: "Transfer", logs: receipt.logs });
      if (receipt.status !== "success" || !transfer) throw new Error("the transaction failed");
      return transfer.args.tokenId;
    },
  };
}

/** EIP-1193: the person closed or rejected the wallet's window. */
export const isRejection = (error: unknown): boolean => {
  for (let e = error; typeof e === "object" && e !== null; e = (e as { cause?: unknown }).cause)
    if ((e as { code?: unknown }).code === 4001) return true;
  return false;
};

export class PinError extends Error {}

export async function pin(recipe: unknown): Promise<string> {
  const origin = import.meta.env.VITE_API_ORIGIN ?? "";
  const res = await fetch(`${origin}/api/pin`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(recipe),
    signal: AbortSignal.timeout(60_000),
  }).catch(() => undefined);
  // Without the API route, the app's own page answers here: only JSON counts.
  const body = (await res?.json().catch(() => undefined)) as
    | { cid?: unknown; error?: unknown }
    | undefined;
  if (typeof body?.cid === "string") return body.cid;
  throw new PinError(
    body?.error === "rate_limited"
      ? "That was a lot of uploads. Wait a minute, then try again."
      : "The punk could not be stored on IPFS, so nothing was sent to the chain. Try again later.",
  );
}
