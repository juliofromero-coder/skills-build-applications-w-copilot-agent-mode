import { useCallback } from 'react';
import { getJson } from '../api/client.js';
import { useApiData } from './useApiData.js';

type Workout = {
  _id?: string;
  title: string;
  focus: string;
  minutes: number;
  difficulty: string;
  reason: string;
};

export default function Workouts() {
  const path = `/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`;
  const loadSuggestions = useCallback(
    () => getJson<{ suggestions: Workout[] }>(path),
    [path],
  );
  const { data, loading, error } = useApiData(loadSuggestions);

  return (
    <section>
      <h2>Workout suggestions</h2>
      {loading && <p role="status">Loading workout suggestions...</p>}
      {error && <p role="alert">Unable to load workout suggestions: {error}</p>}
      {data && data.suggestions.length === 0 && <p>No workout suggestions available.</p>}
      {data && data.suggestions.length > 0 && (
        <ul className="list-group">
          {data.suggestions.map((workout, index) => (
            <li className="list-group-item" key={workout._id ?? `${workout.title}-${index}`}>
              <strong>{workout.title}</strong> · {workout.focus} · {workout.minutes} minutes · {workout.difficulty}
              <p className="mb-0">{workout.reason}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
