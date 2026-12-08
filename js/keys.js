/*
 * Teclas do controle remoto Samsung. Setas, OK e Voltar já chegam como
 * keydown; as demais (cores, CH+/-, números, mídia) precisam de registro via
 * tizen.tvinputdevice.registerKey.
 */
var Keys = (function () {
    'use strict';

    var CODES = {
        LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13,
        BACK: 10009, BACKSPACE: 8, ESC: 27,
        RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406,
        CH_UP: 427, CH_DOWN: 428, PAGE_UP: 33, PAGE_DOWN: 34,
        INFO: 457, EXIT: 10182,
        PLAY: 415, PAUSE: 19, PLAY_PAUSE: 10252, STOP: 413,
        CH_LIST: 10073, PREV_CH: 10190
    };

    // Equivalentes no teclado do PC para testar no navegador
    var PC = { 'r': 'RED', 'g': 'GREEN', 'y': 'YELLOW', 'b': 'BLUE', 'i': 'INFO' };

    var TO_REGISTER = [
        'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue',
        'ChannelUp', 'ChannelDown', 'Info', 'ChannelList', 'PreviousChannel',
        'MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop',
        '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'
    ];

    function register() {
        if (typeof tizen === 'undefined' || !tizen.tvinputdevice) { return; }
        for (var i = 0; i < TO_REGISTER.length; i++) {
            try { tizen.tvinputdevice.registerKey(TO_REGISTER[i]); } catch (e) { /* tecla ausente neste modelo */ }
        }
    }

    /** Converte o evento num nome lógico: 'UP', 'ENTER', 'DIGIT', ... */
    function name(ev) {
        var c = ev.keyCode, k;
        if (c >= 48 && c <= 57) { return 'DIGIT'; }
        if (c >= 96 && c <= 105) { return 'DIGIT'; }
        for (k in CODES) {
            if (CODES.hasOwnProperty(k) && CODES[k] === c) {
                if (k === 'BACKSPACE' || k === 'ESC') { return 'BACK'; }
                if (k === 'PAGE_UP') { return 'CH_UP'; }
                if (k === 'PAGE_DOWN') { return 'CH_DOWN'; }
                if (k === 'PLAY' || k === 'PAUSE') { return 'PLAY_PAUSE'; }
                return k;
            }
        }
        if (ev.key && PC[ev.key.toLowerCase()]) { return PC[ev.key.toLowerCase()]; }
        return null;
    }

    function digit(ev) {
        var c = ev.keyCode;
        return c >= 96 ? c - 96 : c - 48;
    }

    function exitApp() {
        try { tizen.application.getCurrentApplication().exit(); } catch (e) { /* fora da TV */ }
    }

    return { register: register, name: name, digit: digit, exitApp: exitApp };
}());
