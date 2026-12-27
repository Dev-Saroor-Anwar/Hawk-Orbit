"""Codes emailed to a parent or guardian, which finish the sign-up of a student under 18.

The account exists from the start but can't be used until the code is entered. Each code
works for an hour and allows a few tries, so it can't be guessed.
"""

import asyncio
import hashlib
import hmac
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import (
    PARENT_CODE_EMAILS_PER_HOUR,
    PARENT_CODE_LENGTH,
    PARENT_CODE_MAX_TRIES,
    PARENT_CODE_MINUTES,
)
from app.database import utcnow
from app.models import Student
from app.services import jobs, rate_limit
from app.services.mailer import send_email
from app.services.rate_limit import Limit

EMAILS = {
    "en": (
        "{code} is the code for your child's Hawk Orbit account",
        "Hello,\n\n"
        "{name} ({email}) wants to create a student account at Hawk Orbit, where people "
        "learn practical skills through online courses. They told us they are under 18 and "
        "gave us your email address as their parent or guardian.\n\n"
        "If you agree, give them this code:\n\n"
        "{code}\n\n"
        "It works for {minutes} minutes. By giving it to them you confirm that you are their "
        "parent or guardian, and you agree to the account and to how we use their "
        "information: their name, email address, course progress, certificates and payments. "
        "Please read our privacy policy first: {site}/privacy-policy\n\n"
        "If you don't agree or don't know this person, don't share the code. The account "
        "stays closed and we delete the details within about a week. You can change your mind "
        "later by replying to this email.\n\n"
        "Hawk Orbit",
    ),
    "hi": (
        "{code} आपके बच्चे के हॉक ऑर्बिट अकाउंट का कोड है",
        "नमस्ते,\n\n"
        "{name} ({email}) हॉक ऑर्बिट पर विद्यार्थी अकाउंट बनाना चाहते हैं, जहाँ लोग ऑनलाइन कोर्स से "
        "व्यावहारिक कौशल सीखते हैं। उन्होंने बताया है कि उनकी उम्र 18 साल से कम है, और माता-पिता "
        "या अभिभावक के रूप में आपका ईमेल पता दिया है।\n\n"
        "अगर आप सहमत हैं, तो उन्हें यह कोड दें:\n\n"
        "{code}\n\n"
        "यह {minutes} मिनट तक काम करता है। कोड देकर आप पुष्टि करते हैं कि आप उनके माता-पिता या "
        "अभिभावक हैं, और इस अकाउंट के लिए तथा उनकी जानकारी (नाम, ईमेल पता, कोर्स की प्रगति, "
        "सर्टिफ़िकेट और भुगतान) के हमारे इस्तेमाल के लिए सहमत हैं। कृपया पहले हमारी गोपनीयता नीति "
        "पढ़ें: {site}/hi/privacy-policy\n\n"
        "अगर आप सहमत नहीं हैं या इन्हें नहीं जानते, तो कोड किसी को न दें। अकाउंट बंद रहेगा और हम यह "
        "जानकारी लगभग एक हफ़्ते में मिटा देंगे। आप बाद में इस ईमेल का जवाब देकर अपना फ़ैसला बदल सकते "
        "हैं।\n\n"
        "हॉक ऑर्बिट",
    ),
    "ta": (
        "{code} என்பது உங்கள் பிள்ளையின் ஹாக் ஆர்பிட் கணக்கிற்கான குறியீடு",
        "வணக்கம்,\n\n"
        "{name} ({email}) ஹாக் ஆர்பிட்டில் மாணவர் கணக்கை உருவாக்க விரும்புகிறார். இங்கே மக்கள் "
        "ஆன்லைன் படிப்புகள் மூலம் நடைமுறைத் திறன்களைக் கற்கிறார்கள். தனக்கு 18 வயதுக்குக் கீழ் "
        "என்று தெரிவித்து, பெற்றோர் அல்லது பாதுகாவலராக உங்கள் மின்னஞ்சல் முகவரியைத் தந்துள்ளார்.\n\n"
        "நீங்கள் சம்மதித்தால், இந்தக் குறியீட்டை அவரிடம் கொடுங்கள்:\n\n"
        "{code}\n\n"
        "இது {minutes} நிமிடங்கள் செயல்படும். குறியீட்டைக் கொடுப்பதன் மூலம், நீங்கள் அவரது "
        "பெற்றோர் அல்லது பாதுகாவலர் என்பதை உறுதி செய்கிறீர்கள். மேலும் இந்தக் கணக்கிற்கும், "
        "அவரது தகவலை (பெயர், மின்னஞ்சல் முகவரி, படிப்பு முன்னேற்றம், சான்றிதழ்கள், கட்டணங்கள்) "
        "நாங்கள் பயன்படுத்தும் விதத்திற்கும் சம்மதிக்கிறீர்கள். முதலில் எங்கள் தனியுரிமைக் "
        "கொள்கையைப் படியுங்கள்: {site}/ta/privacy-policy\n\n"
        "நீங்கள் சம்மதிக்கவில்லை அல்லது இவரைத் தெரியாது என்றால், குறியீட்டைப் பகிர வேண்டாம். "
        "கணக்கு மூடியே இருக்கும், விவரங்களைச் சுமார் ஒரு வாரத்தில் நீக்கிவிடுவோம். இந்த "
        "மின்னஞ்சலுக்குப் பதிலளித்து, பின்னர் உங்கள் முடிவை மாற்றிக்கொள்ளலாம்.\n\n"
        "ஹாக் ஆர்பிட்",
    ),
    "ml": (
        "{code} ആണ് നിങ്ങളുടെ കുട്ടിയുടെ ഹോക്ക് ഓർബിറ്റ് അക്കൗണ്ടിനുള്ള കോഡ്",
        "നമസ്കാരം,\n\n"
        "{name} ({email}) ഹോക്ക് ഓർബിറ്റിൽ വിദ്യാർത്ഥി അക്കൗണ്ട് ഉണ്ടാക്കാൻ ആഗ്രഹിക്കുന്നു. "
        "ഓൺലൈൻ കോഴ്സുകളിലൂടെ ആളുകൾ പ്രായോഗിക കഴിവുകൾ പഠിക്കുന്ന ഇടമാണിത്. തനിക്ക് 18 വയസ്സിൽ "
        "താഴെയാണെന്ന് അറിയിച്ച്, രക്ഷിതാവ് എന്ന നിലയിൽ നിങ്ങളുടെ ഇമെയിൽ വിലാസം നൽകിയിട്ടുണ്ട്.\n\n"
        "നിങ്ങൾ സമ്മതിക്കുന്നുവെങ്കിൽ, ഈ കോഡ് അവർക്ക് നൽകുക:\n\n"
        "{code}\n\n"
        "ഇത് {minutes} മിനിറ്റ് പ്രവർത്തിക്കും. കോഡ് നൽകുന്നതിലൂടെ, നിങ്ങൾ അവരുടെ മാതാവോ പിതാവോ "
        "രക്ഷിതാവോ ആണെന്ന് സ്ഥിരീകരിക്കുന്നു. കൂടാതെ ഈ അക്കൗണ്ടിനും, അവരുടെ വിവരങ്ങൾ (പേര്, "
        "ഇമെയിൽ വിലാസം, കോഴ്സ് പുരോഗതി, സർട്ടിഫിക്കറ്റുകൾ, പേയ്മെന്റുകൾ) ഞങ്ങൾ ഉപയോഗിക്കുന്ന "
        "രീതിക്കും നിങ്ങൾ സമ്മതം നൽകുന്നു. ദയവായി ആദ്യം ഞങ്ങളുടെ സ്വകാര്യതാ നയം വായിക്കുക: "
        "{site}/ml/privacy-policy\n\n"
        "നിങ്ങൾ സമ്മതിക്കുന്നില്ലെങ്കിലോ ഈ വ്യക്തിയെ അറിയില്ലെങ്കിലോ, കോഡ് പങ്കിടരുത്. അക്കൗണ്ട് "
        "അടഞ്ഞിരിക്കും, വിവരങ്ങൾ ഏകദേശം ഒരാഴ്ചയ്ക്കുള്ളിൽ ഞങ്ങൾ ഇല്ലാതാക്കും. ഈ ഇമെയിലിന് മറുപടി "
        "നൽകി പിന്നീട് തീരുമാനം മാറ്റാം.\n\n"
        "ഹോക്ക് ഓർബിറ്റ്",
    ),
    "kn": (
        "{code} ನಿಮ್ಮ ಮಗುವಿನ ಹಾಕ್ ಆರ್ಬಿಟ್ ಖಾತೆಯ ಕೋಡ್",
        "ನಮಸ್ಕಾರ,\n\n"
        "{name} ({email}) ಹಾಕ್ ಆರ್ಬಿಟ್‌ನಲ್ಲಿ ವಿದ್ಯಾರ್ಥಿ ಖಾತೆ ತೆರೆಯಲು ಬಯಸಿದ್ದಾರೆ. ಇಲ್ಲಿ ಜನರು "
        "ಆನ್‌ಲೈನ್ ಕೋರ್ಸ್‌ಗಳ ಮೂಲಕ ಪ್ರಾಯೋಗಿಕ ಕೌಶಲ್ಯಗಳನ್ನು ಕಲಿಯುತ್ತಾರೆ. ತಮಗೆ 18 ವರ್ಷಕ್ಕಿಂತ ಕಡಿಮೆ "
        "ಎಂದು ತಿಳಿಸಿ, ತಮ್ಮ ಪೋಷಕರಾಗಿ ನಿಮ್ಮ ಇಮೇಲ್ ವಿಳಾಸ ನೀಡಿದ್ದಾರೆ.\n\n"
        "ನಿಮಗೆ ಒಪ್ಪಿಗೆ ಇದ್ದರೆ, ಈ ಕೋಡ್ ಅನ್ನು ಅವರಿಗೆ ನೀಡಿ:\n\n"
        "{code}\n\n"
        "ಇದು {minutes} ನಿಮಿಷ ಕೆಲಸ ಮಾಡುತ್ತದೆ. ಕೋಡ್ ನೀಡುವ ಮೂಲಕ, ನೀವು ಅವರ ತಂದೆ, ತಾಯಿ ಅಥವಾ "
        "ಪಾಲಕರು ಎಂದು ಖಚಿತಪಡಿಸುತ್ತೀರಿ. ಜೊತೆಗೆ ಈ ಖಾತೆಗೆ, ಮತ್ತು ಅವರ ಮಾಹಿತಿಯನ್ನು (ಹೆಸರು, ಇಮೇಲ್ "
        "ವಿಳಾಸ, ಕೋರ್ಸ್ ಪ್ರಗತಿ, ಪ್ರಮಾಣಪತ್ರಗಳು, ಪಾವತಿಗಳು) ನಾವು ಬಳಸುವ ರೀತಿಗೆ ಒಪ್ಪಿಗೆ ನೀಡುತ್ತೀರಿ. "
        "ದಯವಿಟ್ಟು ಮೊದಲು ನಮ್ಮ ಗೌಪ್ಯತಾ ನೀತಿ ಓದಿ: {site}/kn/privacy-policy\n\n"
        "ನಿಮಗೆ ಒಪ್ಪಿಗೆ ಇಲ್ಲದಿದ್ದರೆ ಅಥವಾ ಈ ವ್ಯಕ್ತಿ ಗೊತ್ತಿಲ್ಲದಿದ್ದರೆ, ಕೋಡ್ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ. ಖಾತೆ "
        "ಮುಚ್ಚಿರುತ್ತದೆ, ಮತ್ತು ವಿವರಗಳನ್ನು ಸುಮಾರು ಒಂದು ವಾರದಲ್ಲಿ ಅಳಿಸುತ್ತೇವೆ. ಈ ಇಮೇಲ್‌ಗೆ ಉತ್ತರಿಸಿ "
        "ನಂತರ ನಿಮ್ಮ ನಿರ್ಧಾರ ಬದಲಿಸಬಹುದು.\n\n"
        "ಹಾಕ್ ಆರ್ಬಿಟ್",
    ),
}


