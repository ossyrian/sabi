---
name: structuring-sabi-code
description: Decides where Sabi code goes, what it is named and how many layers it has. Use when you add, move or rename a module, directory, type, interface, engine, adapter or wrapper, when you write a comment that warns the caller, or when someone asks what a piece of Sabi code is for.
---

# Structuring Sabi code

The directory tree is the first thing that a reader sees. It has to say what each part is for without
any prose. `pnpm check` rejects some wrong imports and loose files, but it cannot tell whether a
module is in the right place.

## Where a module goes

- Name a directory for one job. If you need "and" to describe it, split it.
- Code that only the app or only the server uses belongs to that app, not to `packages/core`.
- Core owns database connections and transactions. The apps do not manage them.
- Siblings that share a prefix are a directory: `postgres-setup.ts` is `postgres/setup.ts`.
- Do not mix kinds. Schemas do not sit beside routes, and wording does not sit beside state.
- Reading and writing a format does not know about the screen. It reports a problem as a code, and
  `wording/` turns the code into text.

When you fix one misplaced module, look for the same mistake in the other directories.

## Names

- Where the object is already clear, use the verb: `engine.read`, not `engine.readRows`. Name the
  object only when it is a different one.
- Do not give two types the same name.
- A name says what the thing is for. A reader could not tell what `protocol.ts` held.

## Layers

- Each layer has to change something. Remove a method that only passes its arguments on.
- Do not copy a library's types to avoid loading it. `import type` disappears at build time.
- When someone asks what your code does, or why a type exists, treat it as a defect. Simplify the
  code before you explain it.

## Hazards

If a comment tells the caller what to avoid, make the mistake impossible instead, with a type, an API
or a test. Then search for callers that already make it.

Example: a comment said to change the stored row, not the copy on screen. The exercise editor saved
the copy on screen, so quick edits undid each other. Now `rows.change` always reads the stored row
first.
