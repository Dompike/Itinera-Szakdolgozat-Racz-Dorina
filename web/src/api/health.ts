import { apiFetch } from './client.ts';

/** A GET /api/health válaszának alakja (backend/src/routes/health.ts). */
export type HealthResponse = {
  status: 'ok' | 'error';
  database: 'ok' | 'unreachable';
};

export function getHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>('/api/health');
}
