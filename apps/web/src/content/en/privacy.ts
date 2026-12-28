/**
 * The privacy policy, kept as plain data so it is easy to edit. Each section becomes a
 * numbered heading on /privacy-policy, with paragraphs, bullet points and optional
 * sub-headings of its own.
 *
 * Have this reviewed before relying on it legally, and update `privacyLastUpdated`
 * whenever it changes.
 */

export const privacyLastUpdated: string = "28 December 2026";
export const privacyEffectiveFrom: string = "21 December 2026";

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
  "We collect what you choose to give us through our forms, your student account and your course purchases, plus a count of page views that does not identify you.",
  "We use it to reply to you, run our programmes and give you your courses. Razorpay takes the payments: we never see your card, UPI or bank details.",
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
      "This policy applies to personal data we handle through this website, including the Get Involved application forms, the Contact form, student accounts, online courses and course payments, and through the emails, phone calls and messages that follow from them. It also applies to photographs from our sessions that we publish on this website.",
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
      "We collect as little personal data as we can. Most of what we hold is information you choose to send us through a form or a message. A small amount of technical information is collected automatically when you visit the website, and we explain exactly what that is below, so there are no surprises.",
      "You can read the public pages, browse our courses and watch free previews without an account and without telling us who you are. You need a free student account only to join or buy a course.",
    ],
    subsections: [
      {
        title: "Information you give us",
        paragraphs: [
          "When you fill in one of our forms, we receive the details you type in. Fields marked as optional are truly optional: you can leave them empty and we will still read and answer your form.",
        ],
        points: [
          "Student applications: your name, email address, optional phone number, your age, your city or town, what you are doing now (for example, studying or working) and what you would like to learn.",
          "Volunteer applications: your name, email address, optional phone number, your city or town, how you would like to help and when you are free.",
          "Mentor applications: your name, email address, optional phone number, your field or profession, your years of experience, how you would like to mentor, and an optional LinkedIn or portfolio link.",
          "Partner applications: your name, email address, optional phone number, your organisation's name, your role, the type of organisation, an optional website, and how you would like to work with us.",
          "Student accounts: your name, your email address and a password. We store the password only as a one-way hash, so nobody, including our team, can read it. We ask whether you are under 18, and if you are, we also ask for a parent's or guardian's email address and record when they confirmed the account.",
          "Contact form messages: your name, email address, optional phone number, the topic you choose and your message.",
          "Direct contact: anything you send us by email, phone, WhatsApp or social media, such as your name, contact details and what you write.",
        ],
      },
      {
        title: "Your courses, certificates and payments",
        paragraphs: ["When you use a student account, we also keep a record of what you do with it:"],
        points: [
          "Courses: which courses you joined and when, which lectures you marked as watched, when you finished, and when your access ends.",
          "Certificates: your name, the course title, the date and a certificate ID. Anyone who has the ID or the link can open the certificate and see these details, so that an employer or a college can check it is genuine. Share it only with people you want to see it.",
          "Payments: the course, the amount, the date, whether it was paid, failed or refunded, the type of payment method (such as UPI or card), Razorpay's reference numbers and your receipt.",
          "Card numbers, UPI PINs and bank passwords: you enter these with Razorpay, our payment provider, and never with us. We do not receive or store them.",
        ],
      },
      {
        title: "Why we ask for each detail",
        points: [
          "Your name, so we know who we are talking to and can address you properly.",
          "Your email address and phone number, so we can reply to you. We only use your phone number if you give it, and only to contact you about your application or message.",
          "Your name and email address on a student account, so you can sign in, get receipts and reset your password, and so your certificates carry the right name.",
          "Your age and city, so we can place you in a programme that suits you, and so we know when we need a parent's or guardian's consent.",
          "Your learning goals, experience, skills and availability, so we can match learners with the right sessions, and volunteers and mentors with the right learners.",
          "Organisation details, so we understand a partner's work and how we can help each other.",
        ],
      },
      {
        title: "Information collected automatically",
        paragraphs: [
          "Like almost every website, ours receives some technical information when your browser asks for a page. We keep this to a minimum:",
        ],
        points: [
          "Page views: for each page you open, we store the page's address (for example, /about), the time, and a short code made from your IP address and browser details mixed with a secret value that changes every day. This lets us count how many different people visited on a given day without using a cookie. The code cannot be turned back into your IP address, and because it changes daily, it cannot be used to follow you from one day to the next. Pages in our private admin area are never counted, and neither are search engine robots.",
          "Spam protection: when you send a form, sign in, create an account or ask for a new password, we hold your IP address in the server's memory for ten minutes so we can limit how often one connection can do this in a short time. It is never written to our database, and it disappears automatically.",
          "Server logs: our hosting provider keeps standard technical logs, such as IP addresses, browser type, the date and time and the pages requested. These are used only to keep the website secure, find and fix errors, and stop attacks.",
        ],
      },
      {
        title: "Information we do not collect",
        paragraphs: [
          "We do not ask for sensitive information such as Aadhaar or other government ID numbers, card or bank account details, health information, religion, caste or political views. Please do not include this kind of information in your forms or messages. If you send it to us by mistake, tell us and we will delete it.",
          "We do not ask for a billing or delivery address, because our courses are online and nothing is shipped.",
          "We do not buy personal data from other organisations, and we do not combine what you send us with information about you from other sources.",
        ],
      },
    ],
  },
  {
    id: "how-we-use",
    title: "How and why we use your information",
    paragraphs: [
      "We use personal data only for clear, specific purposes that we tell you about, and only when we have a lawful reason to do so. Under Indian law, that reason is either your consent, or a \"legitimate use\" the law allows, such as when you have voluntarily given us your information for a particular purpose and have not said you object to us using it.",
      "We will not use your information for a new purpose that you would not reasonably expect without first telling you and, where needed, asking for your consent.",
    ],
    subsections: [
      {
        title: "To answer you and run our programmes",
        points: [
          "To read, assess and reply to your application or message. A member of our team reads every form personally.",
          "To work out with you how you can take part, whether as a student, volunteer, mentor or partner, and to match learners with suitable sessions and mentors.",
          "To organise the programmes and sessions you join, including sharing schedules, locations or online meeting links, and telling you about changes or cancellations.",
          "To keep simple records of who took part in a programme, so we can follow up, issue certificates where we offer them, and plan future sessions.",
          "To send you news about future programmes and opportunities, only if you have asked us to. Every such message will tell you how to stop receiving them.",
        ],
      },
      {
        title: "To give you your courses",
        points: [
          "To create your account, keep you signed in, and let you choose a new password if you forget yours.",
          "To open the courses you joined or bought, save your progress and show when your access ends.",
          "To take and confirm payments, send receipts, handle renewals and refunds, and answer questions about them.",
          "To prevent payment fraud and settle payment disputes.",
          "To issue your certificates and let others check that they are genuine.",
        ],
      },
      {
        title: "To keep the website safe and improve it",
        points: [
          "To protect our forms and accounts from spam, password guessing, automated abuse and misuse.",
          "To understand, through page-view counts that do not identify you, which pages are useful and which need improving.",
          "To find and fix technical problems, and to keep the website secure.",
        ],
      },
      {
        title: "To meet our legal obligations",
        points: [
          "To comply with the law, and with lawful requests from courts, regulators and government authorities.",
          "To keep the payment records that tax and accounting law requires.",
          "To respond to your requests to exercise your data rights, and to keep a record that we did so.",
          "To protect our rights and the safety of our learners, volunteers and team.",
        ],
      },
      {
        title: "What we will never do",
        points: [
          "Sell, rent or trade your personal data to anyone.",
          "Use your data for advertising, or let advertisers target you through our website.",
          "Make automated decisions about you, such as accepting or rejecting an application, without a person reviewing it.",
          "Send you marketing messages you did not ask for.",
        ],
      },
    ],
  },
  {
    id: "cookies",
    title: "Cookies and similar technologies",
    paragraphs: [
      "Cookies are small text files that a website stores in your browser. Many websites use them to remember you between visits, measure their audience or show you advertising. Similar technologies include tracking pixels, local storage and device fingerprinting.",
      "The public pages of this website do not set any advertising, analytics or tracking cookies. We do not use social media pixels, advertising networks or fingerprinting. The only cookies we set are the sign-in and language cookies described below. They only do what you ask of them, so we do not show a cookie banner.",
    ],
    subsections: [
      {
        title: "The cookies we use",
        paragraphs: [
          "If you sign in to a student account, we set one strictly necessary cookie that keeps you signed in. It is removed when you sign out, or expires automatically after 30 days. If you do not sign in, you do not receive it.",
          "While you watch a lecture video that we host, your browser remembers which parts you have played, so you can stop and finish later. This stays on your device. It is removed when you finish the lecture or sign out.",
          "Members of our team who sign in to the private admin area receive a strictly necessary sign-in cookie. It keeps them signed in securely while they manage the website, and it is removed when they sign out or expires automatically after a set number of hours. Visitors and students never receive this cookie.",
          "If you choose a language from the menu, we set one cookie that holds only that choice, so our home page opens in your language next time. It expires after a year.",
        ],
      },
      {
        title: "Cookies from payment and video services",
        paragraphs: [
          "When you pay for a course, Razorpay's payment window opens on our page. Some lectures and previews play from YouTube, Vimeo or Google Drive. These services load only when you start a payment or open such a video. They can then see technical details such as your IP address, and may set their own cookies under their own privacy policies.",
        ],
      },
      {
        title: "How we count visits without cookies",
        paragraphs: [
          "To count visitors, we use the daily-changing code described in the \"Information we collect\" section instead of a cookie. Nothing is stored on your device, so there is nothing for you to clear or block.",
        ],
      },
      {
        title: "Controlling cookies in your browser",
        paragraphs: [
          "Most browsers let you see, block and delete cookies in their settings. Blocking them will not stop you from reading our public pages or sending us a form, but you need them to sign in to a student account.",
        ],
      },
    ],
  },
  {
    id: "sharing",
    title: "Who we share it with",
    paragraphs: [
      "We do not sell, rent or trade personal data, and we never will. We share it only when it is needed to run the website and our programmes, or when the law requires it.",
      "Inside Hawk Orbit, only the team members who handle applications, messages, courses and payments can see your information, and only as much as they need for their role. Volunteers and mentors you work with in a programme may learn your name and what you are learning, but they do not get access to your application or contact details unless you agree.",
    ],
    subsections: [
      {
        title: "Service providers who work for us",
        paragraphs: [
          "Like most small organisations, we rely on a few trusted technology providers instead of running our own servers and email systems. They act as our Data Processors: they may handle personal data only on our instructions and for our purposes, they are bound by contract to keep it secure and confidential, and they may not use it for their own purposes. Razorpay is different in one way: as a payment company it also has legal duties of its own, so it handles payment details under its own privacy policy too.",
        ],
        points: [
          "Website hosting and database provider: runs the website and stores applications, messages, student accounts, course and payment records and page-view counts in a secure database.",
          "File storage provider (Backblaze B2): stores the photographs you see on the website and the lecture videos we upload. It does not receive form submissions or account details.",
          "Payment provider (Razorpay): takes course payments and makes refunds. We send it your name, your email address, the course and the amount. You give it your payment details directly.",
          "Email delivery provider (Brevo): when someone sends a form, it delivers a notification with the form's contents to our team's inbox. It also delivers receipts and password reset links to students, and codes to parents.",
          "Our team's email service: where those notifications are received and where we reply to you.",
        ],
      },
      {
        title: "Other situations where we may share data",
        points: [
          "When the law requires it: for example, in response to a court order, or a lawful request from the police or another government authority. We share only what is legally required.",
          "To protect people: when it is necessary to prevent fraud, investigate misuse of the website, or protect the rights, property or safety of Hawk Orbit, our learners or others.",
          "With your permission: for example, when you ask us to introduce you to a partner organisation, a mentor or a possible employer.",
          "If Hawk Orbit changes: if our initiative joins with, or is taken over by, another organisation, your data may move to that organisation. It would remain protected by this policy, and we would tell you before anything changes.",
        ],
      },
    ],
  },
  {
    id: "transfers",
    title: "Where your data is stored",
    paragraphs: [
      "Our website and its data are stored with cloud providers that run secure data centres. Some of these providers store or process data on servers outside India, for example in Europe or the United States, and email can pass through servers in several countries on its way to our inbox.",
      "Indian law allows personal data to be transferred outside India, except to countries that the Government of India has specifically restricted. We will not transfer data to any restricted country, and we choose providers that protect data to a standard at least as high as this policy, using measures such as encryption and strict access controls.",
      "Wherever your data is stored, we remain responsible for it, and your rights under this policy stay the same.",
    ],
  },
  {
    id: "retention",
    title: "How long we keep it",
    paragraphs: [
      "We keep personal data only for as long as we need it for the purpose it was collected for, or for as long as the law requires us to. Keeping data longer than needed creates risk without any benefit, so once we no longer need it, we delete it or make it anonymous so that it can no longer identify you.",
      "These are the periods we follow:",
    ],
    points: [
      "Applications: kept while you take part in our programmes, and for up to 12 months after your last programme ends, so we can follow up, answer questions and invite you to future opportunities. Applications that do not lead to taking part are deleted within 12 months.",
      "Contact form messages and emails: kept for up to 12 months after our last reply, so we have the context if you write to us again. If a message becomes part of an application or a partnership, it is kept for as long as that application or partnership.",
      "Student accounts: your account, course progress and certificates are kept for as long as you have the account, so you can come back to your courses and others can check your certificates. You can delete the account yourself under \"My details\" when you are signed in, or write to us.",
      "Payment records: kept for as long as tax and accounting law requires, even if you delete your account. We also use them to handle refunds and payment disputes.",
      "Password reset links: work once and expire after one hour. We do not store them.",
      "Partner records: kept for as long as we work together, and for up to 12 months afterwards.",
      "Spam protection data: held in the server's memory for ten minutes and never saved.",
      "Page-view records: kept to compare visits over time. They contain no information that identifies you.",
      "Server logs: kept by our hosting provider for a short period, usually no longer than 30 days.",
      "Records of your data requests: kept for as long as the law requires, so we can show that we handled your request properly.",
      "Records of what our team does: when a team member changes something in the private admin area, such as correcting or deleting an account, we note who did it and when, for up to three years. Students and applicants appear there only as a number.",
    ],
    subsections: [
      {
        title: "When you ask us to delete it",
        paragraphs: [
          "You can ask us to delete your data sooner at any time. We will do so unless the law requires us to keep it, in which case we will tell you what we must keep and why.",
          "Copies of deleted data may remain in secure backups for a short time until those backups are replaced in the normal course. They are not used for any purpose while they wait to be overwritten.",
        ],
      },
    ],
  },
  {
    id: "security",
    title: "How we protect it",
    paragraphs: [
      "Protecting the information you share with us is our responsibility, including when a service provider handles it for us. We use reasonable technical and organisational safeguards to protect personal data against unauthorised access, loss, misuse, alteration and disclosure. These include:",
    ],
    points: [
      "Encryption in transit: every page and form on the website uses an encrypted connection (HTTPS), so what you type cannot be read on its way to us.",
      "Restricted access: applications, messages, student accounts and payment records are stored in a private database. Only signed-in team members can open them, apart from your own account, which you can see too, and each person has access only to what they need.",
      "Secure sign-in: student and admin passwords are stored only as strong one-way hashes, never as plain text, and sign-in sessions use secure cookies that expire automatically. Repeated wrong passwords are blocked for a while.",
      "Safe payments: you enter payment details in Razorpay's own payment window, and we check every payment with Razorpay before we open a course.",
      "Abuse protection: every form has spam protection and limits on how often it can be sent.",
      "Up-to-date software: we keep the website's software and its components up to date with security fixes.",
      "Careful providers: we only use service providers that keep data in secure, professionally managed data centres.",
    ],
    subsections: [
      {
        title: "How you can help",
        paragraphs: [
          "Please only send us the information we ask for, and do not send sensitive documents by email unless we have asked for them. If you receive a message that claims to be from Hawk Orbit and asks for your password, card details, UPI PIN or ID documents, do not reply. We never ask for these. Contact us using the details on this page instead.",
        ],
      },
      {
        title: "If something goes wrong",
        paragraphs: [
          "No system is perfectly secure, and we cannot promise that a problem will never happen. If a personal data breach does happen, we will act quickly to contain it and limit any harm. We will inform the people affected and the Data Protection Board of India as the law requires, explaining what happened, what it may mean for you, what we are doing about it and what you can do to protect yourself.",
        ],
      },
    ],
  },
  {
    id: "your-rights",
    title: "Your rights",
    paragraphs: [
      "The Digital Personal Data Protection Act, 2023 gives you clear rights over your personal data. You can use any of them at any time, free of charge, and you do not need to give a reason. Using your rights will never affect whether you can take part in our programmes, except where we genuinely need certain information to run a programme for you.",
    ],
    points: [
      "Right to information: you can ask for a summary of the personal data we hold about you, what we use it for, and the names of the organisations we have shared it with.",
      "Right to correction, completion and updating: if anything we hold about you is wrong, incomplete or out of date, you can ask us to fix it. You can change the name, email and password of your student account yourself, under \"My details\".",
      "Right to erasure: you can ask us to delete your personal data when it is no longer needed for the purpose you gave it for, or when you withdraw your consent, unless the law requires us to keep it.",
      "Right to withdraw consent: you can withdraw your consent at any time, as easily as you gave it, by writing to us. We will then stop using your data for that purpose. This does not affect anything we did with your data before you withdrew it.",
      "Right to grievance redressal: you can complain to us about how we have handled your data, and we must respond to your complaint.",
      "Right to nominate: you can name another person who can exercise these rights on your behalf if you die or become unable to act for yourself.",
    ],
    subsections: [
      {
        title: "How to make a request",
        points: [
          "Write to us using the email address in the \"Contact and grievances\" section below, or use our contact page.",
          "Tell us your name, the email address or phone number you used with us, and which right you would like to use.",
          "We may ask you to confirm your identity before we act, so that we never give your information to, or delete it for, someone else.",
          "We will acknowledge your request, act on it, and tell you what we have done. We aim to respond within 30 days, and in any case within the time the law allows. If we cannot do what you have asked, we will explain why.",
        ],
      },
      {
        title: "If you are not satisfied",
        paragraphs: [
          "Please contact us first, so we have the chance to put things right. If you are still not satisfied with our response, you have the right to complain to the Data Protection Board of India, the authority set up under the Digital Personal Data Protection Act, 2023.",
        ],
      },
      {
        title: "Your responsibilities",
        paragraphs: [
          "The law also asks you to give us information that is true and accurate, not to pretend to be someone else, and not to make complaints that are false or frivolous. Please keep the information you give us up to date by letting us know if it changes.",
        ],
      },
    ],
  },
  {
    id: "children",
    title: "Children and young learners",
    paragraphs: [
      "Many of the people we work with are young, and some of our learners are under 18. Indian law treats anyone under 18 as a child, and it gives children's data extra protection. We take that responsibility seriously.",
    ],
    subsections: [
      {
        title: "Consent from a parent or guardian",
        paragraphs: [
          "Before we use the personal data of a child, we need the consent of their parent or lawful guardian. If you are under 18, please ask your parent or guardian to read this policy and to fill in the application with you. When we reply to an application from someone under 18, we will contact the parent or guardian to confirm their consent and, where needed, check that they are who they say they are, before the child takes part.",
          "To create a student account, a student under 18 must give us the email address of a parent or guardian. We send that address a code, with an explanation of the account and a link to this policy. The account stays closed until the student enters the code, and by passing it on the parent or guardian confirms that they are the student's parent or guardian and that they agree. If the code is not used, we delete the sign-up, including the parent's email address, after about 7 days. If it is used, we keep the parent's email address with the account, to show that consent was given and to reach them about it.",
          "Please also ask your parent or guardian before you buy a course.",
          "If we learn that we have received a child's personal data without that consent, we will contact the parent or guardian, or delete the data.",
        ],
      },
      {
        title: "Extra protections for children",
        points: [
          "We never use children's data for tracking, behavioural monitoring or targeted advertising.",
          "We collect only what we need to include a child safely in a programme.",
          "We share a child's photograph only with the permission of their parent or guardian.",
          "A parent or guardian can contact us at any time to see, correct or delete their child's information, or to withdraw their consent.",
        ],
      },
    ],
  },
  {
    id: "photos",
    title: "Photographs and media",
    paragraphs: [
      "We share photographs and short descriptions from our sessions on this website, in our gallery and on our social media pages. They show our work honestly, help others understand what we do, and encourage more people to join or support us.",
      "Before we publish a photograph in which someone can be clearly recognised, we ask for their permission, and for children we ask a parent or guardian. We avoid publishing full names, contact details or other personal details alongside photographs, and we do not tag people on social media without their agreement.",
      "If you appear in a photograph and would like it removed, write to us and tell us which photograph it is. We will take it down from this website promptly, and remove it from our own social media pages. Please note that we cannot control copies that others may already have shared.",
    ],
  },
  {
    id: "third-party-links",
    title: "Links to other websites",
    paragraphs: [
      "Our website contains links to other websites and services, such as our Facebook, Instagram and LinkedIn pages, and the websites of partner organisations. When you follow one of these links, you leave our website, and the other website's own privacy policy applies.",
      "We are not responsible for how other websites collect or use your data, and a link does not mean we endorse everything on that website. Please read their privacy policies before you share information with them. Social media platforms in particular may collect information about you when you visit our pages there, under their own terms.",
    ],
  },
  {
    id: "changes",
    title: "Changes to this policy",
    paragraphs: [
      "We review this policy from time to time, and we may update it when our work, the services we use or the law changes. When we make a change, we will publish the new version on this page and update the \"last updated\" date at the top, so you can always see when it last changed.",
      "If a change significantly affects how we use personal data you have already given us, we will tell you directly, for example by email, before the change takes effect. Where the law requires it, we will ask for your consent again. We will never use your existing data in a significantly different way without telling you first.",
      "We encourage you to check this page from time to time. The version shown here is always the one that applies.",
    ],
  },
];
