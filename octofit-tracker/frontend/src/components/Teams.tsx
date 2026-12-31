import { useCallback } from 'react';
import { getJson } from '../api/client.js';
import { useApiData } from './useApiData.js';

type Team = {
  _id?: string;
  name: string;
  mascot: string;
  members: string[];
};

export default function Teams() {
  const loadTeams = useCallback(() => getJson<{ teams: Team[] }>('/api/teams'), []);
  const { data, loading, error } = useApiData(loadTeams);

  return (
    <section>
      <h2>Teams</h2>
      {loading && <p role="status">Loading teams...</p>}
      {error && <p role="alert">Unable to load teams: {error}</p>}
      {data && data.teams.length === 0 && <p>No teams yet.</p>}
      {data && data.teams.length > 0 && (
        <ul className="list-group">
          {data.teams.map((team, index) => (
            <li className="list-group-item" key={team._id ?? `${team.name}-${index}`}>
              <strong>{team.name}</strong> · Mascot: {team.mascot} · {team.members.length} members
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
