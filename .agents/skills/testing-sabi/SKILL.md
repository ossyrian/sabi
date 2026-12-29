---
name: testing-sabi
description: Shows how to prove that a Sabi change works, with tests that can fail and with the real sync stack. Use when you fix a bug, write or change a test, or change sync, uploads, the engines, the API, the Docker setup or the way the app stores data.
---

# Testing Sabi

## Make the test fail once

If the fix came before the test, put the original bug back and watch the test fail. Put back what the
code really did, not something similar.

Assert on what was stored, not on a control that the test just set. After an edit in the browser,
reload the page and then check.

Example: a test set two dropdowns and then read the same dropdowns. It passed with the bug in place,
because they kept their values when the save was lost.

## Use the real thing

- Every engine runs the same tests in `packages/core/test/db`. Add a case there, not to one engine.
- The `local` engine is Postgres in memory. Use it where a test needs a database but not a network.
- A change to sync, uploads, the API, the engines or the Docker setup also needs the sync tests. The
  README says how to run them. `pnpm test` and `pnpm e2e` do not include them.
- Start the stack under its own project name with `docker compose -p`, and remove it with its volume
  afterwards. Do not touch the containers that already run on the machine.

For a change to sync or uploads, also try these by hand:

- Stop Postgres during an upload. The server keeps running, and the changes arrive once it is back.
- Delete the server's database while a device is connected. The device keeps its data.
- Send a change that can never be stored. It is refused once, and the next one goes through.

## Report

Say which suites ran after the last edit, and which did not.
