import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowDown, ArrowRight, BookOpen, CalendarCheck, Check, CheckCheck, CheckCircle2, ClipboardList, GitBranch, MapPin, MessageSquare, Pause, Play, Users } from 'lucide-react';
import './TraceProductTour.css';

const scenes = [
  { title: 'Walk through the job', tab: 'Walkthrough', detail: 'Mara describes the request in front of her. A follow-up brings out the check she makes before offering a visit.', icon: MessageSquare },
  { title: 'Find where people differ', tab: 'Compare', detail: 'Both people check the address. Select the photo step and a different rule for returning customers comes into view.', icon: GitBranch },
  { title: 'Agree on the exception', tab: 'Decide', detail: 'Mara keeps the estimator’s exception for returning customers. The instruction changes as she decides.', icon: CheckCheck },
  { title: 'Give the team a playbook', tab: 'Playbook', detail: 'A teammate can open the published guide on their phone and answer the next customer without calling the owner.', icon: BookOpen },
];
const sceneDuration = 7200;
const motionPreference = '(prefers-reduced-motion: no-preference)';
function subscribeToMotion(change: () => void) {
  const media = window.matchMedia(motionPreference);
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
}
const deviceAllowsMotion = () => window.matchMedia(motionPreference).matches;
const staticFirstRender = () => false;

function Accounts() {
  return <div className="tt-accounts">
    <div className="tt-quote tt-enter"><b>Mara · Owner</b><p>“I ask for photos before offering a time.”</p></div>
    <div className="tt-quote tt-enter tt-second"><b>Jamie · Estimator</b><p>“For returning customers, I book the visit first.”</p></div>
  </div>;
}

function Screen({ index }: { index: number }) {
  if (index === 0) return <div className="tt-split">
    <div className="tt-canvas"><div className="tt-card tt-enter"><div className="tt-card-cap"><ClipboardList/>Incoming request</div><strong>Exterior trim estimate</strong><p>“You painted our porch last summer. Could you come by next week?”</p><div className="tt-field"><MapPin/>24 Maple Lane</div><div className="tt-field">Photos attached <b>None</b></div></div></div>
    <div className="tt-panel"><div className="tt-card-cap"><MessageSquare/>Owner walkthrough</div><h4>What do you check before you book?</h4><div className="tt-quote tt-enter tt-second"><b>Mara · Owner</b><p>“I confirm the address and ask for photos.”</p></div><div className="tt-follow tt-enter tt-third">What happens when the request has no photos?</div></div>
  </div>;
  if (index === 1) return <div className="tt-split">
    <div className="tt-canvas tt-map"><div className="tt-node">Receive quote request</div><ArrowDown/><div className="tt-node tt-selected">Check address and photos <GitBranch/></div><div className="tt-path tt-enter tt-second">Photos missing</div><div className="tt-node">Book site visit</div></div>
    <div className="tt-panel"><div className="tt-card-cap"><Users/>Linked accounts</div><h4>When are photos required?</h4><Accounts/></div>
  </div>;
  if (index === 2) return <div className="tt-split">
    <div className="tt-canvas"><div className="tt-card"><div className="tt-card-cap"><GitBranch/>Owner decision</div><strong>Photos missing</strong><div className="tt-choice tt-enter"><CheckCircle2/>Keep an exception</div><div className="tt-field">Condition</div><div className="tt-condition tt-enter tt-second">Returning customer</div></div></div>
    <div className="tt-panel"><div className="tt-card-cap"><BookOpen/>Instruction preview</div><h4>Check the photos</h4><p>Ask for site photos before scheduling a visit.</p><div className="tt-follow tt-enter tt-third"><b>Returning customer?</b><br/>You may book first and request photos afterward.</div></div>
  </div>;
  return <div className="tt-canvas tt-final"><div className="tt-guide tt-enter"><div className="tt-card-cap"><BookOpen/>Employee playbook <span>v1</span></div><strong>Quote request to site visit</strong><div className="tt-guide-row"><Check/>Confirm the site address.</div><div className="tt-guide-row"><Check/>Check for photos.</div><div className="tt-follow tt-enter tt-second">Returning customer? Book first and request photos afterward.</div><div className="tt-guide-row tt-enter tt-third"><CalendarCheck/>Confirm the visit time.</div></div></div>;
}

export function TraceProductTour() {
  const [index, select] = useState(0);
  const allowMotion = useSyncExternalStore(subscribeToMotion, deviceAllowsMotion, staticFirstRender);
  const [playChoice, setPlaying] = useState<boolean | null>(null);
  const playing = playChoice ?? allowMotion;
  const [visible, setVisible] = useState(false);
  const root = useRef<HTMLElement>(null);
  const remaining = useRef(sceneDuration);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {threshold: 0.2});
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  // Each freshly selected screen gets its full reading time, including after a pause.
  useEffect(() => { remaining.current = sceneDuration; }, [index]);
  useEffect(() => {
    if (!playing || !visible) return;
    const started = performance.now();
    let advanced = false;
    const timer = window.setTimeout(() => {
      advanced = true;
      remaining.current = sceneDuration;
      select(previous => (previous + 1) % scenes.length);
    }, remaining.current);
    return () => {
      window.clearTimeout(timer);
      if (!advanced) remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [index, playing, visible]);
  function choose(next: number) {
    setPlaying(false);
    select(next);
    remaining.current = sceneDuration;
  }
  const scene = scenes[index];
  return <section ref={root} className="trace-tour" aria-label="Sweetwater Trace product walkthrough">
    <div className="tt-controls"><div className="tt-select" role="group" aria-label="Choose a screen">{scenes.map(({tab,icon:Icon}, i) =>
      <button type="button" key={tab} aria-pressed={index===i} onClick={()=>choose(i)}><Icon size={16}/>{tab}</button>)}</div>
      <button className="tt-play" type="button" aria-label={playing?'Pause walkthrough':'Play walkthrough'} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={17}/>:<Play size={17}/>}</button></div>
    <div className="tt-window"><div className="tt-windowbar"><span className="tt-product">Trace</span><span>Alder &amp; Pine Painting</span><span className="tt-demo-label">Fictional example</span></div>
      <div key={index} className={'tt-screen'+(playing&&visible?' tt-running':'')}><Screen index={index}/></div>
    </div>
    <div className="tt-caption" aria-live={playing?'off':'polite'}><div><h3>{scene.title}</h3><p>{scene.detail}</p></div><button type="button" aria-label={index===3?'Restart walkthrough':'Next screen'} onClick={()=>choose((index+1)%scenes.length)}><ArrowRight size={18}/></button></div>
  </section>;
}
