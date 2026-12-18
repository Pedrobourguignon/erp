-- Prisma 6: no PostgreSQL, a tabela de uma relação muitos-para-muitos implícita passa a ter
-- chave primária (A, B) no lugar do índice único. Mesmo conteúdo, nenhuma linha muda.
-- https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-6

-- AlterTable
ALTER TABLE "_PaymentConditionToPaymentMethod" ADD CONSTRAINT "_PaymentConditionToPaymentMethod_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_PaymentConditionToPaymentMethod_AB_unique";
