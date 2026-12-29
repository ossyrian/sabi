---
name: structuring-sabi-code
description: Decides where Sabi code goes, what it is named and how a structure decision becomes an ast-grep rule. Use when you add, move or rename a module, directory, package, type, engine, codec, route or middleware, when an ast-grep structure rule fails, or when someone asks what a piece of Sabi code is for.
---

# Structuring Sabi code

`docs/intent/0003_project_structure.md` says what each directory holds. The ast-grep rules in
`.ast-grep/` and `packages/*/.ast-grep/` enforce it, and their messages say where the code goes. This
skill covers what a rule cannot check.

## When a rule rejects your file

Move the code. Change a rule only when the decision in `docs/intent` changed. A new directory needs
the user's agreement first.

## When the structure changes

Change the rule in the same edit, and break it on purpose once to see it fail. A rule that lists
files by path also needs a look after every move: a rule that matches no file always passes.

## Where the code belongs

- A route handler reads the request and calls `store/`. If it decides what to write, move that part.
- A thing that a process has once can still take a choice. `createStore(engine)` lets the app pick the
  engine, opens it on the first call, and returns the same store after that. Importing a module must
  not open a connection.
- Code that one package uses belongs to that package, not to `packages/core`.
- The server is the API. The app gets its types from `AppType` with Hono's client. Do not write the
  paths or the messages a second time.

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
