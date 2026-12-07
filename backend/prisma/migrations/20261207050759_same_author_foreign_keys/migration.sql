-- DropForeignKey
ALTER TABLE "articles" DROP CONSTRAINT "articles_parent_id_fkey";

-- DropForeignKey
ALTER TABLE "articles" DROP CONSTRAINT "articles_section_id_fkey";

-- CreateIndex
CREATE UNIQUE INDEX "sections_id_author_id_key" ON "sections"("id", "author_id");

-- CreateIndex
CREATE UNIQUE INDEX "articles_id_author_id_key" ON "articles"("id", "author_id");

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_parent_id_author_id_fkey" FOREIGN KEY ("parent_id", "author_id") REFERENCES "articles"("id", "author_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_section_id_author_id_fkey" FOREIGN KEY ("section_id", "author_id") REFERENCES "sections"("id", "author_id") ON DELETE CASCADE ON UPDATE CASCADE;

