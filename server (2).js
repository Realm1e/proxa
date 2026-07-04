// シンプルなWebプロキシ
// 使い方: トップページのフォームにURLを入れると、そのサイトを中継して表示します。
// 注意: このサーバーは「フィルタがかかっていない場所」(VPSや無料ホスティング)で動かしてください。
//       家のPCで動かしても、家の回線自体がブロックされていれば意味がありません。

const express = require('express');
const fetch = require('node-fetch');
const app = express();

const PORT = process.env.PORT || 3000;

// トップページ(URL入力フォーム)
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="ja">
    <head><meta charset="UTF-8"><title>Simple Proxy</title></head>
    <body style="font-family: sans-serif; max-width: 600px; margin: 60px auto;">
      <h2>Simple Web Proxy</h2>
      <form action="/proxy" method="get">
        <input name="url" type="text" placeholder="https://example.com" style="width: 400px; padding: 8px;">
        <button type="submit" style="padding: 8px 16px;">開く</button>
      </form>
    </body>
    </html>
  `);
});

// プロキシ本体
app.get('/proxy', async (req, res) => {
  const target = req.query.url;
  if (!target) return res.status(400).send('url パラメータが必要です');

  let targetUrl;
  try {
    targetUrl = new URL(target);
  } catch {
    return res.status(400).send('URLの形式が正しくありません(https://から入力してください)');
  }

  try {
    const response = await fetch(targetUrl.href, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('text/html')) {
      let body = await response.text();

      // ページ内のリンク・画像・スクリプトのURLを、すべて /proxy?url=... 経由に書き換える
      body = body.replace(/(href|src|action)=["']([^"']*)["']/g, (match, attr, link) => {
        if (link.startsWith('data:') || link.startsWith('javascript:') || link.startsWith('#')) {
          return match;
        }
        try {
          const absolute = new URL(link, targetUrl).href;
          return `${attr}="/proxy?url=${encodeURIComponent(absolute)}"`;
        } catch {
          return match;
        }
      });

      res.set('content-type', 'text/html; charset=utf-8');
      res.send(body);
    } else {
      // 画像・CSS・JSなどはそのまま中継
      const buffer = await response.buffer();
      res.set('content-type', contentType);
      res.send(buffer);
    }
  } catch (err) {
    res.status(500).send('取得エラー: ' + err.message);
  }
});

app.listen(PORT, () => console.log(`Proxy running on port ${PORT}`));
