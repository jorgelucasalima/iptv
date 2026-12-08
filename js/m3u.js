/*
 * Parser de listas M3U / M3U8 estendidas (formato #EXTM3U usado por IPTV).
 *
 *   #EXTM3U x-tvg-url="http://.../guia.xml"
 *   #EXTINF:-1 tvg-id="canal.br" tvg-name="Canal" tvg-logo="http://..." group-title="Notícias",Canal HD
 *   #EXTVLCOPT:http-user-agent=Mozilla/5.0
 *   http://servidor/stream.m3u8
 */
var M3U = (function () {
    'use strict';

    var ATTR_RE = /([a-zA-Z0-9_-]+)="([^"]*)"/g;

    function parseAttrs(str) {
        var attrs = {}, m;
        ATTR_RE.lastIndex = 0;
        while ((m = ATTR_RE.exec(str)) !== null) {
            attrs[m[1].toLowerCase()] = m[2];
        }
        return attrs;
    }

    /** Separa "#EXTINF:-1 attrs...,Nome" respeitando vírgulas dentro de aspas. */
    function splitExtinf(line) {
        var body = line.substring(line.indexOf(':') + 1);
        var inQuote = false, i, ch;
        for (i = 0; i < body.length; i++) {
            ch = body.charAt(i);
            if (ch === '"') { inQuote = !inQuote; }
            else if (ch === ',' && !inQuote) {
                return { meta: body.substring(0, i), title: body.substring(i + 1).trim() };
            }
        }
        return { meta: body, title: '' };
    }

    /**
     * @returns {{epgUrl: string, channels: Array}}
     * Cada canal: {id, num, name, url, logo, group, tvgId, tvgName, userAgent, referrer}
     */
    function parse(text) {
        var lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/);
        var result = { epgUrl: '', channels: [] };
        var pending = null, opts = {}, i, line, head, parts, attrs;

        if (!/^\s*#EXTM3U/i.test(lines[0] || '')) {
            // Algumas listas omitem o cabeçalho; seguimos mesmo assim se houver #EXTINF
            if (String(text).indexOf('#EXTINF') === -1) {
                throw new Error('O arquivo não parece uma lista M3U');
            }
        } else {
            head = parseAttrs(lines[0]);
            result.epgUrl = head['x-tvg-url'] || head['url-tvg'] || head['tvg-url'] || '';
        }

        for (i = 0; i < lines.length; i++) {
            line = lines[i].trim();
            if (!line) { continue; }

            if (line.indexOf('#EXTINF') === 0) {
                parts = splitExtinf(line);
                attrs = parseAttrs(parts.meta);
                pending = {
                    name: parts.title || attrs['tvg-name'] || 'Sem nome',
                    logo: attrs['tvg-logo'] || attrs.logo || '',
                    group: attrs['group-title'] || '',
                    tvgId: attrs['tvg-id'] || '',
                    tvgName: attrs['tvg-name'] || '',
                    chno: attrs['tvg-chno'] || attrs['channel-number'] || ''
                };
                opts = {};
            } else if (line.indexOf('#EXTGRP:') === 0) {
                if (pending && !pending.group) { pending.group = line.substring(8).trim(); }
            } else if (line.indexOf('#EXTVLCOPT:') === 0) {
                var kv = line.substring(11);
                var eq = kv.indexOf('=');
                if (eq > 0) { opts[kv.substring(0, eq).trim().toLowerCase()] = kv.substring(eq + 1).trim(); }
            } else if (line.charAt(0) === '#') {
                continue;
            } else {
                // Linha de URL
                var ch = pending || { name: line, logo: '', group: '', tvgId: '', tvgName: '', chno: '' };
                ch.url = line;
                ch.userAgent = opts['http-user-agent'] || '';
                ch.referrer = opts['http-referrer'] || '';
                ch.group = ch.group || 'Sem categoria';
                result.channels.push(ch);
                pending = null;
                opts = {};
            }
        }

        for (i = 0; i < result.channels.length; i++) {
            result.channels[i].num = i + 1;
            result.channels[i].id = result.channels[i].url;
        }
        return result;
    }

    /** Agrupa por group-title mantendo a ordem de aparição. */
    function groupChannels(channels) {
        var map = {}, order = [], i, g;
        for (i = 0; i < channels.length; i++) {
            g = channels[i].group;
            if (!map[g]) { map[g] = []; order.push(g); }
            map[g].push(channels[i]);
        }
        return { order: order, map: map };
    }

    return { parse: parse, groupChannels: groupChannels };
}());

if (typeof module !== 'undefined') { module.exports = M3U; }
