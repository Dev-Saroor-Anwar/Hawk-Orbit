import type { Locale } from "@/i18n/config";

/**
 * Shown when a page can't get its information from the server. Kept apart from the other wording,
 * because the error page runs in the browser and should not download every language's whole text.
 */
export const outageText: Record<Locale, { title: string; body: string; retry: string; retrying: string }> = {
  en: {
    title: "This isn't loading right now",
    body: "Something went wrong on our side. Please try again in a moment.",
    retry: "Try again",
    retrying: "Trying again…",
  },
  hi: {
    title: "यह अभी लोड नहीं हो रहा है",
    body: "हमारी तरफ़ से कुछ गड़बड़ी हुई है। कृपया थोड़ी देर बाद फिर कोशिश करें।",
    retry: "फिर कोशिश करें",
    retrying: "फिर कोशिश हो रही है…",
  },
  ta: {
    title: "இது இப்போது ஏற்றப்படவில்லை",
    body: "எங்கள் பக்கத்தில் ஒரு சிக்கல் ஏற்பட்டது. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.",
    retry: "மீண்டும் முயற்சி செய்க",
    retrying: "மீண்டும் முயற்சிக்கிறது…",
  },
  ml: {
    title: "ഇത് ഇപ്പോൾ ലോഡ് ആകുന്നില്ല",
    body: "ഞങ്ങളുടെ ഭാഗത്ത് ഒരു തകരാർ സംഭവിച്ചു. അൽപ്പസമയം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.",
    retry: "വീണ്ടും ശ്രമിക്കുക",
    retrying: "വീണ്ടും ശ്രമിക്കുന്നു…",
  },
  kn: {
    title: "ಇದು ಈಗ ಲೋಡ್ ಆಗುತ್ತಿಲ್ಲ",
    body: "ನಮ್ಮ ಕಡೆಯಿಂದ ಏನೋ ತೊಂದರೆ ಆಗಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
    retrying: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲಾಗುತ್ತಿದೆ…",
  },
};
