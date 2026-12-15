import type { AppProject } from './types';

export type WorkProjectPreview = Pick<AppProject, 'id' | 'title' | 'image' | 'imageWidth' | 'imageHeight'>;
export type WorkProjectStatus = 'Early Access' | 'In Process' | 'Launched';
export type WorkProjectCategory = 'Website' | 'Ecommerce' | 'App';

export const WORK_DESCRIPTION = 'Explore the websites, apps, and workflows we build. See the problem behind each project and how we tackled it.';

export const CLIENT_STORIES = [
  {
    service: 'Consulting and Coaching',
    title: 'Choosing where to start with AI Assistants',
    client: 'A solopreneur consultant',
    problem: 'She was juggling client work, her own business, and family responsibilities. She wanted to try AI but didn’t know which tools fit her day.',
    approach: 'She completed an intake survey about her workload, budget, and routine. Then we compared existing tools and coached her through setting up the agents that best fit her work and life.',
  },
  {
    service: 'Technology audits & improvements',
    title: 'Decrease in website reach',
    client: 'A local landscaping business',
    problem: 'The owner reported being harder to find on Google and seeing spam where she expected customer inquiries.',
    approach: 'We audited the site and scoped fixes within the existing website and budget. We tested the quote form, enabled spam protection, and improved the site’s answers for AI search (AEO).',
    status: 'Improvements underway',
  },
  {
    service: 'Custom development & automation',
    title: 'Handling calls while inspectors are in the field',
    client: 'A home inspection company',
    problem: 'Missed calls = lost business. When inspectors are on a job and can’t pick up, callers may book with someone else before they get a callback.',
    approach: 'We are developing a voice and scheduling workflow around the handoff from the caller to the inspector.',
    status: 'In development',
  },
];

