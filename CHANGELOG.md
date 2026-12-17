# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.1.1 (2026-12-17)

### Bug Fixes

* **release:** hold the registry publishes when the Python build is cancelled (#58)
* **ci:** drop matrix expressions from job names (#54)

## 1.1.0 (2026-12-11)

### Features

* add Python and Go bindings (#50)

### Bug Fixes

* **release:** skip crates.io auth for a live crate, add a symlink guard (#49)

## 1.0.2 (2026-12-09)

### Bug Fixes

* **grammar:** parse nested &, uppercase charset and import, and keyframe floats (#45) (#44)

## 1.0.1 (2026-12-08)

### Bug Fixes

* **deps:** accept any cc 1.x release from 1.10 on (#42) (#41)

## 1.0.0 (2026-11-14)

### Breaking Changes

* **grammar:** accept signed An+B and fragment URLs, reject leading double slash (#32)

### Features

* **grammar:** accept range queries, container names, and more declaration forms (#33)

### Bug Fixes

* **scanner:** recognize a block comment directly after a colon (#31)

## 0.1.3 (2026-10-29)

### Bug Fixes

* **deps:** require cc ~1.10 so the crate shares a lockfile (#25)

## 0.1.2 (2026-10-29)

### Bug Fixes

* **grammar:** parse leading-decimal numbers inside function calls (#23)

### Performance

* cut parse time 2.6% and Node binding import 8% (#22)

## [Unreleased]

## [0.1.1](https://github.com/meloncholera/tree-sitter-css-strict/compare/v0.1.0...v0.1.1) - 2026-10-04

### Other

- *(deps)* update eslint and node-gyp, track lockfile ([#4](https://github.com/meloncholera/tree-sitter-css-strict/pull/4))
- align tooling with the shared grammar repository standard ([#3](https://github.com/meloncholera/tree-sitter-css-strict/pull/3))

## [0.1.0] - 2026-09-27

### Added

- Forked the upstream CSS grammar with Rust and Node bindings.
- Accepted valid unquoted relative URLs in `url()`.

### Changed

- Treat JavaScript-style `//` line comments as CSS syntax errors.
