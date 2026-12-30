import {
  decodeFunctionData,
  encodeAbiParameters,
  encodeEventTopics,
  type EIP1193Provider,
  toFunctionSelector,
} from "viem";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { ABI, connect, CONTRACT, findWallets, isRejection, pin, PinError } from "./chain";

const ACCOUNT = "0x00000000000000000000000000000000000a11ce";
const HASH = `0x${"ab".repeat(32)}`;
const PRICE = 5_000_000_000_000_000n; // 0.005 ETH

interface Sent {
  to: string;
  from: string;
  value: string;
  data: `0x${string}`;
}

function fakeWallet({ chain = "0x1", paused = false, reject = false } = {}) {
  const sent: Sent[] = [];
  const calls: string[] = [];
  const request = async ({ method, params }: { method: string; params?: unknown[] }) => {
    calls.push(method);
    const p = (params ?? []) as Record<string, unknown>[];
    switch (method) {
      case "eth_requestAccounts":
        return [ACCOUNT];
      case "eth_chainId":
        return chain;
      case "wallet_switchEthereumChain":
        chain = String(p[0]?.chainId);
        return null;
      case "eth_call":
        return String(p[0]?.data).startsWith(toFunctionSelector("PRICE()"))
          ? encodeAbiParameters([{ type: "uint256" }], [PRICE])
          : encodeAbiParameters([{ type: "bool" }], [paused]);
      case "eth_sendTransaction":
        if (reject) throw Object.assign(new Error("User rejected"), { code: 4001 });
        sent.push(p[0] as unknown as Sent);
        return HASH;
      case "eth_blockNumber":
        return "0x10";
      case "eth_getTransactionReceipt":
        return {
          transactionHash: HASH,
          blockHash: HASH,
          blockNumber: "0x10",
          status: "0x1",
          type: "0x2",
          transactionIndex: "0x0",
          logs: [
            {
              address: CONTRACT,
              topics: encodeEventTopics({
                abi: ABI,
                eventName: "Transfer",
                args: {
                  from: "0x0000000000000000000000000000000000000000",
                  to: ACCOUNT,
                  tokenId: 42n,
                },
              }),
              data: "0x",
              blockNumber: "0x10",
              blockHash: HASH,
              transactionHash: HASH,
              transactionIndex: "0x0",
              logIndex: "0x0",
            },
          ],
        };
      default:
        throw new Error(`unexpected ${method}`);
    }
  };
  return {
    provider: { request, on() {}, removeListener() {} } as unknown as EIP1193Provider,
    sent,
    calls,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

test("mints with safeMint(own address, bare metadata CID) and the contract's own price", async () => {
  const { provider, sent } = fakeWallet();
  const c = await connect(provider);
  expect(c.priceLabel).toBe("0.005 ETH");
  const hash = await c.mint("QmMeta");
  expect(sent).toHaveLength(1);
  const tx = sent[0]!;
  expect(tx.to).toBe("0x1Cab270555A15320fAc9326ce7ff05F5D8ddD4cA");
  expect(BigInt(tx.value)).toBe(PRICE);
  // safeMint(address,string), as in the ABI of the 2022 deployment
  expect(tx.data.slice(0, 10)).toBe("0xd204c45e");
  const call = decodeFunctionData({ abi: ABI, data: tx.data });
  expect(call.functionName).toBe("safeMint");
  expect((call.args as unknown as string[]).map((a) => a.toLowerCase())).toEqual([
    ACCOUNT,
    "qmmeta",
  ]);
  expect((call.args as unknown as string[])[1]).toBe("QmMeta");
  expect(await c.confirm(hash)).toBe(42n);
});

test("moves the wallet to Ethereum first and reports a paused contract", async () => {
  const { provider, calls } = fakeWallet({ chain: "0x89", paused: true });
  expect((await connect(provider)).paused).toBe(true);
  expect(calls).toContain("wallet_switchEthereumChain");
});

test("recognises a declined transaction", async () => {
  const c = await connect(fakeWallet({ reject: true }).provider);
  const error = await c.mint("QmMeta").catch((e: unknown) => e);
  expect(isRejection(error)).toBe(true);
  expect(isRejection(new Error("other"))).toBe(false);
});

test("finds announced wallets", async () => {
  const { provider } = fakeWallet();
  const announce = () =>
    dispatchEvent(
      new CustomEvent("eip6963:announceProvider", {
        detail: { info: { uuid: "1", name: "Test Wallet" }, provider },
      }),
    );
  addEventListener("eip6963:requestProvider", announce);
  expect((await findWallets(0)).map((w) => w.name)).toEqual(["Test Wallet"]);
  removeEventListener("eip6963:requestProvider", announce);
  expect(await findWallets(0)).toEqual([]);
});

test("an answer that is not a CID never reaches the chain", async () => {
  const html = new Response("<!doctype html>", { status: 200 });
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(html);
  await expect(pin({})).rejects.toBeInstanceOf(PinError);
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ cid: "QmMeta" }));
  expect(await pin({})).toBe("QmMeta");
});
