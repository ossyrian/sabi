---
name: structuring-sabi-code
description: Decides where Sabi code goes, what it is named and how a structure decision becomes an ast-grep rule. Use when you add, move or rename a module, directory, package, type, engine, codec, route or middleware, when an ast-grep structure rule fails, or when someone asks what a piece of Sabi code is for.
---

# Structuring Sabi code

`docs/intent/0003_project_structure.md` says what each directory holds. The ast-grep rules in
`.ast-grep/` and `packages/*/.ast-grep/` enforce it, and their messages say where the code goes. This
skill covers what a rule cannot check.

## Rules

- When a rule rejects your file, move the code. A new directory needs the author's agreement.
- Write a rule only for a decision that the author made, and only after the design has settled. Do not
  write one to protect your own design, or one that repeats a compile error.
- Break a new rule on purpose once. A rule whose path matches no file always passes.
- The prefix says what a rule is about. `structure-` is where code lives, and what a file may import or
  export. `design-` is how Sabi code is written. `invariant-` is a fact that must stay true for Sabi. A
  rule about a language or a library has its name, such as `typescript-`, `svelte-` or `hono-`.
- A rule that only one package needs lives in that package.

## Where the code belongs

- A route handler reads the request and calls `store/`. If it decides what to write, move that part.
- Code that one package uses belongs to that package, not to `packages/core`.

## Docstrings

A module may start with an `@module` docstring. Say what the module is, in one or two full sentences.
Define a term of Sabi, such as "snapshot", in the file that owns it. Leave out design reasons, because
they belong in the commit message. Follow the `technical-writing` and `unslop` skills.

## Names

- A name says the job. If you have to explain a name to the user, change the name.
- A name that ends in `Model` is a domain entity: something that a person training would name. A
  record that sync, the database or a file format needs is not one.
- Do not name a file after how it is built, such as `batches`, or after an abstract idea, such as
  `contract`.
