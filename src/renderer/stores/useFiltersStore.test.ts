import { act, renderHook } from '@testing-library/react';

import type { AccountUUID, SearchToken } from '../types';

import { DEFAULT_FILTERS_STATE } from './defaults';
import useFiltersStore from './useFiltersStore';

describe('renderer/stores/useFiltersStore.ts', () => {
  test('starts with default filters', () => {
    const { result } = renderHook(() => useFiltersStore());

    expect(result.current).toMatchObject(DEFAULT_FILTERS_STATE);
  });

  test('updates a filter (add value)', () => {
    const { result } = renderHook(() => useFiltersStore());

    act(() => {
      result.current.updateFilter('subjectTypes', 'Issue', true);
    });

    expect(result.current.subjectTypes).toContain('Issue');
  });

  test('updates a filter (remove value)', () => {
    const { result } = renderHook(() => useFiltersStore());

    act(() => {
      result.current.updateFilter('subjectTypes', 'Issue', true);
      result.current.updateFilter('subjectTypes', 'Issue', false);
    });

    expect(result.current.subjectTypes).not.toContain('Issue');
  });

  test('resets filters to default', () => {
    const { result } = renderHook(() => useFiltersStore());

    act(() => {
      result.current.updateFilter('subjectTypes', 'Issue', true);
      result.current.reset();
    });

    expect(result.current).toMatchObject(DEFAULT_FILTERS_STATE);
  });

  describe('hasActiveFilters', () => {
    it('default filter settings', () => {
      expect(useFiltersStore.getState().hasActiveFilters()).toBe(false);
    });

    it('non-default include search tokens filters', () => {
      useFiltersStore.setState({
        includeSearchTokens: ['org:gitify-app' as SearchToken],
      });

      expect(useFiltersStore.getState().hasActiveFilters()).toBe(true);
    });

    it('non-default exclude search tokens filters', () => {
      useFiltersStore.setState({
        excludeSearchTokens: ['org:gitify-app' as SearchToken],
      });

      expect(useFiltersStore.getState().hasActiveFilters()).toBe(true);
    });

    it('non-default user types filters', () => {
      useFiltersStore.setState({ userTypes: ['Bot'] });

      expect(useFiltersStore.getState().hasActiveFilters()).toBe(true);
    });

    it('non-default subject types filters', () => {
      useFiltersStore.setState({ subjectTypes: ['Issue'] });

      expect(useFiltersStore.getState().hasActiveFilters()).toBe(true);
    });

    it('non-default state filters', () => {
      useFiltersStore.setState({ states: ['draft'] });

      expect(useFiltersStore.getState().hasActiveFilters()).toBe(true);
    });

    it('non-default reason filters', () => {
      useFiltersStore.setState({ reasons: ['review_requested'] });

      expect(useFiltersStore.getState().hasActiveFilters()).toBe(true);
    });
  });


  describe('setAccountFilter snapshot behaviour', () => {
    const accountA = 'uuid-a' as AccountUUID;
    const accountB = 'uuid-b' as AccountUUID;

    beforeEach(() => {
      useFiltersStore.setState({ ...DEFAULT_FILTERS_STATE });
    });

    it('saves and restores an account filter snapshot on a round-trip', () => {
      // Select account A and apply custom filters
      useFiltersStore.getState().setAccountFilter(accountA, true);
      useFiltersStore.getState().updateFilter('reasons', 'review_requested', true);

      expect(useFiltersStore.getState().accounts).toEqual([accountA]);
      expect(useFiltersStore.getState().reasons).toEqual(['review_requested']);

      // Deselect A — snapshot saved for A, __all__ restored (default empty)
      useFiltersStore.getState().setAccountFilter(accountA, false);
      expect(useFiltersStore.getState().accounts).toEqual([]);
      // __all__ snapshot (default) is restored
      expect(useFiltersStore.getState().reasons).toEqual([]);

      // Select only account A again — A's snapshot should be restored
      useFiltersStore.getState().setAccountFilter(accountA, true);
      expect(useFiltersStore.getState().accounts).toEqual([accountA]);
      expect(useFiltersStore.getState().reasons).toEqual(['review_requested']);
    });

    it('keeps each account filter configuration independent', () => {
      // Prime the __all__ snapshot by switching away from default first
      useFiltersStore.getState().setAccountFilter(accountA, true);
      // Now deselect A (saves A snapshot), update __all__ filters
      useFiltersStore.getState().setAccountFilter(accountA, false);
      expect(useFiltersStore.getState().accounts).toEqual([]);

      // Now select A, configure its filters, then switch to B
      useFiltersStore.getState().setAccountFilter(accountA, true);
      useFiltersStore.getState().updateFilter('reasons', 'review_requested', true);
      useFiltersStore.getState().updateFilter('subjectTypes', 'PullRequest', true);

      // Deselect A, select B
      useFiltersStore.getState().setAccountFilter(accountA, false);
      useFiltersStore.getState().setAccountFilter(accountB, true);

      // B inherits the current state (from __all__) since it has no snapshot yet
      expect(useFiltersStore.getState().accounts).toEqual([accountB]);

      // Configure B differently
      useFiltersStore.getState().updateFilter('reasons', 'subscribed', true);
      useFiltersStore.getState().updateFilter('subjectTypes', 'Issue', true);

      // Switch back to A
      useFiltersStore.getState().setAccountFilter(accountB, false);
      useFiltersStore.getState().setAccountFilter(accountA, true);

      // A's snapshot should be restored exactly
      expect(useFiltersStore.getState().accounts).toEqual([accountA]);
      expect(useFiltersStore.getState().reasons).toEqual(['review_requested']);
      expect(useFiltersStore.getState().subjectTypes).toEqual(['PullRequest']);
    });

    it('preserves snapshots after a reset', () => {
      useFiltersStore.getState().setAccountFilter(accountA, true);
      useFiltersStore.getState().updateFilter('reasons', 'review_requested', true);

      // Deselect to save snapshot, then reset
      useFiltersStore.getState().setAccountFilter(accountA, false);
      useFiltersStore.getState().reset();

      // Select A again — snapshot should still be intact
      useFiltersStore.getState().setAccountFilter(accountA, true);
      expect(useFiltersStore.getState().reasons).toEqual(['review_requested']);
    });
  });

  describe('pruneAccounts', () => {
    it('keeps only account filters that match a known account', () => {
      useFiltersStore.setState({
        accounts: ['valid' as AccountUUID, 'stale' as AccountUUID],
      });

      useFiltersStore.getState().pruneAccounts(['valid' as AccountUUID]);

      expect(useFiltersStore.getState().accounts).toEqual(['valid']);
    });

    it('leaves state untouched when every account filter is still valid', () => {
      const accounts = ['valid' as AccountUUID];
      useFiltersStore.setState({ accounts });

      useFiltersStore.getState().pruneAccounts(['valid' as AccountUUID, 'other' as AccountUUID]);

      expect(useFiltersStore.getState().accounts).toBe(accounts);
    });
  });
});
