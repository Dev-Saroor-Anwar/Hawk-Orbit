import type { ApplicationForm, ApplicationKind } from "../en/applications";

export type { ApplicationForm, ApplicationKind, Question } from "../en/applications";

/**
 * The Tamil application forms. Questions and options must stay in the same order as
 * the English forms: the answers are sent to the team under the English labels.
 */
export const applicationForms: Record<ApplicationKind, ApplicationForm> = {
  student: {
    heading: "கற்க விண்ணப்பிக்கவும்",
    intro: "உங்களைப் பற்றிச் சிறிது சொல்லுங்கள். கடுமையான தேர்வு விதிமுறைகள் இல்லை.",
    questions: [
      { label: "வயது", type: "number", placeholder: "18" },
      { label: "நகரம் அல்லது ஊர்", type: "text", autoComplete: "address-level2" },
      {
        label: "இப்போது என்ன செய்கிறீர்கள்?",
        type: "select",
        options: ["பள்ளியில் படிக்கிறேன்", "கல்லூரியில் படிக்கிறேன்", "வேலை செய்கிறேன்", "வேலை தேடுகிறேன்", "வேறு"],
      },
      {
        label: "என்ன கற்க விரும்புகிறீர்கள்?",
        type: "select",
        options: ["டிஜிட்டல் திறன்கள்", "வடிவமைப்பும் படைப்புப் பணியும்", "தகவல் தொடர்புத் திறன்", "வேலைவாய்ப்பும் ஃப்ரீலான்சிங்கும்", "இன்னும் முடிவு செய்யவில்லை"],
      },
    ],
    messageLabel: "ஏன் இணைய விரும்புகிறீர்கள்?",
    messagePlaceholder: "சில வரிகள் போதும்.",
    submit: "விண்ணப்பத்தை அனுப்பு",
  },
  volunteer: {
    heading: "தன்னார்வலராக இணையுங்கள்",
    intro: "அமர்வுகளை நடத்தவும், நிகழ்வுகளை ஏற்பாடு செய்யவும், மாணவர்களுக்கு நேரடியாகத் துணை நிற்கவும் உதவுங்கள்.",
    questions: [
      { label: "நகரம் அல்லது ஊர்", type: "text", autoComplete: "address-level2" },
      {
        label: "எப்படி உதவ விரும்புகிறீர்கள்?",
        type: "select",
        options: ["அமர்வுகளை நடத்துவது", "நிகழ்வுகளை ஏற்பாடு செய்வது", "சோஷியல் மீடியாவும் வடிவமைப்பும்", "எங்கு தேவையோ அங்கே"],
      },
      { label: "எப்போது நேரம் இருக்கும்?", type: "select", options: ["வார நாட்கள்", "வார இறுதி", "இரண்டில் எதுவும்"] },
    ],
    messageLabel: "உங்களைப் பற்றிச் சொல்லுங்கள்",
    messagePlaceholder: "உங்கள் திறன்கள், அனுபவம், அல்லது நீங்கள் சொல்ல விரும்பும் எதுவும்.",
    submit: "விண்ணப்பத்தை அனுப்பு",
  },
  mentor: {
    heading: "மாணவருக்கு வழிகாட்டுங்கள்",
    intro: "உங்களுக்குத் தெரிந்ததைப் பகிர்ந்து, மாணவர்கள் தங்கள் பாதையைக் கண்டறிய வழிகாட்டுங்கள்.",
    questions: [
      { label: "உங்கள் துறை அல்லது தொழில்", type: "text", placeholder: "உதாரணமாக, UI வடிவமைப்பு", autoComplete: "organization-title" },
      { label: "எத்தனை ஆண்டு அனுபவம்", type: "number", placeholder: "5" },
      {
        label: "எப்படி வழிகாட்ட விரும்புகிறீர்கள்?",
        type: "select",
        options: ["ஒருவருக்கு ஒருவர்", "குழு அமர்வுகள்", "வேலைவாய்ப்பு உரைகள்", "எதுவாக இருந்தாலும் சரி"],
      },
      { label: "LinkedIn அல்லது போர்ட்ஃபோலியோ இணைப்பு", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "மாணவர்களுடன் எதைப் பகிர விரும்புகிறீர்கள்?",
    messagePlaceholder: "சில வரிகள் போதும்.",
    submit: "விண்ணப்பத்தை அனுப்பு",
  },
  partner: {
    heading: "கூட்டாண்மையைத் தொடங்குங்கள்",
    intro: "பயிற்சித் திட்டங்கள், இடவசதி, மக்களைச் சென்றடைதல் ஆகியவற்றில் நிறுவனங்களும் அமைப்புகளும் எங்களுடன் இணைந்து செயல்படலாம்.",
    questions: [
      { label: "அமைப்பின் பெயர்", type: "text", autoComplete: "organization" },
      { label: "உங்கள் பொறுப்பு", type: "text", autoComplete: "organization-title" },
      {
        label: "அமைப்பின் வகை",
        type: "select",
        options: ["பள்ளி அல்லது கல்லூரி", "தொண்டு நிறுவனம் அல்லது அறக்கட்டளை", "நிறுவனம்", "அரசு அமைப்பு", "மற்றவை"],
      },
      { label: "இணையதளம்", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "நாம் இணைந்து என்ன செய்ய விரும்புகிறீர்கள்?",
    messagePlaceholder: "பயிற்சித் திட்டங்கள், இடவசதி, மக்களைச் சென்றடைதல் அல்லது வேறு எதுவும்.",
    submit: "விசாரணையை அனுப்பு",
  },
};
