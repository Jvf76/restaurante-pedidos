-- Demo bootstrap for a FRESH local database only (after migrations 0000–0004).
-- The run is claimed only when the database is still exactly what migrations 0000–0004 produce:
--   * no rows in any table this file writes (categories, products, option groups/options, relations, delivery
--     zones, coupons, opening hours) and no orders;
--   * every store setting still equal to its column default (any manager change, e.g. closing the store or a
--     minimum order, blocks the run);
--   * side options limited to the fixed pair and the two defaults migration 0004 may create, all active.
-- This file then fills the settings with demo store details.
-- Any seeded, upgraded, customized or real database is left untouched, so re-running this file never restores
-- deleted rows, attaches demo options to existing products or overwrites manager edits.
-- An interrupted run stays 'running' and can simply be repeated.

INSERT OR IGNORE INTO demo_seed_state (id, state)
SELECT 1, 'running'
WHERE NOT EXISTS (SELECT 1 FROM categories) AND NOT EXISTS (SELECT 1 FROM products) AND NOT EXISTS (SELECT 1 FROM orders)
  AND NOT EXISTS (SELECT 1 FROM product_option_groups) AND NOT EXISTS (SELECT 1 FROM product_options)
  AND NOT EXISTS (SELECT 1 FROM product_relations) AND NOT EXISTS (SELECT 1 FROM delivery_zones)
  AND NOT EXISTS (SELECT 1 FROM coupons) AND NOT EXISTS (SELECT 1 FROM opening_hours)
  AND NOT EXISTS (SELECT 1 FROM restaurant_settings WHERE NOT (
    id = 1 AND name = 'Sabor da Casa' AND phone = '' AND address = '' AND is_open = 1 AND minimum_order_cents = 0
    AND estimated_min_minutes = 25 AND estimated_max_minutes = 40 AND pickup_min_minutes = 15 AND pickup_max_minutes = 25
    AND payment_methods = '["pix","credit","debit","cash"]' AND loyalty_enabled = 1 AND loyalty_points_per_real = 1))
  AND NOT EXISTS (SELECT 1 FROM side_options WHERE active = 0 OR NOT (
    (fixed = 1 AND ((id = 1 AND kind = 'rice' AND name = 'Arroz branco') OR (id = 2 AND kind = 'bean' AND name = 'Feijão de caldo')))
    OR (fixed = 0 AND ((kind = 'rice' AND name = 'Arroz à grega') OR (kind = 'bean' AND name = 'Feijão tropeiro')))));

INSERT OR IGNORE INTO categories (id, name, sort_order, active) SELECT * FROM (VALUES
  (1, 'Mais pedidos', 1, 1),
  (2, 'Pratos', 2, 1),
  (3, 'Lanches', 3, 1),
  (4, 'Porções', 4, 1),
  (5, 'Bebidas', 5, 1),
  (6, 'Sobremesas', 6, 1))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

-- Executivo da Casa and Frango Crocante are the demo meals whose description includes both rice and beans.
INSERT OR IGNORE INTO products (id, category_id, name, description, price_cents, compare_at_price_cents, visual, available, sort_order, daily_sides_enabled) SELECT * FROM (VALUES
  (1, 1, 'Executivo da Casa', 'Arroz, feijão cremoso, bife acebolado, ovo e salada fresca.', 3290, 3690, 'linear-gradient(145deg,#ddad62,#85512d)', 1, 1, 1),
  (2, 1, 'Frango Crocante', 'Filé de frango empanado, arroz, feijão, fritas e molho especial.', 3090, 3390, 'linear-gradient(145deg,#f0be5e,#a96424)', 1, 2, 1),
  (3, 2, 'Parmegiana Artesanal', 'Carne empanada, molho de tomate, queijo gratinado, arroz e fritas.', 3990, NULL, 'linear-gradient(145deg,#cf563c,#7b3426)', 1, 1, 0),
  (4, 2, 'Tilápia Grelhada', 'Filé de tilápia, arroz com brócolis, legumes e molho de ervas.', 4190, NULL, 'linear-gradient(145deg,#e7c680,#5c9077)', 1, 2, 0),
  (5, 2, 'Feijoada da Casa', 'Feijoada completa, arroz, couve, farofa e laranja.', 3890, NULL, 'linear-gradient(145deg,#5b352b,#bd722f)', 1, 3, 0),
  (6, 3, 'X-Salada Especial', 'Pão brioche, carne 160g, queijo, salada e maionese da casa.', 2790, NULL, 'linear-gradient(145deg,#e7a742,#744023)', 1, 1, 0),
  (7, 3, 'Sanduíche de Frango', 'Frango desfiado, queijo, cenoura, alface e creme de ervas.', 2490, NULL, 'linear-gradient(145deg,#e3bd6a,#688246)', 1, 2, 0),
  (8, 4, 'Batata da Casa', 'Batata crocante com parmesão, páprica e maionese verde.', 2400, NULL, 'linear-gradient(145deg,#f4ca57,#bd6929)', 1, 1, 0),
  (9, 4, 'Iscas de Frango', 'Iscas empanadas acompanhadas de molho rosé artesanal.', 3190, NULL, 'linear-gradient(145deg,#eaa54e,#9b4d2a)', 1, 2, 0),
  (10, 5, 'Limonada da Casa', 'Limão, hortelã e um toque de açúcar. Copo de 500 ml.', 990, NULL, 'linear-gradient(145deg,#b9d96a,#4f8f60)', 1, 1, 0),
  (11, 5, 'Refrigerante Lata', 'Escolha o sabor na observação. Lata de 350 ml.', 700, NULL, 'linear-gradient(145deg,#e4583f,#79302f)', 1, 2, 0),
  (12, 6, 'Pudim de Leite', 'Fatia generosa do nosso pudim cremoso com calda de caramelo.', 1290, NULL, 'linear-gradient(145deg,#f0d18a,#b56e32)', 1, 1, 0))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

