import type { Visit } from '../../types';
export type SortField = 'company' | 'arrival_time' | 'entry_time' | 'exit_time' | 'status';
export type SortDirection = 'asc' | 'desc';

export interface Filters {
  status: '' | Visit['status'];
  startDate: string;
  endDate: string;
  search: string;
  company: string;
}

export const ITEMS_PER_PAGE = 10;
