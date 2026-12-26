export interface User {
  id: number;
  username: string;
  email: string | null;
  role: 'root' | 'admin' | 'operador' | 'auditor' | 'demo';
  mustChangePassword: boolean;
  loginAttempts: number;
  lockedUntil: string | null;
}

export interface UserFormData {
  username: string;
  email: string;
  password: string;
  role: 'root' | 'admin' | 'operador' | 'auditor' | 'demo';
}

export interface AuditLog {
  id: number;
  userId: number;
  username: string;
  action: string;
  entity: string;
  entityId: string;
  details: string | null;
  createdAt: string;
}
