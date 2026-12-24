import type { ApplicationForm, ApplicationKind } from "../en/applications";

export type { ApplicationForm, ApplicationKind, Question } from "../en/applications";

/**
 * The Hindi application forms. Questions and options must stay in the same order as
 * the English forms: the answers are sent to the team under the English labels.
 */
export const applicationForms: Record<ApplicationKind, ApplicationForm> = {
  student: {
    heading: "सीखने के लिए आवेदन करें",
    intro: "हमें अपने बारे में थोड़ा बताइए। चयन के कोई सख़्त मापदंड नहीं हैं।",
    questions: [
      { label: "उम्र", type: "number", placeholder: "18" },
      { label: "शहर या क़स्बा", type: "text", autoComplete: "address-level2" },
      {
        label: "आप अभी क्या कर रहे हैं?",
        type: "select",
        options: ["स्कूल में पढ़ रहा/रही हूँ", "कॉलेज में पढ़ रहा/रही हूँ", "नौकरी कर रहा/रही हूँ", "काम की तलाश में हूँ", "कुछ और"],
      },
      {
        label: "आप क्या सीखना चाहते हैं?",
        type: "select",
        options: ["डिजिटल कौशल", "डिज़ाइन और रचनात्मक काम", "बातचीत और संवाद कौशल", "करियर और फ़्रीलांसिंग", "अभी तय नहीं किया"],
      },
    ],
    messageLabel: "आप क्यों जुड़ना चाहते हैं?",
    messagePlaceholder: "कुछ पंक्तियाँ काफ़ी हैं।",
    submit: "आवेदन भेजें",
  },
  volunteer: {
    heading: "स्वयंसेवक बनें",
    intro: "सत्र चलाने, कार्यक्रम आयोजित करने और ज़मीनी स्तर पर विद्यार्थियों की मदद करने में हाथ बँटाइए।",
    questions: [
      { label: "शहर या क़स्बा", type: "text", autoComplete: "address-level2" },
      {
        label: "आप किस तरह मदद करना चाहेंगे?",
        type: "select",
        options: ["सत्र चलाकर", "कार्यक्रम आयोजित करके", "सोशल मीडिया और डिज़ाइन में", "जहाँ भी ज़रूरत हो"],
      },
      { label: "आप कब समय दे सकते हैं?", type: "select", options: ["सप्ताह के दिनों में", "सप्ताहांत में", "दोनों में से कभी भी"] },
    ],
    messageLabel: "अपने बारे में बताइए",
    messagePlaceholder: "आपके कौशल, अनुभव, या कुछ भी जो आप हमें बताना चाहें।",
    submit: "आवेदन भेजें",
  },
  mentor: {
    heading: "किसी विद्यार्थी के मेंटर बनें",
    intro: "अपना ज्ञान बाँटिए और विद्यार्थियों को उनका रास्ता खोजने में मार्गदर्शन दीजिए।",
    questions: [
      { label: "आपका क्षेत्र या पेशा", type: "text", placeholder: "जैसे, UI डिज़ाइन", autoComplete: "organization-title" },
      { label: "अनुभव (वर्षों में)", type: "number", placeholder: "5" },
      {
        label: "आप किस तरह मेंटर करना चाहेंगे?",
        type: "select",
        options: ["आमने-सामने, एक-एक करके", "समूह सत्रों में", "करियर पर बातचीत के ज़रिए", "किसी भी तरह"],
      },
      { label: "LinkedIn या पोर्टफ़ोलियो लिंक", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "आप विद्यार्थियों के साथ क्या बाँटना चाहेंगे?",
    messagePlaceholder: "कुछ पंक्तियाँ काफ़ी हैं।",
    submit: "आवेदन भेजें",
  },
  partner: {
    heading: "साझेदारी शुरू करें",
    intro: "संस्थान और संगठन कार्यक्रमों, जगहों और लोगों तक पहुँच बनाने में हमारे साथ मिलकर काम कर सकते हैं।",
    questions: [
      { label: "संगठन का नाम", type: "text", autoComplete: "organization" },
      { label: "आपका पद", type: "text", autoComplete: "organization-title" },
      {
        label: "संगठन का प्रकार",
        type: "select",
        options: ["स्कूल या कॉलेज", "एनजीओ या फ़ाउंडेशन", "कंपनी", "सरकारी संस्था", "अन्य"],
      },
      { label: "वेबसाइट", type: "url", optional: true, placeholder: "https://", autoComplete: "url" },
    ],
    messageLabel: "आप हमारे साथ मिलकर क्या करना चाहेंगे?",
    messagePlaceholder: "कार्यक्रम, जगह, लोगों तक पहुँच या कुछ और।",
    submit: "पूछताछ भेजें",
  },
};
