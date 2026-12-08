// Gera um XMLTV de teste com horários em volta de "agora".
function fmt(t) {
  var d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + '00 +0000';
}
module.exports = function makeEpg(now) {
  var h = 3600000, base = now - (now % h);
  var x = '<?xml version="1.0" encoding="UTF-8"?>\n<tv>\n' +
    '<channel id="noticias.br"><display-name>Noticias 24h</display-name></channel>\n' +
    '<channel id="esporte.br"><display-name>Esporte Total</display-name></channel>\n' +
    '<channel id="filmes.xmltv"><display-name>Filmes Classicos</display-name></channel>\n';
  [['noticias.br', 'Jornal da Manhã', 'Jornal &amp; Cia'], ['esporte.br', 'Futebol Ao Vivo', 'Debate Esportivo'],
   ['filmes.xmltv', 'Sessão Clássica', 'Faroeste'], ['outro.canal', 'Ignorar', 'Ignorar']].forEach(function (c) {
    x += '<programme start="' + fmt(base - 3 * h) + '" stop="' + fmt(base - 2 * h - h / 2) + '" channel="' + c[0] + '"><title>Antigo</title></programme>\n';
    x += '<programme start="' + fmt(base) + '" stop="' + fmt(base + h) + '" channel="' + c[0] + '"><title lang="pt">' + c[1] + '</title><desc>Descrição de ' + c[1] + '</desc></programme>\n';
    x += '<programme start="' + fmt(base + h) + '" stop="' + fmt(base + 2 * h) + '" channel="' + c[0] + '"><title><![CDATA[' + c[2] + ']]></title></programme>\n';
  });
  return x + '</tv>\n';
};
