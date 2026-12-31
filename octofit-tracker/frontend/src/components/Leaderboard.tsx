import { useCallback } from 'react';
import { getJson } from '../api/client.js';
import { useApiData } from './useApiData.js';

type LeaderboardEntry = {
  teamName: string;
  totalPoints: number;
  rank: number;
};

export default function Leaderboard() {
  const loadLeaderboard = useCallback(
    () => getJson<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard'),
    [],
  );
  const { data, loading, error } = useApiData(loadLeaderboard);

  return (
    <section>
      <h2>Leaderboard</h2>
      {loading && <p role="status">Loading leaderboard...</p>}
      {error && <p role="alert">Unable to load leaderboard: {error}</p>}
      {data && data.leaderboard.length === 0 && <p>No leaderboard scores yet.</p>}
      {data && data.leaderboard.length > 0 && (
        <ol className="list-group list-group-numbered">
          {data.leaderboard.map((entry) => (
            <li className="list-group-item" key={`${entry.rank}-${entry.teamName}`}>
              <strong>{entry.teamName}</strong> · Rank {entry.rank} · {entry.totalPoints} points
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
