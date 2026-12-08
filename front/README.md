# Biciclo Floripa — app Angular

Front-end em Angular 21 que consome a **biciclo-api** (Spring Boot, pasta `biciclo-angular`).
Mapa, endereços e rotas de bicicleta: **Google Maps Platform** (Maps JavaScript API, Places API (New) e Routes API).
Clima Open-Meteo e login Firebase Auth (plano Spark).

## Telas

| Rota | Quem vê | O que faz | Endpoints |
|---|---|---|---|
| `/` | todos | Início + clima atual | Open-Meteo |
| `/mapa` | todos (pontos e avaliar só ciclista) | Traça rota de bicicleta com sugestões do Google ao digitar (a partida pode ser a localização atual ou um clique no mapa), mostra distância, tempo médio e chegada. "Iniciar trajeto" acompanha o GPS ao vivo (velocidade, média, quanto falta, chegada) e, para o ciclista, envia o trajeto e ganha pontos. Mostra pontos de apoio por tipo e (logado) oficinas do Google; clicar num ponto ou oficina abre as avaliações | `GET /pois`, `GET /oficinas`, `GET/PUT/DELETE /avaliacoes`, `POST /trajetos` |
| `/entrar` | todos | Login e cadastro (e-mail/senha ou Google), ciclista ou parceiro | `/auth/firebase`, `/auth/register` |
| `/recompensas` | todos (resgate só ciclista) | Catálogo, resgate e "Meus cupons" | `/recompensas`, `/resgatar`, `/cupons/meus` |
| `/meus-trajetos` | ciclista | Histórico de trajetos e total de pontos (`/pedalar` redireciona para o mapa) | `/trajetos/mine` |
| `/alertas` | ciclista | Marca um problema no mapa e envia; lista os seus | `/alertas-infraestrutura`, `/minhas` |
| `/perfil` | logado | Dados, saldo, extrato de pontos e (ciclista) "Minhas avaliações" | `/usuarios/me`, `/me/extrato`, `/avaliacoes/minhas` |
| `/parceiro` | parceiro, admin | Cadastrar/editar/desativar recompensas; validar cupom (só parceiro) | `/recompensas/minhas`, `/cupons/validar` |
| `/admin` | admin | Moderar alertas, CRUD de pontos com lista de todos (inclusive desativados), filtros e reativar, importar do OSM, mudar perfil de usuários | `/admin/**` (`GET /admin/pois`, `POST /admin/pois/{id}/reativar`) |

## Como rodar

Pré-requisito: **Node.js 22.12 ou mais novo** (o Angular 21 aceita Node 20.19+, 22.12+ ou 24+; testado no 22.13.1).
Se trocar de versão do Node, apague `node_modules` e rode `npm install` de novo.

```bash
npm install
npm start          # abre em http://localhost:4200
```

A API precisa estar rodando em `http://localhost:8080` (veja o README da API).
Ela já libera CORS para `http://localhost:4200`.

## Configurar o Google Maps (uma vez)

1. Entre em https://console.cloud.google.com, crie (ou escolha) um projeto. Pode ser o mesmo projeto do Firebase (`biciclo-18016`).
2. **Faturamento**: o Google exige uma conta de faturamento com cartão, mesmo no uso gratuito.
   O mapa dinâmico tem uma cota mensal grátis (pelo preço atual, 10 mil carregamentos por mês), mais do que suficiente para um trabalho de escola.
   Para não ter surpresa, crie um **alerta de orçamento** (Faturamento → Orçamentos e alertas) de R$ 1.
3. APIs e serviços → Biblioteca → ative **Maps JavaScript API**, **Places API (New)** (busca e sugestões de endereços)
   e **Routes API** (rota de bicicleta). Opcional: **Geocoding API**, para o endereço exato de um ponto clicado ou do GPS
   (sem ela o app usa o endereço do lugar mais próximo).
4. APIs e serviços → Credenciais → **Criar credenciais → Chave de API**. Depois, edite a chave:
   - Restrição de aplicativo: **Referenciadores HTTP** → `http://localhost:4200/*` (e o endereço onde for publicar).
   - Restrição de API: só as APIs do passo 3.
5. Cole a chave em `src/environments/environment.ts`, em `googleMaps.apiKey`.
   O `mapId: 'DEMO_MAP_ID'` já serve para testes (é ele que permite os marcadores personalizados).

