ALTER TABLE public.movimentacoes_caixa
  ADD COLUMN IF NOT EXISTS categoria text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'movimentacoes_caixa_categoria_len'
  ) THEN
    ALTER TABLE public.movimentacoes_caixa
      ADD CONSTRAINT movimentacoes_caixa_categoria_len
      CHECK (categoria IS NULL OR char_length(categoria) <= 40);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_mov_caixa_tenant_criado
  ON public.movimentacoes_caixa (tenant_id, criado_em DESC);