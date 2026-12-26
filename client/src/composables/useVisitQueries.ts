import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import axios from 'axios';
import { VisitService } from '../services/api.v1';
import type { Visitor, VisitorWithHistory } from '../types';

export const visitQueryKeys = {
  all: ['visits'] as const,
  active: () => [...visitQueryKeys.all, 'active'] as const,
  waiting: () => [...visitQueryKeys.all, 'waiting'] as const,
  intermittent: () => [...visitQueryKeys.all, 'intermittent'] as const,
  recent: () => [...visitQueryKeys.all, 'recent'] as const,
  visitors: ['visitors'] as const,
  visitor: (cedula: string) => [...visitQueryKeys.visitors, cedula] as const,
};

export interface ReactiveQueryOptions {
  refetchInterval?: MaybeRefOrGetter<number | false | undefined>;
  enabled?: MaybeRefOrGetter<boolean | undefined>;
}

export const useActiveVisitsQuery = (options?: ReactiveQueryOptions) =>
  useQuery({
    queryKey: visitQueryKeys.active(),
    queryFn: VisitService.getActiveVisits,
    refetchInterval: computed(() => toValue(options?.refetchInterval)),
    enabled: computed(() => toValue(options?.enabled) ?? true),
  });

export const useWaitingVisitsQuery = (options?: ReactiveQueryOptions) =>
  useQuery({
    queryKey: visitQueryKeys.waiting(),
    queryFn: VisitService.getWaitingVisits,
    refetchInterval: computed(() => toValue(options?.refetchInterval)),
    enabled: computed(() => toValue(options?.enabled) ?? true),
  });

export const useIntermittentVisitsQuery = (options?: ReactiveQueryOptions) =>
  useQuery({
    queryKey: visitQueryKeys.intermittent(),
    queryFn: VisitService.getIntermittentVisits,
    refetchInterval: computed(() => toValue(options?.refetchInterval)),
    enabled: computed(() => toValue(options?.enabled) ?? true),
  });

export const useRecentVisitsQuery = (options?: ReactiveQueryOptions) =>
  useQuery({
    queryKey: visitQueryKeys.recent(),
    queryFn: () => VisitService.getRecentVisits(20),
    refetchInterval: computed(() => toValue(options?.refetchInterval)),
    enabled: computed(() => toValue(options?.enabled) ?? true),
  });

export const useCheckOutMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: number; notes?: string }) => VisitService.checkOut(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: visitQueryKeys.all });
    },
  });
};

export const useAdmitVisitorMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => VisitService.admitVisitor(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: visitQueryKeys.all });
    },
  });
};

export const useCancelWaitingVisitMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => VisitService.cancelWaitingVisit(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: visitQueryKeys.all });
    },
  });
};

export const useGoIntermittentMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: number; notes?: string }) => VisitService.goIntermittent(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: visitQueryKeys.all });
    },
  });
};

export const useReactivateVisitMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => VisitService.reactivateVisit(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: visitQueryKeys.all });
    },
  });
};

export const useInvalidateVisitQueries = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: visitQueryKeys.all });
  };
};

export const useVisitorQuery = (
  cedula: MaybeRefOrGetter<string | null>,
  includeHistory: MaybeRefOrGetter<boolean> = false,
) =>
  useQuery<Visitor | VisitorWithHistory | null>({
    queryKey: computed(() => [...visitQueryKeys.visitor(toValue(cedula) || ''), { includeHistory: toValue(includeHistory) }]),
    queryFn: async ({ signal }) => {
      const currentCedula = toValue(cedula);
      if (!currentCedula) return null;
      try {
        return await VisitService.getVisitorByCedula(currentCedula, toValue(includeHistory), signal);
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
      }
    },
    retry: 1,
    enabled: computed(() => Boolean(toValue(cedula))),
  });

export const useAllVisitorsQuery = (
  page: MaybeRefOrGetter<number> = 1,
  limit: MaybeRefOrGetter<number> = 50,
  company?: MaybeRefOrGetter<string | undefined>,
  search?: MaybeRefOrGetter<string | undefined>,
) =>
  useQuery({
    queryKey: computed(() => [
      ...visitQueryKeys.visitors,
      'all',
      {
        page: toValue(page),
        limit: toValue(limit),
        company: toValue(company),
        search: toValue(search),
      },
    ]),
    queryFn: () => VisitService.getAllVisitors(toValue(page), toValue(limit), toValue(company), toValue(search)),
    enabled: computed(() => {
      const s = toValue(search);
      return !s || [...s.trim()].length >= 3;
    }),
  });

type UpdateVisitorData = Parameters<typeof VisitService.updateVisitor>[1];

export const useUpdateVisitorMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cedula, data }: { cedula: string; data: UpdateVisitorData }) => VisitService.updateVisitor(cedula, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: visitQueryKeys.visitor(variables.cedula) });
      queryClient.invalidateQueries({ queryKey: visitQueryKeys.visitors });
    },
  });
};
