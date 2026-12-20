/**
 * The privacy policy, kept as plain data so it is easy to edit. Each section becomes a
 * heading with paragraphs and optional bullet points on /privacy-policy.
 *
 * Have this reviewed before relying on it legally, and update `lastUpdated` whenever it changes.
 */

export const privacyLastUpdated = "20 December 2026";

export type PolicySection = {
  id: string;
  title: string;
  paragraphs: string[];
  points?: string[];
};

export const privacySections: PolicySection[] = [
  {
    id: "who-we-are",
    title: "Who we are",
    paragraphs: [
      "Hawk Orbit is an education initiative that makes practical education, digital skills and learning opportunities accessible to people who face financial barriers. This policy explains what personal information we collect through this website, why we collect it, and the choices you have.",
      "We keep this simple: we only ask for what we need to reply to you and run our programmes, and we never sell your information.",
    ],
  },
  {
    id: "what-we-collect",
    title: "What we collect",
    paragraphs: ["We collect information only when you choose to send it to us:"],
    points: [
      "Applications from the Get Involved page: your name, email address, optional phone number, and your answers to the form's questions, such as your age, city, what you do now and what you would like to learn, or your organisation's details if you apply as a partner.",
      "Messages from the Contact page: your name, email address, optional phone number, the topic you choose and your message.",
      "Anything you write to us by email, phone or social media.",
    ],
  },
  {
    id: "what-we-dont-collect",
    title: "What we don't collect",
    paragraphs: [
      "You can read every page of this website without signing in or telling us who you are. We do not use advertising or tracking cookies, and we do not build profiles of visitors.",
      "We count page views so we know which pages people find useful. For each page you open we store the page's address and the time, along with a code made from your IP address and browser that changes every day. That code lets us count visitors without a cookie, and it can't be turned back into your IP address or used to follow you from one day to the next.",
      "Our web servers keep standard technical logs, such as IP addresses and the pages requested, for a short time to keep the site secure and working. We also use your IP address briefly to limit how many forms can be sent in a short time, which protects against spam.",
    ],
  },
  {
    id: "how-we-use-it",
    title: "How we use your information",
    paragraphs: ["We use what you send us to:"],
    points: [
      "Read and reply to your application or message.",
      "Decide together with you how you can take part, as a student, volunteer, mentor or partner.",
      "Organise programmes and sessions you join, and keep you informed about them.",
      "Keep the website and its forms safe from spam and misuse.",
    ],
  },
  {
    id: "who-sees-it",
    title: "Who can see it",
    paragraphs: [
      "Only the Hawk Orbit team members who handle applications and messages can see what you send. We do not sell, rent or trade personal information.",
      "We rely on a few trusted services to run the website, and they process information only on our behalf:",
    ],
    points: [
      "Website and server hosting, which stores the website, its database and uploaded photographs.",
      "An email delivery service, which forwards new applications and messages to our team's inbox.",
    ],
  },
  {
    id: "how-long",
    title: "How long we keep it",
    paragraphs: [
      "We keep applications and messages for as long as we need them to reply to you and run the programme you are part of, and then delete them. You can ask us to delete your information sooner at any time.",
    ],
  },
  {
    id: "photos",
    title: "Photographs from our sessions",
    paragraphs: [
      "We share photographs from our programmes on this website to show our work honestly. We ask participants before sharing photographs of them. If you appear in a photograph and would like it removed, write to us and we will take it down.",
    ],
  },
  {
    id: "young-people",
    title: "Young learners",
    paragraphs: [
      "Some of our learners may be under 18. If you are under 18, please ask a parent or guardian before sending us an application. A parent or guardian can contact us at any time to see, correct or delete a young person's information.",
    ],
  },
  {
    id: "your-rights",
    title: "Your choices and rights",
    paragraphs: [
      "You can ask us to tell you what information we hold about you, to correct it, or to delete it. You can also withdraw your consent for us to use it. We follow the Digital Personal Data Protection Act, 2023 of India, and we will respond to every request as soon as we can.",
    ],
  },
  {
    id: "security",
    title: "Keeping it safe",
    paragraphs: [
      "The website uses an encrypted connection (HTTPS). Applications and messages are stored in a private database that only signed-in team members can reach, and admin access is protected with strong passwords. No system is perfectly secure, but we take reasonable care to protect what you share with us.",
    ],
  },
  {
    id: "changes",
    title: "Changes to this policy",
    paragraphs: [
      "If we change how we handle personal information, we will update this page and the date at the top.",
    ],
  },
];
