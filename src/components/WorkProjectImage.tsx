import { WORK_VISUALS, type WorkProjectPreview } from '../workGallery';

export function WorkProjectImage({ project, fillFrame = false }: { project: WorkProjectPreview; fillFrame?: boolean }) {
  const visual = WORK_VISUALS[project.id];
  const logo = visual?.logo;
  const fit = visual?.cover ? 'object-cover object-bottom' : fillFrame && !visual?.contain ? 'object-cover' : 'object-contain';
  const frame = visual?.naturalFrame ? '' : `aspect-[1601/983] ${fit}`;

  return (
    <div className="relative mx-3 mt-3 border-4 border-slate-800 bg-white sm:mx-4 sm:mt-4">
      <img
        src={visual?.image ?? project.image}
        alt={visual?.alt ?? `${project.title} promotional artwork`}
        width={visual?.width ?? project.imageWidth}
        height={visual?.height ?? project.imageHeight}
        loading="lazy"
        style={{ objectPosition: visual?.imagePosition, background: visual?.frameBackground }}
        className={`h-auto w-full ${frame}`}
      />
      {logo && (
        <img
          src={logo.src}
          alt=""
          width={logo.width}
          height={logo.height}
          loading="lazy"
          style={logo.top ? { top: logo.top } : undefined}
          className={`absolute top-3 h-auto max-w-[45%] rounded-xl shadow-md ${logo.align === 'left' ? 'left-3' : 'right-3'} ${logo.wordmark ? 'w-20 bg-white p-1.5 sm:w-24' : 'w-12 ring-2 ring-white sm:w-16'}`}
        />
      )}
    </div>
  );
}
