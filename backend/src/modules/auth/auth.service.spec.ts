import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { SupabaseService } from '../../supabase/supabase.service';

describe('AuthService', () => {
  let service: AuthService;
  const isolated = { auth: { signUp: jest.fn(), signInWithPassword: jest.fn() } };
  const client = {
    auth: {
      signUp: jest.fn(), signInWithPassword: jest.fn(),
      getUser: jest.fn(), getClaims: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: SupabaseService,
          useValue: { client, createIsolatedClient: () => isolated },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns aal only after user and verified JWT claims agree', async () => {
    client.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1', app_metadata: { role: 'admin' } } }, error: null });
    client.auth.getClaims.mockResolvedValue({ data: { claims: { sub: 'user-1', aal: 'aal2' } }, error: null });
    await expect(service.validateToken('verified-token')).resolves.toMatchObject({ id: 'user-1', aal: 'aal2' });
    expect(client.auth.getClaims).toHaveBeenCalledWith('verified-token');
  });

  it('rejects claims that failed verification or belong to another subject', async () => {
    client.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
    client.auth.getClaims.mockResolvedValueOnce({ data: null, error: new Error('invalid') })
      .mockResolvedValueOnce({ data: { claims: { sub: 'other-user', aal: 'aal2' } }, error: null });
    await expect(service.validateToken('invalid-token')).rejects.toThrow('Invalid or expired token');
    await expect(service.validateToken('mismatched-token')).rejects.toThrow('Invalid or expired token');
  });

  it('signs in on an isolated client, never on the shared token-checking client', async () => {
    isolated.auth.signInWithPassword.mockResolvedValue({ data: { session: { access_token: 't' } }, error: null });
    await expect(service.login('a@example.test', 'password123')).resolves.toEqual({ session: { access_token: 't' } });
    expect(isolated.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@example.test', password: 'password123' });
    expect(client.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('rejects bad credentials with a generic message', async () => {
    isolated.auth.signInWithPassword.mockResolvedValue({ data: {}, error: new Error('Invalid login credentials') });
    await expect(service.login('a@example.test', 'wrong')).rejects.toThrow('Identifiants ou email invalides');
  });
});
