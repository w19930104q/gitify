import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { Constants } from '../constants';

import type { FiltersStore } from './types';

import { DEFAULT_FILTERS_STATE } from './defaults';

/** Snapshot key sentinel when no accounts are selected in the filter. */
const ALL_ACCOUNTS_KEY = '__all__';

/** Derive a deterministic snapshot key from a list of account UUIDs. */
function snapshotKeyFor(accounts: string[]): string {
  return accounts.length === 0 ? ALL_ACCOUNTS_KEY : [...accounts].sort().join(',');
}

/**
 * Gitify Filters store.
 *
 * Automatically persisted to local storage.
 *
 * Per-account filter snapshots: when the `accounts` filter changes, the
 * current non-account filter values are saved under the previous account
 * selection and restored from the new selection's snapshot (if one exists).
 * This keeps each account's filter configuration independent.
 */
const useFiltersStore = create<FiltersStore>()(
  persist(
    (set, get) => ({
      ...DEFAULT_FILTERS_STATE,

      /** Returns `true` if any filter group has one or more active values. */
      hasActiveFilters: () => {
        const state = get();
        return (
          state.includeSearchTokens.length > 0 ||
          state.excludeSearchTokens.length > 0 ||
          state.accounts.length > 0 ||
          state.userTypes.length > 0 ||
          state.subjectTypes.length > 0 ||
          state.states.length > 0 ||
          state.reasons.length > 0 ||
          state.reviewRequestTypes.length > 0
        );
      },

      /** Adds or removes a single filter value for the given filter key based on the `checked` flag. */
      updateFilter: (key, value, checked) => {
        set((state) => {
          const current = state[key];

          if (checked) {
            return {
              [key]: [...current, value],
            };
          }

          return { [key]: current.filter((item) => item !== value) };
        });
      },

      /**
       * Toggle an account filter checkbox with per-account snapshot save/restore.
       *
       * Saves the current non-account filter values under the previous account
       * selection key, computes the new account set, and restores any previously
       * saved snapshot for the new selection.  When no snapshot exists for the
       * new selection the current non-account filters are preserved unchanged.
       */
      setAccountFilter: (uuid, checked) => {
        const state = get();
        const oldKey = snapshotKeyFor(state.accounts);

        // Capture current non-account, non-snapshot state
        const snapshot = {
          includeSearchTokens: state.includeSearchTokens,
          excludeSearchTokens: state.excludeSearchTokens,
          userTypes: state.userTypes,
          subjectTypes: state.subjectTypes,
          states: state.states,
          reasons: state.reasons,
          reviewRequestTypes: state.reviewRequestTypes,
        };

        const newSnapshots = { ...state.filterSnapshots, [oldKey]: snapshot };

        const newAccounts = checked
          ? [...state.accounts, uuid]
          : state.accounts.filter((a) => a !== uuid);
        const newKey = snapshotKeyFor(newAccounts);

        const restored = newSnapshots[newKey];
        if (restored) {
          set({
            accounts: newAccounts,
            includeSearchTokens: restored.includeSearchTokens,
            excludeSearchTokens: restored.excludeSearchTokens,
            userTypes: restored.userTypes,
            subjectTypes: restored.subjectTypes,
            states: restored.states,
            reasons: restored.reasons,
            reviewRequestTypes: restored.reviewRequestTypes,
            filterSnapshots: newSnapshots,
          });
        } else {
          set({
            accounts: newAccounts,
            filterSnapshots: newSnapshots,
          });
        }
      },

      /** Drops account filters and snapshots that no longer match any of the given account UUIDs. */
      pruneAccounts: (validAccounts) => {
        const current = get().accounts;
        const pruned = current.filter((uuid) => validAccounts.includes(uuid));

        // Also prune snapshots for removed accounts
        const snapshots = { ...get().filterSnapshots };
        for (const key of Object.keys(snapshots)) {
          if (key === ALL_ACCOUNTS_KEY) {
            continue;
          }
          const keyAccounts = key.split(',');
          if (!keyAccounts.every((a) => validAccounts.includes(a))) {
            delete snapshots[key];
          }
        }

        if (pruned.length !== current.length || Object.keys(snapshots).length !== Object.keys(get().filterSnapshots).length) {
          set({ accounts: pruned, filterSnapshots: snapshots });
        }
      },

      /** Resets the store to its default state, clearing all active filters
       *  while preserving per-account snapshots so other accounts' filter
       *  configurations are not lost. */
      reset: () => {
        const { filterSnapshots } = get();
        set({ ...DEFAULT_FILTERS_STATE, filterSnapshots });
      },
    }),
    {
      name: Constants.STORAGE.FILTERS,
    },
  ),
);

export default useFiltersStore;
