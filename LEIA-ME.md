# Achados 24h: site de ofertas automático

## Como funciona
- `index.html` é o site.
- Um robô (`scripts/atualizar-ofertas.mjs`) roda sozinho no GitHub de hora em hora,
  busca ofertas na API oficial de afiliados da Shopee e grava `ofertas.json`, já com seu link de comissão.
- O robô guarda o histórico de preço de cada produto por 30 dias (`dados/historico.json`)
  e o site mostra o gráfico e o selo "menor preço dos últimos 30 dias".
- As 3 ofertas com maior desconto e nota boa vão para o bloco Relâmpago.

## Shopee antes da Open API
Enquanto a Open API não libera, gere o link no app da Shopee e adicione o produto em `dados/shopee-manual.json`.
O robô junta esses produtos com os automáticos.

## Ligar a Shopee automática (quando a Open API liberar)
1. No painel de afiliados da Shopee, abra "Open API" e copie o AppID e a Secret.
2. No GitHub, abra o repositório do site > Settings > Secrets and variables > Actions > New repository secret.
3. Crie `SHOPEE_APP_ID` com o AppID e `SHOPEE_SECRET` com a Secret.
4. Vá em Actions > Atualizar ofertas > Run workflow. Em um minuto as ofertas reais aparecem.

Nunca cole as chaves no código nem mande por mensagem.

## Escolher o que aparece
Edite `dados/categorias.json`: cada categoria tem as palavras que o robô busca.

## Mercado Livre
O Mercado Livre não tem API aberta para afiliados. Gere o link no painel ("Gerar link")
e adicione o produto em `dados/mercadolivre.json` (copie o bloco de exemplo e troque `ativo` para `true`).

## Redes sociais e cupons
No começo do script dentro do `index.html`: `REDES` (WhatsApp, Telegram, Instagram) e `CUPONS`.

## Páginas do site
- `index.html`: feed de ofertas estilo rede social (stories de categorias, posts, salvos, barra de app no celular)
- `sobre.html`: Quem somos e Contato (troque os links `#` do Instagram e do WhatsApp)
- `privacidade.html` e `termos.html`: exigidos pelos programas de afiliado e pela LGPD
- `compartilhar.png`: imagem que aparece quando alguém manda o link no WhatsApp ou Instagram
