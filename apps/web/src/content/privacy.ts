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
      "Hawk Orbit (\"Hawk Orbit\", \"we\", \"us\" or \"our\") is an education initiative that makes practical education, digital skills and learning opportunities accessible to people who face financial barriers.",
      "This Privacy Policy explains how we collect, use, share, store and protect personal data when you visit our website, apply to take part in our programmes or contact us, and the rights you have over that data. It is written to meet the Digital Personal Data Protection Act, 2023 and the Digital Personal Data Protection Rules, 2025 of India.",
      "By using this website or sending us your details, you acknowledge that you have read this policy. Where we rely on your consent, we ask for it clearly at the point you share your information, and you can withdraw it at any time.",
    ],
  },
  {
    id: "scope",
    title: "Scope and definitions",
    paragraphs: [
      "This policy applies to personal data we handle through this website and through the emails, calls and messages that follow from it. It does not cover other websites that we link to, which have their own policies.",
      "In this policy:",
    ],
    points: [
      "\"Personal data\" means any information about you from which you can be identified, such as your name, email address or phone number.",
      "\"You\" means the person whose personal data we handle. The law calls you the Data Principal. For a child, it includes the child's parent or lawful guardian.",
      "\"We\" act as the Data Fiduciary, which means we decide why and how your personal data is used, and we are responsible for it.",
      "\"Processing\" means anything done with personal data, including collecting, storing, using, sharing and deleting it.",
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
];
