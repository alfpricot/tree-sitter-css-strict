# Security policy

## Reporting a vulnerability

Do not open a public issue. Report it privately through [GitHub's private vulnerability reporting](https://github.com/alfpricot/tree-sitter-css-strict/security/advisories/new), and include what you found, how to reproduce it, and the impact you expect.

## Scope

This policy covers the grammar, the generated parser, and every package built from this repository: the Rust crate, the npm package and its GitHub Packages copy, the Python package, the Go module, and the WASM build attached to each release. Memory-safety bugs, hangs, or runaway memory use on untrusted input are in scope. Vulnerabilities in the `tree-sitter` runtime or CLI belong to the [tree-sitter project](https://github.com/tree-sitter/tree-sitter).

## Supported versions

Only the latest release receives fixes. A fix ships as a new release cut from `main`.

## Practices

- No credentials in the repository; the Verify workflow scans the working tree and history for secrets.
- npm dependencies are pinned in `package.json` and `package-lock.json`, and Dependabot proposes npm, Cargo, Go module, pip, and GitHub Actions updates every week.
- Releases publish through trusted publishing, so the repository stores no registry token.
- The generated parser is committed and checked in CI against `tree-sitter generate`, so a reviewed grammar change is the only way parser code changes.
