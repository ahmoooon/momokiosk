import { MAX_OPEN_REQUESTS, type RequestCategory, type ValidRequest } from '../rules/requests.ts';
import { getServiceClient } from './client.ts';
import type { WorkStatus } from './status.ts';

/** A guest's service request as the kiosk, room page and staff queue show it (M2 spec §6.2). */
export type ServiceRequest = {
  id: string;
  category: RequestCategory;
  quantity: number | null;
  notes: string | null;
  status: WorkStatus;
  createdAt: string;
  updatedAt: string;
};

export const REQUEST_COLUMNS = 'id, category, quantity, notes, status, created_at, updated_at';

export type RequestRow = {
  id: string;
  category: string;
  quantity: number | null;
  notes: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

export function toServiceRequest(row: RequestRow): ServiceRequest {
  return {
    id: row.id,
    category: row.category as RequestCategory,
    quantity: row.quantity,
    notes: row.notes,
    status: row.status as WorkStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function findByClientKey(reservationId: string, clientKey: string): Promise<ServiceRequest | null> {
  const { data, error } = await getServiceClient()
    .from('service_requests')
    .select(REQUEST_COLUMNS)
    .eq('reservation_id', reservationId)
    .eq('client_key', clientKey)
    .maybeSingle();
  if (error) throw new Error(`request lookup failed: ${error.code}`);
  return data ? toServiceRequest(data) : null;
}

/**
 * Creates a pending request. A repeated `clientKey` for the same stay returns
 * the existing request (double tap, lost response). Refuses past
 * MAX_OPEN_REQUESTS open (pending or in progress) requests.
 */
export async function createRequest(
  reservationId: string,
  value: ValidRequest,
  clientKey: string,
): Promise<{ ok: true; created: boolean; request: ServiceRequest } | { ok: false; error: 'too_many_open' }> {
  const existing = await findByClientKey(reservationId, clientKey);
  if (existing) return { ok: true, created: false, request: existing };

  const db = getServiceClient();
  const { count, error: countError } = await db
    .from('service_requests')
    .select('id', { count: 'exact', head: true })
    .eq('reservation_id', reservationId)
    .in('status', ['pending', 'in_progress']);
  if (countError) throw new Error(`open request count failed: ${countError.code}`);
  if ((count ?? 0) >= MAX_OPEN_REQUESTS) return { ok: false, error: 'too_many_open' };

  const { data, error } = await db
    .from('service_requests')
    .insert({ reservation_id: reservationId, category: value.category, quantity: value.quantity, notes: value.notes, client_key: clientKey })
    .select(REQUEST_COLUMNS)
    .single();
  if (error?.code === '23505') {
    // Lost a race with the same key: return the winner.
    const winner = await findByClientKey(reservationId, clientKey);
    if (winner) return { ok: true, created: false, request: winner };
  }
  if (error) throw new Error(`request insert failed: ${error.code}`);
  return { ok: true, created: true, request: toServiceRequest(data) };
}

export async function listRequestsForStay(reservationId: string): Promise<ServiceRequest[]> {
  const { data, error } = await getServiceClient()
    .from('service_requests')
    .select(REQUEST_COLUMNS)
    .eq('reservation_id', reservationId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(`request list failed: ${error.code}`);
  return data.map(toServiceRequest);
}
