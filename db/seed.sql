INSERT OR IGNORE INTO restaurant_settings (id, name, phone, address, is_open, minimum_order_cents, estimated_min_minutes, estimated_max_minutes)
VALUES (1, 'Sabor da Casa', '(11) 99999-9999', 'Rua das Palmeiras, 120 · Centro', 1, 2000, 25, 40);

INSERT OR IGNORE INTO categories (id, name, sort_order, active) VALUES
  (1, 'Mais pedidos', 1, 1),
  (2, 'Pratos', 2, 1),
  (3, 'Lanches', 3, 1),
  (4, 'Porções', 4, 1),
  (5, 'Bebidas', 5, 1),
  (6, 'Sobremesas', 6, 1);

INSERT OR IGNORE INTO products (id, category_id, name, description, price_cents, visual, available, sort_order) VALUES
  (1, 1, 'Executivo da Casa', 'Arroz, feijão cremoso, bife acebolado, ovo e salada fresca.', 3290, 'linear-gradient(145deg,#ddad62,#85512d)', 1, 1),
  (2, 1, 'Frango Crocante', 'Filé de frango empanado, arroz, feijão, fritas e molho especial.', 3090, 'linear-gradient(145deg,#f0be5e,#a96424)', 1, 2),
  (3, 2, 'Parmegiana Artesanal', 'Carne empanada, molho de tomate, queijo gratinado, arroz e fritas.', 3990, 'linear-gradient(145deg,#cf563c,#7b3426)', 1, 1),
  (4, 2, 'Tilápia Grelhada', 'Filé de tilápia, arroz com brócolis, legumes e molho de ervas.', 4190, 'linear-gradient(145deg,#e7c680,#5c9077)', 1, 2),
  (5, 2, 'Feijoada da Casa', 'Feijoada completa, arroz, couve, farofa e laranja.', 3890, 'linear-gradient(145deg,#5b352b,#bd722f)', 1, 3),
  (6, 3, 'X-Salada Especial', 'Pão brioche, carne 160g, queijo, salada e maionese da casa.', 2790, 'linear-gradient(145deg,#e7a742,#744023)', 1, 1),
  (7, 3, 'Sanduíche de Frango', 'Frango desfiado, queijo, cenoura, alface e creme de ervas.', 2490, 'linear-gradient(145deg,#e3bd6a,#688246)', 1, 2),
  (8, 4, 'Batata da Casa', 'Batata crocante com parmesão, páprica e maionese verde.', 2400, 'linear-gradient(145deg,#f4ca57,#bd6929)', 1, 1),
  (9, 4, 'Iscas de Frango', 'Iscas empanadas acompanhadas de molho rosé artesanal.', 3190, 'linear-gradient(145deg,#eaa54e,#9b4d2a)', 1, 2),
  (10, 5, 'Limonada da Casa', 'Limão, hortelã e um toque de açúcar. Copo de 500 ml.', 990, 'linear-gradient(145deg,#b9d96a,#4f8f60)', 1, 1),
  (11, 5, 'Refrigerante Lata', 'Escolha o sabor na observação. Lata de 350 ml.', 700, 'linear-gradient(145deg,#e4583f,#79302f)', 1, 2),
  (12, 6, 'Pudim de Leite', 'Fatia generosa do nosso pudim cremoso com calda de caramelo.', 1290, 'linear-gradient(145deg,#f0d18a,#b56e32)', 1, 1);

INSERT OR IGNORE INTO delivery_zones (id, name, fee_cents, estimated_minutes, active) VALUES
  (1, 'Centro', 500, 25, 1),
  (2, 'Jardim', 700, 35, 1),
  (3, 'Vila Nova', 800, 40, 1);

UPDATE products SET compare_at_price_cents = 3690 WHERE id = 1;
UPDATE products SET compare_at_price_cents = 3390 WHERE id = 2;

INSERT OR IGNORE INTO product_option_groups (id, product_id, name, required, min_selections, max_selections, sort_order) VALUES
  (1, 1, 'Escolha o ponto da carne', 1, 1, 1, 1),
  (2, 1, 'Adicionais', 0, 0, 3, 2),
  (3, 6, 'Adicionais', 0, 0, 3, 1),
  (4, 11, 'Escolha o sabor', 1, 1, 1, 1);

INSERT OR IGNORE INTO product_options (id, group_id, name, price_delta_cents, active, sort_order) VALUES
  (1, 1, 'Ao ponto', 0, 1, 1), (2, 1, 'Bem passada', 0, 1, 2),
  (3, 2, 'Ovo extra', 300, 1, 1), (4, 2, 'Batata extra', 600, 1, 2), (5, 2, 'Bacon crocante', 500, 1, 3),
  (6, 3, 'Bacon', 500, 1, 1), (7, 3, 'Carne extra', 900, 1, 2), (8, 3, 'Queijo extra', 350, 1, 3),
  (9, 4, 'Cola', 0, 1, 1), (10, 4, 'Guaraná', 0, 1, 2), (11, 4, 'Laranja', 0, 1, 3);

INSERT OR IGNORE INTO product_relations (product_id, related_product_id, sort_order) VALUES
  (1, 10, 1), (1, 12, 2), (2, 10, 1), (3, 10, 1), (6, 8, 1), (6, 11, 2), (8, 11, 1);

INSERT OR IGNORE INTO coupons (id, code, type, value, minimum_subtotal_cents, active) VALUES
  (1, 'BEMVINDO10', 'percent', 10, 2500, 1),
  (2, 'CASA5', 'fixed', 500, 4000, 1);

INSERT OR IGNORE INTO opening_hours (id, weekday, start_minute, end_minute, active) VALUES
  (1, 0, 660, 1350, 1), (2, 1, 660, 1350, 1), (3, 2, 660, 1350, 1),
  (4, 3, 660, 1350, 1), (5, 4, 660, 1350, 1), (6, 5, 660, 1380, 1), (7, 6, 660, 1380, 1);
