// Gera icon.png (512x423, tamanho pedido pela Samsung) a partir de HTML.
var chromium = require('playwright').chromium;
(async function () {
  var b = await chromium.launch();
  var p = await b.newPage({ viewport: { width: 512, height: 423 } });
  await p.setContent('<body style="margin:0;width:512px;height:423px;display:flex;align-items:center;justify-content:center;' +
    'background:linear-gradient(135deg,#1b3d78,#0d1420);font-family:Arial,sans-serif">' +
    '<div style="text-align:center;color:#fff"><svg width="170" height="170" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2" fill="none" stroke="#fff" stroke-width="1.6"/>' +
    '<path d="M10 8.2v5.6l4.8-2.8z" fill="#3d8bff"/><path d="M8 20h8" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>' +
    '<div style="font-size:64px;font-weight:bold;letter-spacing:2px">IPTV</div></div></body>');
  await p.screenshot({ path: process.argv[2] || 'icon.png' });
  await b.close();
}());