INSERT OR IGNORE INTO delivery_zones (id, name, fee_cents, estimated_minutes, active) SELECT * FROM (VALUES
  (1, 'Centro', 500, 25, 1),
  (2, 'Jardim', 700, 35, 1),
  (3, 'Vila Nova', 800, 40, 1))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

INSERT OR IGNORE INTO product_option_groups (id, product_id, name, required, min_selections, max_selections, sort_order) SELECT * FROM (VALUES
  (1, 1, 'Escolha o ponto da carne', 1, 1, 1, 1),
  (2, 1, 'Adicionais', 0, 0, 3, 2),
  (3, 6, 'Adicionais', 0, 0, 3, 1),
  (4, 11, 'Escolha o sabor', 1, 1, 1, 1))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

INSERT OR IGNORE INTO product_options (id, group_id, name, price_delta_cents, active, sort_order) SELECT * FROM (VALUES
  (1, 1, 'Ao ponto', 0, 1, 1), (2, 1, 'Bem passada', 0, 1, 2),
  (3, 2, 'Ovo extra', 300, 1, 1), (4, 2, 'Batata extra', 600, 1, 2), (5, 2, 'Bacon crocante', 500, 1, 3),
  (6, 3, 'Bacon', 500, 1, 1), (7, 3, 'Carne extra', 900, 1, 2), (8, 3, 'Queijo extra', 350, 1, 3),
  (9, 4, 'Cola', 0, 1, 1), (10, 4, 'Guaraná', 0, 1, 2), (11, 4, 'Laranja', 0, 1, 3))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

INSERT OR IGNORE INTO product_relations (product_id, related_product_id, sort_order) SELECT * FROM (VALUES
  (1, 10, 1), (1, 12, 2), (2, 10, 1), (3, 10, 1), (6, 8, 1), (6, 11, 2), (8, 11, 1))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

INSERT OR IGNORE INTO coupons (id, code, type, value, minimum_subtotal_cents, active) SELECT * FROM (VALUES
  (1, 'BEMVINDO10', 'percent', 10, 2500, 1),
  (2, 'CASA5', 'fixed', 500, 4000, 1))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

INSERT OR IGNORE INTO opening_hours (id, weekday, start_minute, end_minute, active) SELECT * FROM (VALUES
  (1, 0, 660, 1350, 1), (2, 1, 660, 1350, 1), (3, 2, 660, 1350, 1),
  (4, 3, 660, 1350, 1), (5, 4, 660, 1350, 1), (6, 5, 660, 1380, 1), (7, 6, 660, 1380, 1))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

-- Extra demo varieties. Migration 0004 already created Arroz à grega and Feijão tropeiro.
INSERT OR IGNORE INTO side_options (kind, name, fixed, active, sort_order) SELECT * FROM (VALUES
  ('rice', 'Arroz à grega', 0, 1, 1),
  ('rice', 'Arroz integral', 0, 1, 2),
  ('bean', 'Feijão tropeiro', 0, 1, 1),
  ('bean', 'Feijão preto', 0, 1, 2))
WHERE EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

-- Demo store details. The settings row and the daily alternatives come from migration 0004.
INSERT OR IGNORE INTO restaurant_settings (id) VALUES (1);
UPDATE restaurant_settings SET name = 'Sabor da Casa', phone = '(11) 99999-9999', address = 'Rua das Palmeiras, 120 · Centro', is_open = 1, minimum_order_cents = 2000, estimated_min_minutes = 25, estimated_max_minutes = 40,
  daily_rice_option_id = COALESCE(daily_rice_option_id, (SELECT id FROM side_options WHERE kind = 'rice' AND fixed = 0 AND active = 1 ORDER BY sort_order, id LIMIT 1)),
  daily_bean_option_id = COALESCE(daily_bean_option_id, (SELECT id FROM side_options WHERE kind = 'bean' AND fixed = 0 AND active = 1 ORDER BY sort_order, id LIMIT 1))
WHERE id = 1 AND EXISTS (SELECT 1 FROM demo_seed_state WHERE id = 1 AND state = 'running');

UPDATE demo_seed_state SET state = 'done', updated_at = CURRENT_TIMESTAMP WHERE id = 1 AND state = 'running';
