import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const artifactPath = join(root, "contracts", "out", "BountyBoard.sol", "BountyBoard.json");
const outputPath = join(root, "shared", "abis", "BountyBoard.json");

const artifact = JSON.parse(await readFile(artifactPath, "utf8"));
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify({ abi: artifact.abi }, null, 2)}\n`);

console.log(`Wrote ${outputPath}`);
