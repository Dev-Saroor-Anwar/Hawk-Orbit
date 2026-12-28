from datetime import datetime
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.constants import (
    ANSWER_LABEL_MAX_LENGTH,
    ANSWER_MAX_LENGTH,
    ANSWERS_MAX_COUNT,
    MESSAGE_MAX_LENGTH,
    NAME_MAX_LENGTH,
    PHONE_MAX_LENGTH,
)

ApplicationKind = Literal["student", "volunteer", "mentor", "partner", "contact"]

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=NAME_MAX_LENGTH)
]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=PHONE_MAX_LENGTH)]
Message = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MESSAGE_MAX_LENGTH)]


class ApplicationIn(BaseModel):
    kind: ApplicationKind
    name: Name
    email: EmailStr
    phone: Phone = ""
    answers: dict[str, str] = Field(default_factory=dict, max_length=ANSWERS_MAX_COUNT)
    message: Message = ""
    # Hidden from people. Bots that fill in every field fill this too.
    website: str = ""

    @field_validator("answers")
    @classmethod
    def clean_answers(cls, answers: dict[str, str]) -> dict[str, str]:
        cleaned: dict[str, str] = {}
        for label, value in answers.items():
            label, value = label.strip(), value.strip()
            if len(label) > ANSWER_LABEL_MAX_LENGTH or len(value) > ANSWER_MAX_LENGTH:
                raise ValueError(f"Answers can be at most {ANSWER_MAX_LENGTH} characters.")
            if label and value:
                cleaned[label] = value
        return cleaned

    @model_validator(mode="after")
    def contact_needs_a_message(self) -> "ApplicationIn":
        if self.kind == "contact" and not self.message:
            raise ValueError("Please write a message.")
        return self


class ApplicationOut(BaseModel):
    id: int
    kind: ApplicationKind
    kind_label: str
    name: str
    email: str
    phone: str | None
    answers: dict[str, str]
    message: str
    is_read: bool
    emailed: bool
    created_at: datetime
    # Taking part, so it isn't cleared. Otherwise, the day it is deleted by itself.
    is_kept: bool
    delete_on: datetime | None


class ApplicationUpdate(BaseModel):
    is_read: bool | None = None
    is_kept: bool | None = None
