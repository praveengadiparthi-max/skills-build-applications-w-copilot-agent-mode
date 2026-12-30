import { getJson } from '../api/client.js';
import { useApiResource } from '../hooks/useApiResource.js';

type Activity = { type: string; minutes: number; points: number };
type ActivitiesResponse = { activities: Activity[] };

export default function Activities() {
  const resource = useApiResource<ActivitiesResponse>('/api/activities', getJson<ActivitiesResponse>);

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Activities</h2>
        <p>Track student activity minutes and points.</p>
        {resource.status === 'loading' && <p role="status">Loading activities...</p>}
        {resource.status === 'error' && <p role="alert">Unable to load activities: {resource.error.message}</p>}
        {resource.status === 'success' && resource.data.activities.length === 0 && <p>No activities yet.</p>}
        {resource.status === 'success' && resource.data.activities.length > 0 && (
          <ul>
            {resource.data.activities.map((activity, index) => (
              <li key={`${activity.type}-${index}`}>
                {activity.type} - {activity.minutes} minutes ({activity.points} points)
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
