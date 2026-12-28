# Sabi: Initial design

## UX requirements

Sabi is a workout tracking app tailored towards strength training. The intended design philosophy is:

- **Local and self-hosted first**: App functionality should be approximately equivalent no matter if it's being used as a standalone, local-only PWA or with the accompanying backend.
- **Minimal but opinionated**: This is captured in the data model. The intent is not to build a highly structured exercise library or programming paradigm from the ground up, but rather build exercise/workout _primitives_ such that the user is free to construct programs and manage an exercise library as they see fit. This means:
  - The data model is minimal and includes things like:
    - `Exercise` - The template for a singular exercise
      - `Variants` - A logical variant of an exercise, i.e. using different equipment
      - `MuscleGroups` - A discriminated union of type `"primary"`, `"secondary"`. A basic catalog of exercise muscle groups may be provided as presets. The user should be able to add new muscle groups.
    - `Set` - A logged instance of an exercise
      - Includes supersets (2 exercises done in one interval) and circuits (more than 2), but represents them as the same entity. `Set` is therefore a discriminated union, with the discriminator being `"single"` or `"multi"`.
    - `Session` - Captures a single workout in which one or more exercises were performed
    - `Program` - Logical grouping of `Session`
    - `Progression` - An exercise-agnostic expression which dictates the rate at which loading advances for one exercise
  - The UX for intra-session logging is optimized for quick entry and consists of:
    - The exercises scheduled for the session
    - The exercise currently in focus
    - The ability to arbitrarily add or remove exercises for this particular session
    - The ability to reorder exercises and/or substitute exercises, i.e. if the equipment for a particular exercise is not currently available
    - A session timer
    - A rest timer which can be started automatically upon completion of a set, or manually triggered
    - The ability to discard the current session, in which case it will not be logged in history
    - The ability to end the current session at any point; the user should be presented with a confirmation dialog. Any empty sets should not be shown in history.
  - The UX for program management should consist of:
    - A visual editor
    - A YAML-based editor; as of this spec, prototype as you see fit. Expanding on this will involve a separate effort.
  - The "main dashboard" UX should consist of:
    - Programs the user has created
    - The ability to start any given session for that program
    - Session history
  - No other functionality should be included. The idea is to avoid feature bloat.

The philosophy above also means that this app should not become an "everything app". UNIX philosophy applies. Sabi is good at workout tracking. Details such as bodyweight tracking, bodyweight contribution to an exercise, etc. are conceptually relevant, but Sabi doesn't care about them because they distract from the main point, which is exercise tracking. Obsessing over tangentially related details like this is called "majoring in the minors". We are not doing that.

## Technical requirements

Any dependencies already installed at the time this document was authored should not be replaced unless another plan supersedes this statement later. Use the latest stable/LTS versions of everything otherwise.

- **Local-first**: The app should work completely offline and as a PWA. Use IndexedDB.
- **Sync-first**: When the server component is self-hosted, PowerSync should be used to coordinate between IndexedDB and Postgres on the backend.
- **Minimal browser overhead**:
  - Avoid excessive dependencies, but not to the point of austerity. If there is a dependency which provides the functiionality above to a sufficient degree, as in, the app would not be made 70% better/more simple/faster/etc. by hand-rolling something, use the dependency.
  - Svelte was picked as the PWA framework of choice due to its ability to compile into an efficient JavaScript artifact. Use reactivity/signals appropriately.
  - **Do not use `effect`** unless what you are trying to accomplish is literally impossible without it. Write `ast-grep` rules in this repo which ban the use of effect unless a specific exception comment has been added to the surrounding block.
- **Portable**: Support export to CSV/JSONL and support loading into either IndexedDB or Postgres from either of these formats. If the user starts with the local-only version then decides to move to Postgres, import/export should be possible and lossless.
- **Self-hostable**: Everything should be composable via `docker compose`.
