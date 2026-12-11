"use client";

import { useEffect, useRef, useState } from "react";
import { Wallet } from "lucide-react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { useToast } from "@/components/Toast";

const connectBaseClass =
  "header-action inline-flex h-10 items-center gap-2 rounded px-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60";

const connectedClass =
  "header-action inline-flex h-10 items-center gap-2 rounded px-3 text-sm font-semibold text-white transition";

const disconnectClass =
  "inline-flex h-10 items-center gap-2 rounded px-3 text-sm font-semibold text-ash transition hover:text-magenta";

function shortAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function ConnectButton() {
  const { address, isConnected, status: accountStatus } = useAccount();
  const { connectors, connect, isPending: isConnecting, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { addToast } = useToast();
  const [showMenu, setShowMenu] = useState(false);
  const shownError = useRef<string | null>(null);

  useEffect(() => {
    if (!connectError || shownError.current === connectError.message) return;
    shownError.current = connectError.message;

    const normalized = connectError.message.toLowerCase();
    const message = normalized.includes("reject") || normalized.includes("denied")
      ? "Wallet connection was cancelled."
      : normalized.includes("connector") || normalized.includes("provider")
        ? "No compatible wallet was found in this browser."
        : "Couldn’t connect to your wallet. Check that it is unlocked and try again.";

    addToast(message, "error");
  }, [addToast, connectError]);

  if (accountStatus === "connecting" || accountStatus === "reconnecting") {
    return (
      <button className={connectBaseClass} type="button" disabled>
        <Wallet aria-hidden="true" className="h-4 w-4 anim-float" />
        <span>Connecting...</span>
      </button>
    );
  }

  if (isConnected && address) {
    return (
      <div className="relative">
        <button
          className={connectedClass}
          type="button"
          aria-label={`Wallet ${shortAddress(address)} connected. Open wallet menu.`}
          aria-expanded={showMenu}
          aria-haspopup="menu"
          onClick={() => setShowMenu((v) => !v)}
        >
          <span className="h-2 w-2 rounded-full bg-mint badge-pulse-open" aria-hidden="true" />
          <span className="font-mono">{shortAddress(address)}</span>
        </button>
        {showMenu ? (
          <div
            role="menu"
            className="absolute right-0 top-12 z-20 min-w-[180px] rounded-lg border border-white/10 bg-midnight/95 p-2 shadow-xl backdrop-blur-xl"
          >
            <button
              className={disconnectClass}
              type="button"
              role="menuitem"
              onClick={() => {
                disconnect();
                setShowMenu(false);
              }}
            >
              Disconnect
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  const primary = connectors[0];

  return (
    <div>
      <button
        className={connectBaseClass}
        type="button"
        disabled={isConnecting}
        onClick={() => {
          const hasInjectedWallet = typeof window !== "undefined" &&
            Boolean((window as Window & { ethereum?: unknown }).ethereum);

          if (!primary || !hasInjectedWallet) {
            addToast("No compatible wallet was found in this browser.", "error");
            return;
          }
          connect({ connector: primary });
        }}
      >
        <Wallet aria-hidden="true" className="h-4 w-4 anim-float" />
        <span>{isConnecting ? "Connecting..." : "Connect"}</span>
      </button>
    </div>
  );
}
