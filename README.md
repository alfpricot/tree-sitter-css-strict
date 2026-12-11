# tree-sitter-css-strict

[![Verify](https://github.com/alfpricot/tree-sitter-css-strict/actions/workflows/verify.yml/badge.svg?branch=dev)](https://github.com/alfpricot/tree-sitter-css-strict/actions/workflows/verify.yml)
[![crates.io](https://img.shields.io/crates/v/tree-sitter-css-strict)](https://crates.io/crates/tree-sitter-css-strict)
[![npm](https://img.shields.io/npm/v/tree-sitter-css-strict)](https://www.npmjs.com/package/tree-sitter-css-strict)
[![PyPI](https://img.shields.io/pypi/v/tree-sitter-css-strict)](https://pypi.org/project/tree-sitter-css-strict/)

A [tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for strict CSS, for standalone stylesheets. It is a maintained fork of [`tree-sitter/tree-sitter-css`](https://github.com/tree-sitter/tree-sitter-css) that tracks upstream CSS syntax but treats `//` as invalid outside strings and URLs, as browsers do. The upstream grammar accepts JavaScript-style line comments for injected CSS, which can hide broken stylesheets in a standalone file. This grammar also accepts valid unquoted relative URLs such as `url(../fonts/a.eot)`. Protocol-relative URLs such as `url(//cdn.example.com/a.png)`, double slashes in strings, and `/* block comments */` remain valid.

## Installation

Rust:

```sh
cargo add tree-sitter tree-sitter-css-strict
```

Node:

```sh
npm install tree-sitter-css-strict
```

A GitHub Packages copy is also published as `@alfpricot/tree-sitter-css-strict`.

Python:

```sh
pip install tree-sitter-css-strict
```

The Python package reaches PyPI with the first release that includes it; until then, install from a checkout with `pip install .`. The optional extra `core` (`pip install "tree-sitter-css-strict[core]"`) also installs `tree-sitter~=0.25`.

Go:

```sh
go get github.com/alfpricot/tree-sitter-css-strict@latest
```

This works from the first release tag that contains `go.mod`, since Go reads modules straight from the repository tags.

### Requirements

- Rust 1.85 or later (`rust-version` in `Cargo.toml`) for the crate.
- Node 24 or later for the npm package. It ships prebuilt addons for 64-bit Linux and Windows, and its `tree-sitter` peer dependency (`^0.25.0`) is optional.
- Python 3.11 or later for the Python package, which has abi3 wheels for 64-bit Linux and Windows.
- Go 1.26 or later, with cgo, for the Go module.
- A C compiler for any build from source. The crate and the Go module always compile the generated parser (`src/parser.c`) and `src/scanner.c`; the npm and Python packages do only on a platform with no prebuilt addon or wheel.

## Usage

Rust:

```rust
let mut parser = tree_sitter::Parser::new();
let language = tree_sitter_css_strict::LANGUAGE;
parser
    .set_language(&language.into())
    .expect("Error loading strict CSS parser");
let tree = parser.parse("a { color: red; }", None).unwrap();
assert!(!tree.root_node().has_error());
```

Node:

```js
import Parser from 'tree-sitter';
import CSS from 'tree-sitter-css-strict';

const parser = new Parser();
parser.setLanguage(CSS);
```

Python:

```python
import tree_sitter_css_strict as grammar
from tree_sitter import Language, Parser

parser = Parser(Language(grammar.language()))
tree = parser.parse(b"a { color: red; }")
```

Go:

```go
import (
	tree_sitter "github.com/tree-sitter/go-tree-sitter"
	tree_sitter_css_strict "github.com/alfpricot/tree-sitter-css-strict/bindings/go"
)

parser := tree_sitter.NewParser()
defer parser.Close()
parser.SetLanguage(tree_sitter.NewLanguage(tree_sitter_css_strict.Language()))
```

The Rust crate exports `HIGHLIGHTS_QUERY`; the Node binding exposes it as `CSS.HIGHLIGHTS_QUERY`, and the Python module has a `HIGHLIGHTS_QUERY` attribute. The Go package exposes only `Language()`. See [ARCHITECTURE.md](ARCHITECTURE.md) for how the grammar, bindings, and queries fit together.

## How to contribute

Branch from `dev`, run `tree-sitter generate` after every `grammar.js` change, and commit the regenerated parser files with it. Run `tree-sitter test`, `cargo test`, `npm run lint`, and `npm run format:check` before opening a pull request. [CONTRIBUTING.md](CONTRIBUTING.md) has the exact commands.

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
