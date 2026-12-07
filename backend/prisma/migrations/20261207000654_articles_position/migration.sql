-- DropIndex
DROP INDEX "articles_author_id_created_at_idx";

-- AlterTable
ALTER TABLE "articles" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "articles_author_id_position_created_at_idx" ON "articles"("author_id", "position", "created_at" DESC);
