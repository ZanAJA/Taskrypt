"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  type Abi,
  type Address,
  type Hex
} from "viem";
import { baseSepolia } from "./wagmi-chains-shim";
import { injected, type InjectedConnector } from "./wagmi-connectors-shim";

type EthereumProvider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

export interface Register {}

type AccountStatus = "connecting" | "reconnecting" | "connected" | "disconnected";

type WalletContextValue = {
  address?: Address;
  status: AccountStatus;
  connectWallet(): Promise<Address>;
  disconnectWallet(): void;
};

const WalletContext = createContext<WalletContextValue | null>(null);

const publicClient = createPublicClient({
  chain: baseSepolia,
  transport: http(process.env.NEXT_PUBLIC_RPC_URL)
});

export { http };

export function createConfig(config: unknown) {
  return config;
}

export function WagmiProvider({ children }: { config: unknown; children: ReactNode }) {
  const [address, setAddress] = useState<Address | undefined>();
  const [status, setStatus] = useState<AccountStatus>("disconnected");

  useEffect(() => {
    const provider = getProvider();
    if (!provider) {
      return;
    }

    let active = true;
    provider
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        if (!active) return;
        const [first] = accounts as Address[];
        setAddress(first);
        setStatus(first ? "connected" : "disconnected");
      })
      .catch(() => {
        if (!active) return;
        setStatus("disconnected");
      });

    const onAccountsChanged = (...args: unknown[]) => {
      const [accounts] = args as [Address[]];
      const [first] = accounts;
      setAddress(first);
      setStatus(first ? "connected" : "disconnected");
    };

    provider.on?.("accountsChanged", onAccountsChanged);

    return () => {
      active = false;
      provider.removeListener?.("accountsChanged", onAccountsChanged);
    };
  }, []);

  const connectWallet = useCallback(async () => {
    const provider = getProvider();
    if (!provider) {
      throw new Error("No injected wallet was found.");
    }

    setStatus("connecting");
    const accounts = (await provider.request({ method: "eth_requestAccounts" })) as Address[];
    const [first] = accounts;
    if (!first) {
      setStatus("disconnected");
      throw new Error("No wallet account was selected.");
    }

    setAddress(first);
    setStatus("connected");
    return first;
  }, []);

  const disconnectWallet = useCallback(() => {
    setAddress(undefined);
    setStatus("disconnected");
  }, []);

  const value = useMemo(
    () => ({ address, status, connectWallet, disconnectWallet }),
    [address, connectWallet, disconnectWallet, status]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useAccount() {
  const wallet = useWallet();

  return {
    address: wallet.address,
    isConnected: Boolean(wallet.address),
    status: wallet.status
  };
}

export function useConnect() {
  const wallet = useWallet();
  const connectors = useMemo(() => [injected()], []);
  const [error, setError] = useState<Error | null>(null);
  const [isPending, setIsPending] = useState(false);

  const connect = useCallback(
    ({ connector }: { connector: InjectedConnector }) => {
      if (!connector) return;
      setError(null);
      setIsPending(true);
      wallet
        .connectWallet()
        .catch((err) => setError(err as Error))
        .finally(() => setIsPending(false));
    },
    [wallet]
  );

  return { connectors, connect, isPending, error };
}

export function useDisconnect() {
  const wallet = useWallet();
  return { disconnect: wallet.disconnectWallet };
}

type ReadContractOptions = {
  address?: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
  query?: { enabled?: boolean };
};

type ReadState<T> = {
  data?: T;
  error: Error | null;
  isPending: boolean;
  isFetching: boolean;
};

export function useReadContract<T = unknown>(options: ReadContractOptions) {
  const enabled = options.query?.enabled ?? Boolean(options.address);
  const key = stableKey([enabled, options.address, options.functionName, options.args]);
  const call = useMemo(
    // Callers often build bigint args inline; this key avoids repeat reads for equal calls.
    () => ({
      address: options.address,
      abi: options.abi,
      functionName: options.functionName,
      args: options.args
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, options.abi, options.address, options.functionName]
  );
  const [state, setState] = useState<ReadState<T>>({
    error: null,
    isPending: enabled,
    isFetching: false
  });

  const read = useCallback(async () => {
    if (!enabled || !call.address) {
      setState((current) => ({ ...current, isPending: false, isFetching: false }));
      return undefined;
    }

    setState((current) => ({ ...current, error: null, isPending: true, isFetching: true }));
    try {
      const data = (await publicClient.readContract({
        address: call.address,
        abi: call.abi,
        functionName: call.functionName,
        args: call.args as never
      })) as T;
      setState({ data, error: null, isPending: false, isFetching: false });
      return data;
    } catch (err) {
      const error = err as Error;
      setState({ error, isPending: false, isFetching: false });
      return undefined;
    }
  }, [call, enabled]);

  useEffect(() => {
    const readId = window.setTimeout(() => void read(), 0);
    return () => window.clearTimeout(readId);
  }, [read]);

  return { ...state, refetch: read };
}

type ReadContractsOptions = {
  contracts: readonly ReadContractOptions[];
  allowFailure?: boolean;
  query?: { enabled?: boolean };
};

type ReadContractsEntry =
  | { status: "success"; result: unknown }
  | { status: "failure"; error: Error };

export function useReadContracts(options: ReadContractsOptions) {
  const enabled = options.query?.enabled ?? options.contracts.length > 0;
  const key = stableKey([enabled, options.contracts]);
  // Keep structurally equal contract batches stable across state updates.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const contracts = useMemo(() => options.contracts, [key]);
  const [state, setState] = useState<ReadState<ReadContractsEntry[]>>({
    error: null,
    isPending: enabled,
    isFetching: false
  });

  const read = useCallback(async () => {
    if (!enabled || contracts.length === 0) {
      setState((current) => ({
        ...current,
        data: [],
        isPending: false,
        isFetching: false
      }));
      return [];
    }

    setState((current) => ({ ...current, error: null, isPending: true, isFetching: true }));
    try {
      const data = await Promise.all(
        contracts.map(async (contract) => {
          try {
            const result = await publicClient.readContract({
              address: contract.address as Address,
              abi: contract.abi,
              functionName: contract.functionName,
              args: contract.args as never
            });
            return { status: "success", result } as const;
          } catch (err) {
            if (!options.allowFailure) throw err;
            return { status: "failure", error: err as Error } as const;
          }
        })
      );
      setState({ data, error: null, isPending: false, isFetching: false });
      return data;
    } catch (err) {
      const error = err as Error;
      setState({ error, isPending: false, isFetching: false });
      return [];
    }
  }, [contracts, enabled, options.allowFailure]);

  useEffect(() => {
    const readId = window.setTimeout(() => void read(), 0);
    return () => window.clearTimeout(readId);
  }, [read]);

  return { ...state, refetch: read };
}

type WriteContractOptions = {
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
  value?: bigint;
};

export function useWriteContract() {
  const [data, setData] = useState<Hex | undefined>();
  const [error, setError] = useState<Error | null>(null);
  const [isPending, setIsPending] = useState(false);

  const writeContractAsync = useCallback(async (options: WriteContractOptions) => {
    const provider = getProvider();
    if (!provider) {
      throw new Error("No injected wallet was found.");
    }

    setIsPending(true);
    setError(null);
    try {
      const walletClient = createWalletClient({
        chain: baseSepolia,
        transport: custom(provider)
      });
      const [account] = await walletClient.getAddresses();
      if (!account) {
        throw new Error("Connect a wallet first.");
      }

      const hash = await walletClient.writeContract({
        account,
        address: options.address,
        abi: options.abi,
        functionName: options.functionName,
        args: options.args as never,
        value: options.value
      });
      setData(hash);
      return hash;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setIsPending(false);
    }
  }, []);

  const reset = useCallback(() => {
    setData(undefined);
    setError(null);
  }, []);

  return { data, error, isPending, reset, writeContractAsync };
}

type ReceiptOptions = {
  hash?: Hex;
  query?: { enabled?: boolean };
};

export function useWaitForTransactionReceipt(options: ReceiptOptions) {
  const enabled = options.query?.enabled ?? Boolean(options.hash);
  const [state, setState] = useState<{
    data?: unknown;
    error: Error | null;
    isLoading: boolean;
    isSuccess: boolean;
  }>({
    error: null,
    isLoading: false,
    isSuccess: false
  });

  useEffect(() => {
    if (!enabled || !options.hash) {
      const resetId = window.setTimeout(() => {
        setState((current) => ({ ...current, isLoading: false }));
      }, 0);
      return () => window.clearTimeout(resetId);
    }

    let active = true;
    const waitId = window.setTimeout(() => {
      if (!active || !options.hash) {
        return;
      }

      setState({ error: null, isLoading: true, isSuccess: false });
      publicClient
        .waitForTransactionReceipt({ hash: options.hash })
        .then((data) => {
          if (!active) return;
          setState({ data, error: null, isLoading: false, isSuccess: true });
        })
        .catch((err) => {
          if (!active) return;
          setState({ error: err as Error, isLoading: false, isSuccess: false });
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(waitId);
    };
  }, [enabled, options.hash]);

  return state;
}

function useWallet() {
  const wallet = useContext(WalletContext);
  if (!wallet) {
    throw new Error("WagmiProvider is missing.");
  }
  return wallet;
}

function getProvider() {
  if (typeof window === "undefined") {
    return undefined;
  }
  return window.ethereum;
}

function stableKey(value: unknown) {
  return JSON.stringify(value, (_key, entry) =>
    typeof entry === "bigint" ? entry.toString() : entry
  );
}
