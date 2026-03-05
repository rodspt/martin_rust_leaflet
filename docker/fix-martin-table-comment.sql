-- =============================================================================
-- fix-martin-table-comment.sql
-- Execute no banco remoto para corrigir o erro "expected value at line 1 column 1"
-- Martin espera que comentários de tabela sejam JSON válido para merge no TileJSON.
-- =============================================================================

-- Corrige comentário da tabela dm_car (JSON válido)
COMMENT ON TABLE dw.dm_car IS '{"description": "Cadastro Ambiental Rural (CAR) - geometrias de imóveis"}';

-- Se existir função dm_car_mvt no schema public, corrige o comentário também
-- (descomente se necessário)
-- COMMENT ON FUNCTION public.dm_car_mvt(INT, INT, INT) IS '{"description": "Função MVT para tiles CAR"}';
