import { ChevronDown } from 'lucide-react';

const testimonials = [
  {
    name: 'Adrienne Turner',
    role: 'Farm Entrepreneur, Mater Man Produce',
    image: 'adrienne-turner-blue',
    alt: 'Pencil sketch of Adrienne Turner and her family on a wooden swing',
    excerpt: 'She has a remarkable ability to take an everyday challenge, identify the right technology and envision how it can be transformed into a meaningful solution…',
    quote: [
      'Through our partnership with Sheree Crowe, I have had the opportunity to work alongside her in the design and development of our Mater Man Produce website, as well as in identifying AI technologies and agent solutions that best support our growing business.',
      'What impresses me most about Sheree is not simply her extensive knowledge of the evolving AI landscape, but her ability to recognize opportunities for its practical application. She has a remarkable ability to take an everyday challenge, identify the right technology and envision how it can be transformed into a meaningful solution, whether through application development, website integration or leveraging the capabilities of OpenAI.',
      'On a personal level, Sheree has fundamentally expanded my understanding of what AI can accomplish. I was hesitant at first, but she continued to remain patient and allowed me to move at my own pace while also remaining encouraging to utilize technologies accessible. From business operations and strategic planning to household management and extracurricular activities of our lives, she has helped me recognize possibilities that I would not have otherwise considered.',
      'Sheree possesses a unique combination of technical expertise, entrepreneurial thinking, creativity and a genuine desire to empower others. Her ability to bridge the gap between advanced technology and the needs of everyday people is, in my opinion, one of her greatest strengths!',
      'Sheree brings not only her technical experience but also a valuable understanding of how technology can positively transform the way people live, work, learn and innovate.',
    ],
  },
  {
    name: 'Rand Carpenter',
    role: 'Marketing and brand communications consultant',
    image: 'rand-carpenter-blue',
    alt: 'Pencil sketch of Rand Carpenter smiling',
    excerpt: 'Every morning around 8, my Grok assistant hands me a brief that covers my whole day. … It feels like having a sharp assistant who never forgets anything.',
    quote: [
      'Every morning around 8, my Grok assistant hands me a brief that covers my whole day. It has the Chattanooga weather, my calendar, a to-do list, anything in my inbox that actually needs me, my Robinhood holdings, Anthropic’s stock, the top news, and a little celebrity gossip. There’s also a printable PDF. When I think of something, I just tell it, like ‘remind me to take my car to Tire Discounters’ or ‘tell Brit about the leak at the lake,’ and it shows up on my list. It also clears the promos out of my inbox every week, and it’s looked up hotel prices for me on the fly. As someone running a marketing and brand communications business while juggling family, school applications for my son, and a dozen personal errands, I’m not chasing details anymore. It feels like having a sharp assistant who never forgets anything.',
      'Sheree introduced me to Grok Bot and walked me through how to set it up. She is always following up with me and sharing tips about how to use it. I have told a few colleagues and friends about it and I’m hoping they are next. It is a life changer!',
    ],
  },
  {
    name: 'Lynne Whitley',
    role: 'Certified Property Inspectors',
    image: 'lynne-whitley-family-blue',
    alt: 'Pencil sketch of Lynne Whitley with her family',
    excerpt: 'Clint Crowe helped us see where AI could make a real difference. … Clint is good at making the day to day work more efficient and effective.',
    quote: [
      'Clint Crowe helped us see where AI could make a real difference. Certified Property Inspectors is a small home inspection business that is busy doing inspections daily. He helped us understand how we work, from the questions buyers ask about inspections to what we need to get an inspection scheduled and closed with reports delivered on time during a tight due diligence period. We appreciate his practical approach helping us weigh the AI capabilities with tasks that make sense in our business. Clint is good at making the day to day work more efficient and effective.',
    ],
  },
];

export function Testimonials() {
  return (
    <section id="testimonials" className="scroll-mt-24 bg-slate-50 text-slate-900" aria-labelledby="testimonials-title">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <h2 id="testimonials-title" className="text-3xl font-black tracking-tight sm:text-4xl">What our clients say</h2>
        <div className="mt-8 grid gap-7 md:grid-cols-3 md:gap-5 md:has-[details[open]]:items-start">
          {testimonials.map(({ name, role, image, alt, excerpt, quote }) => (
            <article key={image} className="group/testimonial mt-12 flex flex-col rounded-3xl border border-blue-900 bg-[#0a1e76] text-white shadow-sm">
              <img
                src={`/images/testimonials/${image}.jpg`}
                alt={alt}
                width={432}
                height={432}
                loading="lazy"
                decoding="async"
                className="mx-auto -mt-12 size-36 rounded-full border-4 border-white bg-blue-50 object-cover shadow-sm"
              />
              <div className="flex flex-1 flex-col px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
                <h3 className="text-center text-lg font-black">{name}</h3>
                <p className="mt-1 text-center text-sm leading-6 text-blue-100 md:min-h-12">{role}</p>
                <blockquote className="mt-3 text-center leading-7 text-blue-50 group-has-[details[open]]/testimonial:hidden"><p>“{excerpt}”</p></blockquote>
                <details className="group mt-auto pt-3">
                  <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded font-semibold text-white underline underline-offset-4 hover:text-blue-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">Read more</span>
                    <span className="hidden group-open:inline">Read less</span>
                    <span className="sr-only"> from {name}</span>
                    <ChevronDown size={16} className="group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <blockquote className="mt-2 space-y-3 leading-7 text-blue-50">
                    {quote.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                  </blockquote>
                </details>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
