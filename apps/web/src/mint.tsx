import { Alert, Button, Input, Modal, useSignalState } from "@cascivo/react";
import { MAX_NAME } from "@diypunks/shared";
import { useSignals } from "@preact/signals-react/runtime";
import { useEffect } from "preact/hooks";
import type { Connection, Wallet } from "./chain";
import { Sprite } from "./pixels";
import { change, recipe } from "./store";

type Step = "idle" | "connecting" | "storing" | "signing" | "waiting" | "done";

const STATUS: Record<Step, string> = {
  idle: "",
  connecting: "Waiting for your wallet to connect",
  storing: "Storing the image and its traits on IPFS",
  signing: "Confirm the transaction in your wallet",
  waiting: "Sent. Waiting for Ethereum to include it",
  done: "",
};

export function Mint({ open, onClose }: { open: boolean; onClose: () => void }) {
  useSignals();
  const [wallets, setWallets] = useSignalState<Wallet[] | undefined>(undefined);
  const [connection, setConnection] = useSignalState<Connection | undefined>(undefined);
  const [step, setStep] = useSignalState<Step>("idle");
  const [error, setError] = useSignalState("");
  const [hash, setHash] = useSignalState("");
  const [token, setToken] = useSignalState("");

  useEffect(() => {
    if (!open) return;
    if (step.value === "done") setStep("idle");
    setError("");
    // viem is only loaded when somebody wants to mint.
    void import("./chain").then(async (chain) => setWallets(await chain.findWallets()));
  }, [open]);

  const fail = async (e: unknown, fallback: string) => {
    const { isRejection, PinError } = await import("./chain");
    setStep("idle");
    setError(
      isRejection(e)
        ? "You declined it in the wallet. Nothing was sent."
        : e instanceof PinError
          ? e.message
          : fallback,
    );
  };

  const connect = async (wallet: Wallet) => {
    setError("");
    setStep("connecting");
    try {
      const chain = await import("./chain");
      setConnection(await chain.connect(wallet.provider));
      setStep("idle");
    } catch (e) {
      await fail(e, "The wallet did not connect to Ethereum. Check its network, then try again.");
    }
  };

  const mint = async () => {
    const c = connection.value;
    if (!c) return;
    setError("");
    setHash("");
    try {
      const { pin } = await import("./chain");
      setStep("storing");
      const cid = await pin(recipe.value);
      setStep("signing");
      const sent = await c.mint(cid);
      setHash(sent);
      setStep("waiting");
      setToken(String(await c.confirm(sent)));
      setStep("done");
    } catch (e) {
      await fail(
        e,
        hash.value
          ? "The transaction was sent, but its result is not known. Check it on Etherscan before you mint again."
          : "The transaction was not sent. Check that the wallet holds enough ETH for the price and the gas.",
      );
    }
  };

  const busy = step.value !== "idle" && step.value !== "done";
  const c = connection.value;
  const etherscan = hash.value ? `https://etherscan.io/tx/${hash.value}` : "";

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={step.value === "done" ? "Your punk is minted" : "Mint this punk"}
      footer={
        step.value === "done" ? (
          <Button onClick={onClose}>Done</Button>
        ) : c ? (
          <Button onClick={() => void mint()} loading={busy} disabled={c.paused}>
            Mint for {c.priceLabel}
          </Button>
        ) : undefined
      }
    >
      <div class="mint">
        <Sprite recipe={recipe.value} />
        <div class="mint-side">
          {step.value === "done" ? (
            <p>
              {recipe.value.name || "It"} is token {token.value} of the diypunks contract.
            </p>
          ) : (
            <>
              <Input
                label="Name"
                hint="Stored with the punk. It cannot be changed later."
                maxLength={MAX_NAME}
                disabled={busy}
                value={recipe.value.name}
                onChange={(e) => change({ ...recipe.value, name: e.currentTarget.value }, "name")}
              />
              {!c && wallets.value?.length === 0 && (
                <p>
                  No Ethereum wallet found in this browser. Install one, or open this page in your
                  wallet's own browser. You can download the image without a wallet.
                </p>
              )}
              {!c &&
                wallets.value?.map((w) => (
                  <Button
                    key={w.id}
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void connect(w)}
                  >
                    Connect {w.name}
                  </Button>
                ))}
              {c && (
                <p>
                  Goes to {c.account.slice(0, 6)}…{c.account.slice(-4)} on Ethereum. Your wallet
                  adds the gas fee.
                </p>
              )}
              {c?.paused && <Alert variant="warning">Minting is paused in the contract.</Alert>}
            </>
          )}
          <p aria-live="polite">{STATUS[step.value]}</p>
          {error.value && <Alert variant="error">{error.value}</Alert>}
          {etherscan && (
            <a href={etherscan} target="_blank" rel="noreferrer">
              See the transaction on Etherscan
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}