Se aparecer "Ops! Algo deu errado" no mapa, abra o console do navegador (F12): o Google diz o motivo
(`InvalidKeyMapError` = chave errada, `RefererNotAllowedMapError` = falta liberar o endereço, `BillingNotEnabledMapError` = falta faturamento).

> A chave do Maps fica visível no navegador; é normal. A proteção é a restrição por referenciador do passo 4.
> A chave do Places da API (`GOOGLE_PLACES_API_KEY`) é outra: fica só no servidor e nunca vai para este projeto.

## Configurar o Firebase (uma vez)

1. Console do Firebase → projeto `biciclo-18016` → ⚙ Configurações do projeto → **Seus apps** → **</> Web** (registre um app se não houver).
2. Copie `apiKey` e `appId` para `src/environments/environment.ts`.
3. Authentication → Settings → **Authorized domains**: confira se `localhost` está na lista.
4. Authentication → Sign-in method: ative **E-mail/senha** e **Google**.

> Esses valores do app Web não são secretos. O arquivo `*-firebase-adminsdk-*.json` é a chave
> privada da API: **nunca** copie para este projeto nem para o GitHub.

Para ter um ADMIN, coloque o e-mail em `ADMIN_EMAILS` ao subir a API e faça login de novo.

## Testes

```bash
npm test           # Vitest
npm run build      # gera dist/ para publicar
```

## Estrutura

```
src/app/
  core/       api.service.ts (todas as chamadas HTTP), auth.service.ts (Firebase → JWT),
              auth.interceptor.ts (Bearer + 401), guards.ts (rotas por perfil), models.ts
  shared/     mapa.ts (classe MapaBiciclo sobre o Google Maps, marcadores, busca e rotas do Google), navegacao.ts (cálculo do
              trajeto ao vivo), toast.ts (avisos), formatos.ts (pipes de distância/duração)
  pages/      uma tela por arquivo (componentes standalone com signals)
src/environments/environment.ts   URL da API, config do Firebase, simulação de trajeto
```

## Botão "Baixar o app"

Fica no menu do topo e na página inicial. Funciona de dois jeitos, escolhidos em `src/environments/environment.ts`:

- `app.downloadUrl: ''` (padrão): o próprio site é instalado como app (PWA), de graça e sem loja.
  No Chrome, Edge e Android abre a janela "Instalar"; no iPhone, e quando o navegador não oferece a janela,
  aparece o passo a passo. O app instalado abre em tela cheia com o ícone do Biciclo.
  Arquivos: `public/manifest.webmanifest`, `public/sw.js`, `public/icons/`.
- `app.downloadUrl: 'https://...'`: o botão abre esse link (um `.apk`, a página na Play Store etc.).

A instalação só funciona em `localhost` ou em HTTPS (a Vercel já é HTTPS). Dentro do app instalado o botão some.

## Decisões e limitações desta primeira versão

- **Simular trajeto**: depois de traçar uma rota em `/mapa`, o botão "Simular trajeto" percorre a rota com
  posições fictícias (e, para o ciclista, envia e ganha pontos), para testar sem sair pedalando.
  Desligue com `permitirSimulacao: false` antes da apresentação final.
- **GPS**: o navegador só libera localização em `localhost` ou HTTPS, e a gravação para se a tela
  do celular apagar. Para uso real seria preciso um app nativo (por exemplo, Capacitor).
- **Rotas**: Routes API do Google no modo bicicleta. Se o Google não achar rota, o app mostra uma linha reta com distância estimada.
- **Endereços**: Places API (New) do Google (Text Search e Autocomplete), sem limitar a cidade: prefere resultados perto
  de Florianópolis, mas acha qualquer lugar. O Google já entende texto sem acento e com erros de digitação.
- **Oficinas do Google**: só aparecem se a API tiver `GOOGLE_PLACES_API_KEY` (sem ela a API responde 503 e o botão some). Pelos termos do Google, o app mostra "Dados: Google Maps", abre o lugar pelo `googleMapsUrl` e não guarda os resultados. Atenção: a Places API exige conta de faturamento (cartão) no Google Cloud.
- **Tipos de alerta** (BURACO, ILUMINACAO...) são sugestões: a API aceita qualquer texto.
- **Avaliações**: uma por ciclista em cada ponto ou oficina; enviar de novo substitui a anterior. Oficinas do Google são avaliadas pelo `placeId` (não guardamos dados do Google). Em "Minhas avaliações" aparece só o tipo do local, porque a API não devolve o nome.
- O nome da recompensa em "Meus cupons" vem do catálogo; cupons de recompensas já inativas aparecem como "Recompensa".
