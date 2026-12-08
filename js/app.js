/*
 * Controlador principal: telas, navegação por controle remoto e ligação
 * entre lista M3U, guia EPG e player.
 */
(function () {
    'use strict';

    var $ = Util.$;
    var VISIBLE = 10;                  // itens visíveis por coluna (820px / 82px)
    var FAV = '★ Favoritos', ALL = 'Todos os canais', SEARCH = 'Resultado da busca';

    var state = {
        mode: 'browser',               // browser | fullscreen | settings | search
        column: 'groups',              // groups | channels
        channels: [],
        grouped: { order: [], map: {} },
        groups: [],
        groupIdx: 0, groupTop: 0,
        list: [], chanIdx: 0, chanTop: 0,
        searchResults: null,
        epg: {},
        settings: Store.settings(),
        playingList: [], playingIdx: -1,
        numBuffer: '', numTimer: null,
        previewTimer: null, osdTimer: null,
        backPressedAt: 0,
        dialogFocus: 0
    };

    /* ================== Carga de dados ================== */

    function loadPlaylist(useCacheFirst) {
        var url = state.settings.playlistUrl;
        if (!url) { openSettings(); return; }

        var cached = useCacheFirst && Store.cachedPlaylist();
        if (cached) { applyPlaylist(cached, true); }
        else { Util.loading(true, 'Carregando lista de canais…'); }

        Util.fetchText(url, 60000, function (err, text) {
            Util.loading(false);
            if (err) {
                Util.toast('Erro ao baixar a lista: ' + err.message + (cached ? ' (usando a cópia salva)' : ''), 6000);
                if (!cached) { openSettings(); }
                return;
            }
            try {
                applyPlaylist(text, false);
                if (text.length < 2500000) { Store.cachePlaylist(text); }
            } catch (e) {
                Util.toast(e.message, 6000);
                if (!cached) { openSettings(); }
            }
        });
    }

    function applyPlaylist(text, fromCache) {
        var parsed = M3U.parse(text);
        if (!parsed.channels.length) { throw new Error('A lista não tem canais'); }
        state.channels = parsed.channels;
        state.grouped = M3U.groupChannels(parsed.channels);
        state.playlistEpgUrl = parsed.epgUrl;
        buildGroups();
        if (!fromCache) {
            setStatus(parsed.channels.length + ' canais');
            loadEpg();
        } else {
            setStatus(parsed.channels.length + ' canais (atualizando…)');
        }
        restoreLastChannel();
    }

    function loadEpg() {
        var url = state.settings.epgUrl || state.playlistEpgUrl;
        if (!url) { return; }
        url = url.split(',')[0].trim();
        setStatus(state.channels.length + ' canais · carregando guia…');
        Util.fetchText(url, 120000, function (err, text) {
            if (err) {
                setStatus(state.channels.length + ' canais · guia indisponível');
                return;
            }
            // Deixa a interface respirar antes do parse pesado
            setTimeout(function () {
                try {
                    var res = EPG.parse(text, state.channels);
                    state.epg = res.byChannel;
                    setStatus(state.channels.length + ' canais · guia com ' + res.count + ' programas');
                    renderDetails();
                    if (state.mode === 'fullscreen') { showOsd(); }
                } catch (e) {
                    setStatus(state.channels.length + ' canais · guia inválido');
                }
            }, 50);
        });
    }

    /* ================== Listas ================== */

    function buildGroups() {
        var g = [FAV, ALL].concat(state.grouped.order);
        if (state.searchResults) { g.unshift(SEARCH); }
        state.groups = g;
        if (state.groupIdx >= g.length) { state.groupIdx = 0; }
        selectGroup(state.groupIdx, true);
    }

    function channelsOf(group) {
        if (group === ALL) { return state.channels; }
        if (group === SEARCH) { return state.searchResults || []; }
        if (group === FAV) {
            var fav = Store.favorites(), out = [], i;
            for (i = 0; i < state.channels.length; i++) {
                if (fav.indexOf(state.channels[i].id) !== -1) { out.push(state.channels[i]); }
            }
            return out;
        }
        return state.grouped.map[group] || [];
    }

    function selectGroup(idx, keepChannel) {
        state.groupIdx = idx;
        state.groupTop = clampTop(idx, state.groupTop, state.groups.length);
        state.list = channelsOf(state.groups[idx]);
        if (!keepChannel || state.chanIdx >= state.list.length) {
            state.chanIdx = 0;
            state.chanTop = 0;
        }
        state.chanTop = clampTop(state.chanIdx, state.chanTop, state.list.length);
        render();
    }

    function clampTop(idx, top, len) {
        if (idx < top) { top = idx; }
        if (idx >= top + VISIBLE) { top = idx - VISIBLE + 1; }
        return Math.max(0, Math.min(top, Math.max(0, len - VISIBLE)));
    }

    /* ================== Renderização ================== */

    function render() {
        renderGroups();
        renderChannels();
        renderDetails();
    }

    function renderGroups() {
        var html = '', i, g, n;
        for (i = state.groupTop; i < Math.min(state.groups.length, state.groupTop + VISIBLE); i++) {
            g = state.groups[i];
            n = g === FAV ? Store.favorites().length : channelsOf(g).length;
            html += '<li class="' + (i === state.groupIdx ? 'selected' : '') + '">' +
                '<span class="name">' + Util.escapeHtml(g) + '</span>' +
                '<span class="count">' + n + '</span></li>';
        }
        $('groups').innerHTML = html;
        $('groups').className = 'list' + (state.column === 'groups' && state.mode === 'browser' ? ' active' : '');
    }

    function renderChannels() {
        var html = '', i, c, playing = Player.current();
        $('channels-title').textContent = state.groups[state.groupIdx] || 'Canais';
        if (!state.list.length) {
            html = '<li class="empty">' + (state.groups[state.groupIdx] === FAV
                ? 'Nenhum favorito ainda. Selecione um canal e aperte o botão amarelo.'
                : 'Nenhum canal aqui.') + '</li>';
        }
        for (i = state.chanTop; i < Math.min(state.list.length, state.chanTop + VISIBLE); i++) {
            c = state.list[i];
            html += '<li class="' + (i === state.chanIdx ? 'selected' : '') +
                (playing && playing.id === c.id ? ' playing' : '') + '">' +
                '<span class="num">' + c.num + '</span>' +
                (c.logo ? '<img class="logo" src="' + Util.escapeHtml(c.logo) + '" onerror="this.style.visibility=\'hidden\'">' : '<span class="logo"></span>') +
                '<span class="name">' + Util.escapeHtml(c.name) + '</span>' +
                (Store.isFavorite(c.id) ? '<span class="fav">★</span>' : '') + '</li>';
        }
        $('channels').innerHTML = html;
        $('channels').className = 'list' + (state.column === 'channels' && state.mode === 'browser' ? ' active' : '');
    }

    function progHtml(p, label) {
        if (!p) { return ''; }
        var now = Date.now();
        var pct = Math.max(0, Math.min(100, (now - p.start) / (p.stop - p.start) * 100));
        return '<div class="prog"><div class="time">' + label + ' · ' +
            Util.hhmm(new Date(p.start)) + ' – ' + Util.hhmm(new Date(p.stop)) + '</div>' +
            '<div class="title">' + Util.escapeHtml(p.title) + '</div>' +
            (label === 'Agora' ? '<div class="bar"><i style="width:' + pct.toFixed(1) + '%"></i></div>' : '') +
            (p.desc ? '<div class="desc">' + Util.escapeHtml(p.desc) + '</div>' : '') + '</div>';
    }

    function renderDetails() {
        var c = state.list[state.chanIdx];
        if (!c) { $('details').innerHTML = ''; return; }
        var nn = EPG.nowNext(state.epg[c.id]);
        $('details').innerHTML = '<h3>' + Util.escapeHtml(c.name) + '</h3>' +
            '<div class="grp">' + Util.escapeHtml(c.group) + ' · canal ' + c.num + '</div>' +
            (nn.now || nn.next ? progHtml(nn.now, 'Agora') + progHtml(nn.next, 'A seguir')
                : '<div class="desc" style="color:#6f839c">Sem informações de programação.</div>');
    }

    function setStatus(t) { $('status').textContent = t; }

    function tickClock() {
        var d = new Date();
        $('clock').textContent = Util.hhmm(d);
    }

    /* ================== Reprodução ================== */

    function previewRect() {
        var r = $('preview').getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
    }

    function schedulePreview() {
        clearTimeout(state.previewTimer);
        var c = state.list[state.chanIdx];
        if (!c) { return; }
        var playing = Player.current();
        if (playing && playing.id === c.id) { return; }
        state.previewTimer = setTimeout(function () {
            if (state.mode !== 'browser' || state.column !== 'channels') { return; }
            startChannel(state.list, state.chanIdx, false);
        }, 900);
    }

    function startChannel(list, idx, fullscreen) {
        var c = list[idx];
        if (!c) { return; }
        state.playingList = list;
        state.playingIdx = idx;
        Store.setLastChannel(c.id);
        var cur = Player.current();
        var rect = fullscreen ? { x: 0, y: 0, w: 1920, h: 1080 } : previewRect();
        if (cur && cur.id === c.id) { Player.setRect(rect); }
        else { Player.play(c, rect, { userAgent: state.settings.userAgent }); }
        setPreviewLive(true);
        if (fullscreen) { enterFullscreen(); }
        else { renderChannels(); }
    }

    function setPreviewLive(on) {
        $('preview').className = on ? 'preview live' : 'preview';
        $('browser').className = on ? 'screen over-video' : 'screen';
    }

    function enterFullscreen() {
        state.mode = 'fullscreen';
        $('browser').className = 'screen hidden';
        Player.setRect({ x: 0, y: 0, w: 1920, h: 1080 });
        showOsd();
    }

    function exitFullscreen() {
        state.mode = 'browser';
        $('osd').className = 'osd hidden';
        $('browser').className = 'screen over-video';
        // Seleciona na lista o canal que está tocando
        if (state.playingList === state.list) {
            state.chanIdx = state.playingIdx;
            state.chanTop = clampTop(state.chanIdx, state.chanTop, state.list.length);
        }
        state.column = 'channels';
        render();
        Player.setRect(previewRect());
    }

    function zap(delta) {
        var list = state.playingList, n = list.length;
        if (!n) { return; }
        var idx = (state.playingIdx + delta + n) % n;
        Player.play(list[idx], { x: 0, y: 0, w: 1920, h: 1080 }, { userAgent: state.settings.userAgent });
        state.playingIdx = idx;
        Store.setLastChannel(list[idx].id);
        showOsd();
    }

    function showOsd(msg) {
        var c = Player.current();
        if (!c || state.mode !== 'fullscreen') { return; }
        var nn = EPG.nowNext(state.epg[c.id]);
        $('osd-num').textContent = 'Canal ' + c.num + (Store.isFavorite(c.id) ? '  ★' : '');
        $('osd-name').textContent = c.name;
        var logo = $('osd-logo');
        if (c.logo) { logo.src = c.logo; logo.style.display = ''; } else { logo.style.display = 'none'; }
        $('osd-epg').innerHTML = progHtml(nn.now, 'Agora') + progHtml(nn.next, 'A seguir');
        $('osd-msg').textContent = msg || '';
        $('osd').className = 'osd';
        clearTimeout(state.osdTimer);
        state.osdTimer = setTimeout(function () { $('osd').className = 'osd hidden'; }, 5000);
    }

    function restoreLastChannel() {
        var id = Store.lastChannel(), i;
        if (!id) { return; }
        for (i = 0; i < state.list.length; i++) {
            if (state.list[i].id === id) {
                state.chanIdx = i;
                state.chanTop = clampTop(i, 0, state.list.length);
                // Abre na mesma categoria do último canal
                render();
                return;
            }
        }
        // Não está no grupo atual: muda para "Todos os canais"
        for (i = 0; i < state.channels.length; i++) {
            if (state.channels[i].id === id) {
                state.groupIdx = state.groups.indexOf(ALL);
                state.list = state.channels;
                state.chanIdx = i;
                state.groupTop = clampTop(state.groupIdx, 0, state.groups.length);
                state.chanTop = clampTop(i, 0, state.list.length);
                render();
                return;
            }
        }
    }

    function jumpToNumber(num) {
        var i;
        for (i = 0; i < state.channels.length; i++) {
            if (state.channels[i].num === num) {
                startChannel(state.channels, i, true);
                return;
            }
        }
        Util.toast('Canal ' + num + ' não existe');
    }

    function onDigit(d) {
        state.numBuffer = (state.numBuffer + d).slice(-4);
        $('numpad').textContent = state.numBuffer;
        $('numpad').className = 'numpad';
        clearTimeout(state.numTimer);
        state.numTimer = setTimeout(function () {
            var n = parseInt(state.numBuffer, 10);
            state.numBuffer = '';
            $('numpad').className = 'numpad hidden';
            if (n) { jumpToNumber(n); }
        }, 1500);
    }

    function toggleFavorite(c) {
        if (!c) { return; }
        var added = Store.toggleFavorite(c.id);
        Util.toast(added ? '★ ' + c.name + ' adicionado aos favoritos' : c.name + ' removido dos favoritos');
        if (state.groups[state.groupIdx] === FAV) { selectGroup(state.groupIdx, true); }
        else { render(); }
        if (state.mode === 'fullscreen') { showOsd(); }
    }

    /* ================== Diálogos (configurações e busca) ================== */

    function dialogItems() {
        var root = $(state.mode);
        return root ? root.querySelectorAll('.focusable') : [];
    }

    function focusDialog(i) {
        var items = dialogItems(), k;
        if (!items.length) { return; }
        state.dialogFocus = (i + items.length) % items.length;
        for (k = 0; k < items.length; k++) {
            items[k].className = items[k].className.replace(/\s*focused/g, '') + (k === state.dialogFocus ? ' focused' : '');
        }
    }

    function openSettings() {
        state.prevMode = state.mode === 'settings' ? state.prevMode : state.mode;
        state.mode = 'settings';
        $('in-playlist').value = state.settings.playlistUrl || '';
        $('in-epg').value = state.settings.epgUrl || '';
        $('in-ua').value = state.settings.userAgent || '';
        $('settings').className = 'screen dialog';
        focusDialog(0);
    }

    function closeDialog() {
        $('settings').className = 'screen dialog hidden';
        $('search').className = 'screen dialog hidden';
        if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); }
        state.mode = 'browser';
        $('browser').className = Player.current() ? 'screen over-video' : 'screen';
        render();
        if (Player.current()) { Player.setRect(previewRect()); }
    }

    function saveSettings() {
        var url = $('in-playlist').value.trim();
        if (!/^https?:\/\//i.test(url)) {
            Util.toast('Informe uma URL começando com http:// ou https://');
            focusDialog(0);
            return;
        }
        var changed = url !== state.settings.playlistUrl;
        state.settings = {
            playlistUrl: url,
            epgUrl: $('in-epg').value.trim(),
            userAgent: $('in-ua').value.trim()
        };
        Store.saveSettings(state.settings);
        if (changed) { Store.cachePlaylist(null); Player.stop(); setPreviewLive(false); }
        closeDialog();
        loadPlaylist(false);
    }

    function openSearch() {
        state.mode = 'search';
        $('in-search').value = '';
        $('search').className = 'screen dialog';
        focusDialog(0);
        activate($('in-search'));
    }

    function runSearch() {
        var q = Util.normalize($('in-search').value.trim()), out = [], i;
        if (!q) { closeDialog(); return; }
        for (i = 0; i < state.channels.length; i++) {
            if (Util.normalize(state.channels[i].name).indexOf(q) !== -1) { out.push(state.channels[i]); }
        }
        closeDialog();
        if (!out.length) { Util.toast('Nenhum canal encontrado'); return; }
        state.searchResults = out;
        state.groupIdx = 0;
        state.chanIdx = 0;
        state.groupTop = 0;
        buildGroups();
        state.column = 'channels';
        render();
    }

    function activate(el) {
        if (!el) { return; }
        if (el.tagName === 'INPUT') { el.focus(); return; }
        switch (el.id) {
        case 'btn-save': saveSettings(); break;
        case 'btn-cancel':
            if (state.settings.playlistUrl) { closeDialog(); } else { Util.toast('Informe a URL da lista para continuar'); }
            break;
        case 'btn-clear-fav': Store.clearFavorites(); Util.toast('Favoritos apagados'); break;
        case 'btn-search': runSearch(); break;
        case 'btn-search-cancel': closeDialog(); break;
        }
    }

    function handleDialogKey(k, ev) {
        var items = dialogItems();
        var cur = items[state.dialogFocus];
        var typing = document.activeElement && document.activeElement.tagName === 'INPUT';

        // Teclas do teclado virtual da TV: 65376 = Concluído, 65385 = Cancelar
        if (typing) {
            if (ev.keyCode === 65376 || k === 'ENTER') {
                document.activeElement.blur();
                if (state.mode === 'search') { runSearch(); } else { focusDialog(state.dialogFocus + 1); }
                ev.preventDefault();
            } else if (ev.keyCode === 65385 || (k === 'BACK' && ev.keyCode !== 8) || k === 'UP' || k === 'DOWN') {
                document.activeElement.blur();
                if (k === 'UP') { focusDialog(state.dialogFocus - 1); }
                if (k === 'DOWN') { focusDialog(state.dialogFocus + 1); }
                ev.preventDefault();
            }
            return; // demais teclas vão para o campo de texto
        }

        switch (k) {
        case 'UP': case 'LEFT': focusDialog(state.dialogFocus - 1); break;
        case 'DOWN': case 'RIGHT': focusDialog(state.dialogFocus + 1); break;
        case 'ENTER': activate(cur); break;
        case 'BACK':
            if (state.mode === 'search' || state.settings.playlistUrl) { closeDialog(); }
            else { Keys.exitApp(); }
            break;
        default: return;
        }
        ev.preventDefault();
    }

    /* ================== Teclas ================== */

    function moveGroup(d) {
        var n = state.groups.length;
        if (!n) { return; }
        selectGroup(Math.max(0, Math.min(n - 1, state.groupIdx + d)), false);
    }

    function moveChannel(d) {
        var n = state.list.length;
        if (!n) { return; }
        state.chanIdx = Math.max(0, Math.min(n - 1, state.chanIdx + d));
        state.chanTop = clampTop(state.chanIdx, state.chanTop, n);
        renderChannels();
        renderDetails();
        schedulePreview();
    }

    function handleBrowserKey(k, ev) {
        var inGroups = state.column === 'groups';
        switch (k) {
        case 'UP': if (inGroups) { moveGroup(-1); } else { moveChannel(-1); } break;
        case 'DOWN': if (inGroups) { moveGroup(1); } else { moveChannel(1); } break;
        case 'CH_UP': if (inGroups) { moveGroup(-VISIBLE); } else { moveChannel(-VISIBLE); } break;
        case 'CH_DOWN': if (inGroups) { moveGroup(VISIBLE); } else { moveChannel(VISIBLE); } break;
        case 'RIGHT':
            if (inGroups && state.list.length) { state.column = 'channels'; render(); schedulePreview(); }
            break;
        case 'LEFT':
            if (!inGroups) { state.column = 'groups'; render(); }
            break;
        case 'ENTER':
            if (inGroups) { if (state.list.length) { state.column = 'channels'; render(); schedulePreview(); } }
            else { clearTimeout(state.previewTimer); startChannel(state.list, state.chanIdx, true); }
            break;
        case 'YELLOW': if (!inGroups) { toggleFavorite(state.list[state.chanIdx]); } break;
        case 'GREEN': openSearch(); break;
        case 'BLUE': case 'RED': openSettings(); break;
        case 'DIGIT': onDigit(Keys.digit(ev)); break;
        case 'BACK':
            if (!inGroups) { state.column = 'groups'; render(); break; }
            if (Player.current()) { Player.stop(); setPreviewLive(false); renderChannels(); break; }
            if (Date.now() - state.backPressedAt < 2500) { Keys.exitApp(); }
            else { state.backPressedAt = Date.now(); Util.toast('Aperte Voltar de novo para sair'); }
            break;
        case 'EXIT': Keys.exitApp(); break;
        default: return;
        }
        ev.preventDefault();
    }

    function handleFullscreenKey(k, ev) {
        switch (k) {
        case 'UP': case 'CH_UP': zap(1); break;
        case 'DOWN': case 'CH_DOWN': zap(-1); break;
        case 'ENTER': case 'INFO': showOsd(); break;
        case 'LEFT': case 'RIGHT': case 'CH_LIST': case 'BACK': exitFullscreen(); break;
        case 'YELLOW': toggleFavorite(Player.current()); break;
        case 'DIGIT': onDigit(Keys.digit(ev)); break;
        case 'BLUE': case 'RED': openSettings(); break;
        case 'GREEN': exitFullscreen(); openSearch(); break;
        case 'EXIT': Keys.exitApp(); break;
        default: return;
        }
        ev.preventDefault();
    }

    function onKey(ev) {
        var k = Keys.name(ev);
        if (state.mode === 'settings' || state.mode === 'search') { handleDialogKey(k, ev); return; }
        if (!k) { return; }
        if (state.mode === 'fullscreen') { handleFullscreenKey(k, ev); }
        else { handleBrowserKey(k, ev); }
    }

    /* ================== Inicialização ================== */

    function onVisibility() {
        if (document.hidden) { Player.suspend(); } else { Player.resume(); }
    }

    function init() {
        Keys.register();
        Player.init({
            onState: function (s) {
                if (state.mode === 'fullscreen' && s === 'buffering') { $('osd-msg').textContent = 'Carregando…'; }
                if (s === 'playing') { $('osd-msg').textContent = ''; }
            },
            onError: function (msg) {
                if (state.mode === 'fullscreen') { showOsd(msg); } else { Util.toast(msg, 5000); }
            }
        });
        document.addEventListener('keydown', onKey);
        document.addEventListener('visibilitychange', onVisibility);

        // Cliques do mouse/ponteiro (Smart Remote ou navegador) nos diálogos
        var f = document.querySelectorAll('.focusable'), i;
        for (i = 0; i < f.length; i++) {
            f[i].addEventListener('click', (function (el) {
                return function () { activate(el); };
            }(f[i])));
        }

        tickClock();
        setInterval(function () {
            tickClock();
            if (state.mode === 'browser') { renderDetails(); }
        }, 30000);

        buildGroups();
        loadPlaylist(true);
    }

    window.IPTVApp = { state: state }; // depuração
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
    else { init(); }
}());
