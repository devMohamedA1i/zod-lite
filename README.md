# sdk-zod-lite

Minimal composable runtime schema validator (`string`/`number`/`boolean`/`enum`/`array`/`object`) with static type inference and issue paths. Written in TypeScript for TypeScript SDK primitives, auth, telemetry, and developer tooling, it runs locally and is fully testable offline with Vitest.

## Problem

Runtime boundaries need validation with precise error locations. This lite zod collects path-tagged issues for all failures and infers output types from schemas.

## Quickstart

1. Install:

```bash
npm install
```

2. Use it:

```ts
import { z } from './src/index';
const User = z.object({ name: z.string().min(2) });
```

3. Run checks:

```bash
npm run lint && npm test && npm run build
```

## Architecture

Schemas compose via `.min/.email/.int`, `optional()`, `nullable()`, and `default()`. Parsing never throws: it returns `{success, data}` or `{success:false, issues}` with `$.field` paths.

## Usage

```ts
const result = User.parse(input);
if (!result.success) console.log(result.issues);
```

## License

Apache-2.0. See [LICENSE](LICENSE).
