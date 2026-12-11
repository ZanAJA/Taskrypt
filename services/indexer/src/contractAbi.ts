import { createRequire } from "node:module";
import type { Abi } from "viem";

const require = createRequire(import.meta.url);
const artifact = require("../../../shared/abis/BountyBoard.json") as { abi: Abi };

export const bountyBoardAbi = artifact.abi;
