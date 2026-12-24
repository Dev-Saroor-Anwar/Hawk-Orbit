import type { ApplicationForm, ApplicationKind } from "../en/applications";

export type { ApplicationForm, ApplicationKind, Question } from "../en/applications";

/**
 * The Malayalam application forms. Questions and options must stay in the same order as
 * the English forms: the answers are sent to the team under the English labels.
 */
export const applicationForms: Record<ApplicationKind, ApplicationForm> = {
  student: {
    heading: "പഠിക്കാൻ അപേക്ഷിക്കുക",
    intro: "നിങ്ങളെക്കുറിച്ച് അൽപം പറയൂ. കർശനമായ തിരഞ്ഞെടുപ്പ് മാനദണ്ഡങ്ങളില്ല.",
    questions: [
      { label: "വയസ്സ്", type: "number", placeholder: "18" },
      { label: "നഗരം അല്ലെങ്കിൽ പട്ടണം", type: "text", autoComplete: "address-level2" },
      {
        label: "ഇപ്പോൾ എന്ത് ചെയ്യുന്നു?",
        type: "select",
        options: ["സ്കൂളിൽ പഠിക്കുന്നു", "കോളേജിൽ പഠിക്കുന്നു", "ജോലി ചെയ്യുന്നു", "ജോലി അന്വേഷിക്കുന്നു", "മറ്റെന്തെങ്കിലും"],
      },
      {
        label: "എന്ത് പഠിക്കാനാണ് ആഗ്രഹം?",
        type: "select",
        options: ["ഡിജിറ്റൽ കഴിവുകൾ", "ഡിസൈനും സർഗാത്മക ജോലിയും", "ആശയവിനിമയം", "കരിയറും ഫ്രീലാൻസിങ്ങും", "ഇതുവരെ തീരുമാനിച്ചിട്ടില്ല"],
      },
    ],
    messageLabel: "എന്തുകൊണ്ടാണ് ചേരാൻ ആഗ്രഹിക്കുന്നത്?",
    messagePlaceholder: "ഏതാനും വരികൾ മതി.",
    submit: "അപേക്ഷ അയയ്ക്കുക",
  },
  volunteer: {
    heading: "വോളന്റിയറായി ചേരുക",
    intro: "സെഷനുകൾ നടത്താനും പരിപാടികൾ സംഘടിപ്പിക്കാനും പഠിതാക്കൾക്ക് നേരിട്ട് പിന്തുണ നൽകാനും സഹായിക്കൂ.",
    questions: [
      { label: "നഗരം അല്ലെങ്കിൽ പട്ടണം", type: "text", autoComplete: "address-level2" },
      {
        label: "എങ്ങനെ സഹായിക്കാനാണ് ആഗ്രഹം?",
        type: "select",
        options: ["സെഷനുകൾ നടത്താൻ", "പരിപാടികൾ സംഘടിപ്പിക്കാൻ", "സോഷ്യൽ മീഡിയയും ഡിസൈനും", "ആവശ്യമുള്ളിടത്തെല്ലാം"],
      },
      { label: "എപ്പോഴാണ് സമയമുള്ളത്?", type: "select", options: ["പ്രവൃത്തിദിവസങ്ങളിൽ", "വാരാന്ത്യങ്ങളിൽ", "രണ്ടും ആകാം"] },
    ],
    messageLabel: "നിങ്ങളെക്കുറിച്ച് പറയൂ",
    messagePlaceholder: "നിങ്ങളുടെ കഴിവുകൾ, പരിചയം, അല്ലെങ്കിൽ ഞങ്ങൾ അറിയണമെന്ന് തോന്നുന്ന എന്തും.",
    submit: "അപേക്ഷ അയയ്ക്കുക",
  },
  mentor: {
    heading: "ഒരു പഠിതാവിന് മെന്ററാകുക",
    intro: "നിങ്ങൾക്കറിയാവുന്നത് പങ്കുവച്ച്, സ്വന്തം വഴി കണ്ടെത്താൻ പഠിതാക്കൾക്ക് മാർഗനിർദേശം നൽകൂ.",
    questions: [
      { label: "നിങ്ങളുടെ മേഖല അല്ലെങ്കിൽ തൊഴിൽ", type: "text", placeholder: "ഉദാഹരണത്തിന്, UI ഡിസൈൻ", autoComplete: "organization-title" },
      { label: "എത്ര വർഷത്തെ പരിചയം", type: "number", placeholder: "5" },
      {
        label: "എങ്ങനെ മെന്ററാകാനാണ് ആഗ്രഹം?",
        type: "select",
        options: ["ഒരാൾക്ക് ഒരാൾ എന്ന രീതിയിൽ", "ഗ്രൂപ്പ് സെഷനുകൾ", "കരിയർ പ്രഭാഷണങ്ങൾ", "എന്തും ആകാം"],
      },
      { label: "LinkedIn അല്ലെങ്കിൽ പോർട്ട്ഫോളിയോ ലിങ്ക്", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "പഠിതാക്കളുമായി എന്താണ് പങ്കുവയ്ക്കാൻ ആഗ്രഹിക്കുന്നത്?",
    messagePlaceholder: "ഏതാനും വരികൾ മതി.",
    submit: "അപേക്ഷ അയയ്ക്കുക",
  },
  partner: {
    heading: "സഹകരണം തുടങ്ങുക",
    intro: "പരിപാടികൾ, സ്ഥലസൗകര്യം, കൂടുതൽ ആളുകളിലേക്ക് എത്തൽ എന്നിവയിൽ സ്ഥാപനങ്ങൾക്കും സംഘടനകൾക്കും ഞങ്ങളുമായി സഹകരിക്കാം.",
    questions: [
      { label: "സ്ഥാപനത്തിന്റെ പേര്", type: "text", autoComplete: "organization" },
      { label: "നിങ്ങളുടെ ചുമതല", type: "text", autoComplete: "organization-title" },
      {
        label: "സ്ഥാപനത്തിന്റെ തരം",
        type: "select",
        options: ["സ്കൂൾ അല്ലെങ്കിൽ കോളേജ്", "NGO അല്ലെങ്കിൽ ഫൗണ്ടേഷൻ", "കമ്പനി", "സർക്കാർ സ്ഥാപനം", "മറ്റുള്ളവ"],
      },
      { label: "വെബ്സൈറ്റ്", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "നമുക്ക് ഒരുമിച്ച് എന്ത് ചെയ്യാനാണ് ആഗ്രഹം?",
    messagePlaceholder: "പരിപാടികൾ, സ്ഥലസൗകര്യം, കൂടുതൽ ആളുകളിലേക്ക് എത്തൽ, അല്ലെങ്കിൽ മറ്റെന്തും.",
    submit: "അന്വേഷണം അയയ്ക്കുക",
  },
};
