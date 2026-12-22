export type User = {
  id: number;
  name: string;
  email: string;
  roleName: string;
  canAccessApplications: boolean;
  canAccessLogs: boolean;
  canAccessUsers: boolean;
};
export type ManagedUser = User & {
  isActive: boolean;
  createdAt: string;
};
export type Application = {
  id: number;
  name: string;
  path: string;
  created_at?: string;
  updated_at?: string;
};
export type LogFile = { name: string; size: number; modifiedAt: string };
export type LogContent = LogFile & {
  content: string;
  startOffset: number;
  endOffset: number;
  hasEarlier: boolean;
};
export type JsonResponse = Record<string, unknown>;
