import axios from 'axios';
import type { Visit, Visitor, VisitorWithHistory, StatsData, ComparisonStats, IntermittentVisit } from '../types';
import { API_URL } from '../config/env';

// Configure axios instance
const api = axios.create({
    baseURL: API_URL,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json'
    }
});

type AuthServiceType = {
    refreshAccessToken: () => Promise<void>;
    logout: () => Promise<void>;
};
let authServicePromise: Promise<AuthServiceType> | null = null;
const getAuthService = async (): Promise<AuthServiceType> => {
    if (!authServicePromise) {
        authServicePromise = import('./AuthService').then(module => module.default as AuthServiceType);
    }
    return authServicePromise;
};

/**
 * Response interceptor for:
 * - Automatic token refresh on 401
 * - Handle PASSWORD_CHANGE_REQUIRED error (5.3)
 * - Handle ACCOUNT_LOCKED error (9.4)
 */
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        // Handle specific error codes from backend
        if (error.response) {
            const errorCode = error.response.data?.error?.code;
            const errorData = error.response.data?.error?.data;

            // Handle PASSWORD_CHANGE_REQUIRED (Requirement 5.3)
            if (errorCode === 'PASSWORD_CHANGE_REQUIRED') {
                // Dispatch custom event for password change modal
                if (typeof window !== 'undefined') {
                    const event = new CustomEvent('password-change-required', {
                        detail: {
                            message: error.response.data?.error?.message
                        }
                    });
                    window.dispatchEvent(event);
                }
                return Promise.reject(error);
            }

            // Handle ACCOUNT_LOCKED (Requirement 9.4)
            if (errorCode === 'ACCOUNT_LOCKED') {
                const minutesRemaining = errorData?.minutesRemaining;
                const lockedUntil = errorData?.lockedUntil;

                // Dispatch custom event with lockout details
                if (typeof window !== 'undefined') {
                    const event = new CustomEvent('account-locked', {
                        detail: {
                            message: error.response.data?.error?.message,
                            minutesRemaining,
                            lockedUntil
                        }
                    });
                    window.dispatchEvent(event);
                }
                return Promise.reject(error);
            }

            // Handle VALIDATION_ERROR with specific messages
            if (errorCode === 'VALIDATION_ERROR') {
                // Pass through validation errors with details
                return Promise.reject(error);
            }
        }

        // Handle 401 Unauthorized - attempt token refresh
        const isPublicAuthRoute = /^\/auth\/(?:login|refresh|forgot-password|reset-password|logout)(?:\?|$)/.test(originalRequest?.url || '');
        if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isPublicAuthRoute) {
            originalRequest._retry = true;

            try {
                const authService = await getAuthService();

                // Try to refresh the access token (Requirement 3.6)
                await authService.refreshAccessToken();

                // Retry the original request (Requirement 3.7)
                return api(originalRequest);
            } catch (refreshError) {
                // Refresh failed - redirect to login (Requirement 3.8)
                const authService = await getAuthService();
                authService.logout();

                // Redirect to login page
                if (typeof window !== 'undefined') {
                    window.location.replace('/login');
                }

                return Promise.reject(refreshError);
            }
        }

        // Network errors are passed to the caller via Promise.reject below

        return Promise.reject(error);
    }
);

// Standardized API response helper
const unwrapResponse = <T>(payload: { success?: boolean; data?: T; error?: { message: string } }): T => {
    if (payload && payload.success === false) {
        throw new Error(payload.error?.message || 'Request failed');
    }
    return (payload?.data ?? payload) as T;
};

// Helper to adapt backend V1 Visit (CamelCase, flat) to Frontend Visit (snake_case, nested Visitor)

export interface EditHistoryEntry {
    id: number;
    visitId: number | null;
    visitorId: number;
    field: string;
    oldValue: string | null;
    newValue: string | null;
    editedBy: number;
    editedByUsername: string;
    editedAt: string;
}

interface VisitDTO {
    id: number;
    visitorCedula: string | null;
    purpose: string;
    checkInTime: string;
    arrivalTime?: string;
    entryTime?: string;
    exitTime?: string;
    checkOutTime?: string;
    status?: string;
    cancellationReason?: string | null;
    personToVisit?: string;
    targetDepartment?: string;
    hostPerson?: string;
    notes?: string;
    visitorName?: string;
    visitorCompany?: string;
    company?: string;
    photoUrl?: string;
    idPhotoUrl?: string;
    visitorPhoto?: string;
    visitorIdPhoto?: string;
    firstName?: string;
    lastName?: string;
    jobTitle?: string;
    email?: string;
    phone?: string;
    observations?: string;
    isBlocked?: boolean;
    companionName?: string;
    companionCedula?: string;
    vehicleBrand?: string;
    vehicleModel?: string;
    vehiclePlate?: string;
    action?: 'Carga' | 'Descarga' | 'Ninguna';
    department?: string;
}

