# Project notes

Repo-specific notes for AI agents. `CLAUDE.md` imports this file; template updates never touch
it.

- What this project is: diypunks.xyz, where people build a 24 by 24 pixel punk and mint it.
  `packages/shared` is the engine (parts, drawing, PNG, metadata, model schema), `apps/web` the
  creator, `apps/api` the worker that pins to IPFS, `subgraph` the 2022 subgraph (not in the
  workspace, not built by CI).
- Commands beyond `pnpm check` and `pnpm run ci`: see "Develop" in `README.md`.
- Conventions and decisions:
  - **The chain interaction is frozen.** `safeMint(to, uri)` on
    `0x1Cab270555A15320fAc9326ce7ff05F5D8ddD4cA` (mainnet), `uri` is the bare CID of the metadata,
    `value` is the contract's `PRICE()`. `apps/web/src/chain.test.ts` checks the exact call.
  - **Metadata keeps the keys, trait types and order of the tokens minted in 2022.**
    `packages/shared/src/index.test.ts` compares it with token #1. Never rename a minted trait value.
  - `parts/originals.ts` is generated from the drawings of the 2022 generator; do not edit it. New
    parts go into `parts/new.ts`, one character per pixel.
  - The pin worker takes a recipe and draws the image itself. It never accepts an image.
  - The model picks names from fixed lists (`suggest.ts`), so a new part is offered to it at once.
- Known drift from the template: `.github/workflows/preview.yml` sets `include-hidden-files: true`,
  because hull 0.34.0 packs into `.preview` and `upload-artifact` skips hidden folders. Drop it once
  hull does the same.
