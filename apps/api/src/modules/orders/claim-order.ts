import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

interface LoadedOrder {
  id: string;
  updatedAt: Date;
}

/**
 * Primeiro passo de quem muda um pedido já carregado: só segue se ninguém mexeu
 * nele desde a leitura. Sem isto, um clique duplo em "Estornar" lançava dois
 * reembolsos e devolvia o estoque duas vezes.
 */
export async function claimOrder(
  tx: Prisma.TransactionClient,
  tenantId: string,
  order: LoadedOrder,
): Promise<void> {
  const { count } = await tx.order.updateMany({
    where: { id: order.id, tenantId, updatedAt: order.updatedAt },
    data: { updatedAt: new Date() },
  });
  if (count === 0) {
    throw new ConflictException(
      'Este pedido acabou de ser alterado em outra tela. Atualize a página e confira antes de tentar de novo.',
    );
  }
}
