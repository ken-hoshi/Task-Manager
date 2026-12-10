// すべてのページに付けるセキュリティのヘッダー
// - frame-ancestors / X-Frame-Options: ほかのサイトの枠（iframe）に入れさせない（重ねて押させる攻撃を防ぐ）。
//   CSP は frame-ancestors だけにしているので、スクリプトや画像の読み込みは絞らない
// - Referrer-Policy: wiki の外の画像やリンクへ、アプリのドメインも送らない（ブラウザの既定でもパスまでは送らない）
// - X-Content-Type-Options: ブラウザに中身から種類を推測させない
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

module.exports = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