const adaptVisit = (v: VisitDTO): Visit => {
    // Helper getPhotoUrl removed as URLs are now dynamically built via the cedula using BLOB endpoints.

    return {
        id: v.id,
        visitor_cedula: v.visitorCedula,
        reason: v.purpose,
        purpose: v.purpose,
        check_in: v.checkInTime,
        check_in_time: v.checkInTime,
        arrival_time: v.arrivalTime,
        entry_time: v.entryTime,
        exit_time: v.exitTime,
        check_out: v.checkOutTime,
        check_out_time: v.checkOutTime,
        status: (v.status ? v.status.toLowerCase() : 'active') as Visit['status'],
        cancellation_reason: v.cancellationReason,
        personToVisit: v.personToVisit,
        person_to_visit: v.personToVisit,
        target_department: v.targetDepartment,
        host_person: v.hostPerson,
        notes: v.notes,
        companionName: v.companionName,
        companionCedula: v.companionCedula,
        vehicleBrand: v.vehicleBrand,
        vehicleModel: v.vehicleModel,
        vehiclePlate: v.vehiclePlate,
        action: v.action,
        department: v.department,
        Visitor: {
            cedula: v.visitorCedula,
            first_name: v.firstName || v.visitorName || 'Visitante',
            last_name: v.lastName || '',
            company: v.visitorCompany || v.company || 'Sin empresa',
            job_title: v.jobTitle,
            email: v.email,
            phone: v.phone,
            observations: v.observations,
            isBlocked: v.isBlocked,
            photo_url: v.visitorCedula ? `${API_URL}/visitors/${encodeURIComponent(v.visitorCedula)}/photo?t=${new Date().getTime()}` : undefined,
            id_photo_url: v.visitorCedula ? `${API_URL}/visitors/${encodeURIComponent(v.visitorCedula)}/id-photo?t=${new Date().getTime()}` : undefined
        }
    };
};

const adaptVisitor = (visitor: Visitor & { firstName?: string; lastName?: string; jobTitle?: string; photoUrl?: string; idPhotoUrl?: string }) => ({
    ...visitor,
    first_name: visitor.first_name ?? visitor.firstName ?? '',
    last_name: visitor.last_name ?? visitor.lastName ?? '',
    job_title: visitor.job_title ?? visitor.jobTitle,
    photo_url: visitor.photo_url ?? visitor.photoUrl,
    id_photo_url: visitor.id_photo_url ?? visitor.idPhotoUrl,
});

const reportDateBoundary = (value: string, end: boolean) => /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value + (end ? 'T23:59:59.999-04:00' : 'T00:00:00.000-04:00') : value;

const visitFilterParams = (filters: object) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== '') params.set(key, key === 'startDate' || key === 'endDate' ? reportDateBoundary(String(value), key === 'endDate') : String(value));
    });
    return params;
};

