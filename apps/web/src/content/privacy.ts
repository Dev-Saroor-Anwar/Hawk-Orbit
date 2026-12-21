/**
 * The privacy policy, kept as plain data so it is easy to edit. Each section becomes a
 * numbered heading on /privacy-policy, with paragraphs, bullet points and optional
 * sub-headings of its own.
 *
 * Have this reviewed before relying on it legally, and update `privacyLastUpdated`
 * whenever it changes.
 */

export const privacyLastUpdated = "21 December 2026";
export const privacyEffectiveFrom = "21 December 2026";

export type PolicyBlock = {
  paragraphs?: string[];
  points?: string[];
};

export type PolicySubsection = PolicyBlock & {
  title: string;
};

export type PolicySection = PolicyBlock & {
  id: string;
  title: string;
  subsections?: PolicySubsection[];
};

/** The short version shown in a card above the full policy. */
export const privacySummary: string[] = [
  "We only collect what you choose to send us through our forms, plus a count of page views that does not identify you.",
  "We use it to reply to you and run our programmes, and for nothing else.",
  "We never sell, rent or trade your information, and we do not use advertising or tracking cookies.",
  "You can ask us at any time to see, correct or delete your information.",
];

export const privacySections: PolicySection[] = [
  {
    id: "introduction",
    title: "Introduction",
    paragraphs: [
      "Hawk Orbit (\"Hawk Orbit\", \"we\", \"us\" or \"our\") is an education initiative that makes practical education, digital skills and learning opportunities accessible to people who face financial barriers. We run learning programmes, connect learners with volunteers and mentors, and work with partner organisations to reach more people.",
      "To do this work, we sometimes need to know a little about the people we work with. A student who applies to a programme needs to tell us who they are and what they want to learn. A volunteer needs to tell us what they can help with. A partner organisation needs to tell us how to reach them. We treat every piece of information shared with us as something that has been trusted to us, and we handle it with that in mind.",
      "This Privacy Policy explains, in plain language, how we collect, use, share, store and protect personal data when you visit our website, apply to take part in our programmes or contact us. It also explains the rights you have over your data and how to use them. It is written to meet the Digital Personal Data Protection Act, 2023 and the Digital Personal Data Protection Rules, 2025 of India.",
      "By using this website or sending us your details, you acknowledge that you have read and understood this policy. Where we rely on your consent, we ask for it clearly at the point you share your information. Giving consent is always your choice, and you can withdraw it at any time, as easily as you gave it.",
    ],
    subsections: [
      {
        title: "Our approach in a few words",
        points: [
          "Collect less: we only ask for what we need for a clear purpose, and we never ask for more \"just in case\".",
          "Be open: we tell you what we collect and why, before you share it.",
          "Stay in control: you can see, correct or delete your information whenever you want.",
          "Keep it safe: we protect what you share and only let the people who need it see it.",
        ],
      },
    ],
  },
  {
    id: "scope",
    title: "Scope and definitions",
    paragraphs: [
      "This policy applies to personal data we handle through this website, including the Get Involved application forms and the Contact form, and through the emails, phone calls and messages that follow from them. It also applies to photographs from our sessions that we publish on this website.",
      "It does not cover other websites, apps or services that we link to, such as social media platforms, even if they show our name or logo. Those services decide for themselves how they handle your data and have their own privacy policies.",
      "Some words in this policy have a specific meaning, taken from India's data protection law. We explain them here so the rest of the policy is easy to follow:",
    ],
    points: [
      "\"Personal data\" means any information about you from which you can be identified, either on its own or together with other information. Your name, email address, phone number and a photograph of your face are all personal data.",
      "\"You\" means the person whose personal data we handle. The law calls you the Data Principal. When the person is a child, it includes the child's parent or lawful guardian.",
      "\"We\" act as the Data Fiduciary. This means we decide why and how your personal data is used, and we are responsible for looking after it properly, including when a service provider handles it for us.",
      "\"Data Processor\" means an outside service provider that handles personal data only on our behalf and on our instructions, such as the company that hosts our website.",
      "\"Processing\" means anything done with personal data, from collecting and storing it, to using, sharing, correcting and finally deleting it.",
      "\"Consent\" means your free, specific, informed and clear agreement to us using your data for a stated purpose, given by a clear action such as sending a form.",
    ],
  },
  {
    id: "information-we-collect",
    title: "Information we collect",
    paragraphs: [
      "We collect as little as we can. Most of what we hold is what you choose to send us.",
    ],
    subsections: [
      {
        title: "Information you give us",
        points: [
          "Student, volunteer and mentor applications: your name, email address, optional phone number, and your answers to the form, such as your age, city, what you do now, what you would like to learn, your skills and the time you can give.",
          "Partner applications: your name, your organisation's name and details, your email address, optional phone number and how you would like to work with us.",
          "Contact form messages: your name, email address, optional phone number, the topic you choose and your message.",
          "Anything you send us directly by email, phone or social media.",
        ],
      },
      {
        title: "Information collected automatically",
        points: [
          "Page views: for each page you open we store the page's address, the time, and a code made from your IP address and browser that changes every day. The code lets us count visitors without a cookie. It cannot be turned back into your IP address or used to follow you from one day to the next.",
          "Spam protection: when you send a form, we hold your IP address in memory for ten minutes to limit how many forms can be sent in a short time. It is not saved.",
          "Server logs: our hosting provider keeps standard technical logs, such as IP addresses, browser type and the pages requested, to keep the website secure and working.",
        ],
      },
      {
        title: "Information we do not collect",
        paragraphs: [
          "You can read every page of this website without signing in or telling us who you are. We do not ask for sensitive information such as government ID numbers, financial details, health information, religion or caste, and we ask you not to include it in your messages.",
        ],
      },
    ],
  },
  {
    id: "how-we-use",
    title: "How and why we use your information",
    paragraphs: [
      "We use personal data only for clear, specific purposes, and only on a lawful basis: your consent, or a legitimate use the law allows, such as when you have voluntarily given us your data for a particular purpose.",
    ],
    subsections: [
      {
        title: "With your consent, or because you asked us to",
        points: [
          "To read, assess and reply to your application or message.",
          "To work out with you how you can take part, as a student, volunteer, mentor or partner.",
          "To organise programmes and sessions you join, and keep you informed about schedules and changes.",
          "To send you updates about future programmes, only if you have asked for them. You can stop them at any time.",
        ],
      },
      {
        title: "To keep the website safe and working",
        points: [
          "To protect our forms from spam, abuse and misuse.",
          "To understand which pages people find useful, using page-view counts that do not identify you.",
          "To comply with the law, respond to lawful requests from authorities, and protect our rights and the safety of our learners and team.",
        ],
      },
    ],
  },
  {
    id: "cookies",
    title: "Cookies and similar technologies",
    paragraphs: [
      "The public pages of this website do not set advertising, analytics or tracking cookies, and we do not use third-party trackers, social media pixels or fingerprinting.",
      "The only cookie we use is a strictly necessary sign-in cookie for members of our team when they use the private admin area. Visitors never receive it.",
    ],
  },
  {
    id: "sharing",
    title: "Who we share it with",
    paragraphs: [
      "We do not sell, rent or trade personal data. Inside Hawk Orbit, only the team members who handle applications and messages can see what you send, and only as much as they need.",
      "We use a small number of trusted service providers, who act as our Data Processors. They may process personal data only on our instructions, under contract, and must keep it secure:",
    ],
    points: [
      "Website hosting and database provider, which runs the website and stores applications and messages.",
      "File storage provider (Cloudflare R2), which stores the photographs shown on the website.",
      "Email delivery provider (Brevo), which forwards new applications and messages to our team's inbox.",
      "Our team's email service, where those notifications are received and answered.",
    ],
    subsections: [
      {
        title: "Other disclosures",
        points: [
          "When required by law, a court order or a lawful request from a government authority.",
          "To prevent fraud, investigate misuse, or protect the rights, property or safety of Hawk Orbit, our learners or others.",
          "With your permission, for example when you ask us to introduce you to a partner organisation.",
        ],
      },
    ],
  },
  {
    id: "transfers",
    title: "Where your data is stored",
    paragraphs: [
      "Some of our service providers store or process data on servers outside India. Where this happens, we transfer data only to countries the Government of India has not restricted, and we choose providers that protect it to a standard at least as high as this policy.",
    ],
  },
  {
    id: "retention",
    title: "How long we keep it",
    paragraphs: [
      "We keep personal data only for as long as we need it for the purpose it was collected for, or as long as the law requires, and then delete it or make it anonymous.",
    ],
    points: [
      "Applications: while you take part in our programmes, and for up to 12 months after your last programme ends. Applications that do not lead to taking part are deleted within 12 months.",
      "Contact form messages and emails: up to 12 months after our last reply, unless they become part of an application or partnership.",
      "Spam protection data: held in memory for ten minutes and never saved.",
      "Page-view records: kept to compare visits over time. They contain no information that identifies you.",
      "Server logs: kept by our hosting provider for a short period, usually no longer than 30 days.",
    ],
    subsections: [
      {
        title: "When you ask us to delete it",
        paragraphs: [
          "You can ask us to delete your data sooner at any time. We will do so unless the law requires us to keep it, and we will tell you if that is the case.",
        ],
      },
    ],
  },
  {
    id: "security",
    title: "How we protect it",
    paragraphs: [
      "We take reasonable security safeguards to protect personal data against unauthorised access, loss, misuse and alteration. These include:",
    ],
    points: [
      "An encrypted connection (HTTPS) for every page and form on the website.",
      "A private database that only signed-in team members can reach, with access limited to the people who need it.",
      "Strong, hashed passwords and secure sign-in sessions for the admin area.",
      "Spam and abuse protection on every form.",
      "Keeping the website's software and its dependencies up to date.",
    ],
    subsections: [
      {
        title: "If something goes wrong",
        paragraphs: [
          "No system is perfectly secure. If a personal data breach happens, we will act quickly to contain it, and we will inform the people affected and the Data Protection Board of India as the law requires, explaining what happened, what it may mean for you and what we are doing about it.",
        ],
      },
    ],
  },
  {
    id: "your-rights",
    title: "Your rights",
    paragraphs: [
      "Under the Digital Personal Data Protection Act, 2023 you have the following rights over your personal data. You can use any of them free of charge by writing to us using the details in the contact section below.",
    ],
    points: [
      "Right to information: to ask for a summary of the personal data we hold about you, how we use it, and who we have shared it with.",
      "Right to correction and completion: to ask us to correct information that is wrong or out of date, or to complete information that is missing.",
      "Right to erasure: to ask us to delete your personal data when it is no longer needed, or when you withdraw your consent.",
      "Right to withdraw consent: to withdraw consent at any time, as easily as you gave it. This does not affect anything we did with your data before you withdrew it.",
      "Right to grievance redressal: to complain to us about how we have handled your data, and to receive a response.",
      "Right to nominate: to name another person who can exercise these rights for you in the event of your death or incapacity.",
    ],
    subsections: [
      {
        title: "How we handle requests",
        paragraphs: [
          "We may ask you to confirm your identity before acting on a request, so that we never give your information to someone else. We aim to respond within 30 days, and in any case within the time the law allows.",
          "If you are not satisfied with our response, you can take your complaint to the Data Protection Board of India once you have raised it with us.",
        ],
      },
    ],
  },
  {
    id: "children",
    title: "Children and young learners",
    paragraphs: [
      "Some of our learners are under 18. Indian law treats anyone under 18 as a child and requires the consent of a parent or lawful guardian before we process a child's personal data.",
      "If you are under 18, please ask your parent or guardian to read this policy and to send the application with you, or to confirm their consent when we contact you. If we find we have received a child's data without that consent, we will contact the parent or guardian or delete it.",
      "We never use children's data for tracking, behavioural monitoring or targeted advertising. A parent or guardian can contact us at any time to see, correct or delete their child's information.",
    ],
  },
  {
    id: "photos",
    title: "Photographs and media",
    paragraphs: [
      "We share photographs from our sessions on this website and on our social media to show our work honestly. We ask participants for permission before sharing photographs in which they can be recognised, and for children we ask a parent or guardian.",
      "If you appear in a photograph and would like it removed, write to us and we will take it down from this website promptly.",
    ],
  },
  {
    id: "third-party-links",
    title: "Links to other websites",
    paragraphs: [
      "Our website links to other websites and services, such as our social media pages. Those websites have their own privacy policies, and we are not responsible for how they handle your data. Please read their policies before sharing information with them.",
    ],
  },
  {
    id: "changes",
    title: "Changes to this policy",
    paragraphs: [
      "We may update this policy when our work, our services or the law changes. When we do, we will change the \"last updated\" date at the top of this page. If a change significantly affects how we use data you have already given us, we will tell you directly and, where required, ask for your consent again.",
    ],
  },
];
