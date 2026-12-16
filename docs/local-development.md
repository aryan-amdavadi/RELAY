# Local development

Use Node 22.18.0 and pnpm 11.18.0, plus Docker Compose or native PostgreSQL tools on PATH. Run from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm db:up
pnpm db:migrate
pnpm db:check
RELAY_TARGET=test pnpm db:migrate
RELAY_TARGET=test pnpm db:check
pnpm dev --hostname 127.0.0.1
```

Open [RELAY](http://127.0.0.1:3000) and choose Sign in, then Create an account. The guest comparison remains at the root. Use synthetic inputs only.

The setup generates separate random database passwords and authentication secrets inside ignored .relay with restricted permissions. No environment file is needed. Do not copy .relay into deployments, traces or commits. Keep the keys with the local data. Regenerating keys does not reset an initialized database.

| Variable | Use |
| --- | --- |
| RELAY_TARGET | Defaults to dev. Only dev and test are accepted. Integration tests and Playwright configure test automatically. |
| RELAY_ORIGIN | Defaults to http://127.0.0.1:3000. Set the full application origin if changing ports. |
| RELAY_NATIVE | Set to 1 on first startup to select native PostgreSQL. Native selection persists for that checkout. |
| RELAY_WEBKIT | Set to 1 to include the optional WebKit guest tests. |
| RELAY_DEV_KEY, RELAY_TEST_KEY | Supplied internally to Compose by the database script. Do not populate the template. |

Use `pnpm db:down` to stop local servers without removing volumes. If a port is occupied, stop the conflicting local service before starting RELAY. Avoid switching database backends within a checkout. The synthetic seed is optional and creates a separate workspace without login credentials.
