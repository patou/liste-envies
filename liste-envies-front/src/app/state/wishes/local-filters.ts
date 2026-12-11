import {
  compareValues,
  ID,
  Query,
  SelectOptions,
  SortByOptions,
  Store
} from "@akita-to-ngrx-signals/core";
import { combineLatest, map, Observable } from "rxjs";

export interface LocalFilter<E> {
  id: ID;
  name?: string;
  value?: unknown;
  hide?: boolean;
  order?: number;
  predicate?: (entity: E) => boolean;
}

interface FilterState<E> {
  filters: LocalFilter<E>[];
  sort: SortByOptions<E> | null;
}

/** Uniquement les filtres locaux employés par les listes et les envies. */
export class LocalFilters<E> {
  private readonly filterStore: Store<FilterState<E>>;
  private readonly filterQuery: Query<FilterState<E>>;

  constructor(
    private readonly entities: {
      selectAll(options: SelectOptions<E>): Observable<E[]>;
    },
    name: string
  ) {
    this.filterStore = new Store({ filters: [], sort: null }, { name });
    this.filterQuery = new Query(this.filterStore);
  }

  setFilter(filter: LocalFilter<E>) {
    this.filterStore.update(({ filters }) => {
      const index = filters.findIndex(current => current.id === filter.id);
      const next = [...filters];
      if (index < 0) {
        next.push(filter);
      } else {
        next[index] = { ...next[index], ...filter };
      }
      return { filters: next };
    });
  }

  removeFilter(id: ID) {
    this.filterStore.update(({ filters }) => ({
      filters: filters.filter(filter => filter.id !== id)
    }));
  }

  getFilterValue(id: ID) {
    return (
      this.filterQuery.getValue().filters.find(filter => filter.id === id)
        ?.value || null
    );
  }

  selectFilters() {
    return this.filterQuery
      .select(state => state.filters)
      .pipe(
        map(filters => this.ordered(filters.filter(filter => !filter.hide)))
      );
  }

  setSortBy(sort: SortByOptions<E>) {
    this.filterStore.update({ sort });
  }

  getSortValue() {
    return this.filterQuery.getValue().sort;
  }

  selectAllByFilters(options: SelectOptions<E> = {}) {
    return combineLatest([
      this.entities.selectAll(options),
      this.filterQuery.select()
    ]).pipe(
      map(([entities, { filters, sort }]) => {
        const ordered = this.ordered(filters);
        const matched = entities.filter(entity =>
          ordered.every(filter => !filter.predicate || filter.predicate(entity))
        );
        if (!sort?.sortBy) return matched;
        const compare =
          typeof sort.sortBy === "function"
            ? sort.sortBy
            : compareValues(sort.sortBy, sort.sortByOrder);
        return matched.sort((a, b) => compare(a, b, entities));
      })
    );
  }

  private ordered(filters: LocalFilter<E>[]) {
    return [...filters].sort((a, b) => (a.order ?? 10) - (b.order ?? 10));
  }
}

export function searchFilter(search: string, entity: object) {
  return (
    typeof search === "string" &&
    Object.values(entity).some(
      value =>
        typeof value === "string" &&
        value.toLocaleLowerCase().includes(search.toLocaleLowerCase())
    )
  );
}

export function searchFilterIn<E>(search: string, entity: E, key: keyof E) {
  const value = entity[key];
  return (
    typeof value === "string" &&
    value.toLocaleLowerCase().includes(search.toLocaleLowerCase())
  );
}
