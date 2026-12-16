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
- modo local de simulação e histórico de tentativas de envio;
- arroz e feijão do dia: em cada grupo, uma opção fixa (arroz branco ou feijão de caldo) e uma alternativa diária definida no gestor, escolhidas sem custo nos pratos habilitados.

## Executar localmente

Requisitos: Node.js 22.13 ou superior.

```powershell
npm install
npm run build
```

O banco local fica em `.wrangler/state`. Há três situações diferentes; use somente a que corresponde ao seu banco.

### Banco novo com dados de demonstração

Aplique as migrações na ordem e, por último, a carga de demonstração.

```powershell
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_great_absorbing_man.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_complete_ordering.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_whatsapp_notifications.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0003_daily_sides.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0004_daily_sides_defaults.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file db/seed.sql
```

`db/seed.sql` só grava dados em um banco exatamente como as migrações deixam: sem pedidos, sem nenhum dado de cardápio, bairros, cupons ou horários, com todas as configurações da loja no padrão e sem variedades de arroz e feijão além das criadas pela migração. Qualquer ajuste feito antes (por exemplo, fechar a loja ou definir um pedido mínimo) impede a carga, sem criar registro em `demo_seed_state`. Esse registro só é criado quando a carga de demonstração atende às condições e é iniciada. Em qualquer banco já preparado, inclusive se for executado de novo, ele não altera nada: produtos, preços, ofertas, variedades, escolhas do dia e exclusões feitas no gestor são preservados.

### Atualizar um banco existente (ORD-002)

Um banco criado antes do ORD-002 já tem as migrações `0000` a `0002` e dados reais ou personalizados. Aplique somente as duas migrações novas. **Não execute `db/seed.sql` nesse caso.**

```powershell
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0003_daily_sides.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0004_daily_sides_defaults.sql
```

- `0003` cria `side_options` com Arroz branco e Feijão de caldo fixos, as colunas da alternativa do dia em `restaurant_settings`, a marcação `daily_sides_enabled` em `products` (desligada) e os nomes escolhidos (`rice_choice`, `bean_choice`) em `order_items`. Itens de pedidos antigos ficam com esses campos vazios.
- `0004` cria a linha de configurações da loja, se faltar, e garante uma alternativa ativa por grupo. Se o grupo não tiver nenhuma, cria Arroz à grega ou Feijão tropeiro e os define como alternativa do dia. O gestor pode cadastrar outras variedades, trocar a alternativa e depois excluir as criadas.
- Produtos, preços, ofertas, grupos de opções e histórico de pedidos não são alterados. Nenhum prato passa a oferecer a escolha automaticamente: habilite os pratos no editor de produtos do gestor.

### Recuperar um banco com a migração 0003 já aplicada

Se a `0003` já foi aplicada e uma alternativa do dia ficou vazia, pausada ou excluída, aplique `drizzle/0004_daily_sides_defaults.sql`. A migração pode ser repetida com segurança: só preenche o que está faltando ou inválido e mantém as escolhas válidas.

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
