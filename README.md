# Sabor da Casa — pedidos para restaurante

Aplicação completa de pedidos com duas experiências separadas:

- `/` — loja pública, onde o cliente consulta o cardápio e faz o pedido sem criar conta;
- `/gestor` — aplicativo administrativo instalável para produtos, disponibilidade e fila de pedidos.

As duas interfaces usam a mesma API e o mesmo banco Cloudflare D1. Preços e disponibilidade são sempre recalculados no servidor antes de um pedido ser gravado.

## Recursos implementados

- cardápio por categorias, busca, detalhes do produto e sacola;
- retirada ou entrega, dados do cliente e observações;
- criação de pedidos na loja e acompanhamento de status no gestor;
- cadastro, edição, exclusão e disponibilidade de produtos;
- fila administrativa com alteração de status;
- configurações básicas da loja;
- ativação única do dispositivo administrativo, com sessão
- segura de longa duração;
- manifesto e service worker para instalar o gestor como aplicativo;
- layout responsivo para computador e celular.
- confirmação de pedido e aviso de saída para entrega pela WhatsApp Business Platform;
- modo local de simulação e histórico de tentativas de envio.

## Executar localmente

Requisitos: Node.js 22.13 ou superior.

```powershell
npm install
npm run build
```

O banco local fica em `.wrangler/state`. Para inicializar um banco novo, aplique as migrações na ordem abaixo e carregue os dados iniciais.

```powershell
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_great_absorbing_man.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_complete_ordering.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_whatsapp_notifications.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file db/seed.sql
```

Com o banco preparado, inicie o servidor local.

```powershell
npm run start
```

Abra `http://127.0.0.1:8787/` para a loja e `http://127.0.0.1:8787/gestor` para o painel. No ambiente local, o código inicial de ativação é `local-demo`.

## Antes de publicar

Configure `ADMIN_ACCESS_CODE` como segredo do ambiente de produção. Esse valor substitui `local-demo`, que funciona somente em endereços locais. A publicação e a criação do D1 remoto ainda não foram executadas.

Para ativar o WhatsApp real, copie as chaves documentadas em `.env.example` para os segredos do ambiente. Os modelos `pedido_confirmado` e `pedido_saiu_entrega` precisam existir e estar aprovados no WhatsApp Manager. Sem as credenciais, o projeto registra as mensagens em modo de simulação sem transmiti-las.

O envio de fotos próprias dos produtos ainda não usa armazenamento R2; por enquanto o painel aceita uma URL de imagem. Pagamento on-line fica para uma próxima etapa.

## Estrutura principal

- `app/page.tsx`: loja pública;
- `app/gestor/page.tsx`: aplicativo administrativo;
- `app/api`: API pública e rotas protegidas do gestor;
- `db/schema.ts`: estrutura do banco;
- `drizzle`: migrações;
- `lib/admin-auth.ts`: ativação e sessão do gestor.
- `lib/whatsapp.ts`: montagem e envio das notificações pela API oficial da Meta.
