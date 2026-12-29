import type { ApplicationKind } from "./applications";

// Static content for the first build. These values move to the FastAPI
// backend and admin panel later, so keep the shapes simple and serialisable.

export const site = {
  name: "Hawk Orbit",
  tagline: "Bridging the Gap Between Potential and Opportunity.",
  description: "Practical education and digital skills for people who deserve them but can't afford them.",
  centralMessage:
    "Opportunities should reach those who deserve them, not just those who can afford them.",
  // The business details shown in the footer, on the contact page and on the policy pages.
  // They should match the KYC documents given to Razorpay. An empty value is not shown.
  /** The registered legal name, if it differs from "Hawk Orbit". */
  legalName: "",
  email: "hawkorbitoffice@gmail.com",
  phone: "",
  phoneHref: "",
  /** Where the business is based. Each language has its own version in its site.ts. */
  location: "New Delhi, India",
  // Paste each profile link into href. Icons without a link show greyed out
  // and are not clickable.
  socials: [
    { label: "Facebook", href: "" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/saud-anwer-khan-540730250/" },
    { label: "Instagram", href: "https://www.instagram.com/hawkorbit/" },
  ] as { label: string; href: string }[],
};

export const navLinks = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Our Work", href: "/our-work" },
  { label: "Courses", href: "/courses" },
  { label: "Gallery", href: "/gallery" },
  { label: "Get Involved", href: "/get-involved" },
  { label: "Contact", href: "/contact" },
];

export const mission: string =
  "To make practical education, digital skills and learning opportunities accessible to individuals who deserve them but face financial barriers.";

export const vision: string =
  "A future where financial circumstances never decide who gets to learn, grow and reach an opportunity.";

// The About Us page, following the sections in the website brief.
export const about = {
  whoWeAre: [
    "Hawk Orbit is an education-focused initiative dedicated to making practical education, digital skills and learning opportunities accessible to individuals who deserve them but cannot afford them.",
    "We believe that financial circumstances should never become a barrier to education. We create accessible learning environments where people can develop practical skills, discover their potential and gain exposure to opportunities.",
  ],
  story: [
    "Hawk Orbit began with a simple observation: many people with the drive to learn are held back not by ability, but by cost. Practical courses in digital skills are often priced beyond the reach of the people who would benefit from them most.",
    "We set out to close that gap. In 2026 we ran our first programme, the Digital Skills Foundation Programme, with a Founding Batch of 30 students over four weeks and eight practical sessions. It is the start of a record of work we intend to keep growing, one programme at a time.",
  ],
  philosophy: {
    quote: "Education and opportunities should not be limited by financial circumstances.",
    body: "Hawk Orbit supports people who deserve access to learning but face financial barriers. There are no rigid or restrictive selection criteria. If you want to learn, there is a place for you.",
  },
  approach: [
    {
      title: "Practical first",
      body: "Every session centres on doing. Learners use real tools and work on real tasks, so the skills stay with them.",
    },
    {
      title: "Open to those who need it",
      body: "No rigid selection criteria. We focus on people for whom cost would otherwise be the barrier.",
    },
    {
      title: "Guided by practitioners",
      body: "Sessions are run by people who use these skills in their own work, and mentors stay close to learners.",
    },
    {
      title: "Honest about our work",
      body: "We document what we actually do, with real photographs and plain numbers, and avoid claims we can't support.",
    },
  ],
};

// `short` is the line on the home page; `body` is the fuller text on the page itself.
export const whatWeDo = [
  {
    title: "Practical skills programmes",
    body: "Hands-on courses in skills people can use straight away, taught through real projects rather than theory alone.",
    short: "Hands-on courses built around real projects.",
  },
  {
    title: "Workshops and sessions",
    body: "Focused workshops on digital tools, creative work and careers, run by people who do the work themselves.",
    short: "Short sessions led by people who do the work.",
  },
  {
    title: "Mentorship and guidance",
    body: "Connecting learners with mentors who help them find direction, build confidence and take the next step.",
    short: "Mentors who help learners find direction.",
  },
  {
    title: "Exposure to opportunities",
    body: "Helping learners discover freelancing, careers and further learning they may not have known were open to them.",
    short: "Paths into freelancing, careers and further study.",
  },
];

