// Testes dos parsers: node test/unit.test.js
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var M3U = require('../js/m3u.js');
var EPG = require('../js/epg.js');
var makeEpg = require('./make-epg.js');

var text = fs.readFileSync(path.join(__dirname, 'fixtures/lista.m3u'), 'utf8');
var pl = M3U.parse(text);
assert.strictEqual(pl.epgUrl, 'http://127.0.0.1:8765/test/fixtures/guia.xml');
assert.strictEqual(pl.channels.length, 30);
assert.strictEqual(pl.channels[0].name, 'Notícias 24h HD');
assert.strictEqual(pl.channels[0].group, 'Notícias');
assert.strictEqual(pl.channels[1].name, 'Esporte Total, "Ao Vivo"');
assert.strictEqual(pl.channels[1].userAgent, 'MeuPlayer/1.0');
assert.strictEqual(pl.channels[3].group, 'Variedades');
assert.strictEqual(pl.channels[29].num, 30);
var g = M3U.groupChannels(pl.channels);
assert.deepStrictEqual(g.order, ['Notícias', 'Esportes', 'Filmes', 'Variedades']);
assert.throws(function () { M3U.parse('<html>erro</html>'); });
// CRLF, BOM e sem cabeçalho
var p2 = M3U.parse('﻿#EXTINF:-1,A\r\nhttp://x/a\r\n');
assert.strictEqual(p2.channels[0].name, 'A');

assert.strictEqual(EPG.parseTime('20261208213000 -0300'), Date.UTC(2026, 11, 9, 0, 30));
assert.strictEqual(EPG.parseTime('20261208213000 +0000'), Date.UTC(2026, 11, 8, 21, 30));

var now = Date.now();
var epg = EPG.parse(makeEpg(now), pl.channels, now);
var news = epg.byChannel[pl.channels[0].id];
assert.strictEqual(news.length, 2, 'programa antigo fora da janela');
var nn = EPG.nowNext(news, now);
assert.strictEqual(nn.now.title, 'Jornal da Manhã');
assert.strictEqual(nn.next.title, 'Jornal & Cia');
// Casamento por display-name quando a lista só tem tvg-name
assert.strictEqual(EPG.nowNext(epg.byChannel[pl.channels[2].id], now).now.title, 'Sessão Clássica');
assert.ok(!epg.byChannel['outro.canal']);
console.log('OK: todos os testes passaram');
