import { lazy, Suspense, useState } from 'react';
import FootballApp from './FootballApp';
// Golf brings in the 3D engine: load it only when someone tees off.
const GolfApp = lazy(() => import('./golf/GolfApp').then((m) => ({ default: m.GolfApp })));
import { Locker } from './ui/Locker';
import { Home, SportSelect, Statistics, Today } from './hub/Hub';
import { loadProfile, saveProfile, type Profile } from './engine/progression';
import { loadCareer } from './engine/career';
import '@fontsource/press-start-2p/400.css';
import './App.css';

export type Route =
  | { to: 'home' }
  | { to: 'sports' }
  | { to: 'today' }
  | { to: 'locker' }
  | { to: 'stats' }
  | { to: 'football'; daily?: boolean }
  | { to: 'golf'; daily?: boolean };

export default function App() {
  const [route, setRoute] = useState<Route>({ to: 'home' });
  // Re-read the saved profile whenever we come back to a hub screen (games save as they go).
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const go = (r: Route) => {
    setProfile(loadProfile());
    setRoute(r);
    window.scrollTo(0, 0);
  };
  const back = (to: 'home' | 'sports' | 'today') => () => go({ to });

  switch (route.to) {
    case 'home': return <Home profile={profile} go={go} />;
    case 'sports': return <SportSelect go={go} />;
    case 'today': return <Today go={go} />;
    case 'stats': return <Statistics onBack={back('home')} />;
    case 'locker':
      return (
        <Locker
          profile={profile}
          career={loadCareer()}
          onChange={(p) => {
            setProfile(p);
            saveProfile(p);
          }}
          onBack={back('home')}
        />
      );
    case 'football': return <FootballApp key={String(route.daily)} daily={route.daily} onExit={back(route.daily ? 'today' : 'sports')} />;
    case 'golf':
      return (
        <Suspense fallback={<div className="menu"><p className="fine">Loading the course…</p></div>}>
          <GolfApp key={String(route.daily)} daily={route.daily} onExit={back(route.daily ? 'today' : 'sports')} />
        </Suspense>
      );
  }
}
