-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_brandId_fkey";

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;
