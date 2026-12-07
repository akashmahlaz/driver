import { API_URL } from './config';
import { authClient } from './auth-client';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the Muvx server with the signed-in driver's session cookie. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cookie = await authClient.getCookie();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}),
        ...(init.headers ?? {}),
      },
      // Cookies are sent by hand above; the native cookie jar must not add stale ones.
      credentials: 'omit',
    });
  } catch {
    throw new ApiError(0, "Can't reach Muvx. Check your connection.");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, body.error || `Request failed (${res.status})`);
  return body as T;
}

// ─── Shapes returned by /api/mobile/* ────────────────────────────────────

export interface TripStop {
  id: string;
  type: string;
  name: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  contactPhone: string | null;
  referenceNumber: string | null;
  instructions: string | null;
  appointmentStart: string | null;
  arrivedAt: string | null;
  departedAt: string | null;
}

export interface Trip {
  id: string;
  tripNumber: string;
  status: 'planned' | 'pending' | 'in_progress' | 'completed' | string;
  pickupAt: string | null;
  deliveryAt: string | null;
  totalMiles: number | null;
  truckNumber: string | null;
  trailerNumber: string | null;
  loadNumbers: string[];
  stops: TripStop[];
}

export interface LocationState {
  driverId: string;
  locationSharingEnabled: boolean;
  locationSharingUpdatedAt: string | null;
  lastLat: number | null;
  lastLng: number | null;
  lastLocationAt: string | null;
  activeTripId: string | null;
  activeTripNumber: string | null;
}

export interface Me {
  user: { id: string; name: string; email: string; image: string | null };
  workspace: { id: string; name: string; timeZone: string };
  driver: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    emergencyContact: string | null;
    emergencyPhone: string | null;
    status: string;
    cdlNumber: string | null;
    cdlState: string | null;
    cdlExpiry: string | null;
    medicalCertExpiry: string | null;
  };
  truck: { id: string; unitNumber: string; make: string | null; model: string | null } | null;
  location: LocationState | null;
  currentTrip: Trip | null;
  upcomingCount: number;
  documents: { total: number; expired: number; expiringSoon: number; pendingReview: number };
}

export interface DriverDocument {
  id: string;
  name: string;
  docType: string | null;
  status: string;
  uploadedAt: string;
  expiresAt: string | null;
  reviewNotes: string | null;
  mimeType: string | null;
}

export interface PayStub {
  id: string;
  periodStart: string | null;
  periodEnd: string | null;
  miles: number | null;
  gross: number;
  deductions: number;
  net: number;
  paidDate: string | null;
}

export const getMe = () => api<Me>('/api/mobile/me');
export const updateMe = (p: { phone?: string | null; emergencyContact?: string | null; emergencyPhone?: string | null }) =>
  api<{ ok: true }>('/api/mobile/me', { method: 'PATCH', body: JSON.stringify(p) });
export const getTrips = () => api<{ trips: Trip[]; timeZone: string }>('/api/mobile/trips');
export const getDocuments = () => api<{ documents: DriverDocument[] }>('/api/mobile/documents');
export const getPay = () => api<{ currency: string; yearToDate: number; stubs: PayStub[] }>('/api/mobile/pay');

export const checkStop = (tripId: string, stopId: string, action: 'arrive' | 'depart') =>
  api<{ ok: true }>('/api/mobile/stops', { method: 'POST', body: JSON.stringify({ tripId, stopId, action }) });

export const setSharing = (enabled: boolean) =>
  api<{ ok: true }>('/api/driver/location', { method: 'PATCH', body: JSON.stringify({ enabled }) });

export const sendPing = (p: { lat: number; lng: number; speedMps?: number | null; heading?: number | null; accuracyMeters?: number | null; tripId?: string | null }) =>
  api<{ ok: true }>('/api/driver/location', { method: 'POST', body: JSON.stringify(p) });

// ─── Documents ───────────────────────────────────────────────────────────

export const DOC_TYPES = [
  { value: 'cdl', label: 'CDL licence', hasExpiry: true },
  { value: 'medical_cert', label: "Medical examiner's certificate", hasExpiry: true },
  { value: 'drug_test', label: 'Drug & alcohol test', hasExpiry: true },
  { value: 'road_test', label: 'Road test certificate', hasExpiry: false },
  { value: 'insurance_card', label: 'Insurance card', hasExpiry: true },
  { value: 'vehicle_registration', label: 'Vehicle registration', hasExpiry: true },
  { value: 'medical_variance', label: 'Medical variance', hasExpiry: true },
] as const;
export type DocType = (typeof DOC_TYPES)[number]['value'];

