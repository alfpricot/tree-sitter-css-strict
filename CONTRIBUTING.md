# Contributing to tree-sitter-css-strict

A tree-sitter grammar for strict CSS, with Rust, Node, Python, and Go bindings.

## Before you start

1. Branch from **`dev`**; `main` is the release branch. A promotion merge into `main` triggers `gala-release.yml`, which computes the version from Conventional Commits, updates `CHANGELOG.md` and the version in `Cargo.toml`, `package.json`, `tree-sitter.json`, and `pyproject.toml`, regenerates the parser, tags the release commit, and fast-forwards `dev`; the tag then publishes through `release.yml`.
2. Read [ARCHITECTURE.md](ARCHITECTURE.md) for how the grammar, generated parser, and bindings relate.

## Local setup

```sh
npm ci --ignore-scripts
npm rebuild tree-sitter-cli
```

You need Node 26 (`.nvmrc`; `package.json` requires 24 or later), Rust 1.90 or later (the crate builds with 1.85, its declared `rust-version`, but `cargo test` and `cargo clippy --all-targets` also build the `tree-sitter` dev-dependency, which needs 1.90), and a C compiler. You need Go 1.26 or later (with cgo) and Python 3.11 or later only when you touch the Go or Python binding or the parser. The exact tree-sitter CLI version is declared in `package.json` and resolved by `package-lock.json`; CI uses the same lockfile. On Windows without MSVC, set `CC=gcc CXX=g++` to an installed GCC-compatible toolchain before running the tree-sitter CLI.

## Build

```sh
npx --no-install tree-sitter generate
cargo build
```

The generated parser (`src/parser.c`, `src/grammar.json`, and `src/node-types.json`) is committed. Regenerate it and commit the diff after every `grammar.js` change.

## Validation before a pull request

```sh
CC=gcc CXX=g++ npx --no-install tree-sitter test
node test/generate-node-kinds.mjs && git diff --exit-code -- test/node-kinds.txt
node --test tools/*.test.mjs
npm run lint
npm run format:check
cargo fmt --all --check
cargo clippy --workspace --all-targets --all-features -- -D warnings
cargo test --workspace
npm test
go test ./bindings/go
```

For the Python binding, in a virtual environment:

```sh
pip install . pytest "tree-sitter~=0.25"
pytest bindings/python/tests
```

- `tree-sitter test` runs the corpus in `test/corpus/`, which holds tree assertions including the strict-CSS cases for line comments, URL forms, strings, and block comments.
- `cargo test` runs the Rust binding tests; `npm test` runs the Node binding tests in `bindings/node/` and needs a full `npm ci` so the native addon is built; `go test ./bindings/go` runs the Go binding test (Go 1.26 or later and cgo); `pytest bindings/python/tests` runs the Python binding tests.
- `npm run lint` (oxlint, then `tsc`) and `npm run format:check` (oxfmt) cover `grammar.js`, `test/*.mjs`, `tools/*.mjs`, and `bindings/node/`; `tsc` type-checks `tools/` and `bindings/node/`. `npm run format` applies formatting. The generated parser under `src/` is excluded.
- After a node-kind or field-name change, regenerate the snapshot with `node test/generate-node-kinds.mjs`; the Verify workflow fails when `test/node-kinds.txt` differs from it.
- Verify also checks that the committed parser matches `tree-sitter generate`, parses the CSS files in `examples/` with no `ERROR`, `MISSING`, or zero-width nodes, compiles `src/scanner.c` with `-Wall -Wextra -Wpedantic -Werror`, fuzzes the parser with `npx --no-install tree-sitter fuzz` when the scanner changes (the command exits 0 even when a case fails, so read its summary for `failed fuzzing`), builds the crate with Rust 1.85, its declared `rust-version`, when a path the crate builds from changes, builds the Python sdist and runs the Python tests when a path the Python package builds from changes, builds and tests the wheels when the Python packaging files or workflows change and on pull requests into `main`, checks the crate and npm package contents, scans for secrets, and lints the workflow files.
- The version, package-contents, and job-plan checks come from the shared actions in [alfpricot/tree-sitter-tools](https://github.com/alfpricot/tree-sitter-tools). To run them locally, clone that repository next to this one and run `node ../tree-sitter-tools/scripts/release-policy.mjs versions` and `node ../tree-sitter-tools/scripts/package-check.mjs`. The `tools/` copies of those scripts are kept only for release re-runs of tags cut before the move to the shared actions, and for local checks.

## Pull requests

- Open pull requests against **`dev`**.
- Use a Conventional Commit title (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, and so on).
- Keep each pull request to one change, and link the issue it resolves in the body.
- Add a corpus test for every grammar change, and commit the regenerated parser files and `test/node-kinds.txt` with it.

## Releases

Releases are cut by gala from the Conventional Commit history when `dev` is promoted to `main`; do not bump versions or edit `CHANGELOG.md` by hand. `feat` commits bump the minor version, `fix`, `perf`, `refactor` and `revert` bump the patch version, and a `!` suffix or `BREAKING CHANGE:` footer bumps the major version. The version lives in `Cargo.toml`, `package.json`, `tree-sitter.json`, and `pyproject.toml`, and a release bumps all of them and regenerates the parser in the release commit. Publishing needs this repository setup, which must be in place before the next promotion to `main`:

- Two environments, `release` and `publish`.
- The `RELEASE_DEPLOY_KEY` secret in the `release` environment (not at repository level), with a matching write deploy key that is a bypass actor on the `main` and `dev` rulesets and the `v*` tag ruleset. The `Gala release` workflow runs in that environment and passes the key only to the step that runs gala.
- A trusted publisher on crates.io for `tree-sitter-css-strict` and on npm for `tree-sitter-css-strict`, each naming this repository, the workflow file `release.yml`, and the environment `publish`. The `Release` workflow exchanges the job's OIDC token for short-lived publish credentials, so the current workflow uses no `CARGO_REGISTRY_TOKEN` or `NPM_TOKEN` secret. Keep both secrets anyway while a tag cut before this setup might need a release re-run: such a re-run runs that tag's own `release.yml`, which still reads them. GitHub Packages uses the workflow's own token.
- A pending trusted publisher on PyPI for `tree-sitter-css-strict`, naming this repository, the workflow `release.yml`, and the environment `publish` (PyPI accepts a pending publisher for a project that does not exist yet), then the repository variable `PUBLISH_PYPI` set to `true`. Until the variable is `true`, releases build the Python wheels and sdist but publish nothing to PyPI.
- Go needs no setup: `go get` reads the module from the repository tags.
