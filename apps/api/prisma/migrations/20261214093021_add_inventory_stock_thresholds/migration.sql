-- DropForeignKey
ALTER TABLE "InventoryItem" DROP CONSTRAINT "InventoryItem_householdId_fkey";

-- DropIndex
DROP INDEX "InventoryItem_householdId_productId_key";

-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "minimumStock" DECIMAL(10,3) NOT NULL DEFAULT 1,
ADD COLUMN     "targetStock" DECIMAL(10,3) NOT NULL DEFAULT 5;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
