# Git workflow: branch prefixes

## Conventions

Branch names use a `<prefix>/<slug>` shape. The prefix communicates intent and — for `feature/` and `bug/` — controls whether CI enforces a version bump.

- **`feature/`** — new functionality. Version bump required.
- **`bug/`** — bug fixes. Version bump required. Prefer this over `fix/` (see below).
- **`chore/`** — maintenance, tooling, CI, deploy scripts, dependency bumps — no user-facing behavior change. No version bump required.

`fix/` has been used interchangeably with `bug/` in this repo's history, but only `feature/` and `bug/` satisfy the CI gate below — treat `fix/` as deprecated in favor of `bug/`.

## CI gates tied to branch prefix

- **`.github/workflows/version-check.yml`** only runs `if: startsWith(github.head_ref, 'feature/') || startsWith(github.head_ref, 'bug/')`. It fails the PR unless `package.json`'s `version` is strictly greater than `master`'s. Branches with any other prefix (including `fix/` and `chore/`) skip this check entirely — no version bump is enforced.
- **`.github/workflows/ci.yml`** (lint, `test:ci`, `fallow audit`, Docker build) runs on every PR to `master` regardless of branch name.

## When opening a branch for issue work

Pick `feature/` or `bug/` based on the change, not `fix/` — that keeps the version-check gate active. Only reach for `chore/` when there's genuinely no user-facing change to version.
