/*
 * Guia de programação XMLTV.
 *
 * Os arquivos XMLTV costumam ter dezenas de MB. Em vez de DOMParser (que monta a
 * árvore inteira e estoura a memória de TVs antigas), varremos o texto com
 * expressões regulares e guardamos só os programas dos canais da lista dentro de
 * uma janela de tempo (2h atrás até 24h à frente).
 */
var EPG = (function () {
    'use strict';

    var CHANNEL_RE = /<channel\b[^>]*\bid="([^"]*)"[^>]*>([\s\S]*?)<\/channel>/g;
    var DISPLAY_RE = /<display-name\b[^>]*>([\s\S]*?)<\/display-name>/g;
    var PROG_RE = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/g;
    var TITLE_RE = /<title\b[^>]*>([\s\S]*?)<\/title>/;
    var DESC_RE = /<desc\b[^>]*>([\s\S]*?)<\/desc>/;

    function attr(str, name) {
        var m = new RegExp('\\b' + name + '="([^"]*)"').exec(str);
        return m ? m[1] : '';
    }

    function decodeEntities(s) {
        return String(s || '')
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
            .replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); })
            .replace(/&amp;/g, '&').trim();
    }

    /** "20261208213000 -0300" -> timestamp em ms (UTC). */
    function parseTime(s) {
        var m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/.exec(String(s || '').trim());
        if (!m) { return NaN; }
        var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
        if (m[7]) {
            var sign = m[7].charAt(0) === '-' ? -1 : 1;
            var off = (+m[7].substr(1, 2)) * 60 + (+m[7].substr(3, 2));
            t -= sign * off * 60000;
        }
        return t;
    }

    function key(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }

    /**
     * @param {string} text  XMLTV
     * @param {Array} channels  canais da lista M3U
     * @param {number} [now]
     * @returns {{byChannel: Object, count: number}} byChannel[channel.id] = [{start, stop, title, desc}]
     */
    function parse(text, channels, now) {
        now = now || Date.now();
        var from = now - 2 * 3600000, to = now + 24 * 3600000;

        // tvg-id / tvg-name / nome -> canais da lista
        var wanted = {}, i, c;
        function want(k, ch) {
            if (!k) { return; }
            k = key(k);
            (wanted[k] = wanted[k] || []).push(ch);
        }
        for (i = 0; i < channels.length; i++) {
            c = channels[i];
            if (c.tvgId) { want(c.tvgId, c); } else { want(c.tvgName || c.name, c); }
        }

        // id do XMLTV -> canais da lista (casando também por display-name)
        var idMap = {}, m, d, id, list;
        CHANNEL_RE.lastIndex = 0;
        while ((m = CHANNEL_RE.exec(text)) !== null) {
            id = m[1];
            list = (wanted[key(id)] || []).slice();
            DISPLAY_RE.lastIndex = 0;
            while ((d = DISPLAY_RE.exec(m[2])) !== null) {
                var byName = wanted[key(decodeEntities(d[1]))];
                if (byName) { list = list.concat(byName); }
            }
            if (list.length) { idMap[id] = list; }
        }

        var byChannel = {}, count = 0, a, start, stop, targets, prog, j, tm, dm;
        PROG_RE.lastIndex = 0;
        while ((m = PROG_RE.exec(text)) !== null) {
            a = m[1];
            id = attr(a, 'channel');
            targets = idMap[id] || wanted[key(id)];
            if (!targets) { continue; }
            start = parseTime(attr(a, 'start'));
            stop = parseTime(attr(a, 'stop'));
            if (isNaN(start)) { continue; }
            if (isNaN(stop)) { stop = start + 3600000; }
            if (stop < from || start > to) { continue; }
            tm = TITLE_RE.exec(m[2]);
            dm = DESC_RE.exec(m[2]);
            prog = { start: start, stop: stop, title: tm ? decodeEntities(tm[1]) : '', desc: dm ? decodeEntities(dm[1]) : '' };
            for (j = 0; j < targets.length; j++) {
                (byChannel[targets[j].id] = byChannel[targets[j].id] || []).push(prog);
            }
            count++;
        }

        for (var k in byChannel) {
            if (byChannel.hasOwnProperty(k)) {
                byChannel[k].sort(function (x, y) { return x.start - y.start; });
            }
        }
        return { byChannel: byChannel, count: count };
    }

    /** Programa atual e o próximo. */
    function nowNext(progs, now) {
        now = now || Date.now();
        if (!progs) { return { now: null, next: null }; }
        for (var i = 0; i < progs.length; i++) {
            if (progs[i].start <= now && progs[i].stop > now) {
                return { now: progs[i], next: progs[i + 1] || null };
            }
            if (progs[i].start > now) { return { now: null, next: progs[i] }; }
        }
        return { now: null, next: null };
    }

    return { parse: parse, parseTime: parseTime, nowNext: nowNext };
}());

if (typeof module !== 'undefined') { module.exports = EPG; }