export const VisitService = {
    // Visits
    getActiveVisits: async () => {
        const response = await api.get('/visits/active');
        const data = unwrapResponse<VisitDTO[]>(response.data);
        return Array.isArray(data) ? data.map(adaptVisit) : [];
    },

    getVisits: async (filters: Record<string, string | number | boolean | undefined>, signal?: AbortSignal) => {
        const params = visitFilterParams(filters).toString();
        const response = await api.get(`/visits?${params}`, { signal });
        const result = unwrapResponse<{ visits: VisitDTO[]; total: number }>(response.data);
        const metaTotal = response.data?.meta?.total;

        return {
            visits: Array.isArray(result.visits) ? result.visits.map(adaptVisit) : [],
            total: (metaTotal ?? result.total ?? 0)
        };
    },

    getExportVisits: async (filters: object, options: {
        format: 'pdf' | 'xlsx'; sortField: string; sortDirection: 'asc' | 'desc'; signal?: AbortSignal;
    }): Promise<{ visits: Visit[]; total: number }> => {
        const params = visitFilterParams(filters);
        params.set('format', options.format);
        params.set('sortField', options.sortField);
        params.set('sortDirection', options.sortDirection);
        const response = await api.get(`/visits/export?${params}`, { signal: options.signal }).catch((error: unknown) => {
            if (axios.isAxiosError(error)) {
                const message = error.response?.data?.error?.message;
                if (typeof message === 'string') throw new Error(message);
            }
            throw error;
        });
        const result = unwrapResponse<{ visits: VisitDTO[]; total: number }>(response.data);
        const visits = Array.isArray(result.visits) ? result.visits : [];
        const maximum = options.format === 'pdf' ? 2000 : 20000;
        if (!Number.isInteger(result.total) || result.total !== visits.length || result.total > maximum) {
            throw new Error('Los registros cambiaron durante la exportación. Vuelve a intentarlo.');
        }
        return { visits: visits.map(adaptVisit), total: result.total };
    },

    getAllVisits: async (filters: Record<string, string | number | boolean | undefined> = {}, options: { maxRecords?: number; signal?: AbortSignal } = {}): Promise<Visit[]> => {
        const maximum = options.maxRecords ?? 20000;
        if (!Number.isInteger(maximum) || maximum < 1 || maximum > 20000) throw new Error('Límite de exportación inválido.');
        if (options.signal?.aborted) throw new DOMException('Exportación cancelada', 'AbortError');
        const first = await VisitService.getVisits({ ...filters, page: 1, limit: 100 }, options.signal);
        if (first.total > maximum) throw new Error(`El reporte admite hasta ${maximum.toLocaleString('es-VE')} visitas. Selecciona filtros o un intervalo menor.`);
        const visits = [...first.visits];
        const ids = new Set(visits.map(visit => visit.id));
        const changed = 'Los registros cambiaron durante la exportación. Vuelve a intentarlo.';
        if (!Number.isInteger(first.total) || first.total < 0 || ids.size !== visits.length) throw new Error(changed);
        for (let page = 2; visits.length < first.total; page++) {
            if (options.signal?.aborted) throw new DOMException('Exportación cancelada', 'AbortError');
            const next = await VisitService.getVisits({ ...filters, page, limit: 100 }, options.signal);
            if (next.total !== first.total || !next.visits.length || new Set(next.visits.map(visit => visit.id)).size !== next.visits.length || next.visits.some(visit => ids.has(visit.id))) throw new Error(changed);
            next.visits.forEach(visit => ids.add(visit.id));
            visits.push(...next.visits);
        }
        if (visits.length !== first.total) throw new Error(changed);
        const company = String(filters.company || '').trim().toLocaleLowerCase('es');
        return company ? visits.filter(visit => (visit.Visitor?.company || '').toLocaleLowerCase('es').includes(company)) : visits;
    },

    getCalendar: async (filters: { startDate: string; endDate: string; status?: string }, signal?: AbortSignal): Promise<{ date: string; count: number }[]> => {
        const params = new URLSearchParams({ startDate: reportDateBoundary(filters.startDate, false), endDate: reportDateBoundary(filters.endDate, true) });
        if (filters.status) params.set('status', filters.status);
        const response = await api.get(`/visits/calendar?${params}`, { signal });
        return unwrapResponse<{ days: { date: string; count: number }[] }>(response.data).days;
    },

    getRecentVisits: async (limit = 20) => {
        const response = await api.get(`/visits?status=completed&limit=${limit}&page=1`);
        const result = unwrapResponse<{ visits: VisitDTO[]; total: number }>(response.data);
        return Array.isArray(result.visits) ? result.visits.map(adaptVisit) : [];
    },

    getWaitingVisits: async () => {
        const response = await api.get('/visits/waiting');
        const data = unwrapResponse<VisitDTO[]>(response.data);
        return Array.isArray(data) ? data.map(adaptVisit) : [];
    },

    checkIn: async (data: {
        visitorCedula: string;
        consent: {
            accepted: boolean;
            policyVersion: string;
            acceptedAt: string;
        };
        purpose: string;
        personToVisit: string;
        targetDepartment?: string;
        hostPerson?: string;
        notes?: string;
        status?: string;
        vehicleBrand?: string;
        vehicleModel?: string;
        vehiclePlate?: string;
        action?: 'Carga' | 'Descarga' | 'Ninguna';
        department?: string;
        visitorData?: {
            firstName?: string;
            lastName?: string;
            company?: string;
            phone?: string;
            photoBase64?: string;
            idPhotoBase64?: string;
            jobTitle?: string;
        };
    }) => {
        const response = await api.post('/visits/checkin', data);
        return unwrapResponse(response.data);
    },

    checkOut: async (id: number, notes?: string) => {
        const response = await api.post(`/visits/${id}/checkout`, { notes });
        return unwrapResponse(response.data);
    },

    admitVisitor: async (id: number) => {
        const response = await api.post(`/visits/${id}/admit`);
        return unwrapResponse(response.data);
    },

    cancelWaitingVisit: async (id: number, reason: string) => {
        const response = await api.post(`/visits/${id}/cancel`, { reason });
        return unwrapResponse(response.data);
    },

    getIntermittentVisits: async (): Promise<IntermittentVisit[]> => {
        const response = await api.get('/visits/intermittent');
        return unwrapResponse<IntermittentVisit[]>(response.data);
    },

    goIntermittent: async (id: number, notes?: string) => {
        const response = await api.post(`/visits/${id}/intermittent-exit`, { notes });
        return unwrapResponse(response.data);
    },

    reactivateVisit: async (id: number) => {
        const response = await api.post(`/visits/${id}/intermittent-reentry`);
        return unwrapResponse(response.data);
    },

    getVisitorPhotoUrl: (cedula: string) => {
        return `${API_URL}/visitors/${encodeURIComponent(cedula)}/photo`;
    },

    getVisitorIdPhotoUrl: (cedula: string) => {
        return `${API_URL}/visitors/${encodeURIComponent(cedula)}/id-photo`;
    },

    // Visitors
    getVisitorByCedula: async (cedula: string, includeHistory: boolean = false, signal?: AbortSignal): Promise<Visitor | VisitorWithHistory> => {
        const response = await api.get(`/visitors/${encodeURIComponent(cedula)}?history=${includeHistory}`, { signal });
        return adaptVisitor(unwrapResponse<Visitor | VisitorWithHistory>(response.data));
    },

    getAllVisitors: async (page: number = 1, limit: number = 50, company?: string, search?: string): Promise<{ visitors: Visitor[]; total: number }> => {
        let url = `/visitors?page=${page}&limit=${limit}`;
        if (company) url += `&company=${encodeURIComponent(company)}`;
        if (search) url += `&search=${encodeURIComponent(search)}`;
        const response = await api.get(url);
        const result = unwrapResponse<{ visitors: Visitor[]; total: number }>(response.data);
        return { ...result, visitors: result.visitors.map(adaptVisitor) };
    },

    updateVisitor: async (cedula: string, data: Omit<Partial<Visitor>, 'email' | 'phone'> & { email?: string | null; phone?: string | null; editPassword: string; photoBase64?: string; idPhotoBase64?: string; firstName?: string; lastName?: string; jobTitle?: string; photoUrl?: string; idPhotoUrl?: string; visitId?: number }): Promise<Visitor> => {
        const response = await api.patch(`/visitors/${encodeURIComponent(cedula)}`, data);
        return adaptVisitor(unwrapResponse<Visitor>(response.data));
    },

    changeVisitorCedula: async (cedula: string, newCedula: string, editPassword: string): Promise<Visitor> => {
        const response = await api.patch(`/visitors/${encodeURIComponent(cedula)}/cedula`, { newCedula, editPassword });
        return adaptVisitor(unwrapResponse<Visitor>(response.data));
    },

    verifyEditPassword: async (password: string): Promise<boolean> => {
        const response = await api.post('/visitors/verify-edit-password', { password });
        const data = unwrapResponse<{ valid: boolean }>(response.data);
        return data.valid;
    },

    getEditHistory: async (visitId: number): Promise<EditHistoryEntry[]> => {
        const response = await api.get(`/visits/${visitId}/edit-history`);
        return unwrapResponse<EditHistoryEntry[]>(response.data);
    },

    getEditHistoryByCedula: async (cedula: string): Promise<EditHistoryEntry[]> => {
        const response = await api.get(`/visitors/${encodeURIComponent(cedula)}/edit-history`);
        return unwrapResponse<EditHistoryEntry[]>(response.data);
    },

    getCompanies: async (): Promise<string[]> => {
        const response = await api.get('/visitors/companies');
        return unwrapResponse<string[]>(response.data);
    },

    // Reports
    getStats: async (start?: string, end?: string): Promise<StatsData> => {
        let query = '';
        if (start && end) query = '?' + new URLSearchParams({ startDate: reportDateBoundary(start, false), endDate: reportDateBoundary(end, true) });
        const response = await api.get(`/reports/stats${query}`);
        const stats = unwrapResponse<StatsData>(response.data);
        return { ...stats, visitsPerDay: stats.visitsPerDay || stats.recentActivity || [] };
    },

    getMonthlyReport: async (month: number, year: number) => {
        const response = await api.get(`/reports/stats/monthly?month=${month}&year=${year}`);
        const report = unwrapResponse<{
            summary: { totalVisits: number; uniqueVisitors: number; averageDuration: number; completionRate: number };
            byReason: { purpose: string; count: number; percentage: number }[];
        }>(response.data);
        return { ...report.summary, byReason: report.byReason.map(item => ({ ...item, reason: item.purpose })) };
    },

    getComparisonStats: async (month?: number, year?: number): Promise<ComparisonStats> => {
        let query = '';
        if (month !== undefined && year) query = `?month=${month}&year=${year}`;
        const response = await api.get(`/reports/comparison${query}`);
        return unwrapResponse<ComparisonStats>(response.data);
    },

    getAlerts: async (threshold?: number) => {
        const query = threshold ? `?threshold=${threshold}` : '';
        const response = await api.get(`/reports/alerts${query}`);
        return unwrapResponse(response.data);
    }
};

// Auth Service
export const AuthAPI = {
    changePassword: async (data: {
        currentPassword: string;
        newPassword: string;
        confirmPassword: string;
    }) => {
        const response = await api.post('/auth/change-password', data);
        return unwrapResponse(response.data);
    }
};

export default api;
