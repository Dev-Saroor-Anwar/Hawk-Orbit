/**
 * Every fixed piece of wording on the public website that is not in site.ts,
 * applications.ts or privacy.ts: page headings, buttons, labels and messages.
 * The versions in the other languages must have exactly the same shape.
 */

export const seo = {
  siteDescription:
    "Hawk Orbit makes practical education and digital skills accessible to learners who face financial barriers, through hands-on programmes and mentorship.",
  pages: {
    about: {
      title: "About Us: Our Story, Mission and Vision",
      description:
        "Learn who Hawk Orbit is, why we started, and our mission to make practical education and digital skills reachable for learners who face financial barriers.",
    },
    ourWork: {
      title: "Our Work and Programmes",
      description:
        "The programmes Hawk Orbit has run, starting with the Digital Skills Foundation Programme for the Founding Batch 2026: objectives, activities, skills covered and photographs.",
    },
    gallery: {
      title: "Gallery: Photos from Our Sessions",
      description:
        "Photos from Hawk Orbit classroom sessions, workshops, student presentations and projects, organised into albums for each day of our programmes.",
    },
    getInvolved: {
      title: "Get Involved: Learn, Volunteer, Mentor, Partner",
      description:
        "Join Hawk Orbit as a student, volunteer, mentor or partner. There are no rigid selection criteria for students. Tell us how you would like to take part.",
    },
    contact: {
      title: "Contact Us",
      description:
        "Get in touch with Hawk Orbit about joining a programme, volunteering, mentoring or partnering with us. We read every message and reply as soon as we can.",
    },
    privacy: {
      title: "Privacy Policy",
      description:
        "How Hawk Orbit collects, uses, shares and protects personal data under India's DPDP Act, 2023: what we collect, how long we keep it, your rights and how to contact our Grievance Officer.",
    },
    terms: {
      title: "Terms & Conditions",
      description:
        "The terms for using the Hawk Orbit website, student accounts and online courses: access periods, payments, certificates and fair use.",
    },
    refunds: {
      title: "Refund & Cancellation Policy",
      description:
        "Ask for a full refund within 7 days of buying a Hawk Orbit course. Renewals can't be refunded. How to ask, when the money arrives and what happens to your course.",
    },
    album: {
      notFound: "Album not found",
      title: "{title}: Photo Album",
      description: "{count} from {title}{date}, in the Hawk Orbit gallery.",
    },
  },
  breadcrumbHome: "Home",
};

