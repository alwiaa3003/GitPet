// Tiny, dependency-free syntax highlighter for GraphQL and JSON. It only
// produces token objects; components decide how to render them (React
// escapes text, so no HTML is ever built from strings here).

const GRAPHQL_RULES = [
  ["comment", /^#[^\n]*/],
  ["string", /^"(?:[^"\\]|\\.)*"/],
  ["keyword", /^(?:query|mutation|subscription|fragment|on)\b/],
  ["variable", /^\$[A-Za-z_]\w*/],
  ["type", /^[A-Z]\w*!?/],
  ["number", /^-?\d+(?:\.\d+)?/],
  ["field", /^[a-z_]\w*/],
  ["punctuation", /^[{}()[\]:!,=@]/],
  ["space", /^\s+/],
];

const JSON_RULES = [
  ["key", /^"(?:[^"\\]|\\.)*"(?=\s*:)/],
  ["string", /^"(?:[^"\\]|\\.)*"/],
  ["number", /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/],
  ["keyword", /^(?:true|false|null)\b/],
  ["punctuation", /^[{}[\]:,]/],
  ["space", /^\s+/],
];

export function tokenize(code, language) {
  const rules = language === "graphql" ? GRAPHQL_RULES : language === "json" ? JSON_RULES : null;
  if (!rules) return [{ type: "plain", value: code }];
  const tokens = [];
  let rest = code;
  while (rest.length > 0) {
    let matched = false;
    for (const [type, re] of rules) {
      const m = re.exec(rest);
      if (m) {
        tokens.push({ type, value: m[0] });
        rest = rest.slice(m[0].length);
        matched = true;
        break;
      }
    }
    if (!matched) {
      tokens.push({ type: "plain", value: rest[0] });
      rest = rest.slice(1);
    }
  }
  return tokens;
}
