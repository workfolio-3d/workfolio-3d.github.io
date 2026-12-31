/*
  EVERYTHING YOU NEED TO EDIT IS IN THIS FILE.

  To swap a placeholder for a real website:
    1. Put its images in media/<slug>/
    2. Change the block below: name, text, url, cover and images.

  You can have any number of projects. The ribbon repeats them to stay full.
  hover is the picture that the liquid effect uncovers.
  shots is optional: the pictures of the project page, when they are others than images.
  slug is also the address: /work/<slug>/ (copy a folder in work/ for a new one).
*/
window.Workfolio = {};

window.Workfolio.site = {
  name: 'Workfolio',
  role: '3D websites',
  intro: ['Interactive 3D websites.', 'Scenes, motion and detail,', 'built for the browser.'],
  footer: 'Design, 3D and development',
  email: 'hello@example.com',
  work: { title: ['SELECTED WORK', '(2026)'] },
  about: {
    text: ['Placeholder text about the studio.', 'Who you are, what you make', 'and who you make it for.'],
    image: 'project-05/detail.webp',
    rows: [
      ['Focus', ['3D websites', 'Product stories', 'Scroll animation']],
      ['Tools', ['Three.js', 'GSAP', 'Blender']],
    ],
  },
  services: {
    title: ['WHAT WE DO'],
    items: [
      ['3D design', 'project-05/cover.webp'],
      ['Web development', 'project-08/cover.webp'],
      ['Motion', 'project-07/cover.webp'],
      ['Product visuals', 'project-09/cover.webp'],
    ],
  },
  contact: { text: ['Have a website in mind?', 'Write to us.'], image: 'project-06/cover.webp' },
};

window.Workfolio.projects = [
  {
    slug: 'saanjh',
    name: 'Saanjh',
    category: 'Luxury real estate',
    role: '',
    year: '2026',
    info: 'Forty homes above Lake Geneva, one on each floor. The tower appears in the visitor’s own weather and at their own hour, and can be switched to morning, sunset, rain or snow. Visitors choose a floor, look at the plan and walk through a full-floor home.',
    url: 'https://saanjh-homes.github.io/',
    cover: 'cover.webp',
    images: ['cover.webp', 'detail.webp', 'gardens.webp', 'floors.webp'],
    hover: 'detail.webp',
  },
  {
    slug: 'bunbite',
    name: 'BUNBITE',
    category: 'Smash burger restaurant',
    role: '',
    year: '2026',
    info: 'A smash burger restaurant in Ahmedabad, told one layer at a time. As you scroll, a 3D burger builds itself from toasted brioche to sesame crown. Visitors can swap the ingredients, build their own burger and order for pickup or delivery.',
    url: 'https://bunbite.github.io/',
    cover: 'cover.webp',
    images: ['cover.webp', 'detail.webp', 'hero.webp', 'plate.webp'],
    hover: 'detail.webp',
    shots: [
      'showcase/01-brand-ecosystem.webp',
      'showcase/02-self-service-kiosk.webp',
      'showcase/03-mobile-ordering.webp',
      'showcase/04-desktop-experience.webp',
      'showcase/05-qr-table-menu.webp',
      'showcase/06-qr-touchpoint.webp',
      'showcase/07-multi-device.webp',
      'showcase/08-interface.webp',
      'showcase/09-brand-identity.webp',
      'showcase/10-at-the-counter.webp',
    ],
  },
  {
    slug: 'level-zero',
    name: 'Level Zero',
    category: 'Interactive space journey',
    role: '',
    year: '2026',
    info: 'A 3D journey through the universe. Scrolling rewinds tonight’s sky to the beginning, then travels through the Milky Way, past the Sun and every planet, out to a black hole. Visitors can turn 50 worlds in 3D and find all 460 known moons.',
    url: 'https://shunyaspace.github.io/',
    cover: 'cover.webp',
    images: ['cover.webp', 'detail.webp', 'earth.webp', 'solar-system.webp'],
    hover: 'detail.webp',
  },
  /* Hidden for now. To show it again, remove this line and the closing line below.
  {
    slug: 'forgotten-world',
    name: 'The Forgotten World',
    category: 'Interactive 3D world',
    role: '',
    year: '2026',
    info: 'A walk through a drowned autumn ruin, with still water, falling leaves and old inscriptions. Visitors guide a cloaked wanderer on foot or look down from above, and unfold a map to find their way. A slider moves the light from morning to night, when the lanterns glow.',
    url: 'https://lost-realm.github.io/',
    cover: 'cover.webp',
    images: ['cover.webp', 'detail.webp', 'night.webp', 'above.webp'],
    hover: 'detail.webp',
  },
  */
  {
    slug: 'maverick',
    name: 'Maverick',
    category: 'Enterprise drones',
    role: '',
    year: '2026',
    info: 'An interactive flight through a fleet of enterprise drones. Scrolling takes the visitor through the camera, the rotors, the environmental test lab and aerial mapping, then pulls the airframe apart piece by piece. A build lab lets them configure their own drone.',
    url: 'https://maverick-drone.netlify.app/',
    cover: 'cover.webp',
    images: ['cover.webp', 'detail.webp', 'horizon.webp', 'mapping.webp'],
    hover: 'detail.webp',
  },
  {
    slug: 'reno-home',
    name: 'Reno Home',
    category: 'Interior design and renovation',
    role: '',
    year: '2026',
    info: 'A one-stop renovation platform in Dubai that brings interior design, renovation and financing together. The site shows finished homes and offices, the designers behind them, and an app for approvals, milestones and budget. Clients can pay over 3, 6 or 12 months.',
    url: 'https://www.renohome.ae/',
    cover: 'cover.webp',
    images: ['cover.webp', 'detail.webp', 'app.webp', 'portfolio.webp'],
    hover: 'detail.webp',
  },
  {
    slug: 'flora',
    name: 'Flora',
    category: 'Online flower shop',
    role: '',
    year: '2026',
    info: 'A flower shop where every bouquet is alive in 3D. Scrolling opens seven bouquets one after another, from roses and peonies to lavender and tulips. Visitors can turn each one round, look inside, build their own stem by stem and add a handwritten card.',
    url: 'https://floraposy.github.io/',
    cover: 'cover.webp',
    images: ['cover.webp', 'detail.webp', 'peony.webp', 'lavender.webp'],
    hover: 'detail.webp',
  },
  {
    slug: 'project-09',
    name: 'Project 09',
    category: '3D website',
    role: 'Design, 3D, development',
    year: '2026',
    info: 'Placeholder text. Two or three short sentences about this website: what it is for, what moves, and what the visitor can do in it.',
    url: '',
    cover: 'cover.webp',
    images: ['cover.webp', 'detail.webp'],
    hover: 'detail.webp',
  },
];
