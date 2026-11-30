import { ArgumentsHost, BadRequestException, HttpStatus, NotFoundException } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception-filter';

type MockResponse = {
  status: jest.Mock;
  json: jest.Mock;
};

function createMockHost(): {
  host: ArgumentsHost;
  response: MockResponse;
  request: { url: string; path: string; method: string; headers: Record<string, string> };
} {
  const response: MockResponse = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const request = { url: '/legal-cases?token=redacted', path: '/legal-cases', method: 'GET', headers: {} };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, response, request };
}

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  it('translate une HttpException avec son statut et son message', () => {
    const { host, response } = createMockHost();
    filter.catch(new NotFoundException('Legal case not found'), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    const body = response.json.mock.calls[0][0];
    expect(body.statusCode).toBe(404);
    expect(body.message).toBe('Legal case not found');
    expect(body.timestamp).toBeDefined();
    expect(body.path).toBe('/legal-cases');
    expect(body.correlationId).toBeUndefined();
  });

  it('préserve les messages de validation (tableau) du ValidationPipe', () => {
    const { host, response } = createMockHost();
    filter.catch(new BadRequestException(['description must be longer than 20 characters']), host);

    const body = response.json.mock.calls[0][0];
    expect(body.statusCode).toBe(400);
    expect(Array.isArray(body.message)).toBe(true);
  });

  it('retourne un message générique sans stack ni SQL pour une erreur inattendue', () => {
    const { host, response } = createMockHost();
    const consoleError = jest.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);
    filter.catch(new Error('SELECT * FROM secret'), host);

    expect(response.status).toHaveBeenCalledWith(500);
    const body = response.json.mock.calls[0][0];
    expect(body.statusCode).toBe(500);
    expect(body.message).toBe('Internal server error');
    expect(body.correlationId).toBeDefined();
    expect(JSON.stringify(body)).not.toContain('SELECT * FROM secret');
    expect(consoleError).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });
});
