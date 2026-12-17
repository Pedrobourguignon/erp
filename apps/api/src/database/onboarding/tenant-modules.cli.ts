import { TENANT_MODULES } from '@erp/constants';
import { PrismaClient } from '@prisma/client';

import { TenantModulesError, setTenantModules, type SetTenantModulesInput } from './tenant-modules';

const USAGE = `Uso:
  npm run tenant:modules -w @erp/api -- --tenant <id ou CNPJ> [--enable cashback] [--disable cashback]

Sem --enable/--disable, só mostra os módulos da empresa.
Vários módulos: separe por vírgula. Módulos: ${TENANT_MODULES.join(', ')}.
A mudança vale na próxima tela que a empresa abrir.`;

const FLAGS = ['tenant', 'enable', 'disable'];

function parseArgs(argv: string[]): SetTenantModulesInput {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, '');
    const value = argv[i + 1];
    if (!argv[i].startsWith('--') || !FLAGS.includes(key) || value === undefined) {
      throw new TenantModulesError(`Argumento inválido: ${argv[i]}`);
    }
    args[key] = value;
  }
  if (!args.tenant) {throw new TenantModulesError('Falta --tenant');}
  const list = (value?: string) => (value ? value.split(',').filter((v) => v.trim()) : []);
  return { tenant: args.tenant, enable: list(args.enable), disable: list(args.disable) };
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await setTenantModules(prisma, parseArgs(process.argv.slice(2)));
    const modules = result.modules.length > 0 ? result.modules.join(', ') : '(nenhum)';
    process.stdout.write(`${result.name} (${result.tenantId})\n  Módulos: ${modules}\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  if (error instanceof TenantModulesError) {
    process.stderr.write(`${error.message}\n\n${USAGE}\n`);
  } else {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  }
  process.exit(1);
});
