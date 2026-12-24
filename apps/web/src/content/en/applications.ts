/** The questions asked in each Get Involved application form. */

export type ApplicationKind = "student" | "volunteer" | "mentor" | "partner";

export type Question = {
  /** Shown to the applicant, and used as the label in the email the team receives. */
  label: string;
  type: "text" | "number" | "url" | "select";
  options?: string[];
  optional?: boolean;
  placeholder?: string;
  autoComplete?: string;
};

export type ApplicationForm = {
  heading: string;
  intro: string;
  questions: Question[];
  messageLabel: string;
  messagePlaceholder: string;
  submit: string;
};

export const applicationForms: Record<ApplicationKind, ApplicationForm> = {
  student: {
    heading: "Apply to learn",
    intro: "Tell us a little about yourself. There are no rigid selection criteria.",
    questions: [
      { label: "Age", type: "number", placeholder: "18" },
      { label: "City or town", type: "text", autoComplete: "address-level2" },
      {
        label: "What are you doing now?",
        type: "select",
        options: ["In school", "In college", "Working", "Looking for work", "Something else"],
      },
      {
        label: "What would you like to learn?",
        type: "select",
        options: ["Digital skills", "Design and creative work", "Communication", "Careers and freelancing", "Not sure yet"],
      },
    ],
    messageLabel: "Why do you want to join?",
    messagePlaceholder: "A few lines are enough.",
    submit: "Send application",
  },
  volunteer: {
    heading: "Volunteer with us",
    intro: "Help run sessions, organise events and support learners on the ground.",
    questions: [
      { label: "City or town", type: "text", autoComplete: "address-level2" },
      {
        label: "How would you like to help?",
        type: "select",
        options: ["Running sessions", "Organising events", "Social media and design", "Wherever I'm needed"],
      },
      { label: "When are you free?", type: "select", options: ["Weekdays", "Weekends", "Either"] },
    ],
    messageLabel: "Tell us about yourself",
    messagePlaceholder: "Your skills, experience, or anything you'd like us to know.",
    submit: "Send application",
  },
  mentor: {
    heading: "Mentor a learner",
    intro: "Share what you know and guide learners as they find their path.",
    questions: [
      { label: "Your field or profession", type: "text", placeholder: "For example, UI design", autoComplete: "organization-title" },
      { label: "Years of experience", type: "number", placeholder: "5" },
      {
        label: "How would you like to mentor?",
        type: "select",
        options: ["One-to-one", "Group sessions", "Career talks", "Open to anything"],
      },
      { label: "LinkedIn or portfolio link", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "What would you like to share with learners?",
    messagePlaceholder: "A few lines are enough.",
    submit: "Send application",
  },
  partner: {
    heading: "Start a partnership",
    intro: "Institutions and organisations can collaborate on programmes, spaces and outreach.",
    questions: [
      { label: "Organisation name", type: "text", autoComplete: "organization" },
      { label: "Your role", type: "text", autoComplete: "organization-title" },
      {
        label: "Type of organisation",
        type: "select",
        options: ["School or college", "NGO or foundation", "Company", "Government body", "Other"],
      },
      { label: "Website", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "What would you like to do together?",
    messagePlaceholder: "Programmes, spaces, outreach or anything else.",
    submit: "Send enquiry",
  },
};