// Projects selected for the public Work gallery.
export const WORK_GALLERY: {
  id: string;
  category: WorkProjectCategory;
  status: WorkProjectStatus;
  problem: string;
  solution: string;
  preview?: Omit<WorkProjectPreview, 'id'>;
  website?: string;
}[] = [
  {
    id: 'morning-glory-cottage',
    category: 'Website',
    status: 'In Process',
    problem: 'Guests who find Morning Glory Cottage online currently book through a third-party rental platform and pay third-party fees.',
    solution: 'We built a website for guests to explore the cottage and maintain autonomous control for content and marketing. We’re adding direct booking so guests can request dates. This template could help other short-term rental managers take requests on their own sites and avoid third-party fees.',
    preview: { title: 'Morning Glory Cottage', image: '/images/optimized/morning-glory-cottage-website.webp', imageWidth: 1601, imageHeight: 983 },
    website: 'https://morningglorycottage.info/',
  },
  {
    id: 'lanewise',
    category: 'App',
    status: 'Early Access',
    problem: 'Freight brokers have to pull shipment details out of emails, check rates, and write similar replies for every quote.',
    solution: 'LaneWise pulls shipment details from a connected inbox, checks a market rate, and drafts a quote with its assumptions visible. The broker reviews, adjusts, and sends the reply.',
  },
  {
    id: 'spectiq',
    category: 'App',
    status: 'Early Access',
    problem: 'When inspectors are in the field, a buyer’s call can go to voicemail. By the time the team calls back, the buyer may have booked someone else.',
    solution: 'SpectIQ brings inspection inquiries, estimates, and scheduling into one workflow. We’re developing an AI answering service to pick up calls, confirm property and service details, check availability, and book inspections within the company’s rules. The planned pilot can also transfer a caller or set up a callback when someone needs to step in.',
  },
  {
    id: 'atl-urban-farms',
    category: 'Ecommerce',
    status: 'Launched',
    problem: 'Selling live seedlings online meant coordinating customer orders with harvest, shipping, and local pickup.',
    solution: 'We built a custom online store and a back office to manage orders, processing, shipping, and local pickup. The storefront has detailed plant listings, multiple payment options, and shipping powered by ShipEngine.',
  },
  {
    id: 'mater-man-produce',
    category: 'Ecommerce',
    status: 'In Process',
    problem: 'Mater Man Produce needed one place for customers to see what’s in season and find out when to visit the farm stand.',
    solution: 'We built a website for the family farm with produce listings, weekly specials, farm share information, and seasonal events. It also tells the farm’s story and gives visitors the hours and directions they need to plan a visit.',
    preview: { title: 'Mater Man Produce', image: '/images/optimized/mater-man-produce-website.webp', imageWidth: 1601, imageHeight: 983 },
    website: 'https://matermanproduce.com/',
  },
  {
    id: 'rejoice',
    category: 'App',
    status: 'Launched',
    problem: 'It can take time to find a Bible reading or reflection that speaks to what you or someone you know is going through.',
    solution: 'The app Rejoice asks what you are feeling and suggests scripture, reflection prompts, and prayer points based on that feeling.',
  },
  {
    id: 'pera',
    category: 'App',
    status: 'In Process',
    problem: 'Families often keep the photos but lose the stories behind them and the sound of a loved one’s voice.',
    solution: 'We’re building a screen-free tabletop companion that helps older adults record stories sparked by a photo or a family member’s question. In the Pera app, storytellers can review each recording, add photos, and choose who can listen.',
    preview: { title: 'Pera', image: '/images/optimized/pera-website.webp', imageWidth: 1601, imageHeight: 983 },
    website: 'https://hellopera.com/',
  },
  {
    id: 'pera-home',
    category: 'App',
    status: 'Early Access',
    problem: 'When school, practices, church, and family plans are spread across calendars and messages, it’s easy to miss what’s coming up.',
    solution: 'We built Pera Home as a shared planner for Christian families. It gives the household one place to see school events, practices, church activities, and time together.',
    preview: { title: 'Pera Home', image: '/images/optimized/pera-home-website.webp', imageWidth: 1601, imageHeight: 983 },
    website: 'https://perahome.app/',
  },
  {
    id: 'rekkrd',
    category: 'App',
    status: 'Launched',
    problem: 'Cataloging a record collection by hand takes time, especially when you have to look up each album.',
    solution: 'With Rekkrd, you can photograph an album cover to identify it and add the details to your collection. You can also import an existing Discogs collection and keep track of what you’ve listened to.',
  },
  {
    id: 'once-upon-a-drawing',
    category: 'App',
    status: 'Launched',
    problem: 'Families wanted a way to preserve a child’s drawing and the story they imagined around it.',
    solution: 'Once Upon a Drawing turns the artwork into a personalized storybook that families can order in hardcover.',
  },
  {
    id: 'alison',
    category: 'Website',
    status: 'Launched',
    problem: 'Alison’s family and friends needed a place to gather the stories, photographs, and memories they each held.',
    solution: 'We built a memorial website with photographs, a timeline, places, and music tied to Alison’s life. People who knew her can share a written memory, photos, or a recording for the family to review and add to the site.',
  },
  {
    id: 'still-janes-daughter',
    category: 'Website',
    status: 'In Process',
    problem: 'Sheree wanted to preserve memories of her mother, Jane, and tell the family stories behind old photographs and recordings.',
    solution: 'We built a personal memoir website with a timeline of Jane’s life, Sheree’s essays and reflections, and stories in the family’s own voices.',
    preview: { title: 'Still Jane’s Daughter', image: '/images/optimized/still-janes-daughter.jpg', imageWidth: 841, imageHeight: 841 },
    website: 'https://stilljanesdaughter.com/',
  },
  {
    id: 'sproutify-website',
    category: 'Website',
    status: 'Launched',
    problem: 'Growers needed a way to find which Sproutify tools fit a commercial farm, a school program, or a home tower garden.',
    solution: 'We built the Sproutify website to explain the software and support available to each kind of grower, with links to explore the products and a way to ask for help.',
    preview: { title: 'Sproutify Website', image: '/images/optimized/sproutify-website.webp', imageWidth: 1601, imageHeight: 983 },
    website: 'https://www.sproutify.app/',
  },
  {
    id: 'sproutify-farm',
    category: 'App',
    status: 'Launched',
    problem: 'On our aeroponic farm, it was hard to keep orders, seeding schedules, and harvests in sync.',
    solution: 'Sproutify Farm brings orders, planting plans, individual tower records, and harvest tracking into one system. It also supports nutrient monitoring and pest management, with mobile apps designed for greenhouse use.',
  },
  {
    id: 'sproutify',
    category: 'App',
    status: 'Launched',
    problem: 'Home tower gardeners need to remember what they’re growing, what it needs, and what they’ve already tried.',
    solution: 'Sproutify Home gives them one place to plan a tower garden, track plants, and get help with pests. It includes a plant catalog and a planning assistant for home growers.',
  },
  {
    id: 'sproutify-classrooms',
    category: 'App',
    status: 'Early Access',
    problem: 'Teachers running a classroom garden need to track plant care and give students ways to take part.',
    solution: 'Sproutify School lets teachers track plant growth, water conditions, and harvests. It gives students activities that help them take part in caring for the garden.',
  },
  {
    id: 'sproutify-micro',
    category: 'App',
    status: 'Launched',
    problem: 'Microgreen growers have to line up trays at different stages with the orders they need to fill.',
    solution: 'Sproutify Micro tracks trays from seeding to harvest alongside inventory, tasks, and customer orders.',
  },
];

