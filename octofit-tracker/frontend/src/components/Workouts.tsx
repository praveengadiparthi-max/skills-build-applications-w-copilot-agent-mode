import { getJson } from '../api/client.js';
import { useApiResource } from '../hooks/useApiResource.js';

type WorkoutSuggestion = {
  title: string;
  reason?: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
};
type WorkoutResponse = { suggestions: WorkoutSuggestion[] };

const userEmail = 'mona@example.com';

export default function Workouts() {
  const resource = useApiResource<WorkoutResponse>(
    `/api/workouts/suggestions/${encodeURIComponent(userEmail)}`,
    getJson<WorkoutResponse>,
  );

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns.</p>
        {resource.status === 'loading' && <p role="status">Loading workout suggestions...</p>}
        {resource.status === 'error' && <p role="alert">Unable to load workout suggestions: {resource.error.message}</p>}
        {resource.status === 'success' && resource.data.suggestions.length === 0 && <p>No workout suggestions yet.</p>}
        {resource.status === 'success' && resource.data.suggestions.length > 0 && (
          <ul>
            {resource.data.suggestions.map((suggestion) => (
              <li key={suggestion.title}>
                <strong>{suggestion.title}</strong>
                {suggestion.reason && ` - ${suggestion.reason}`}
                {suggestion.focus && ` (${suggestion.focus})`}
                {suggestion.minutes !== undefined && ` - ${suggestion.minutes} minutes`}
                {suggestion.difficulty && ` - ${suggestion.difficulty}`}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
