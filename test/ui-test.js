// Teste da interface no Chromium simulando o controle remoto pelo teclado.
// Uso: python3 -m http.server 8765 (na raiz) e depois node test/ui-test.js [pasta-screenshots]
var chromium = require('playwright').chromium;
var out = process.argv[2] || '.';
(async function () {
  var browser = await chromium.launch();
  var page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  var errors = [];
  page.on('pageerror', function (e) { errors.push(e.message); });
  await page.goto('http://127.0.0.1:8765/index.html');
  // Sem URL salva: abre configurações
  await page.waitForSelector('#settings:not(.hidden)');
  await page.screenshot({ path: out + '/1-config.png' });
  await page.click('#in-playlist');
  await page.keyboard.type('http://127.0.0.1:8765/test/fixtures/lista.m3u');
  await page.keyboard.press('Enter');          // "Concluído" -> próximo campo
  await page.click('#btn-save');
  await page.waitForFunction(function () { return IPTVApp.state.channels.length === 30; });
  await page.waitForFunction(function () { return Object.keys(IPTVApp.state.epg).length >= 3; });
  await page.keyboard.press('ArrowDown');      // Favoritos -> Todos
  await page.keyboard.press('ArrowRight');     // coluna de canais
  await page.keyboard.press('ArrowDown');      // canal 2
  await page.keyboard.press('y');              // amarelo = favorito
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/2-lista.png' });
  var s = await page.evaluate(function () { return { col: IPTVApp.state.column, idx: IPTVApp.state.chanIdx, fav: JSON.parse(localStorage.getItem('iptv.favorites')) }; });
  if (s.col !== 'channels' || s.idx !== 1 || s.fav.length !== 1) { throw new Error('navegação: ' + JSON.stringify(s)); }
  var det = await page.textContent('#details');
  if (det.indexOf('Futebol Ao Vivo') === -1) { throw new Error('EPG não apareceu: ' + det); }
  await page.keyboard.press('Enter');          // tela cheia
  await page.waitForTimeout(300);
  if (await page.evaluate(function () { return IPTVApp.state.mode; }) !== 'fullscreen') { throw new Error('não entrou em tela cheia'); }
  await page.keyboard.press('ArrowUp');        // zap
  var cur = await page.textContent('#osd-name');
  if (cur.indexOf('Filmes') === -1) { throw new Error('zap falhou: ' + cur); }
  await page.screenshot({ path: out + '/3-osd.png' });
  await page.keyboard.press('Escape');         // voltar
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  var g = await page.evaluate(function () { return IPTVApp.state.groups[IPTVApp.state.groupIdx]; });
  if (g.indexOf('Favoritos') === -1) { throw new Error('grupo: ' + g); }
  await page.keyboard.press('g');              // busca
  await page.keyboard.type('classic');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  var r = await page.evaluate(function () { return IPTVApp.state.list.map(function (c) { return c.name; }); });
  if (r.length !== 1 || r[0] !== 'Filmes Clássicos') { throw new Error('busca: ' + r); }
  await page.screenshot({ path: out + '/4-busca.png' });
  if (errors.length) { throw new Error('erros JS: ' + errors.join('; ')); }
  await browser.close();
  console.log('OK: interface passou');
}()).catch(function (e) { console.error(e); process.exit(1); });