type WorkVisual = {
  alt: string;
  image?: string;
  width?: number;
  height?: number;
  cover?: boolean;
  contain?: boolean;
  naturalFrame?: boolean;
  logo?: { src: string; width: number; height: number; wordmark?: boolean; top?: string; align?: 'left' };
};

export const WORK_VISUALS: Partial<Record<string, WorkVisual>> = {
  lanewise: {
    image: '/images/lanewise-site.png',
    alt: 'LaneWise website showing a sample freight request and a quote draft for review',
    width: 1265,
    height: 712,
    logo: { src: '/images/lanewise-icon.png', width: 512, height: 512 },
  },
  spectiq: {
    image: '/images/spectiq-site.png',
    alt: 'SpectIQ website with a sample inspection inquiry',
    width: 1265,
    height: 712,
    contain: true,
    logo: { src: '/images/project-logos/spectiq.svg', width: 188, height: 40, wordmark: true, top: '20%' },
  },
  'sproutify-farm': {
    image: '/images/optimized/sproutify-farm-greenhouse.webp',
    alt: 'Rows of white aeroponic towers growing leafy greens in a greenhouse',
    width: 1152,
    height: 706,
    logo: { src: '/images/project-logos/sproutify-farm.png', width: 500, height: 170, wordmark: true, align: 'left' },
  },
  sproutify: {
    image: '/images/optimized/sproutify-home-sunroom.webp',
    alt: 'An aeroponic tower growing greens beside a dining table in a sunny room',
    width: 600,
    height: 400,
    logo: { src: '/images/project-logos/sproutify-home.png', width: 500, height: 170, wordmark: true },
  },
  'sproutify-classrooms': {
    image: '/images/optimized/sproutify-school-classroom.webp',
    alt: 'A teacher demonstrates a leafy aeroponic tower to students in a classroom',
    width: 1600,
    height: 983,
    logo: { src: '/images/project-logos/sproutify-school.png', width: 500, height: 170, wordmark: true, align: 'left' },
  },
  'sproutify-micro': {
    alt: 'Trays of microgreens growing on shelves under grow lights',
    logo: { src: '/images/project-logos/sproutify-micro.png', width: 500, height: 170, wordmark: true, align: 'left' },
  },
  'atl-urban-farms': {
    alt: 'Seedling tables inside the ATL Urban Farms greenhouse',
    cover: true,
    logo: { src: '/images/project-logos/atl-urban-farms.png', width: 120, height: 120 },
  },
  'mater-man-produce': {
    alt: 'Mater Man Produce homepage with the heading “Grown Here. Picked This Morning.” over tomato seedlings',
    naturalFrame: true,
  },
  alison: {
    image: '/images/optimized/alison-website.webp',
    alt: 'Alison’s memorial website with her portrait and the heading “A beautiful life remembered.”',
    width: 1238,
    height: 679,
    naturalFrame: true,
  },
  'still-janes-daughter': {
    alt: 'Sheree with her mother Jane at Christmas in 1979',
    logo: { src: '/images/project-logos/still-janes-daughter.png', width: 705, height: 231, wordmark: true },
  },
  'sproutify-website': {
    alt: 'Sproutify homepage with the heading “Grow smarter, with Sproutify.” and a link to explore products',
    naturalFrame: true,
  },
  'morning-glory-cottage': {
    alt: 'Morning Glory Cottage homepage with a view of Lake Hiwassee from the screened porch and a link to check availability',
    naturalFrame: true,
  },
  rejoice: {
    alt: 'Open Bible with colored lights above its pages',
    logo: { src: '/images/project-logos/rejoice.png', width: 128, height: 128 },
  },
  rekkrd: {
    alt: 'Rekkrd vinyl collection app artwork',
    logo: { src: '/images/project-logos/rekkrd.svg', width: 512, height: 512 },
  },
  'once-upon-a-drawing': {
    alt: 'Once Upon a Drawing storybook artwork',
    logo: { src: '/images/project-logos/once-upon-a-drawing.webp', width: 192, height: 192 },
  },
  pera: {
    alt: 'Pera homepage showing the tabletop storytelling companion beside the heading “A voice to remember.”',
    naturalFrame: true,
  },
  'pera-home': {
    alt: 'Pera Home website with an illustrated house and the heading “Family plans, made lighter.”',
    naturalFrame: true,
  },
};
