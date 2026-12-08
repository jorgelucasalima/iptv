/* Persistência simples em localStorage (sobrevive ao desligar a TV). */
var Store = (function () {
    'use strict';
    var PREFIX = 'iptv.';

    function get(k, def) {
        try {
            var v = localStorage.getItem(PREFIX + k);
            return v === null ? def : JSON.parse(v);
        } catch (e) { return def; }
    }
    function set(k, v) {
        try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* cota cheia: ignora */ }
    }

    return {
        settings: function () {
            return get('settings', { playlistUrl: '', epgUrl: '', userAgent: '' });
        },
        saveSettings: function (s) { set('settings', s); },

        favorites: function () { return get('favorites', []); },
        isFavorite: function (id) { return this.favorites().indexOf(id) !== -1; },
        toggleFavorite: function (id) {
            var f = this.favorites(), i = f.indexOf(id);
            if (i === -1) { f.push(id); } else { f.splice(i, 1); }
            set('favorites', f);
            return i === -1;
        },
        clearFavorites: function () { set('favorites', []); },

        lastChannel: function () { return get('lastChannel', null); },
        setLastChannel: function (id) { set('lastChannel', id); },

        // Cache da lista para abrir rápido e funcionar se o servidor cair
        cachedPlaylist: function () { return get('playlistCache', null); },
        cachePlaylist: function (text) { set('playlistCache', text); }
    };
}());
