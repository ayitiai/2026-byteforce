export interface AuthenticatedUser{
  id: string;
  email?: string;
  roles: string[];
  aal?: string;
  permissions?: string[];
}
