-- DropIndex
DROP INDEX "articles_author_id_updated_at_idx";

-- CreateIndex
CREATE INDEX "articles_author_id_created_at_idx" ON "articles"("author_id", "created_at" DESC);
