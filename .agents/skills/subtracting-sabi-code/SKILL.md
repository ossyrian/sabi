---
name: subtracting-sabi-code
description: Finds what to delete before Sabi code is added or restructured. Use when you plan a feature or a refactor in Sabi, or are about to add a package, a wrapper, a helper, a formatter, a mapping, a type or a dependency.
---

# Subtracting Sabi code

Delete first, then build on what is left. Before you add something, check whether one of these
removes the need for it:

- **Nobody asked for it.** `explain-error.ts` turned errors into nicer sentences.
- **The library does it.** Hono already answers errors, validates requests and types its client.
- **It has one caller.** Move it into the caller.
- **The type system is being tricked.** A cast, an overload or a mapped type often stands in for a
  missing discriminated union. Tag the variants and `switch` on the tag.

Tell the user what a deletion costs, such as a less detailed message or a lost test.
