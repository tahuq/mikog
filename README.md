# mikog

Lint-style vtimezone stats checks for calendar files, implemented in TypeScript with zero dependencies.

Vtimezone stats checks for calendar files (typescript, single file, no dependencies)


## Documentation

- [Usage guide](./USAGE.md): commands, flags and exit codes
- [Design notes](./DESIGN.md): scope and the decisions behind the output format
- [FAQ](./FAQ.md): common questions about vtimezone stats
- [Changelog](./CHANGELOG.md): what changed in each release
- [Examples](./EXAMPLES.md): sample inputs and the reports they produce
- [Releases](https://github.com/tahuq/mikog/releases) and [wiki](https://github.com/tahuq/mikog/wiki)

## The problem

What goes wrong in practice: recurrence rules with time zones expand differently across DST changes; and separately, UID collisions make clients merge unrelated events.

## Setup

```sh
npm install github:tahuq/mikog
```

Zero dependencies; requires Node 20 or newer.

## Quick start

```sh
npx mikog sample.ical
```

From code:

```ts
import { run } from "./index";

process.exitCode = run(["--json", "sample.ical"]);
```

Returns 0 if nothing was found, 1 if any check failed, 2 if the input could not be read.

## Command-line options

| Option | Effect |
|---|---|
| `--from-stdin` | take input on standard input |
| `--json` | emit a JSON array of findings |
| `--first N` | check only the first N events |
| `--no-output` | only the exit status matters |

## Checks

- All-day events use DATE values, not midnight date-times.
- Lines longer than 75 octets must be folded.
- Exceptions to a recurrence are stored as separate RECURRENCE-ID events.
- VTIMEZONE blocks can disagree with the current IANA rules.

## Common questions

**Does it touch the original calendar files?**
Never. Fixes, if requested, go to a new file.

**Large inputs?**
It reads events incrementally, so memory use stays low.

**CI friendly?**
Yes; exit status plus optional JSON.


## Not supported

Regional variants are recognised but not normalised.

## Reporting issues

Pull requests should add a test that fails before the fix.

## Reference

Recurrence rules with time zones expand differently across DST changes. UID collisions make clients merge unrelated events. All-day events use DATE values, not midnight date-times. Lines longer than 75 octets must be folded. Exceptions to a recurrence are stored as separate RECURRENCE-ID events. VTIMEZONE blocks can disagree with the current IANA rules.

## Example run

```
[OK] mikog event=1 recurrence rules with time zones expand differently across D
[OK] mikog event=2 UID collisions make clients merge unrelated events
[WARN] mikog event=3 all-day events use DATE values, not midnight date-times
[WARN] mikog event=4 lines longer than 75 octets must be folded
[OK] mikog event=5 exceptions to a recurrence are stored as separate RECURRENCE
[WARN] mikog event=6 VTIMEZONE blocks can disagree with the current IANA rules
```

## How it is tested

Tests run every check against small inputs and compare the result with a golden file. Regressions get a new golden file.

## Principles

Results on stdout, errors on stderr. Fails closed; options open it up. Everything is a command-line option.

## Releases

- 0.1.0 published as a GitHub release.
