-- AlterTable
ALTER TABLE "articles" ADD COLUMN     "parent_id" INTEGER;

-- CreateIndex
CREATE INDEX "articles_parent_id_idx" ON "articles"("parent_id");

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
