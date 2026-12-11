# tree-sitter-css-strict architecture

tree-sitter-css-strict is a [tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for CSS that is strict about what counts as a comment. It is a fork of `tree-sitter/tree-sitter-css`. Upstream accepts JavaScript-style `//` line comments so injected CSS parses; this grammar rejects `//` outside strings and URLs, as browsers do, and accepts valid unquoted relative URLs.

The grammar is written once in `grammar.js`. The tree-sitter CLI generates a C parser from it, the generated files are committed, and two thin bindings (Rust and Node) compile that parser for consumers. Everything else in the repository exists to test the grammar or to build and publish those packages.

The grammar's `name` is `css_strict`, so the C symbol is `tree_sitter_css_strict` and the WASM build is `tree-sitter-css_strict.wasm`, while the crate and npm package are `tree-sitter-css-strict`.

## What tree-sitter-css-strict is not

- Not a CSS validator or linter: it produces a syntax tree and reports parse errors, nothing about property names or values.
- Not a parser for CSS with line comments, such as SCSS or injected CSS in JavaScript; use a grammar that accepts `//` for those.
- Not a multi-language binding set: only the Rust and Node bindings ship.

## Major components

### [grammar.js](grammar.js)

The grammar definition and the source of truth for every generated file. `tree-sitter.json` holds the grammar's metadata and enables only the Rust and Node bindings.

### [src/](src)

The generated parser: `parser.c`, `grammar.json`, and `node-types.json`, all committed. `scanner.c` is the hand-written external scanner. Regenerate the generated files after every `grammar.js` change.

### [queries/](queries)

`highlights.scm`, the syntax-highlighting query that both bindings export.

### [bindings/rust](bindings/rust)

The `tree-sitter-css-strict` crate: `lib.rs` exposes `LANGUAGE` and `HIGHLIGHTS_QUERY`, and `build.rs` compiles `src/parser.c` and `src/scanner.c`.

### [bindings/node](bindings/node)

The `tree-sitter-css-strict` npm package: a native addon (`binding.cc`, built through `binding.gyp`) with `index.js` and `index.d.ts`. It loads a prebuilt binary when one matches the platform and compiles otherwise.

### [test/](test)

`corpus/` holds the tree assertions that `tree-sitter test` runs, `highlight/` holds highlighting fixtures, and `node-kinds.txt` is a snapshot of node kinds that `generate-node-kinds.mjs` regenerates.

### [examples/](examples)

Real-world CSS files that Verify parses, failing on any `ERROR` or `MISSING` node.

### [tools/](tools)

`package-check.mjs` and `release-policy.mjs`, with the latter's tests. CI no longer calls the scripts, though Verify still runs `release-policy.test.mjs`: Verify and Release call the same checks through the shared composite actions in [alfpricot/tree-sitter-tools](https://github.com/alfpricot/tree-sitter-tools). They stay for two uses only: a release re-run of a tag cut before that move runs the tag's own `release.yml`, which reads them from `main`, and a maintainer can run them locally. Delete them once no such tag can need a re-run.

## External systems and data flow

There are no runtime services. Consumers load the language object into the `tree-sitter` runtime (the `tree-sitter` crate or npm package) and parse text with it. At build time the tree-sitter CLI turns `grammar.js` into `src/`. Releases publish to crates.io, npm, and GitHub Packages (the latter as `@alfpricot/tree-sitter-css-strict`), and attach a WASM build to the GitHub Release.

## Build, test, release, and deploy

The `Verify` workflow ([.github/workflows/verify.yml](.github/workflows/verify.yml)) runs on pull requests, pushes to `dev` and `main`, and manual dispatch. Its first job, `changes`, runs on every pull request: it scans the working tree and Git history for secrets with Gitleaks (with `--redact`, so a finding never prints the secret into the log), lints the workflow files with actionlint, checks every YAML file parses, runs the `tools/` script tests, checks that `Cargo.toml`, `package.json`, and `tree-sitter.json` carry one version, and decides which build jobs the change needs. The version check, the job plan, the package-contents check, and the final roll-up come from the shared composite actions in [alfpricot/tree-sitter-tools](https://github.com/alfpricot/tree-sitter-tools), called at its moving `v1` tag. The build jobs regenerate the parser and fail on drift in the generated files or the node-kind snapshot, compile the scanner with warnings as errors, lint, type-check, and format-check the JavaScript, run the corpus and highlight tests, parse every file in `examples/` and fail on any `ERROR`, `MISSING`, or zero-width node, report the example parse time in the job summary, fuzz the parser when the scanner or `verify.yml` changes, run `cargo fmt`, `clippy` and `cargo test`, check the crate and npm package contents, build the crate at its declared `rust-version` (1.85) when a path it builds from changes, and build and test the Node binding on Linux, and on Windows too when the addon build or the C sources it compiles (including the regenerated `src/parser.c`) change, and on every push to `main` and every manual run. A pull request that changes only docs, `NOTICE`, `CODEOWNERS`, or the Dependabot config skips the build jobs, as does a title or body edit when the last completed run for the same head passed. A draft pull request skips them too, and the final check fails until it is marked ready. That final job rolls everything up into one `Verify` status, which accepts only the skips the `changes` job planned.

Dependabot proposes npm, Cargo and GitHub Actions updates weekly against `dev`.

`dev` is the default branch and `main` is release-only. The `Gala release` workflow ([.github/workflows/gala-release.yml](.github/workflows/gala-release.yml)) runs [gala](https://github.com/alfpricot/gala) on pushes to `main`: from the Conventional Commits since the last `v*` tag it bumps the version in `Cargo.toml`, `package.json`, and `tree-sitter.json`, refreshes `package-lock.json`, regenerates the parser (whose metadata embeds the `tree-sitter.json` version), writes `CHANGELOG.md`, commits, tags, pushes, and fast-forwards `dev` to the release commit (see [.gala.toml](.gala.toml)). It runs in the `release` environment; checkout keeps no credential, and only the step that runs gala receives the `RELEASE_DEPLOY_KEY` deploy key, which it uses for the pushes. It then dispatches the `Release` workflow ([.github/workflows/release.yml](.github/workflows/release.yml)) for the new tag, which re-verifies the tagged commit, builds Node prebuilds for Linux and Windows with the locked `prebuildify` and the WASM grammar, publishes the crate to crates.io and the npm package to npm and GitHub Packages, and creates the GitHub Release with the WASM build and the node-kind snapshot attached. No registry publish runs unless both prebuilds succeeded, so a prebuild failure never leaves a version on crates.io alone, and the shared `prebuild-check` action fails the job if the tarball lacks either one, because a published version cannot be replaced. The release checks (tag resolution, package contents, npm versions, prebuilds) also come from tree-sitter-tools.

crates.io and npm are published through trusted publishing (OIDC) from jobs in the `publish` environment, so the repository stores no registry token; each registry names `release.yml` and the `publish` environment as the package's trusted publisher, so renaming either means updating both registries. GitHub Packages uses the job's `GITHUB_TOKEN`.

The `Cleanup stale caches` workflow ([.github/workflows/cache-cleanup.yml](.github/workflows/cache-cleanup.yml)) runs daily and deletes Actions caches belonging to closed pull requests and deleted branches.

There is no deployed service.

## Where things live

| Path | Holds |
| --- | --- |
| `grammar.js` | The grammar definition |
| `src/` | Generated parser files and the external scanner |
| `queries/` | Highlight queries |
| `bindings/rust/`, `bindings/node/` | The two language bindings |
| `test/` | Corpus, highlight fixtures, and the node-kind snapshot |
| `examples/` | CSS files Verify parses |
| `tools/` | `package-check.mjs` and `release-policy.mjs`, kept only for release re-runs of tags cut before the move to the shared actions and for local checks |
| `.github/` | `Verify`, `Gala release`, `Release`, and cache cleanup workflows, Dependabot and code owners |
