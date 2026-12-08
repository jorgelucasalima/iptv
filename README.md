# IPTV Player para TV Samsung (Tizen)

App web Tizen para assistir listas IPTV **M3U/M3U8** com guia **XMLTV**, feito para o
controle remoto. Não vem com nenhuma lista: o usuário informa a URL da própria lista.

## Recursos

- Categorias (`group-title`), "Todos os canais", **Favoritos** e **Busca**
- Pré-visualização do canal selecionado e tela cheia com informações (agora / a seguir)
- Guia XMLTV (`x-tvg-url` da lista ou URL própria; `.xml` e `.xml.gz`), casando por `tvg-id` ou nome
- Troca por número, CH ▲▼, lista virtual (aguenta milhares de canais)
- Player nativo **AVPlay** (HLS, MPEG-TS, DASH) e `User-Agent` por canal (`#EXTVLCOPT`)
- Guarda configurações, favoritos, último canal e cópia da lista na TV
- Código ES5 para rodar em TVs de 2015 em diante

## Estrutura

```
config.xml        manifesto Tizen (id JlaIptv001.TizenIPTV, perfil tv-samsung)
index.html        telas
css/style.css     layout 1920x1080
js/m3u.js         parser M3U
js/epg.js         parser XMLTV leve (regex, janela de 26h)
js/player.js      AVPlay na TV, <video> no navegador
js/keys.js        teclas do controle
js/app.js         navegação e telas
scripts/          build.sh, install.sh, make-icon.js
test/             testes dos parsers e da interface (Playwright)
```

## Instalar na TV

Veja **[docs/INSTALACAO.md](docs/INSTALACAO.md)**. Resumo:

```bash
sdb connect IP_DA_TV
./scripts/install.sh IP_DA_TV     # usa o perfil de certificado "iptv"
```

## Desenvolver no PC

```bash
python3 -m http.server 8765        # abra http://localhost:8765 no Chrome
```

No navegador, as teclas do controle viram: setas, Enter (OK), Esc/Backspace (Voltar),
PageUp/PageDown (CH), `y` amarelo, `g` verde, `b` azul, `i` info. O Chrome não toca HLS
sem plugin, então a reprodução real só é testada na TV.

```bash
node test/unit.test.js             # parsers
node -e "require('fs').writeFileSync('test/fixtures/guia.xml', require('./test/make-epg.js')(Date.now()))"
node test/ui-test.js               # interface (precisa do servidor na porta 8765)
```

## Aviso

Use apenas listas de conteúdo que você tem direito de assistir.