export const foundingBatch = {
  title: "Digital Skills Foundation Programme",
  batch: "Founding Batch 2026",
  summary:
    "Our first programme: four weeks of practical, interactive learning in the digital skills that open doors to work and freelancing.",
  description:
    "The Digital Skills Foundation Programme brought together our Founding Batch of 30 students for eight practical sessions. Each session paired a short introduction with hands-on work, so learners spent their time trying the tools themselves rather than only listening.",
  when: "2026",
  duration: "Four weeks, eight sessions",
  format: "Practical and interactive learning",
  objectives: [
    "Introduce learners to digital skills that are in demand for work and freelancing.",
    "Let every learner practise each skill hands-on, not only in theory.",
    "Show the different paths these skills can open, from freelancing to further learning.",
    "Build the confidence to keep learning after the programme ends.",
  ],
  activities: [
    "Classroom sessions introducing each skill and its tools",
    "Hands-on workshops and practice exercises",
    "Student projects applying what was learned",
    "Presentations of student work to the group",
    "Guidance on personal branding and freelancing",
    "A closing session with certificates for the batch",
  ],
  outcomes: [
    "Learners worked with the tools behind social media marketing, design and video editing themselves.",
    "Students presented their own work and received feedback from mentors and peers.",
    "The batch explored how to present themselves online and how freelancing works.",
  ],
  /** Used in the course details search engines read. */
  learningHours: "16",
  facts: [
    { label: "Weeks", value: "4" },
    { label: "Sessions", value: "8" },
    { label: "Students", value: "30" },
    { label: "Learning hours", value: "16" },
  ],
  topics: [
    "Social Media Marketing",
    "Graphic Designing",
    "Video Editing",
    "Personal Branding",
    "Freelancing Fundamentals",
    "Digital Skills and Career Opportunities",
  ],
};

// Only verified numbers belong here. Each one is editable from the admin panel later.
export const impactStats = [
  { value: "30", label: "Students in the Founding Batch" },
  { value: "8", label: "Sessions delivered" },
  { value: "16", label: "Hours of practical learning" },
  { value: "6", label: "Digital skills covered" },
];

export const involvement: { slug: ApplicationKind; title: string; body: string; short: string; cta: string }[] = [
  {
    slug: "student",
    title: "Join as a Student",
    body: "Want to learn practical skills? There are no rigid selection criteria. Tell us about yourself.",
    short: "No rigid selection criteria. Just tell us about yourself.",
    cta: "Apply to learn",
  },
  {
    slug: "volunteer",
    title: "Become a Volunteer",
    body: "Help run sessions, organise events and support learners on the ground.",
    short: "Help run sessions and events.",
    cta: "Volunteer with us",
  },
  {
    slug: "mentor",
    title: "Become a Mentor",
    body: "Share what you know and guide learners as they find their path.",
    short: "Share what you know with learners.",
    cta: "Mentor a learner",
  },
  {
    slug: "partner",
    title: "Partner with Us",
    body: "Institutions and organisations can collaborate on programmes, spaces and outreach.",
    short: "Work with us on programmes and spaces.",
    cta: "Start a partnership",
  },
];

export const galleryPreview = [
  { label: "Classroom session", category: "Classroom Sessions" },
  { label: "Student presentation", category: "Presentations" },
  { label: "Hands-on workshop", category: "Workshops & Activities" },
  { label: "Student project", category: "Student Projects" },
  { label: "Team and volunteers", category: "Team & Volunteers" },
];

// Sample entries until updates are published from the admin panel.
export const latestUpdates = [
  {
    date: "2026",
    category: "Programme",
    title: "Founding Batch 2026 completes the Digital Skills Foundation Programme",
  },
  {
    date: "Coming soon",
    category: "Gallery",
    title: "Photographs from the Founding Batch",
  },
  {
    date: "Coming soon",
    category: "Get involved",
    title: "Mentor and volunteer enquiries",
  },
];