export const ui = {
  common: {
    skipToContent: "Skip to content",
    homeLabel: "Hawk Orbit home",
    photo: "photo",
    photos: "photos",
    dateLocale: "en-GB",
  },
  header: {
    mainNav: "Main",
    joinUs: "Join Us",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    language: "Language",
  },
  footer: {
    footerNav: "Footer",
    explore: "Explore",
    getInvolved: "Get involved",
    contact: "Contact",
    sendMessage: "Send us a message",
    rights: "All rights reserved.",
    privacy: "Privacy Policy",
    terms: "Terms & Conditions",
    refunds: "Refund & Cancellation Policy",
    shipping: "Shipping & Delivery",
    policies: "Policies",
  },
  social: {
    on: "Hawk Orbit on {name}",
    comingSoon: "{name} link coming soon",
    comingSoonShort: "link coming soon",
  },
  team: {
    eyebrow: "Our team",
    title: "The people behind Hawk Orbit.",
    intro: "Mentors, volunteers and organisers who give their time so that more people can learn.",
  },
  gallery: {
    filterLabel: "Filter photos by category",
    all: "All",
    showing: "Showing {count}",
    openPhoto: "Open photo: {name}",
    photo: "Photo",
    photoFrom: "Photo from {name}",
    close: "Close",
    previous: "Previous photo",
    next: "Next photo",
    position: "{index} of {count}",
  },
  forms: {
    optional: "(optional)",
    chooseOne: "Choose one",
    fullName: "Full name",
    email: "Email",
    phone: "Phone number",
    sending: "Sending…",
    close: "Close",
    honeypot: "Leave this empty",
    privacyNote: "We only use these details to reply to you.",
    errors: {
      email: "Please check your email address.",
      general: "Something went wrong. Please try again.",
      network: "We couldn't reach the server. Check your connection and try again.",
    },
    applicationSent: {
      title: "Thank you, we've got it.",
      body: "Our team will read your application and get back to you by email soon.",
    },
    contact: {
      title: "Send us a message",
      intro: "Questions, partnerships or anything else. We usually reply within a few days.",
      topic: "What is it about?",
      message: "Message",
      submit: "Send message",
      privacyBefore: "We only use these details to reply to you. See our",
      privacyAfter: ".",
      privacyLink: "privacy policy",
      sentTitle: "Thank you, your message is on its way.",
      sentBody: "We read every message and will reply to you by email as soon as we can.",
      sendAnother: "Send another message",
      topics: [
        "General enquiry",
        "Partnership or collaboration",
        "Joining a programme",
        "Volunteering or mentoring",
        "Supporting our work",
        "Something else",
      ],
    },
  },
  home: {
    heroEyebrow: "Education without barriers",
    heroTitle: "Bridging the Gap Between Potential and Opportunity.",
    exploreWork: "Explore Our Work",
    becomePart: "Become a Part of Hawk Orbit",
    heroImages: { main: "Founding Batch 2026", top: "Classroom", bottom: "Workshop" },
    aboutEyebrow: "About Hawk Orbit",
    aboutTitle: "Financial circumstances should never decide who gets to learn.",
    aboutIntro:
      "Hawk Orbit is an education initiative for people who deserve access to learning but face financial barriers. We create accessible learning spaces where people build practical skills, discover their potential and reach real opportunities.",
    mission: "Our Mission",
    vision: "Our Vision",
    readStory: "Read our story",
    whatWeDoEyebrow: "What we do",
    whatWeDoTitle: "Practical learning that leads somewhere.",
    topicsCovered: "Topics covered",
    seeProgramme: "See the programme",
    batchImages: { main: "Students at work", top: "Project showcase", bottom: "Certificate day" },
    momentsEyebrow: "Moments from our work",
    momentsTitle: "The people and sessions behind Hawk Orbit.",
    momentsIntro:
      "Photographs from the Founding Batch: classrooms, workshops, presentations and the team that made it happen.",
    viewGallery: "View the full gallery",
    openInGallery: "{name}: open in the gallery",
    impactEyebrow: "Our impact",
    impactTitle: "What the Founding Batch achieved.",
    involvedEyebrow: "Get involved",
    involvedTitle: "Become a part of Hawk Orbit.",
    involvedIntro: "Whether you want to learn, teach, help or partner with us, there is a place for you.",
    updatesEyebrow: "Latest updates",
    updatesTitle: "News from Hawk Orbit.",
    joinUs: "Join Us",
    contact: "Contact",
  },
  about: {
    eyebrow: "About Us",
    title: "Financial circumstances should never be a barrier to education.",
    intro: "Who we are, our story, our mission and vision, and the philosophy behind how we work.",
    whoWeAre: "Who we are",
    whoWeAreTitle: "An education initiative built on access.",
    story: "Our story",
    storyTitle: "Why Hawk Orbit started.",
    mission: "Our mission",
    vision: "Our vision",
    philosophy: "Our philosophy",
    approach: "Our approach",
    approachTitle: "How we work with learners.",
    teamTitle: "Meet the team.",
    seeWork: "See our work",
    getInvolved: "Get involved",
  },
  ourWork: {
    eyebrow: "Our Work",
    title: "The programmes, workshops and activities we have run.",
    intro:
      "A record of what Hawk Orbit has actually done: each programme with its objectives, activities, the skills covered and photographs from the sessions.",
    programmes: "Programmes",
    programmesTitle: "Practical programmes built around real skills.",
    when: "When",
    duration: "Duration",
    format: "Format",
    objectives: "Objectives",
    activities: "Activities conducted",
    skills: "Skills covered",
    outcomes: "Outcomes and learning experiences",
    apply: "Apply to learn",
    seePhotos: "See photos from the batch",
    more: "More programmes will be added here as we run them.",
    impact: "Our impact so far",
    howWeWork: "How we work",
    photographs: "Photographs",
    fromGallery: "From the gallery",
    viewGallery: "View the full gallery",
    albumsSoon: "Photo albums from our sessions will appear here soon.",
  },
  galleryPage: {
    eyebrow: "Gallery",
    title: "Moments from our work.",
    intro: "Classroom sessions, workshops, student projects and the people behind Hawk Orbit.",
    albums: "Albums",
    allPhotos: "All photos",
    emptyTitle: "Photos are on their way",
    emptyBody: "We are adding photographs from the Founding Batch 2026. Check back soon.",
    back: "Gallery",
    loadingAlbum: "Loading album…",
  },
  getInvolved: {
    eyebrow: "Get Involved",
    title: "Become a part of Hawk Orbit.",
    intro: "Join as a student, volunteer, mentor or partner. There are no rigid selection criteria for students.",
    notSureBefore: "Not sure where you fit? Write to us at",
    notSureFallback: "our contact page",
    notSureAfter: "and we will help you find the right way in.",
  },
  contact: {
    eyebrow: "Contact",
    title: "Talk to us.",
    intro: "General enquiries, partnerships and anything else. Send us a message and we will get back to you.",
    email: "Email",
    phone: "Phone",
    follow: "Follow us",
    joinTitle: "Want to join or partner with us?",
    joinBody: "Students, volunteers, mentors and partners each have a short application form.",
    joinLink: "Go to Get Involved",
  },
  privacyPage: {
    eyebrow: "Privacy Policy",
    title: "Your information, handled with care.",
    intro:
      "This policy explains what personal data Hawk Orbit collects when you visit our website, apply to join a programme, take or buy a course or get in touch, why we need it, who we share it with, how long we keep it and how we protect it. It also sets out your rights under Indian law and how to reach us if you have a question or a concern. We have tried to write it in plain language, so you know exactly what happens to the information you trust us with.",
    onThisPage: "On this page",
    effectiveFrom: "Effective from",
    lastUpdated: "Last updated",
    summaryTitle: "The short version",
    summaryNote: "This summary is here to help. The full policy below is what applies.",
    contactTitle: "Contact and grievances",
    contactIntro:
      "To use any of your rights, withdraw your consent, raise a complaint or ask a question about this policy, contact our Grievance Officer. Please tell us your name, how you have been in touch with us, and what you would like us to do.",
    contactOfficer:
      "Our Grievance Officer is the person in our team responsible for answering questions and complaints about personal data. Please write in English. You do not need to use any special form or legal language.",
    businessName: "Business name",
    website: "Website",
    address: "Registered address",
    email: "Email",
    phone: "Phone",
    contactPageBefore: "You can also reach us through our",
    contactPageLink: "contact page",
    contactPageEnd: ".",
    contactPageAfter:
      ". We acknowledge every request, aim to respond within 30 days, and in any case within the time the law allows. If you are not satisfied with our response, you can complain to the Data Protection Board of India.",
  },
  termsPage: {
    eyebrow: "Terms & Conditions",
    title: "Clear terms for learning with us.",
    intro:
      "These are the rules for using our website, your student account and our courses, in plain language: what you get, what it costs, and what we ask of each other.",
    contactTitle: "Questions about these terms",
    contactIntro: "Write to us if anything here is unclear, or if you have a complaint about a course or a payment. Please write in English.",
  },
  refundPage: {
    eyebrow: "Refund & Cancellation Policy",
    title: "7 days to get your money back.",
    intro:
      "We want you to be happy with the course you chose. If you are not, ask us within 7 days of buying it and we will refund you in full. Renewals can't be refunded.",
    contactTitle: "Ask for a refund",
    contactIntro: "Send us the course name and your receipt number. Please write in English.",
  },
  notFound: {
    eyebrow: "Page not found",
    title: "We couldn't find that page.",
    body: "The page may have moved, or the address may have a typo. Try one of these instead.",
    home: "Go to the home page",
    contact: "Contact us",
  },
};

/** Fill {name} style placeholders in a piece of wording. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
