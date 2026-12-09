/**
 * @file CSS grammar for tree-sitter
 * @author Max Brunsfeld <maxbrunsfeld@gmail.com>
 * @author Amaan Qureshi <contact@amaanq.com>
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

export default grammar({
  name: 'css_strict',

  extras: ($) => [/\s/, $.comment],

  externals: ($) => [$._descendant_operator, $._pseudo_class_selector_colon, $.__error_recovery],

  // `_value` is inlined so the hidden wrapper node that every property value passes
  // through disappears from the parse table. Hidden rules never appear in the output
  // tree, so the reduce action that builds one is pure overhead: `_value` alone accounts
  // for ~1,200 of the ~30,000 reduce actions a 150 KB stylesheet needs, and dropping
  // them made parsing the stylesheets in examples/ about 2% faster. `_selector` and
  // `_query` were tried and left out — `_selector` grew the table from 450 to 629
  // states for no measurable gain, and inlining `_query` alongside `_value` makes
  // `parenthesized_query` conflict with `parenthesized_value`.
  inline: ($) => [$._top_level_item, $._block_item, $._value],

  rules: {
    stylesheet: ($) => repeat($._top_level_item),

    _top_level_item: ($) =>
      choice(
        $.declaration,
        $.rule_set,
        $.import_statement,
        $.media_statement,
        $.charset_statement,
        $.namespace_statement,
        $.keyframes_statement,
        $.supports_statement,
        $.scope_statement,
        alias($._container_statement, $.at_rule),
        $.at_rule,
        alias($._top_level_postcss_statement, $.postcss_statement),
      ),

    // Statements

    // `layer(name)` and `supports(...)` may follow the imported URL before the media queries.
    import_statement: ($) =>
      seq('@import', $._value, repeat($.call_expression), sep(',', $._query), ';'),

    media_statement: ($) => seq('@media', sep1(',', $._query), $.block),

    // `@container` shares the generic at-rule shape and adds an optional container name.
    _container_statement: ($) =>
      seq(
        alias('@container', $.at_keyword),
        choice(seq(alias($.identifier, $.container_name), sep1(',', $._query)), sep(',', $._query)),
        choice(';', $.block),
      ),

    charset_statement: ($) => seq('@charset', $._value, ';'),

    namespace_statement: ($) =>
      seq(
        '@namespace',
        optional(alias($.identifier, $.namespace_name)),
        choice($.string_value, $.call_expression),
        ';',
      ),

    keyframes_statement: ($) =>
      seq(
        choice('@keyframes', alias(/@[-a-z]+keyframes/, $.at_keyword)),
        alias($.identifier, $.keyframes_name),
        $.keyframe_block_list,
      ),

    keyframe_block_list: ($) => seq('{', repeat($.keyframe_block), '}'),

    // A keyframe percentage may be fractional (`12.5%`), so it can be a float as well as an
    // integer. As with integers, the unit is not checked.
    keyframe_block: ($) =>
      seq(sep1(',', choice($.from, $.to, $.integer_value, $.float_value)), $.block),

    from: (_) => 'from',
    to: (_) => 'to',

    supports_statement: ($) => seq('@supports', $._query, $.block),

    scope_statement: ($) =>
      seq(
        '@scope',
        optional(seq('(', $._selector, ')', optional(seq('to', '(', $._selector, ')')))),
        $.block,
      ),

    postcss_statement: ($) =>
      prec(-1, seq($.at_keyword, repeat(choice($._value, $.important_value)), ';')),

    // An unknown at-rule whose first value is a string or a function call, such as a
    // `@CHARSET "UTF-8";` that does not match the lowercase `@charset` keyword. Inside a block
    // `postcss_statement` takes any values; here the first value must be one no query starts
    // with, so an at-rule followed by a query, such as `@Supports (display: grid) {}`, keeps
    // its `at_rule` tree.
    _top_level_postcss_statement: ($) =>
      seq(
        $.at_keyword,
        choice($.string_value, $.call_expression),
        repeat(choice($._value, $.important_value)),
        ';',
      ),

    at_rule: ($) => seq($.at_keyword, sep(',', $._query), choice(';', $.block)),

    // Rule sets

    rule_set: ($) => seq($.selectors, $.block),

    selectors: ($) => sep1(',', $._selector),

    block: ($) =>
      seq('{', repeat($._block_item), optional(alias($.last_declaration, $.declaration)), '}'),

    _block_item: ($) =>
      choice(
        $.declaration,
        $.rule_set,
        $.import_statement,
        $.media_statement,
        $.charset_statement,
        $.namespace_statement,
        $.keyframes_statement,
        $.supports_statement,
        $.scope_statement,
        $.postcss_statement,
        alias($._container_statement, $.at_rule),
        $.at_rule,
      ),

    // Selectors

    _selector: ($) =>
      choice(
        $.universal_selector,
        alias($.identifier, $.tag_name),
        $.class_selector,
        $.nesting_selector,
        $.pseudo_class_selector,
        $.pseudo_element_selector,
        $.id_selector,
        $.attribute_selector,
        $.string_value,
        $.child_selector,
        $.descendant_selector,
        $.sibling_selector,
        $.adjacent_sibling_selector,
        $.namespace_selector,
      ),

    nesting_selector: (_) => '&',

    universal_selector: (_) => '*',

    class_selector: ($) => prec(1, seq(optional($._selector), '.', $.class_name)),

    pseudo_class_selector: ($) =>
      seq(
        optional($._selector),
        alias($._pseudo_class_selector_colon, ':'),
        choice(
          // Either a specific pseudo-class that can only accept a selector…
          seq(
            alias(choice('has', 'not', 'is', 'where', 'host', 'host-context'), $.class_name),
            alias($.pseudo_class_with_selector_arguments, $.arguments),
          ),

          // …or an `nth-child` or `nth-last-child` selector (which can
          // optionally accept a selector)…
          $._nth_child_pseudo_class_selector,

          // …or any other pseudo-class (for which we'll allow a more diverse set
          // of arguments).
          seq($.class_name, optional(alias($.pseudo_class_arguments, $.arguments))),

          // …or a standalone `host` pseudo-class (as `:host` doesn't require arguments).
          alias('host', $.class_name),
        ),
      ),

    // Only `nth-child`/`nth-last-child`, not `nth-of-type`/`nth-last-of-type`,
    // allows an optional filtering selector as a parameter.
    _nth_child_pseudo_class_selector: ($) =>
      seq(
        alias(choice('nth-child', 'nth-last-child'), $.class_name),
        alias($.pseudo_class_nth_child_arguments, $.arguments),
      ),

    pseudo_element_selector: ($) =>
      seq(
        optional($._selector),
        '::',
        alias($.identifier, $.tag_name),
        optional(alias($.pseudo_element_arguments, $.arguments)),
      ),

    id_selector: ($) => seq(optional($._selector), '#', alias($.identifier, $.id_name)),

    attribute_selector: ($) =>
      seq(
        optional($._selector),
        token(prec(1, '[')),
        alias(choice($.identifier, $.namespace_selector), $.attribute_name),
        optional(
          seq(choice('=', '~=', '^=', '|=', '*=', '$='), $._value, optional($.attribute_flag)),
        ),
        ']',
      ),

    attribute_flag: (_) => /[iIsS]/,

    child_selector: ($) => prec.left(seq(optional($._selector), '>', $._selector)),

    descendant_selector: ($) => prec.left(seq($._selector, $._descendant_operator, $._selector)),

    sibling_selector: ($) => prec.left(seq(optional($._selector), '~', $._selector)),

    adjacent_sibling_selector: ($) => prec.left(seq(optional($._selector), '+', $._selector)),

    namespace_selector: ($) => prec.left(seq(optional($._selector), '|', $._selector)),

    pseudo_class_arguments: ($) =>
      seq(token.immediate('('), sep(',', choice($._selector, repeat1($._value))), ')'),

    pseudo_class_with_selector_arguments: ($) =>
      seq(token.immediate('('), sep(',', $._selector), ')'),

    pseudo_class_nth_child_arguments: ($) =>
      prec(
        -1,
        seq(
          token.immediate('('),
          choice(
            alias('even', $.plain_value),
            alias('odd', $.plain_value),
            $.integer_value,
            alias($._nth_functional_notation, $.plain_value),
          ),
          optional(seq('of', $._selector)),
          ')',
        ),
      ),

    // An+B notation for `nth-child`/`nth-last-child`: an optional sign on A, and a signed B.
    _nth_functional_notation: (_) => /[-+]?\d*n\s*([-+]\s*\d+)?/,

    pseudo_element_arguments: ($) =>
      seq(token.immediate('('), sep(',', choice($._selector, repeat1($._value))), ')'),

    // Declarations

    declaration: ($) =>
      choice(
        seq(alias($.identifier, $.property_name), ':', $._declaration_values, ';'),
        // A custom property may hold an empty value (`--x: ;`).
        seq($._custom_property_name, ':', optional($._declaration_values), ';'),
      ),

    last_declaration: ($) =>
      prec(
        1,
        choice(
          seq(alias($.identifier, $.property_name), ':', $._declaration_values),
          seq($._custom_property_name, ':', optional($._declaration_values)),
        ),
      ),

    _declaration_values: ($) =>
      seq($._value, repeat(seq(optional(','), $._value)), optional($.important)),

    _custom_property_name: ($) =>
      alias(token(prec(1, /--[a-zA-Z0-9-_\xA0-\xFF]*/)), $.property_name),

    // Case-insensitive, and the bang may be followed by whitespace (`! important`).
    important: (_) => token(prec(1, seq('!', /\s*/, /[iI][mM][pP][oO][rR][tT][aA][nN][tT]/))),

    // Media queries

    _query: ($) =>
      choice(
        alias($.identifier, $.keyword_query),
        $.feature_query,
        $.binary_query,
        $.unary_query,
        $.selector_query,
        $.range_query,
        $.parenthesized_query,
      ),

    feature_query: ($) =>
      seq('(', alias($.identifier, $.feature_name), ':', repeat1($._value), ')'),

    // Range syntax: `(width >= 600px)`, `(400px <= width < 700px)`.
    range_query: ($) =>
      seq(
        '(',
        $._range_operand,
        $._range_operator,
        $._range_operand,
        optional(seq($._range_operator, $._range_operand)),
        ')',
      ),

    _range_operand: ($) =>
      choice(
        alias($.identifier, $.feature_name),
        $.integer_value,
        $.float_value,
        $.call_expression,
        seq($.integer_value, '/', $.integer_value), // A ratio such as `16/9`
      ),

    _range_operator: (_) => choice('<', '<=', '>', '>=', '='),

    parenthesized_query: ($) => seq('(', $._query, ')'),

    binary_query: ($) => prec.left(seq($._query, choice('and', 'or'), $._query)),

    unary_query: ($) => prec(1, seq(choice('not', 'only'), $._query)),

    selector_query: ($) => seq('selector', '(', $._selector, ')'),

    // Property Values

    _value: ($) =>
      prec(
        -1,
        choice(
          alias($.identifier, $.plain_value),
          $.plain_value,
          $.color_value,
          $.integer_value,
          $.float_value,
          $.string_value,
          $.grid_value,
          $.binary_expression,
          $.parenthesized_value,
          $.call_expression,
          $.important,
        ),
      ),

    parenthesized_value: ($) => seq('(', $._value, ')'),

    color_value: (_) => seq('#', token.immediate(/[0-9a-fA-F]{3,8}/)),

    string_value: ($) =>
      choice(
        seq("'", repeat(choice(alias(/[^\\'\n]+/, $.string_content), $.escape_sequence)), "'"),
        seq('"', repeat(choice(alias(/[^\\"\n]+/, $.string_content), $.escape_sequence)), '"'),
      ),

    escape_sequence: (_) => token(seq('\\', choice(/[0-9a-fA-F]{1,6}\s?/, /[^0-9a-fA-F\n\r]/))),

    integer_value: ($) => seq(token(seq(optional(choice('+', '-')), /\d+/)), optional($.unit)),

    float_value: ($) =>
      seq(
        token(
          seq(
            optional(choice('+', '-')),
            /\d*/,
            choice(
              seq('.', /\d+/),
              seq(/[eE]/, optional('-'), /\d+/),
              seq('.', /\d+/, /[eE]/, optional('-'), /\d+/),
            ),
          ),
        ),
        optional($.unit),
      ),

    unit: (_) => token.immediate(/[a-zA-Z%]+/),

    grid_value: ($) => seq('[', sep1(',', $._value), ']'),

    call_expression: ($) =>
      seq(alias($.identifier, $.function_name), choice($.arguments, $.url_arguments)),

    url_arguments: ($) =>
      seq(
        token.immediate('('),
        alias(choice($._unquoted_url, $._fragment_url), $.plain_value),
        ')',
      ),

    binary_expression: ($) => prec.left(seq($._value, choice('+', '-', '*', '/'), $._value)),

    arguments: ($) => seq(token.immediate('('), sep(choice(',', ';'), repeat1($._value)), ')'),

    class_name: ($) =>
      seq(
        choice($.identifier, $.escape_sequence),
        repeat(choice(alias(/[a-zA-Z0-9-_\xA0-\xFF]+/, $.identifier), $.escape_sequence)),
      ),

    identifier: (_) => /(--|-?[a-zA-Z_\xA0-\xFF])[a-zA-Z0-9-_\xA0-\xFF]*/,

    at_keyword: (_) => /@[a-zA-Z-_]+/,

    // A `.` followed by a digit starts a number (`calc(.5em + 1px)`), so the
    // dot branch reaches past the digit only when the path runs on to a `/`
    // (`url(.5x/bg.png)`); without one no alternative matches there and the
    // float is the only token left to take the position.
    _unquoted_url: (_) =>
      token(choice(/\/[^\s'\")]*/, /\.[^\s'\")0-9][^\s'\")]*/, /\.\d[^\s'\")]*\/[^\s'\")]*/)),

    // A fragment reference such as `url(#clip)`. Every call may take url arguments, so this token
    // is a candidate after the `(` of any function. It must contain a character that is not a hex
    // digit, which keeps a color opening a function (`linear-gradient(#fff, #000)`) a color.
    _fragment_url: (_) => token(/#[0-9a-fA-F]*[^0-9a-fA-F\s'\",)][^\s'\",)]*/),

    comment: (_) => token(seq('/*', /[^*]*\*+([^/*][^*]*\*+)*/, '/')),

    // A value never starts with a slash, so `//old` is rejected where strict CSS rejects line
    // comments. A slash inside a word stays allowed, which keeps unquoted URLs such as
    // `url(https://example.com/a//b.png)` and base64 data URIs whole.
    plain_value: (_) =>
      token(
        seq(
          repeat(/[-_]/),
          /[a-zA-Z]/,
          repeat(
            choice(
              /[^/\s,;!{}()\[\]]/, // Not a slash, not a delimiter character
              /\/[^\*\s,;!{}()\[\]]/, // Slash not followed by a '*' (which would be a comment)
            ),
          ),
        ),
      ),

    important_value: (_) => token(seq('!', /[a-zA-Z]/, repeat(/[a-zA-Z0-9-_]/))),
  },
});

/**
 * Creates a rule to optionally match one or more of the rules separated by `separator`
 *
 * @param {RuleOrLiteral} separator
 *
 * @param {RuleOrLiteral} rule
 *
 * @returns {ChoiceRule}
 */
function sep(separator, rule) {
  return optional(sep1(separator, rule));
}

/**
 * Creates a rule to match one or more of the rules separated by `separator`
 *
 * @param {RuleOrLiteral} separator
 *
 * @param {RuleOrLiteral} rule
 *
 * @returns {SeqRule}
 */
function sep1(separator, rule) {
  return seq(rule, repeat(seq(separator, rule)));
}
