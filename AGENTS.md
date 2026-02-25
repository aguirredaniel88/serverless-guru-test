# AGENTS.md

## Cursor Cloud specific instructions

### Overview

**Library Loans API** — a serverless REST API (TypeScript / Node.js 24) managing book loans, deployed to AWS via Serverless Framework v4. Uses API Gateway REST, Lambda, and DynamoDB (single-table design).

### Runtime

- Requires **Node.js >= 24** (`package.json` `engines` field enforces this; `npm ci` will fail on older versions).
- The environment uses `nvm`; Node 24 is installed and set as the default alias.

### Key commands

| Task | Command |
|---|---|
| Install deps | `npm ci` |
| Type-check | `npx tsc --noEmit` |
| Unit tests | `npm test` |

See `package.json` `scripts` for the full list.

### Testing notes

- **Unit tests** (`tests/*.test.ts`) mock DynamoDB and run fully locally — no AWS credentials needed.
- **Integration tests** (`tests/integration.dev.test.ts`) require a deployed `dev` stage and `API_BASE_URL` env var pointing to a live API Gateway endpoint. They are skipped by default when `API_BASE_URL` is unset.
- No ESLint or Prettier is configured in this project; `npx tsc --noEmit` is the primary static-analysis check.

### Serverless Framework v4

- `serverless invoke local` and `serverless deploy` both require a `SERVERLESS_ACCESS_KEY` environment variable. Without it, `serverless` commands will fail with an authentication error.
- Deployment also needs `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`.

### Gotchas

- The API Gateway URLs in `README.md` may become stale if the AWS stack is redeployed; do not rely on hardcoded URLs for integration testing.
