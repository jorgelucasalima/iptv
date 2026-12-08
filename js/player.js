/*
 * Player com dois motores:
 *  - AVPlay (webapis.avplay): nativo das TVs Samsung, toca HLS, MPEG-TS, DASH etc.
 *  - <video> HTML5: usado fora da TV (testes no navegador do PC).
 *
 * O AVPlay desenha o vídeo num plano ABAIXO da página. Por isso, tudo que fica
 * por cima da área do vídeo precisa ser transparente.
 */
var Player = (function () {
    'use strict';

    var hasAVPlay = typeof webapis !== 'undefined' && webapis.avplay;
    var video = null;
    var current = null;          // canal tocando
    var rect = { x: 0, y: 0, w: 1920, h: 1080 };
    var listener = { onState: function () {}, onError: function () {} };
    var token = 0;               // invalida callbacks de trocas de canal antigas

    function init(l) {
        listener = l || listener;
        video = document.getElementById('html5-player');
        if (hasAVPlay) {
            video.parentNode.removeChild(video);
            video = null;
        } else {
            document.getElementById('av-player').style.display = 'none';
            video.style.display = 'block';
            video.addEventListener('playing', function () { listener.onState('playing'); });
            video.addEventListener('waiting', function () { listener.onState('buffering'); });
            video.addEventListener('error', function () { listener.onError('Não foi possível reproduzir este canal'); });
        }
    }

    function applyRect() {
        if (hasAVPlay) {
            try { webapis.avplay.setDisplayRect(rect.x, rect.y, rect.w, rect.h); } catch (e) { /* estado inválido */ }
        } else if (video) {
            video.style.left = rect.x + 'px';
            video.style.top = rect.y + 'px';
            video.style.width = rect.w + 'px';
            video.style.height = rect.h + 'px';
        }
    }

    function stopAV() {
        try {
            var st = webapis.avplay.getState();
            if (st !== 'NONE' && st !== 'IDLE') { webapis.avplay.stop(); }
            if (st !== 'NONE') { webapis.avplay.close(); }
        } catch (e) { /* já fechado */ }
    }

    function play(channel, r, opts) {
        opts = opts || {};
        current = channel;
        if (r) { rect = r; }
        var my = ++token;
        listener.onState('buffering');

        if (!hasAVPlay) {
            video.src = channel.url;
            applyRect();
            var p = video.play();
            if (p && p['catch']) { p['catch'](function () { /* autoplay/formato: o evento error avisa */ }); }
            return;
        }

        stopAV();
        try {
            webapis.avplay.open(channel.url);
            var ua = channel.userAgent || opts.userAgent;
            if (ua) {
                try { webapis.avplay.setStreamingProperty('USER_AGENT', ua); } catch (e) { /* firmware antigo */ }
            }
            webapis.avplay.setListener({
                onbufferingstart: function () { if (my === token) { listener.onState('buffering'); } },
                onbufferingcomplete: function () { if (my === token) { listener.onState('playing'); } },
                onstreamcompleted: function () { if (my === token) { listener.onState('ended'); } },
                onerror: function (e) { if (my === token) { listener.onError('Erro no stream: ' + e); } },
                onevent: function () {},
                oncurrentplaytime: function () {}
            });
            applyRect();
            try { webapis.avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX'); } catch (e) { /* opcional */ }
            webapis.avplay.prepareAsync(function () {
                if (my !== token) { return; }
                applyRect();
                webapis.avplay.play();
                listener.onState('playing');
            }, function (err) {
                if (my === token) { listener.onError('Não foi possível abrir o canal (' + err + ')'); }
            });
        } catch (e) {
            listener.onError('Não foi possível abrir o canal (' + (e.message || e.name || e) + ')');
        }
    }

    function setRect(r) {
        rect = r;
        applyRect();
    }

    function stop() {
        token++;
        current = null;
        if (hasAVPlay) { stopAV(); }
        else if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
        listener.onState('stopped');
    }

    /** Ao mandar o app para segundo plano (botão Home), libera o decodificador. */
    function suspend() {
        if (!current) { return; }
        if (hasAVPlay) { try { webapis.avplay.suspend(); } catch (e) { stopAV(); } }
        else { video.pause(); }
    }

    function resume() {
        if (!current) { return; }
        if (hasAVPlay) {
            try { webapis.avplay.restore(); }
            catch (e) { play(current, rect); }
        } else { video.play(); }
    }

    return {
        init: init, play: play, stop: stop, setRect: setRect, suspend: suspend, resume: resume,
        current: function () { return current; },
        isNative: function () { return !!hasAVPlay; }
    };
}());