/** Presign → PUT the file straight to storage → file it on the driver's record. */
export async function uploadDocument(input: {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  docType: DocType;
  expiresAt: string | null;
}) {
  const meta = {
    docType: input.docType,
    filename: input.name,
    mimeType: input.mimeType,
    sizeBytes: input.size,
    expiresAt: input.expiresAt,
  };
  const presign = await api<{ ok: true; uploadUrl: string; key: string }>('/api/mobile/documents/presign', {
    method: 'POST',
    body: JSON.stringify(meta),
  });
  const file = await (await fetch(input.uri)).blob();
  const put = await fetch(presign.uploadUrl, { method: 'PUT', headers: { 'Content-Type': input.mimeType }, body: file });
  if (!put.ok) throw new ApiError(put.status, 'The file could not be uploaded. Try again.');
  return api<{ ok: true }>('/api/mobile/documents', { method: 'POST', body: JSON.stringify({ ...meta, s3Key: presign.key }) });
}

export interface TripDocument {
  id: string;
  tripId: string | null;
  tripNumber: string | null;
  category: 'bol' | 'pod' | 'other' | string;
  name: string;
  status: string;
  uploadedAt: string;
  reviewNotes: string | null;
  mimeType: string | null;
}

export const TRIP_DOC_TYPES = [
  { value: 'bol', label: 'BOL (Bill of Lading)' },
  { value: 'pod', label: 'POD (Proof of Delivery)' },
  { value: 'other', label: 'Lumper / Scale / Trip Doc' },
] as const;
export type TripDocCategory = (typeof TRIP_DOC_TYPES)[number]['value'];

export const getTripDocuments = () => api<{ documents: TripDocument[] }>('/api/mobile/trip-documents');

export async function uploadTripDocument(input: {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  tripId: string;
  category: TripDocCategory;
}) {
  const meta = {
    tripId: input.tripId,
    category: input.category,
    filename: input.name,
    mimeType: input.mimeType,
    sizeBytes: input.size,
  };
  const presign = await api<{ ok: true; uploadUrl: string; key: string }>('/api/mobile/trip-documents/presign', {
    method: 'POST',
    body: JSON.stringify(meta),
  });
  const file = await (await fetch(input.uri)).blob();
  const put = await fetch(presign.uploadUrl, { method: 'PUT', headers: { 'Content-Type': input.mimeType }, body: file });
  if (!put.ok) throw new ApiError(put.status, 'The file could not be uploaded. Try again.');
  return api<{ ok: true; id: string }>('/api/mobile/trip-documents', {
    method: 'POST',
    body: JSON.stringify({ ...meta, s3Key: presign.key }),
  });
}

export async function uploadExpenseReceipt(input: {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
}): Promise<string> {
  const presign = await api<{ ok: true; uploadUrl: string; key: string }>('/api/mobile/expenses/presign', {
    method: 'POST',
    body: JSON.stringify({
      filename: input.name,
      mimeType: input.mimeType,
      sizeBytes: input.size,
    }),
  });
  const file = await (await fetch(input.uri)).blob();
  const put = await fetch(presign.uploadUrl, { method: 'PUT', headers: { 'Content-Type': input.mimeType }, body: file });
  if (!put.ok) throw new ApiError(put.status, 'Receipt photo could not be uploaded.');
  return presign.key;
}

// ─── Expenses ────────────────────────────────────────────────────────────

export interface DriverExpense {
  id: string;
  tripId: string | null;
  tripNumber: string | null;
  type: string;
  vendor: string | null;
  amount: number;
  currency: string;
  date: string;
  status: string;
  isReimbursement: boolean;
  notes: string | null;
  reviewNote: string | null;
}

export const getExpenses = () => api<{ expenses: DriverExpense[] }>('/api/mobile/expenses');

export const submitExpense = (p: {
  tripId?: string | null;
  type: string;
  vendor?: string | null;
  amount: number;
  notes?: string | null;
  receipt?: string | null;
  isReimbursement?: boolean;
}) => api<{ ok: true; id: string }>('/api/mobile/expenses', { method: 'POST', body: JSON.stringify(p) });
