import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import ErrorState from '../common/ErrorState';
import { ChartSkeleton } from '../common/Skeletons';
import './chart-status.css';

// Driven only by this chart's own query, so a slow or failing series never blanks the others.
export default function ChartStatus({
  query,
  empty,
  children,
}: {
  query: Pick<UseQueryResult<unknown>, 'isPending' | 'isError' | 'isFetching' | 'refetch'>;
  empty: boolean;
  children: ReactNode;
}) {
  if (query.isPending) return <ChartSkeleton />;
  if (query.isError) {
    return (
      <div className="chartStatus">
        <ErrorState message="Couldn't load this chart." onRetry={() => query.refetch()} retrying={query.isFetching} />
      </div>
    );
  }
  if (empty) return <div className="chartStatus chartStatusEmpty">No data for these filters</div>;
  return <>{children}</>;
}
