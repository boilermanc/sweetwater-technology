import { CLIENT_STORIES } from '../workGallery';

export function ClientWorkStories() {
  return (
    <div className="mt-6 grid gap-4 md:grid-cols-3">
      {CLIENT_STORIES.map(story => (
        <article key={story.title} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <p className="font-bold text-blue-700">{story.service}</p>
          <h3 className="mt-2 text-xl font-black text-slate-900">{story.title}</h3>
          <p className="mt-1 text-sm font-semibold text-slate-600">{story.client}</p>
          <p className="mt-4 leading-7 text-slate-700">{story.problem}</p>
          <p className="mt-3 leading-7 text-slate-700">{story.approach}</p>
          {story.status && <p className="mt-auto pt-4 text-sm font-bold text-slate-700">{story.status}</p>}
        </article>
      ))}
    </div>
  );
}
