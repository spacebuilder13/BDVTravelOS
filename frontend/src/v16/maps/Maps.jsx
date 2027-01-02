import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, ChevronRight, Plus, Route, Search } from 'lucide-react';
import { ROLES } from '../../constants/roles';
import { useAuth } from '../../contexts/AuthContext';
import { listComponents } from '../../services/plannerAPI';
import { getTripFull, listTrips } from '../../services/tripAPI';
import { plural } from '../dashboard/services';
import { PageHead, PageState, Panel } from '../leads/parts';
import PlaceSearch from './PlaceSearch';
import RouteDiagram from './RouteDiagram';
import { directionsUrl, pointsOf } from './route';

const titleOf = (trip) => trip.trip_title || trip.destination_summary || 'Untitled trip';
const about = (trip) => [trip.destination_summary || trip.trip_title, trip.quote_no].filter(Boolean).join(' · ') || 'No destination yet';

function SavedRoute({ trip }) {
  const [points, setPoints] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    let live = true; // ignore an answer that arrives after another route was chosen
    setFailed(false);
    getTripFull(trip.id)
      .then(async full => pointsOf(full, full.stops.length ? [] : await listComponents(trip.id)))
      .then(list => live && setPoints(list))
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [trip.id]);
  useEffect(load, [load]);

  return (
    <Panel title={titleOf(trip)} data-testid="v16-route"
      action={<Link className="v16-btn active" to={`/app/planner/${trip.id}`}><ArrowUpRight size={18} />Open trip</Link>}>
      {!points ? <PageState failed={failed} onRetry={load} /> : points.some(p => !p.start) ? (
        <>
          <RouteDiagram points={points} />
          <div className="v16-between v16-route-note">
            <small>Route diagram · Not to scale</small>
            {points.length > 1 && <a className="v16-link" href={directionsUrl(points)} target="_blank" rel="noopener noreferrer">Google Maps <ArrowUpRight size={15} /></a>}
          </div>
          <ol className="v16-stops">
            {points.map((p, i) => (
              <li key={p.id}>
                <b>{i + 1}</b><b>{p.name}</b>
                <span>{p.start ? 'Start' : [p.mode, p.nights > 0 && plural(p.nights, 'night')].filter(Boolean).join(' · ') || 'Stop'}</span>
              </li>
            ))}
          </ol>
        </>
      ) : <div className="v16-empty">This trip has no places on the map yet. Open the trip and choose a location for its items.</div>}
    </Panel>
  );
}

function SavedRoutes() {
  const [trips, setTrips] = useState(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [params, setParams] = useSearchParams();
  const load = useCallback(() => {
    setFailed(false);
    listTrips().then(list => setTrips(list || [])).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  if (!trips) return <PageState failed={failed} onRetry={load} />;
  if (!trips.length) return <div className="v16-panel v16-empty">No saved routes yet. A route is saved with each trip in the Trip Planner.</div>;
  const query = text.trim().toLowerCase();
  const shown = trips.filter(t => !query || [t.client_name, t.trip_title, t.destination_summary, t.quote_no].some(v => v?.toLowerCase().includes(query)));
  const chosen = trips.find(t => t.id === params.get('trip')) || trips[0];

  return (
    <div className="v16-maps">
      <Panel title="Saved routes">
        <input className="v16-input" type="search" placeholder="Search by client" aria-label="Search by client" value={text} onChange={e => setText(e.target.value)} />
        <div className="v16-routes">
          {shown.map(t => (
            <button type="button" key={t.id} className="v16-item" aria-pressed={t.id === chosen.id} onClick={() => setParams({ trip: t.id }, { replace: true })}>
              <span className="v16-tile blue"><Route size={18} /></span>
              <span className="v16-item-text"><b>{t.client_name}</b><small>{about(t)}</small></span>
              <ChevronRight size={18} />
            </button>
          ))}
          {!shown.length && <div className="v16-empty">Nothing matches this search.</div>}
        </div>
      </Panel>
      <SavedRoute key={chosen.id} trip={chosen} />
    </div>
  );
}

export default function Maps() {
  const { user } = useAuth();
  const [searching, setSearching] = useState(false);
  const canPlan = ROLES.planner.includes(user?.role); // trips are for these roles only
  return (
    <div data-testid="v16-maps">
      <PageHead title="Maps & Routes" hint="Saved routes by client and quote">
        <button type="button" className="v16-btn" onClick={() => setSearching(true)}><Search size={18} />Search a place</button>
        {canPlan && <Link className="v16-btn primary" to="/app/planner" state={{ newTrip: true }}><Plus size={18} />New route</Link>}
      </PageHead>
      {canPlan ? <SavedRoutes /> : <div className="v16-panel v16-empty">Saved routes belong to trips, which your role can&rsquo;t open. You can still search for a place.</div>}
      {searching && <PlaceSearch onClose={() => setSearching(false)} />}
    </div>
  );
}