def require_email() -> None:
    if not get_settings().can_send_email:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "We can't send emails right now, so we can't ask your parent. Please contact us.",
        )


def _hash(student_id: int, code: str) -> str:
    key = get_settings().secret_key.encode()
    return hmac.new(key, f"parent-code:{student_id}:{code}".encode(), hashlib.sha256).hexdigest()


async def claim_email(parent_email: str) -> None:
    """Count one more code for this address, or refuse if it was sent several already, so
    nobody can flood an inbox."""
    await rate_limit.check(
        "We've sent several codes to this email already. Use the latest one, or wait an "
        "hour and try again.",
        Limit(f"parent code {parent_email}", PARENT_CODE_EMAILS_PER_HOUR, 3600),
    )


async def request_code(session: AsyncSession, student: Student, language: str) -> None:
    """Have a new code emailed to the parent. It replaces the one sent before."""
    await jobs.add(session, "parent-code-email", {"student_id": student.id, "language": language})
    await session.commit()


def _code(student_id: int, seed: str) -> str:
    """The code for one email. Worked out rather than stored, so if the email has to be
    sent again it carries the same code, and the code is never in the database."""
    key = get_settings().secret_key.encode()
    digest = hmac.new(key, f"parent-code-from:{student_id}:{seed}".encode(), hashlib.sha256)
    number = int.from_bytes(digest.digest()) % 10**PARENT_CODE_LENGTH
    return f"{number:0{PARENT_CODE_LENGTH}d}"


