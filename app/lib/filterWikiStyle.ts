// wiki に書いた HTML の style から、文字の見た目を変える指定だけを残す。
// position・inset・z-index などを残すと、wiki の枠を抜けて画面全体を覆う偽の画面を作れる。
// url() も落とすが、これは念のための備え。外の画像は <img> でも読ませられるので、
// 開いた人の IP と閲覧した時刻が外へ漏れる件は、これでは防げない（docs/known-issues.md）
const ALLOWED_PROPERTIES = new Set([
  "color",
  "background-color",
  "font-weight",
  "font-style",
  "text-decoration",
  "text-align",
]);
const FORBIDDEN_VALUE = /url\(|expression|\\|\/\*/i;
// text-decoration は一括の指定で、線の太さ（5000px など）も書ける。下線などのキーワードだけを許す
const KEYWORDS_ONLY = /^[a-z\s-]+$/i;
const KEYWORDS_ONLY_PROPERTIES = new Set(["text-decoration"]);

export function filterWikiStyle(style: string): string {
  return style
    .split(";")
    .flatMap((declaration) => {
      const colon = declaration.indexOf(":");
      if (colon <= 0) return [];
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const value = declaration.slice(colon + 1).trim();
      if (!ALLOWED_PROPERTIES.has(property) || !value || FORBIDDEN_VALUE.test(value)) return [];
      if (KEYWORDS_ONLY_PROPERTIES.has(property) && !KEYWORDS_ONLY.test(value)) return [];
      return [`${property}: ${value}`];
    })
    .join("; ");
}

// rehype（Markdown を変換した木）で使う形。hast の型は依存に入っていないので、使う分だけを書く
type WikiNode = { type: string; properties?: Record<string, unknown>; children?: WikiNode[] };

const filterNode = (node: WikiNode) => {
  if (node.type === "element" && node.properties && typeof node.properties.style === "string") {
    const filtered = filterWikiStyle(node.properties.style);
    if (filtered) {
      node.properties.style = filtered;
    } else {
      delete node.properties.style;
    }
  }
  node.children?.forEach(filterNode);
};

// rehypeSanitize のあとに置く。sanitize は style の値を絞らない
export function rehypeFilterWikiStyle() {
  return (tree: WikiNode) => {
    filterNode(tree);
  };
}
