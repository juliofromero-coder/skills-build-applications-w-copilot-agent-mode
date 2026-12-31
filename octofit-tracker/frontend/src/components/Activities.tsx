import { useCallback } from 'react';
import { getJson } from '../api/client.js';
import { useApiData } from './useApiData.js';

type Activity = {
  _id?: string;
  type: string;
  minutes: number;
  points: number;
  occurredAt?: string;
};

function formatActivityDate(occurredAt?: string) {
  if (!occurredAt) return null;
  const date = new Date(occurredAt);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export default function Activities() {
  const loadActivities = useCallback(
    () => getJson<{ activities: Activity[] }>('/api/activities'),
    [],
  );
  const { data, loading, error } = useApiData(loadActivities);

  return (
    <section>
      <h2>Activities</h2>
      {loading && <p role="status">Loading activities...</p>}
      {error && <p role="alert">Unable to load activities: {error}</p>}
      {data && data.activities.length === 0 && <p>No activities yet.</p>}
      {data && data.activities.length > 0 && (
        <ul className="list-group">
          {data.activities.map((activity, index) => {
            const displayDate = formatActivityDate(activity.occurredAt);
            return (
              <li className="list-group-item" key={activity._id ?? `${activity.type}-${index}`}>
                <strong>{activity.type}</strong> · {activity.minutes} minutes · {activity.points} points
                {displayDate && <> · <time dateTime={activity.occurredAt}>{displayDate}</time></>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
