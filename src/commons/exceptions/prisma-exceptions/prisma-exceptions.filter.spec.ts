import { ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { Prisma } from 'src/prisma/generated-client.js';
import { PrismaExceptionsFilter } from './prisma-exceptions.filter.js';

const criarHost = () => {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({
        url: '/pessoa-visitante/1',
        method: 'GET',
      }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
};

describe('PrismaExceptionsFilter', () => {
  it("traduz P2025 de pessoaVisitante para 'Pessoa Visitante'", () => {
    const filter = new PrismaExceptionsFilter();
    const { host, status, json } = criarHost();
    const exception = new Prisma.PrismaClientKnownRequestError(
      'An operation failed because it depends on one or more records that were required but not found.',
      {
        code: 'P2025',
        clientVersion: '7.10.1',
        meta: { modelName: 'pessoaVisitante' },
      },
    );

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        message: "O registro de 'Pessoa Visitante' não foi encontrado.",
      }),
    );
  });

  it.each([
    ['bispo', 'Bispo'],
    ['presbitero', 'Presbítero'],
  ])('traduz P2025 de %s para %s', (modelName, nome) => {
    const filter = new PrismaExceptionsFilter();
    const { host, status, json } = criarHost();
    const exception = new Prisma.PrismaClientKnownRequestError(
      'An operation failed because it depends on one or more records that were required but not found.',
      {
        code: 'P2025',
        clientVersion: '7.10.1',
        meta: { modelName },
      },
    );

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        message: `O registro de '${nome}' não foi encontrado.`,
      }),
    );
  });
});
