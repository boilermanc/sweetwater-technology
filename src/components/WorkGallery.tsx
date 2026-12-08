import { PROJECTS } from '../constants';
import { findWorkProfile } from '../marketing';
import { WORK_GALLERY, type WorkProjectCategory } from '../workGallery';
import { WorkProjectDetails, WorkProjectLabels } from './WorkProjectDetails';
import { WorkProjectImage } from './WorkProjectImage';

const projectGroups: { category: WorkProjectCategory; title: string; headingId: string }[] = [
  { category: 'App', title: 'Apps', headingId: 'work-apps-heading' },
  { category: 'Ecommerce', title: 'Ecommerce', headingId: 'work-ecommerce-heading' },
  { category: 'Website', title: 'Websites', headingId: 'work-websites-heading' },
];

function WorkProjectCard({ item }: { item: (typeof WORK_GALLERY)[number] }) {
  const catalogProject = PROJECTS.find(project => project.id === item.id);
  const project = catalogProject ?? (item.preview && { id: item.id, ...item.preview });
  if (!project) return null;

  const profile = findWorkProfile(item.id);
  const website = item.website ?? catalogProject?.link;
  const links = [];
  if (website) links.push({ href: website, label: `Visit ${project.title}` });
  if (profile) links.push({ href: `/work/${profile.slug}/`, label: 'Read the project profile' });

  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <WorkProjectImage project={project} fillFrame />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="text-2xl font-black text-slate-900">{project.title}</h3>
        <WorkProjectLabels category={item.category} status={item.status} />
        <p className="mt-3 flex-1 leading-7 text-slate-700">{item.problem}</p>
        <WorkProjectDetails
          title={project.title}
          problem={item.problem}
          solution={item.solution}
          category={item.category}
          status={item.status}
          links={links}
        />
      </div>
    </article>
  );
}

function TraceProject() {
  const problem = 'When two people do the same job differently, it can be hard to agree on what to change.';

  return (
    <article className="mt-5 rounded-3xl border border-blue-200 bg-blue-50 p-6 sm:p-8" aria-labelledby="trace-project-heading">
      <h3 id="trace-project-heading" className="text-2xl font-black text-slate-900">Sweetwater Trace</h3>
      <WorkProjectLabels category="App" status="Launched" />
      <p className="mt-3 max-w-3xl leading-7 text-slate-700">{problem}</p>
      <WorkProjectDetails
        title="Sweetwater Trace"
        category="App"
        status="Launched"
        problem={problem}
        solution="Trace lets you compare two ways of doing the same job side by side so you can see where the steps differ and decide which parts are worth automating."
        links={[{ href: '/trace/', label: 'Explore Sweetwater Trace' }]}
      />
    </article>
  );
}

export function WorkGallery() {
  return (
    <div id="work-projects-heading" className="mt-14 scroll-mt-24 space-y-12">
      {projectGroups.map(({ category, title, headingId }) => (
        <section key={category} aria-labelledby={headingId}>
          <h2 id={headingId} className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">{title}</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {WORK_GALLERY.filter(item => item.category === category).map(item => (
              <WorkProjectCard key={item.id} item={item} />
            ))}
          </div>
          {category === 'App' && <TraceProject />}
        </section>
      ))}
    </div>
  );
}
