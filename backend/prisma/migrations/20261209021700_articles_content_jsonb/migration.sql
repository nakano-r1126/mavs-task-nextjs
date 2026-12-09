-- 本文（articles.content）の型を TEXT から JSONB に変える
--
-- Prisma が作る SQL は「列を消して作り直す」形で、本文がすべて消えるため、中身を変換する形に手で書き換えた
-- （このリポジトリは生の SQL を書かない方針だが、型の変換は Prisma の書き方ではできないので、マイグレーションの中だけで行う）
--
-- 変換のルール
-- - 空・空白だけの本文 → 空の配列 []
-- - ブロックの配列（JSON として読めて、配列で、どの要素も type の文字列を持つオブジェクト。今の保存の形）→ そのまま
-- - それ以外（前の保存の形のマークダウン、普通の文章、ブロックの形でない JSON）→ JSON の文字列（"…"）にして残す。画面は普通の文章・マークダウンとして読む
--   （「[1, 2, 3]」だけの本文のように、JSON の配列として読めてもブロックでないものを配列で移すと、API がブロックとして返せないため）
--
-- マークダウンは「[リンク](URL)」のように [ で始まることがあり、そのまま ::jsonb にすると失敗して止まる。
-- そのため、ブロックの配列として読めなければ NULL を返す一時的な関数で確かめてから変換する（最後に消す）

CREATE FUNCTION "articles_content_blocks_or_null"(value TEXT) RETURNS JSONB AS $$
DECLARE
  parsed JSONB;
BEGIN
  parsed := value::JSONB;
  IF jsonb_typeof(parsed) <> 'array' THEN
    RETURN NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(parsed) AS block
    WHERE jsonb_typeof(block) <> 'object' OR jsonb_typeof(block -> 'type') IS DISTINCT FROM 'string'
  ) THEN
    RETURN NULL;
  END IF;
  RETURN parsed;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

ALTER TABLE "articles" ALTER COLUMN "content" TYPE JSONB USING (
  CASE
    WHEN btrim("content") = '' THEN '[]'::JSONB
    ELSE COALESCE("articles_content_blocks_or_null"("content"), to_jsonb("content"))
  END
);

DROP FUNCTION "articles_content_blocks_or_null"(TEXT);
