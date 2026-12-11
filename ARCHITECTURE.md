# tree-sitter-css-strict architecture

tree-sitter-css-strict is a [tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for CSS that is strict about what counts as a comment. It is a fork of `tree-sitter/tree-sitter-css`. Upstream accepts JavaScript-style `//` line comments so injected CSS parses; this grammar rejects `//` outside strings and URLs, as browsers do, and accepts valid unquoted relative URLs.

The grammar is written once in `grammar.js`. The tree-sitter CLI generates a C parser from it, the generated files are committed, and thin bindings for Rust, Node, Python, and Go compile that parser for consumers. Everything else in the repository exists to test the grammar or to build and publish those packages.

The grammar's `name` is `css_strict`, so the C symbol is `tree_sitter_css_strict` and the WASM build is `tree-sitter-css_strict.wasm`, while the crate and npm package are `tree-sitter-css-strict`.

The grammar owns the syntax tree of a standalone stylesheet. It reports parse errors but says nothing about property names or values, so validation and linting are left to other tools. CSS written with `//` line comments, such as SCSS or CSS injected into JavaScript, belongs to a grammar that accepts them, such as upstream `tree-sitter-css`. Bindings ship for Rust, Node, Python, and Go only.

## Major components

### [grammar.js](grammar.js)

The grammar definition and the source of truth for every generated file. `tree-sitter.json` holds the grammar's metadata and enables the Rust, Node, Python, and Go bindings.

### [src/](src)

The generated parser: `parser.c`, `grammar.json`, and `node-types.json`, all committed. `scanner.c` is the hand-written external scanner. Regenerate the generated files after every `grammar.js` change.

### [queries/](queries)

`highlights.scm`, the syntax-highlighting query that every binding that exposes queries exports: the Rust crate, the Node package, and the Python module (the Go package exposes only the language).

### [bindings/rust](bindings/rust)

The `tree-sitter-css-strict` crate: `lib.rs` exposes `LANGUAGE` and `HIGHLIGHTS_QUERY`, and `build.rs` compiles `src/parser.c` and `src/scanner.c`.

### [bindings/node](bindings/node)

The `tree-sitter-css-strict` npm package: a native addon (`binding.cc`, built through `binding.gyp`) with `index.js` and `index.d.ts`. It loads a prebuilt binary when one matches the platform and compiles otherwise.

### [bindings/python](bindings/python)

The `tree-sitter-css-strict` PyPI package, built from `pyproject.toml` and `setup.py`: the module `tree_sitter_css_strict` has a C extension (`binding.c`) that exposes `language()` as a capsule for `tree_sitter.Language`, and `__init__.py` exposes each query file as a module attribute such as `HIGHLIGHTS_QUERY`. It targets Python 3.11 or later with abi3 wheels, ships type stubs (`__init__.pyi`, `py.typed`), and has tests in `bindings/python/tests/`. The optional extra `core` pulls in `tree-sitter~=0.25`.

### [bindings/go](bindings/go)

The Go module `github.com/alfpricot/tree-sitter-css-strict` (`go.mod` at the repository root), package `bindings/go`: a cgo wrapper that includes `src/parser.c` and `src/scanner.c` and exposes `Language() unsafe.Pointer` for `tree_sitter.NewLanguage` from `github.com/tree-sitter/go-tree-sitter`. It needs Go 1.26 or later and a C compiler. Go reads the module straight from the repository tags, so it has no registry publish step.

### [test/](test)

`corpus/` holds the tree assertions that `tree-sitter test` runs, `highlight/` holds highlighting fixtures, and `node-kinds.txt` is a snapshot of node kinds that `generate-node-kinds.mjs` regenerates.

### [examples/](examples)

Real-world CSS files that Verify parses, failing on any `ERROR`, `MISSING`, or zero-width node.

### [tools/](tools)

`package-check.mjs` and `release-policy.mjs`, with the latter's tests. CI no longer calls the scripts, though Verify still runs `release-policy.test.mjs`: Verify and Release call the same checks through the shared composite actions in [alfpricot/tree-sitter-tools](https://github.com/alfpricot/tree-sitter-tools). They stay only because a release re-run of a tag cut before that move (v1.0.2 and earlier) runs the tag's own `release.yml`, which reads them from `main`. Delete them once no such tag can need a re-run.

## External systems and data flow

There are no runtime services. Consumers load the language object into the `tree-sitter` runtime (the `tree-sitter` crate, npm package, or Python package, or the `go-tree-sitter` module) and parse text with it. At build time the tree-sitter CLI turns `grammar.js` into `src/`. Releases publish to crates.io, npm, and GitHub Packages (the latter as `@alfpricot/tree-sitter-css-strict`), publish to PyPI while PyPI publishing is enabled, and attach a WASM build to the GitHub Release.

## Build, test, release, and deploy

The `Verify` workflow ([.github/workflows/verify.yml](.github/workflows/verify.yml)) runs on pull requests, pushes to `dev` and `main`, and manual dispatch. Its first job, `changes`, runs every time, docs-only pull requests included. It scans the working tree and Git history for secrets with Gitleaks (with `--redact`, so a finding never prints the secret into the log), lints the workflow files with actionlint, checks every YAML file parses, runs the `tools/` script tests, and checks that every version manifest that exists (`Cargo.toml`, `package.json`, `tree-sitter.json`, and `pyproject.toml`) carries one version. Then it decides which build jobs the change needs. On a pull request, a `pr-title` job also checks the title is a Conventional Commit. The version check, the job plan, the package-contents check, and the final roll-up come from the shared composite actions in [alfpricot/tree-sitter-tools](https://github.com/alfpricot/tree-sitter-tools), called at its moving `v1` tag.

The build jobs:

- Regenerate the parser and fail on drift in the generated files or the node-kind snapshot.
- Compile the scanner with warnings as errors.
- Lint, type-check, and format-check the JavaScript.
- Run the corpus and highlight tests.
- Parse every file in `examples/`, fail on any `ERROR`, `MISSING`, or zero-width node, and report the parse time in the job summary.
- Fuzz the parser when `src/scanner.c` or `verify.yml` changes.
- Run `cargo fmt`, `clippy`, and `cargo test`, and run `go test ./bindings/go` on the Go release `go.mod` declares.
- Check the crate and npm package contents.
- Build the crate at its declared `rust-version` (1.85) when a path it builds from changes.
- Build and test the Node binding on Linux, and on Windows too when the addon build or the C sources it compiles (including the regenerated `src/parser.c`) change, on every push to `main`, and on every manual run.

A `python-binding` job builds the sdist, installs it with `tree-sitter~=0.25` and pytest, and runs `pytest bindings/python/tests` on Python 3.15, plus 3.11 when the wheel job is not running. On a pull request it runs when a path the Python package builds from changes: `bindings/python/`, `pyproject.toml`, `setup.py`, `src/`, `queries/`, `verify.yml`, or the fixture listed in `tree-sitter-tools.json`. A `python-wheels` job builds and tests the abi3 wheels with cibuildwheel on 64-bit Linux and Windows. It runs when `pyproject.toml`, `setup.py`, a C file under `bindings/python/`, `verify.yml`, or `release.yml` changes, and on every pull request into `main`.

A pull request that changes only docs, `NOTICE`, `CODEOWNERS`, or the Dependabot config skips the build jobs, as does a title or body edit when the last completed run for the same head passed. A draft pull request skips them too, and the final check fails until it is marked ready. That final job rolls everything up, including both Python jobs, into one `Verify` status, which accepts only the skips the `changes` job planned.

Dependabot proposes npm, Cargo, Go module, pip, and GitHub Actions updates weekly against `dev`. The pip entry ignores `tree-sitter`, whose floor is raised by hand.

`dev` is the default branch and `main` is release-only. The `Gala release` workflow ([.github/workflows/gala-release.yml](.github/workflows/gala-release.yml)) runs [gala](https://github.com/alfpricot/gala) on pushes to `main`. From the Conventional Commits since the last `v*` tag, gala bumps the version in `Cargo.toml`, `package.json`, `tree-sitter.json`, and `pyproject.toml`, refreshes `package-lock.json`, and regenerates the parser, whose metadata embeds the `tree-sitter.json` version. It then writes `CHANGELOG.md`, commits, tags, pushes, and fast-forwards `dev` to the release commit (see [.gala.toml](.gala.toml)). Its `[[goModule]]` entry makes gala refuse a major-version release unless the module path in `go.mod` has the matching `/v<major>` suffix.

The job runs in the `release` environment. Checkout keeps no credential, and only the step that runs gala receives the `RELEASE_DEPLOY_KEY` deploy key, which it uses for the pushes.

Gala release then dispatches the `Release` workflow ([.github/workflows/release.yml](.github/workflows/release.yml)) for the new tag, which:

- Re-verifies the tagged commit.
- Builds the Node prebuilds for Linux and Windows with the locked `prebuildify`, and builds the WASM grammar.
- Builds the Python wheels (64-bit Linux and Windows, abi3 for CPython 3.11 and later) and an sdist in a `python-dist` job.
- Publishes the crate to crates.io and the npm package to npm and GitHub Packages.
- Creates the GitHub Release with the WASM build and the node-kind snapshot attached.

A published version cannot be replaced, so no registry publish runs unless both prebuilds succeeded and, while PyPI publishing is enabled, the Python build succeeded too. A build failure therefore never leaves a version on one registry alone. The shared `prebuild-check` action also fails a publish job when the tarball lacks either prebuild. The release checks (tag resolution, package contents, npm versions, prebuilds) come from tree-sitter-tools as well.

crates.io and npm are published through trusted publishing (OIDC) from jobs in the `publish` environment, so the repository stores no registry token. PyPI uses the same mechanism through a `publish-pypi` job (environment `publish`, `skip-existing`), but that job runs only when the repository variable `PUBLISH_PYPI` is `true`; until then the release still builds the wheels and sdist and publishes nothing to PyPI. The GitHub Release does not wait for PyPI. Each registry names `release.yml` and the `publish` environment as the package's trusted publisher, so renaming either means updating every registry. GitHub Packages uses the job's `GITHUB_TOKEN`.

The `Cleanup stale caches` workflow ([.github/workflows/cache-cleanup.yml](.github/workflows/cache-cleanup.yml)) runs daily and deletes Actions caches belonging to closed pull requests and deleted branches.

There is no deployed service.

## Where things live

| Path | Holds |
| --- | --- |
| `grammar.js` | The grammar definition |
| `src/` | Generated parser files and the external scanner |
| `queries/` | Highlight queries |
| `bindings/rust/`, `bindings/node/`, `bindings/python/`, `bindings/go/` | The language bindings |
| `pyproject.toml`, `setup.py` | Python package metadata and build |
| `go.mod`, `go.sum` | The Go module |
| `tree-sitter-tools.json` | `pythonPaths`: the fixture file the Python job also watches |
| `test/` | Corpus, highlight fixtures, and the node-kind snapshot |
| `examples/` | CSS files Verify parses |
| `tools/` | `package-check.mjs` and `release-policy.mjs`, kept only for release re-runs of tags cut before the move to the shared actions |
| `.github/` | `Verify`, `Gala release`, `Release`, and cache cleanup workflows, Dependabot and code owners |
