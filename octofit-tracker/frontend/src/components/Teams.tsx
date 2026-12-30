import { getJson } from '../api/client.js';
import { useApiResource } from '../hooks/useApiResource.js';

type Team = { name: string; mascot?: string; members: unknown[] };
type TeamsResponse = { teams: Team[] };

export default function Teams() {
  const resource = useApiResource<TeamsResponse>('/api/teams', getJson<TeamsResponse>);

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Teams</h2>
        <p>Manage teams and members.</p>
        {resource.status === 'loading' && <p role="status">Loading teams...</p>}
        {resource.status === 'error' && <p role="alert">Unable to load teams: {resource.error.message}</p>}
        {resource.status === 'success' && resource.data.teams.length === 0 && <p>No teams yet.</p>}
        {resource.status === 'success' && resource.data.teams.length > 0 && (
          <ul>
            {resource.data.teams.map((team) => (
              <li key={team.name}>
                {team.name}
                {team.mascot && ` (${team.mascot})`} - {team.members.length} members
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
