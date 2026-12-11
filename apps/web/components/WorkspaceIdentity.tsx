"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { stringToHex } from "viem";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "./Toast";
export function WorkspaceIdentity({ wallet, accountEmail }: {
    wallet?: string;
    accountEmail?: string;
}) {
    const [busy, setBusy] = useState(false);
    const client = useQueryClient();
    const router = useRouter();
    const { addToast } = useToast();
    async function signIn() {
        setBusy(true);
        try {
            if (!window.ethereum)
                throw new Error("Open this website in a browser with a wallet installed.");
            const accounts = await window.ethereum.request({ method: "eth_requestAccounts" }) as string[];
            if (!accounts[0])
                throw new Error("Choose a wallet account first.");
            async function post(body: Record<string, unknown>) { const r = await fetch("/api/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json(); if (!r.ok)
                throw new Error(d.error); return d; }
            const challenge = await post({ action: "challenge", address: accounts[0] });
            const signature = await window.ethereum.request({ method: "personal_sign", params: [stringToHex(challenge.message), accounts[0]] });
            const data = await post({ action: "verify", signature });
            client.setQueryData(["workspace"], data);
            addToast("Wallet verified. Your workspace is linked.", "success");
        }
        catch (error) {
            addToast(error instanceof Error ? error.message : "Wallet sign-in cancelled.", "error");
        }
        finally {
            setBusy(false);
        }
    }
    async function signOut() { setBusy(true); try {
        const r = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
        if (!r.ok)
            throw new Error("Unable to sign out.");
        await client.cancelQueries({ queryKey: ["workspace"] });
        client.setQueryData(["workspace"],null);
        router.replace("/sign-in");router.refresh();
        await client.invalidateQueries({ queryKey: ["workspace"] });
    }
    catch {
        addToast("Unable to sign out. Try again.", "error");
    }
    finally {
        setBusy(false);
    } }
    return <div className="work-notice"><p>{accountEmail ? `Signed in as ${accountEmail}` : wallet ? "Signed in with your wallet. No payment permission granted." : "Keep your workspace across devices with an account, or sign in with a wallet."}</p>{wallet && <p className="font-mono break-all">{wallet}</p>}{!accountEmail&&!wallet&&<div className="flex gap-4 mt-3"><Link href="/sign-in" className="text-mint">Sign in</Link><Link href="/sign-up" className="text-mint">Create account</Link></div>}{!accountEmail&&<button className="work-button secondary mt-3" disabled={busy} onClick={signIn}>{busy ? "Check your wallet…" : wallet ? "Switch workspace wallet" : "Sign in with wallet"}</button>}{(wallet||accountEmail) && <button className="work-button secondary mt-3" disabled={busy} onClick={signOut}>{busy?"Logging out…":"Log out"}</button>}</div>;
}
