# Instalar o IPTV Player na TV Samsung

O app é instalado em **modo desenvolvedor** direto do seu computador para a TV,
pela rede local. Não passa pela loja da Samsung.

## O que você precisa

- TV Samsung com Tizen (modelos de 2015 em diante) e o computador **na mesma rede**.
- Windows, macOS ou Linux com uns 5 GB livres.
- Uma conta Samsung (a mesma do site developer.samsung.com).
- Saber o **IP da TV**: Configurações › Geral › Rede › Status da rede › Configurações de IP.
- Saber o **IP do computador** (`ipconfig` no Windows, `ifconfig`/`ip a` no Mac/Linux).

## 1. Instalar o Tizen Studio

1. Baixe o **Tizen Studio com IDE** em https://developer.tizen.org/development/tizen-studio/download
   (ou a extensão Tizen para VS Code, que traz as mesmas ferramentas).
2. Abra o **Package Manager** do Tizen Studio e instale:
   - aba *Main SDK*: **Tizen SDK tools**;
   - aba *Extension SDK*: **Samsung Certificate Extension** e **TV Extensions** (a versão mais recente).
3. Coloque as ferramentas no PATH (ajuste o caminho se instalou em outro lugar):
   - macOS/Linux: `export PATH="$HOME/tizen-studio/tools:$HOME/tizen-studio/tools/ide/bin:$PATH"`
   - Windows (PowerShell): `$env:Path += ";C:\tizen-studio\tools;C:\tizen-studio\tools\ide\bin"`

## 2. Ativar o Developer Mode na TV

1. Na TV, abra **Apps** (a tela da loja de aplicativos).
2. Com o controle, digite **1 2 3 4 5** (no Smart Remote sem números, use o botão
   `123` na tela).
3. Ligue **Developer mode = On** e em **Host PC IP** coloque o IP do seu computador.
4. Desligue a TV **da tomada** por alguns segundos e ligue de novo (o reinício
   pelo controle às vezes não aplica).

## 3. Conectar o computador na TV

```bash
sdb connect IP_DA_TV        # ex.: sdb connect 192.168.0.50
sdb devices                 # deve listar a TV, ex.: 192.168.0.50:26101  device  UN55TU8000
```

No Tizen Studio isso também dá para fazer em *Tools › Device Manager › Remote Device Manager › +*.

## 4. Criar o certificado Samsung (uma vez só)

A TV só aceita apps assinados com um certificado Samsung que inclua o **DUID** dela.
Com a TV conectada (passo 3):

1. Tizen Studio › *Tools › Certificate Manager* › **+**.
2. Escolha **Samsung** › **TV** › crie um perfil com o nome **`iptv`**.
3. *Create a new author certificate*: preencha nome e senha. Faça login na conta Samsung quando pedir.
4. *Distributor certificate*: escolha **Partner/Public**, e na lista de DUIDs
   confirme que o da sua TV aparece (ele vem da TV conectada). Faça login de novo se pedir.
5. Conclua. O perfil `iptv` fica marcado como ativo.

> Se trocar de TV, edite o perfil e adicione o DUID dela no certificado de distribuidor.

## 5. Gerar e instalar o app

Na pasta do projeto:

```bash
./scripts/install.sh IP_DA_TV            # empacota, assina com o perfil "iptv", instala e abre
```

Ou passo a passo:

```bash
./scripts/build.sh iptv                  # gera .buildResult/IPTVPlayer.wgt
tizen install -n .buildResult/*.wgt -t NOME_DA_TV   # NOME_DA_TV = 3ª coluna do "sdb devices"
tizen run -p JlaIptv001.TizenIPTV -t NOME_DA_TV
```

O ícone **IPTV Player** aparece em *Apps* (e pode ser fixado na barra inicial).

## 6. Primeiro uso

1. O app abre nas **Configurações**. Coloque a URL da sua lista M3U/M3U8
   (a do seu provedor ou uma lista própria) e, se quiser, a URL do guia XMLTV.
   Se a lista tiver `x-tvg-url`, o guia é carregado sozinho.
2. Use o controle:

| Tecla | Na lista | Assistindo |
| --- | --- | --- |
| Setas ▲▼ | Navegar | Trocar de canal |
| Setas ◀▶ | Categorias ↔ canais | Voltar para a lista |
| OK | Assistir em tela cheia | Mostrar informações |
| CH ▲▼ | Pular uma página | Trocar de canal |
| Números | Ir para o canal | Ir para o canal |
| Amarelo | Favoritar | Favoritar |
| Verde | Buscar | Buscar |
| Azul | Configurações | Configurações |
| Voltar | Coluna anterior / parar / sair (2×) | Voltar para a lista |

Parado num canal por 1 segundo, ele toca na janela de pré-visualização.

## Problemas comuns

- **`sdb connect` não conecta**: confira o Host PC IP na TV, desligue a TV da tomada,
  desative firewall/VPN do PC, e veja se os dois estão na mesma rede (não na rede de convidados).
- **`install failed[118, -12]` / erro de assinatura**: o certificado não tem o DUID da TV,
  ou o perfil ativo é o *Tizen* em vez do *Samsung*. Refaça o passo 4.
- **`install failed[118, -11]`**: já existe um app com o mesmo ID assinado com outro
  certificado. Desinstale: `tizen uninstall -p JlaIptv001.TizenIPTV -t NOME_DA_TV`.
- **Canal não toca**: teste a URL no VLC do PC. Alguns provedores exigem um
  User-Agent específico: coloque-o em Configurações (ou na lista com `#EXTVLCOPT:http-user-agent=`).
- **Guia `.xml.gz` não carrega em TV antiga**: use a versão `.xml` sem compressão.
- **O app sumiu depois de um tempo**: em algumas TVs, apps de desenvolvedor expiram
  quando o certificado vence; basta reinstalar.
