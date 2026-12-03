import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import VisitorAdmin from '../components/VisitorAdmin';
import type { Visit } from '../types';

const received = vi.hoisted(() => [] as (Visit | null)[]);
const list = vi.hoisted(() => ({ data: { visitors: [{ id: 1, cedula: 'V-12345678', first_name: 'Persona', last_name: 'Ficticia', company: 'Empresa ficticia', isBlocked: false }], total: 1 } }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));
vi.mock('../hooks/useVisitQueries', () => ({
    useAllVisitorsQuery: () => ({ data: list.data, isLoading: false, isError: false, refetch: vi.fn() }),
    useUpdateVisitorMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useRecentVisitsQuery: () => ({ data: [], isFetching: false }),
}));
vi.mock('../components/RecentVisits', () => ({ default: () => null }));
vi.mock('../components/visit/VisitorDetailsModal', () => ({
    VisitorDetailsModal: ({ visit }: { visit: Visit | null }) => { received.push(visit); return null; },
}));

describe('VisitorAdmin', () => {
    it('keeps the open visitor stable across list refreshes so an edit in progress is not reset', () => {
        const { rerender } = render(<VisitorAdmin />);
        fireEvent.click(screen.getByText('V-12345678'));
        const opened = received[received.length - 1];
        expect(opened?.visitor_cedula).toBe('V-12345678');
        // A live visit event refetches the list and re-renders the page.
        list.data = { ...list.data, total: 2 };
        rerender(<VisitorAdmin />);
        expect(received[received.length - 1]).toBe(opened);
    });
});
