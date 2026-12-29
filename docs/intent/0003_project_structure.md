# Project structure

The structure of the directories and files/submodules in this project is one of the primary contributors to all context that goes into a coding agent. This codebase will always be strict about proper separation of concerns and scoping of submodules. At the time of writing, the intended project structure for each app is as below.

## core

- `db/` - contains all database engine code
    - `index.ts` - exports a single factory, `engine()`, which uses `switch (options.engine)` on a discriminated union, `BackendOptions`, to initialize an engine of a particular type. ast-grep must enforce this
    - Consumers of `engine()` must not need to know what Drizzle is. Drizzle and database drivers are imported only in `engines/`. ast-grep must enforce this
    - `engines/` - 
        - `base.ts` - the base engine interface/types; this file _must_ compile away, and the fact that it does must be checked by ast-grep
        - `<engine_backend>/` - backend-specific code. `index.ts` _must_ expose only `engine()`. ast-grep must enforce this
            - We should also have a "local" (in memory or filestore with cleanup) database backend for use in tests and local development.
- `errors.ts` - contains all qualified errors that are specific to any code in `core`.
- `models/` - contains the domain models, and nothing that only sync, the database or a file format needs.
- `codecs/` - one file per file format, named after the format. Each file should _only_ contain Typebox codecs for converting from/to a domain type to/from that format.


## server

- `routes/` - should contain only routes and their handlers. Each file here is the first descendant of `/`. If it has significant amounts (>3) of further children with their own hierarchies, as in a typically nested REST setup (this project isn't really REST - just giving an example), the top-level file becomes a directory, its `index.ts` exports the router for the first descendant, and this pattern is reused for further children.
    - Handlers should use [`defineHandler()`](https://hono.dev/docs/guides/best-practices) with the schemas of the request and the response, and routes should be chained so that the PWA can use the [RPC client](https://hono.dev/docs/guides/rpc).
    - Routers should use [router constructs](https://hono.dev/docs/concepts/routers) as is appropriate.
- `schemas/` - contains the request and response payloads of the API.
- `store/` - should contain the code used to access the database. Database engines should be initialized here, and transactions should be made here. This is the "data access layer" as the `server` application sees it. This is similar to the concept of a "repository" in DDD land.
- `middleware/` - contains only middleware. `middleware/auth/` contains auth _middleware_. Auth should almost certainly be implemented as [middlewares](https://hono.dev/docs/guides/middleware) which are agnostic to the actual business logic of the server. Currently, the server wants a JWT for access to the API in general, and a sync token to capture TTL between syncing IndexedDB and Postgres. Both of these are middlewares.
- `config.ts` - a single Typebox type, and `export const config`, which is initialized once upon first import.


All of the advice above is subject to `/no-prose`. `ast-grep` _must_ be used to enforce this. `ast-grep` rules will evolve as the codebase does.

