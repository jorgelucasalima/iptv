/*
 * Utilitários. Todo o app é escrito em ES5 para rodar também em TVs antigas
 * (Tizen 2.3/3.0, 2015-2017), cujo navegador não entende arrow functions,
 * let/const, Promise nativa garantida ou fetch.
 */
var Util = (function () {
    'use strict';

    function $(id) { return document.getElementById(id); }

    function escapeHtml(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function pad2(n) { return (n < 10 ? '0' : '') + n; }

    function hhmm(date) { return pad2(date.getHours()) + ':' + pad2(date.getMinutes()); }

    /**
     * GET via XMLHttpRequest. responseType 'text' ou 'arraybuffer'.
     * cb(err, data, xhr)
     */
    function httpGet(url, responseType, timeoutMs, cb) {
        var xhr = new XMLHttpRequest();
        var done = false;
        function finish(err, data) {
            if (done) { return; }
            done = true;
            cb(err, data, xhr);
        }
        try {
            xhr.open('GET', url, true);
        } catch (e) {
            finish(new Error('URL inválida'));
            return xhr;
        }
        if (responseType === 'arraybuffer') { xhr.responseType = 'arraybuffer'; }
        xhr.timeout = timeoutMs || 60000;
        xhr.onload = function () {
            if (xhr.status >= 200 && xhr.status < 300 || (xhr.status === 0 && xhr.response)) {
                finish(null, responseType === 'arraybuffer' ? xhr.response : xhr.responseText);
            } else {
                finish(new Error('HTTP ' + xhr.status));
            }
        };
        xhr.onerror = function () { finish(new Error('Falha de rede')); };
        xhr.ontimeout = function () { finish(new Error('Tempo esgotado')); };
        xhr.send();
        return xhr;
    }

    function isGzip(buf) {
        var b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
        return b.length === 2 && b[0] === 0x1f && b[1] === 0x8b;
    }

    function utf8Decode(buf) {
        if (typeof TextDecoder !== 'undefined') {
            return new TextDecoder('utf-8').decode(buf);
        }
        // Fallback para navegadores muito antigos
        var bytes = new Uint8Array(buf), out = '', i, chunk = 0x8000;
        for (i = 0; i < bytes.length; i += chunk) {
            out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
        }
        try { return decodeURIComponent(escape(out)); } catch (e) { return out; }
    }

    /** Baixa texto, descompactando gzip se o servidor mandar .gz cru. cb(err, text) */
    function fetchText(url, timeoutMs, cb) {
        httpGet(url, 'arraybuffer', timeoutMs, function (err, buf) {
            if (err) { return cb(err); }
            if (!buf || !buf.byteLength) { return cb(new Error('Resposta vazia')); }
            if (!isGzip(buf)) { return cb(null, utf8Decode(buf)); }
            if (typeof DecompressionStream === 'undefined' || typeof Response === 'undefined') {
                return cb(new Error('Esta TV não descompacta .gz; use a versão .xml do guia'));
            }
            try {
                var stream = new Response(buf).body.pipeThrough(new DecompressionStream('gzip'));
                new Response(stream).text().then(function (t) { cb(null, t); }, function (e) { cb(e); });
            } catch (e) {
                cb(e);
            }
        });
    }

    var toastTimer = null;
    function toast(msg, ms) {
        var el = $('toast');
        el.textContent = msg;
        el.className = 'toast';
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { el.className = 'toast hidden'; }, ms || 3500);
    }

    function loading(on, text) {
        $('loading').className = on ? 'loading' : 'loading hidden';
        if (text) { $('loading-text').textContent = text; }
    }

    function normalize(s) {
        s = String(s || '').toLowerCase();
        if (s.normalize) { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); }
        return s;
    }

    return {
        $: $, escapeHtml: escapeHtml, hhmm: hhmm, httpGet: httpGet, fetchText: fetchText,
        toast: toast, loading: loading, normalize: normalize, pad2: pad2
    };
}());
