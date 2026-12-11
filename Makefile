.PHONY: dev test contracts web indexer abi

dev:
	npm run dev:web

test: contracts web indexer

contracts:
	forge fmt --check
	forge test

web:
	npm run lint:web
	npm run build:web

indexer:
	npm --workspace services/indexer run prisma:generate
	npm run build:indexer

abi:
	forge build
	npm run export:abi
