import type { ApplicationForm, ApplicationKind } from "../en/applications";

export type { ApplicationForm, ApplicationKind, Question } from "../en/applications";

/**
 * The Kannada application forms. Questions and options must stay in the same order as
 * the English forms: the answers are sent to the team under the English labels.
 */
export const applicationForms: Record<ApplicationKind, ApplicationForm> = {
  student: {
    heading: "ಕಲಿಯಲು ಅರ್ಜಿ ಸಲ್ಲಿಸಿ",
    intro: "ನಿಮ್ಮ ಬಗ್ಗೆ ಸ್ವಲ್ಪ ತಿಳಿಸಿ. ಕಠಿಣ ಆಯ್ಕೆ ಮಾನದಂಡಗಳಿಲ್ಲ.",
    questions: [
      { label: "ವಯಸ್ಸು", type: "number", placeholder: "18" },
      { label: "ನಗರ ಅಥವಾ ಊರು", type: "text", autoComplete: "address-level2" },
      {
        label: "ಈಗ ಏನು ಮಾಡುತ್ತಿದ್ದೀರಿ?",
        type: "select",
        options: ["ಶಾಲೆಯಲ್ಲಿ ಓದುತ್ತಿದ್ದೇನೆ", "ಕಾಲೇಜಿನಲ್ಲಿ ಓದುತ್ತಿದ್ದೇನೆ", "ಕೆಲಸ ಮಾಡುತ್ತಿದ್ದೇನೆ", "ಕೆಲಸ ಹುಡುಕುತ್ತಿದ್ದೇನೆ", "ಬೇರೆ"],
      },
      {
        label: "ಏನು ಕಲಿಯಲು ಬಯಸುತ್ತೀರಿ?",
        type: "select",
        options: ["ಡಿಜಿಟಲ್ ಕೌಶಲ್ಯಗಳು", "ವಿನ್ಯಾಸ ಮತ್ತು ಸೃಜನಶೀಲ ಕೆಲಸ", "ಸಂವಹನ ಕೌಶಲ್ಯ", "ವೃತ್ತಿ ಮತ್ತು ಫ್ರೀಲ್ಯಾನ್ಸಿಂಗ್", "ಇನ್ನೂ ನಿರ್ಧರಿಸಿಲ್ಲ"],
      },
    ],
    messageLabel: "ಏಕೆ ಸೇರಲು ಬಯಸುತ್ತೀರಿ?",
    messagePlaceholder: "ಕೆಲವು ಸಾಲುಗಳು ಸಾಕು.",
    submit: "ಅರ್ಜಿ ಕಳುಹಿಸಿ",
  },
  volunteer: {
    heading: "ನಮ್ಮೊಂದಿಗೆ ಸ್ವಯಂಸೇವೆ ಮಾಡಿ",
    intro: "ತರಗತಿಗಳನ್ನು ನಡೆಸಲು, ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ಆಯೋಜಿಸಲು ಮತ್ತು ಕಲಿಯುವವರಿಗೆ ನೇರವಾಗಿ ಬೆಂಬಲ ನೀಡಲು ನೆರವಾಗಿ.",
    questions: [
      { label: "ನಗರ ಅಥವಾ ಊರು", type: "text", autoComplete: "address-level2" },
      {
        label: "ಹೇಗೆ ನೆರವಾಗಲು ಬಯಸುತ್ತೀರಿ?",
        type: "select",
        options: ["ತರಗತಿಗಳನ್ನು ನಡೆಸುವುದು", "ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ಆಯೋಜಿಸುವುದು", "ಸೋಶಿಯಲ್ ಮೀಡಿಯಾ ಮತ್ತು ವಿನ್ಯಾಸ", "ಎಲ್ಲಿ ಅಗತ್ಯವಿದೆಯೋ ಅಲ್ಲಿ"],
      },
      { label: "ಯಾವಾಗ ಬಿಡುವಾಗಿರುತ್ತೀರಿ?", type: "select", options: ["ವಾರದ ದಿನಗಳು", "ವಾರಾಂತ್ಯಗಳು", "ಎರಡೂ ಆಗುತ್ತದೆ"] },
    ],
    messageLabel: "ನಿಮ್ಮ ಬಗ್ಗೆ ತಿಳಿಸಿ",
    messagePlaceholder: "ನಿಮ್ಮ ಕೌಶಲ್ಯಗಳು, ಅನುಭವ ಅಥವಾ ನಮಗೆ ತಿಳಿಸಲು ಬಯಸುವ ಯಾವುದೇ ವಿಷಯ.",
    submit: "ಅರ್ಜಿ ಕಳುಹಿಸಿ",
  },
  mentor: {
    heading: "ಒಬ್ಬರಿಗೆ ಮಾರ್ಗದರ್ಶನ ನೀಡಿ",
    intro: "ನಿಮಗೆ ತಿಳಿದಿರುವುದನ್ನು ಹಂಚಿಕೊಳ್ಳಿ, ಕಲಿಯುವವರು ತಮ್ಮ ದಾರಿ ಕಂಡುಕೊಳ್ಳಲು ಮಾರ್ಗದರ್ಶನ ನೀಡಿ.",
    questions: [
      { label: "ನಿಮ್ಮ ಕ್ಷೇತ್ರ ಅಥವಾ ವೃತ್ತಿ", type: "text", placeholder: "ಉದಾಹರಣೆಗೆ, UI ವಿನ್ಯಾಸ", autoComplete: "organization-title" },
      { label: "ಎಷ್ಟು ವರ್ಷಗಳ ಅನುಭವ", type: "number", placeholder: "5" },
      {
        label: "ಹೇಗೆ ಮಾರ್ಗದರ್ಶನ ನೀಡಲು ಬಯಸುತ್ತೀರಿ?",
        type: "select",
        options: ["ಒಬ್ಬರಿಗೆ ಒಬ್ಬರಂತೆ", "ಗುಂಪು ತರಗತಿಗಳು", "ವೃತ್ತಿ ಕುರಿತ ಮಾತುಕತೆ", "ಯಾವುದಾದರೂ ಸರಿ"],
      },
      { label: "LinkedIn ಅಥವಾ ಪೋರ್ಟ್‌ಫೋಲಿಯೋ ಲಿಂಕ್", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "ಕಲಿಯುವವರೊಂದಿಗೆ ಏನು ಹಂಚಿಕೊಳ್ಳಲು ಬಯಸುತ್ತೀರಿ?",
    messagePlaceholder: "ಕೆಲವು ಸಾಲುಗಳು ಸಾಕು.",
    submit: "ಅರ್ಜಿ ಕಳುಹಿಸಿ",
  },
  partner: {
    heading: "ಪಾಲುದಾರಿಕೆ ಆರಂಭಿಸಿ",
    intro: "ಕಾರ್ಯಕ್ರಮಗಳು, ಸ್ಥಳಾವಕಾಶ ಮತ್ತು ಜನರನ್ನು ತಲುಪುವ ಕೆಲಸದಲ್ಲಿ ಸಂಸ್ಥೆಗಳು ನಮ್ಮೊಂದಿಗೆ ಕೈಜೋಡಿಸಬಹುದು.",
    questions: [
      { label: "ಸಂಸ್ಥೆಯ ಹೆಸರು", type: "text", autoComplete: "organization" },
      { label: "ನಿಮ್ಮ ಪಾತ್ರ", type: "text", autoComplete: "organization-title" },
      {
        label: "ಸಂಸ್ಥೆಯ ಪ್ರಕಾರ",
        type: "select",
        options: ["ಶಾಲೆ ಅಥವಾ ಕಾಲೇಜು", "NGO ಅಥವಾ ಪ್ರತಿಷ್ಠಾನ", "ಕಂಪನಿ", "ಸರ್ಕಾರಿ ಸಂಸ್ಥೆ", "ಬೇರೆ"],
      },
      { label: "ವೆಬ್‌ಸೈಟ್", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "ಒಟ್ಟಾಗಿ ಏನು ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?",
    messagePlaceholder: "ಕಾರ್ಯಕ್ರಮಗಳು, ಸ್ಥಳಾವಕಾಶ, ಜನರನ್ನು ತಲುಪುವುದು ಅಥವಾ ಬೇರೆ ಏನಾದರೂ.",
    submit: "ವಿಚಾರಣೆ ಕಳುಹಿಸಿ",
  },
};
