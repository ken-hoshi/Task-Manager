import { filterWikiStyle, rehypeFilterWikiStyle } from "@/app/lib/filterWikiStyle";

describe("filterWikiStyle", () => {
  it("説明の例（赤い文字）のような、文字の見た目を変える指定は残す", () => {
    expect(filterWikiStyle("color: red;")).toBe("color: red");
    expect(filterWikiStyle("font-weight:bold; text-align: center")).toBe("font-weight: bold; text-align: center");
  });

  it("wiki の枠を抜けて画面を覆える指定（position・inset・z-index など）は落とす", () => {
    expect(
      filterWikiStyle("position:fixed;inset:0;z-index:2147483647;background:#fff;color:blue")
    ).toBe("color: blue");
  });

  it("許すプロパティでも、外の画像を読ませる url() やコメントを含む値は落とす", () => {
    expect(filterWikiStyle("background-color: url(https://x.example/a.png)")).toBe("");
    expect(filterWikiStyle("color: red /* x */")).toBe("");
    expect(filterWikiStyle("color: expression(alert(1))")).toBe("");
    // エスケープで書いた値も落とす
    expect(filterWikiStyle("color: \\72 ed")).toBe("");
  });

  it("引用符の中に ; を入れても、許していないプロパティは残らない", () => {
    expect(filterWikiStyle('color: "x;position:fixed;inset:0"')).not.toMatch(/position|inset/);
  });

  it("text-decoration は下線などのキーワードだけを許し、太さの数値を含む指定は落とす", () => {
    expect(filterWikiStyle("text-decoration: underline red")).toBe("text-decoration: underline red");
    expect(filterWikiStyle("text-decoration: underline 5000px red")).toBe("");
  });

  it("大文字のプロパティ名も同じに扱い、形の崩れた宣言は落とす", () => {
    expect(filterWikiStyle("COLOR: green; : red; position")).toBe("color: green");
  });
});

describe("rehypeFilterWikiStyle", () => {
  it("木の中の要素の style を絞り、残りが無ければ style ごと消す", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "element",
          properties: { style: "position:fixed;inset:0" },
          children: [
            { type: "element", properties: { style: "color: red; z-index: 9" }, children: [] },
            { type: "text" },
          ],
        },
      ],
    };

    rehypeFilterWikiStyle()(tree);

    const outer = tree.children[0];
    expect(outer.properties).toEqual({});
    expect(outer.children[0].properties).toEqual({ style: "color: red" });
  });
});