async def email_code(session: AsyncSession, payload: dict, key: str) -> bool:
    student = await session.get(Student, payload["student_id"])
    if student is None or not student.awaits_parent:
        return True  # signed up again, or already confirmed
    code = _code(student.id, key)
    if student.parent_code_hash != (hashed := _hash(student.id, code)):
        student.parent_code_hash = hashed
        student.parent_code_tries = 0
    student.parent_code_expires_at = utcnow() + timedelta(minutes=PARENT_CODE_MINUTES)
    # The code must work as soon as the email arrives.
    await session.commit()
    subject, body = EMAILS[payload["language"]]
    fields = {
        "code": code,
        "name": " ".join(student.name.split()),
        "email": student.email,
        "minutes": PARENT_CODE_MINUTES,
        "site": get_settings().site_url.rstrip("/"),
    }
    return await asyncio.to_thread(
        send_email,
        to=student.parent_email or "",
        subject=subject.format(**fields),
        body=body.format(**fields),
        reply_to=get_settings().applications_email or None,
        idempotency_key=key,
    )


async def confirm(session: AsyncSession, student: Student, code: str) -> None:
    """Check the code and open the account. Each try is counted in the database before
    the code is compared, so guesses sent all at once can't slip past the limit."""
    result = await session.execute(
        update(Student)
        .where(
            Student.id == student.id,
            Student.parent_confirmed_at.is_(None),
            Student.parent_code_tries < PARENT_CODE_MAX_TRIES,
            Student.parent_code_expires_at > utcnow(),
        )
        .values(parent_code_tries=Student.parent_code_tries + 1)
        .execution_options(synchronize_session=False)
    )
    await session.commit()
    await session.refresh(student)
    if result.rowcount != 1:
        raise HTTPException(
            status.HTTP_410_GONE,
            "This code has expired or was tried too many times. Ask for a new one.",
        )
    digits = "".join(code.split())
    if not hmac.compare_digest(_hash(student.id, digits), student.parent_code_hash or ""):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "That code isn't right. Check it again.")
    student.parent_confirmed_at = utcnow()
    student.parent_code_hash = None
    student.parent_code_expires_at = None
    await session.commit()
    await session.refresh(student)
