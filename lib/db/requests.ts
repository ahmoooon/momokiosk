import { MAX_OPEN_REQUESTS, type RequestCategory, type ValidRequest } from '../rules/requests.ts';
import { getServiceClient } from './client.ts';
import { firstName } from './stay-rules.ts';
import { canTransition, REQUEST_TRANSITIONS, type WorkStatus } from './status.ts';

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

// Staff queue (M2 spec §6.5) -------------------------------------------------------

export type StaffRequestRow = ServiceRequest & { roomNumber: string; firstName: string };
export type StaffRequestFilter = 'open' | 'completed' | 'cancelled' | 'all';
export const STAFF_REQUEST_FILTERS: readonly StaffRequestFilter[] = ['open', 'completed', 'cancelled', 'all'];
const OPEN_STATUSES: WorkStatus[] = ['pending', 'in_progress'];

/** Every stay's requests for the staff queue, newest first. `open` = pending + in progress. */
export async function listRequestsForStaff(filter: StaffRequestFilter): Promise<StaffRequestRow[]> {
  let query = getServiceClient()
    .from('service_requests')
    .select(`${REQUEST_COLUMNS}, reservations(guest_name, rooms(number))`)
    .order('created_at', { ascending: false });
  if (filter === 'open') query = query.in('status', OPEN_STATUSES);
  else if (filter !== 'all') query = query.eq('status', filter);
  const { data, error } = await query;
  if (error) throw new Error(`staff request list failed: ${error.code}`);
  return data.map((row) => ({
    ...toServiceRequest(row),
    roomNumber: row.reservations?.rooms?.number ?? '',
    firstName: row.reservations ? firstName(row.reservations.guest_name) : '',
  }));
}

export async function countOpenRequests(): Promise<number> {
  const { count, error } = await getServiceClient()
    .from('service_requests')
    .select('id', { count: 'exact', head: true })
    .in('status', OPEN_STATUSES);
  if (error) throw new Error(`open request count failed: ${error.code}`);
  return count ?? 0;
}

/**
 * Moves a request from `from` to `to` only if it is still `from`
 * (compare-and-set), so two staff screens can't both act on the same state.
 */
export async function transitionRequest(
  id: string,
  from: WorkStatus,
  to: WorkStatus,
): Promise<'ok' | 'conflict' | 'invalid' | 'not_found'> {
  if (!canTransition(REQUEST_TRANSITIONS, from, to)) return 'invalid';
  const db = getServiceClient();
  const { data, error } = await db.from('service_requests').update({ status: to }).eq('id', id).eq('status', from).select('id');
  if (error) throw new Error(`request transition failed: ${error.code}`);
  if (data.length > 0) return 'ok';
  const { count, error: findError } = await db.from('service_requests').select('id', { count: 'exact', head: true }).eq('id', id);
  if (findError) throw new Error(`request lookup failed: ${findError.code}`);
  return count ? 'conflict' : 'not_found';
}
