import { formatEther, formatUnits, type Address } from "viem";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const DEADLINE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC"
});

export function isEth(token: Address) {
  return token.toLowerCase() === ZERO_ADDRESS;
}

export function shortAddress(addr: string, head = 6, tail = 4) {
  if (!addr) return "";
  return `${addr.slice(0, head)}...${addr.slice(-tail)}`;
}

export function formatReward(amount: bigint, token: Address, decimals=18, symbol?:string) {
  if (isEth(token)) {
    return `${trim(formatEther(amount))} ETH`;
  }
  return `${trim(formatUnits(amount, decimals))} ${symbol||shortAddress(token, 5, 3)}`;
}

function trim(value: string) {
  if (!value.includes(".")) return value;
  return value.replace(/0+$/, "").replace(/\.$/, "");
}

export function formatDeadline(unixSeconds: bigint) {
  if (unixSeconds === 0n) return "-";
  return DEADLINE_FORMATTER.format(new Date(Number(unixSeconds) * 1000));
}
