import type { JwtSignOptions } from '@nestjs/jwt';

/**
 * Validade aceita pelo `jsonwebtoken`: segundos (número) ou texto no formato do `ms`
 * (`'15m'`, `'24h'`, `'7d'`). Desde o `@nestjs/jwt` 11 uma `string` qualquer não é aceita.
 */
export type JwtExpiresIn = NonNullable<JwtSignOptions['expiresIn']>;
