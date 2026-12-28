---
name: deciding-sabi-requirements
description: Separates what Sabi requires from what an agent assumed, and finds the published contract before a protocol is designed. Use when you plan a feature, fill a gap in docs/intent, change accounts, data access, sync or the API, or integrate PowerSync, Postgres or another product.
---

# Deciding Sabi requirements

`docs/intent` holds the requirements. Its author writes it. Commit messages record what was built,
and which parts of it nobody confirmed.

## Assumptions stay open

When `docs/intent` does not answer a question, take the choice that is easiest to undo, and say that
you assumed it.

- An assumption stays open until the author confirms it. Silence is not an answer.
- Do not justify a later decision with an open assumption, and do not state one as fact in the README
  or the app.
- If it decides who can read or change data, ask before you build on it.

Example: `docs/intent` never says how many people use a server. An agent assumed one, and then used
that to justify a shared access token, tables without an owner and the design of the API.

## Look for a published contract first

Before you design a protocol, a file format or an endpoint around a product, search its docs for a
reference implementation or a spec. Read it before you write code. Follow it, or say in the commit
message why you did not.

Example: PowerSync publishes a contract for the write endpoint. An own format was built without
reading it. It saved half of a refused transaction, and a change that could never be stored blocked
every later upload.
