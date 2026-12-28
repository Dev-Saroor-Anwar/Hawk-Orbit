"""Admin accounts: roles, passwords, two-step sign-in and the activity log."""

import base64
import time
from collections.abc import Iterator

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from starlette.routing import BaseRoute

from app import routes
from app.main import app
from app.services import activity, two_step
from app.services.auth import create_or_update_admin
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD
from tests.test_courses import create_course, sign_up

PASSWORD = "a-second-password"


def add_admin(client: TestClient, role: str, email: str = "second@example.com") -> dict:
    body = {"email": email, "name": "Second", "role": role}
    response = client.post("/admin/admins", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def sign_in(client: TestClient, email: str = ADMIN_EMAIL, password: str = ADMIN_PASSWORD):
    client.cookies.clear()
    return client.post("/auth/login", json={"email": email, "password": password})


def become(client: TestClient, role: str) -> int:
    """Add an admin with this role and sign in as them."""
    link = add_admin(client, role)
    set_password = {"token": link["token"], "password": PASSWORD}
    assert client.post("/auth/set-password", json=set_password).status_code == 204
    assert sign_in(client, "second@example.com", PASSWORD).json()["role"] == role
    return link["admin"]["id"]


def log(client: TestClient, query: str = "") -> list[tuple[str, str]]:
    return [(e["label"], e["detail"]) for e in client.get(f"/admin/activity{query}").json()]


# Roles


def admin_routes() -> Iterator[tuple[str, str, str]]:
    """Method, address and activity name of every admin route."""

    def walk(found: list[BaseRoute]) -> Iterator[APIRoute]:
        for route in found:
            if isinstance(route, APIRoute):
                yield route

    seen = set()
    for module in vars(routes).values():
        for name in ("admin_router", "router", "activity_router"):
            router = getattr(module, name, None)
            for route in walk(getattr(router, "routes", [])):
                if route.path.startswith(("/admin/", "/auth/")):
                    action = f"{route.endpoint.__module__.rsplit('.', 1)[-1]}.{route.name}"
                    for method in route.methods:
                        if (method, route.path) not in seen:
                            seen.add((method, route.path))
                            yield method, route.path, action


ROUTES = sorted(admin_routes())
EDITORS_MAY = ("/admin/courses", "/admin/gallery", "/admin/site-images", "/admin/team")
EDITORS_MAY += ("/admin/visits", "/admin/overview", "/admin/jobs", "/auth/")
OWNERS_ONLY = ("/admin/admins", "/admin/activity")


def test_every_admin_route_is_known() -> None:
    assert len(ROUTES) > 70
    described = {path for path in app.openapi()["paths"] if path.startswith("/admin/")}
    assert described == {path for _, path, _ in ROUTES if path.startswith("/admin/")}


@pytest.mark.parametrize("role", ["manager", "editor"])
def test_what_each_role_is_refused(admin_client: TestClient, role: str) -> None:
    become(admin_client, role)
    for method, path, _ in ROUTES:
        if path.startswith("/auth/"):
            continue
        address = path.replace("{key}", "home_hero_main")
        for name in path.split("{")[1:]:
            address = address.replace("{" + name.split("}")[0] + "}", "999")
        allowed = not path.startswith(OWNERS_ONLY)
        if role == "editor":
            allowed = path.startswith(EDITORS_MAY) and "/students" not in path
        status = admin_client.request(method, address).status_code
        assert (status != 403) == allowed, (method, path, status)
        assert status != 401


def test_editors_only_see_jobs_about_photos(admin_client: TestClient, monkeypatch) -> None:
    job = admin_client.post("/admin/payments/export").json()
    assert admin_client.get(f"/admin/jobs/{job['id']}/file").status_code == 200
    become(admin_client, "editor")
    assert admin_client.get("/admin/jobs").json() == []
    assert admin_client.get(f"/admin/jobs?ids={job['id']}").json() == []
    for path in (f"/admin/jobs/{job['id']}", f"/admin/jobs/{job['id']}/file"):
        assert admin_client.get(path).status_code == 403


def test_the_dashboard_hides_people_from_editors(admin_client: TestClient) -> None:
    sign_up(admin_client)
    people = admin_client.get("/admin/overview").json()["people"]
    assert people["student_count"] == 1
    assert people["new_students"] == {"now": 1, "before": 0}
    become(admin_client, "editor")
    assert admin_client.get("/admin/overview").json()["people"] is None


# Accounts


def test_a_password_link_works_once(admin_client: TestClient) -> None:
    link = add_admin(admin_client, "manager")
    assert sign_in(admin_client, "second@example.com", PASSWORD).status_code == 401
    body = {"token": link["token"], "password": PASSWORD}
    assert admin_client.post("/auth/set-password", json=body | {"password": "x"}).is_error
    assert admin_client.post("/auth/set-password", json=body).status_code == 204
    assert admin_client.post("/auth/set-password", json=body).status_code == 400
    assert sign_in(admin_client, "second@example.com", PASSWORD).status_code == 200


def test_a_new_link_ends_the_old_password(admin_client: TestClient) -> None:
    second = become(admin_client, "manager")
    old_cookie = admin_client.cookies["ho_admin_session"]
    sign_in(admin_client)
    link = admin_client.post(f"/admin/admins/{second}/password-link").json()
    admin_client.cookies.clear()
    admin_client.cookies.set("ho_admin_session", old_cookie)
    assert admin_client.get("/auth/me").status_code == 401
    body = {"token": link["token"], "password": "a-third-password"}
    assert admin_client.post("/auth/set-password", json=body).status_code == 204


def test_changing_accounts(admin_client: TestClient) -> None:
    second = become(admin_client, "manager")
    cookie = admin_client.cookies["ho_admin_session"]
    sign_in(admin_client)
    address = f"/admin/admins/{second}"
    assert admin_client.patch(address, json={"email": ADMIN_EMAIL.upper()}).status_code == 409
    changed = admin_client.patch(address, json={"role": "editor", "is_active": False}).json()
    assert (changed["role"], changed["is_active"]) == ("editor", False)
    assert ("Changed an admin's account", "Second: role editor, turned off") in log(admin_client)
    mine = dict(admin_client.cookies)
    admin_client.cookies.clear()
    admin_client.cookies.set("ho_admin_session", cookie)
    assert admin_client.get("/auth/me").status_code == 401
    admin_client.cookies.clear()
    admin_client.cookies.update(mine)
    assert admin_client.delete(address).status_code == 204
    assert len(admin_client.get("/admin/admins").json()) == 1
    # What they did is still there.
    assert ("Chose a password with a link", "") in log(admin_client)


def test_owners_cannot_lock_themselves_out(admin_client: TestClient) -> None:
    me = admin_client.get("/auth/me").json()["id"]
    assert admin_client.patch(f"/admin/admins/{me}", json={"role": "editor"}).status_code == 409
    assert admin_client.delete(f"/admin/admins/{me}").status_code == 409


def test_own_name_and_password(admin_client: TestClient) -> None:
    assert admin_client.patch("/auth/me", json={"name": "New"}).json()["name"] == "New"
    old_cookie = admin_client.cookies["ho_admin_session"]
    change = {"current_password": "wrong", "new_password": "a-new-password-1"}
    assert admin_client.post("/auth/password", json=change).status_code == 400
    change["current_password"] = ADMIN_PASSWORD
    assert admin_client.post("/auth/password", json=change).status_code == 204
    assert admin_client.get("/auth/me").status_code == 200
    admin_client.cookies.clear()
    admin_client.cookies.set("ho_admin_session", old_cookie)
    assert admin_client.get("/auth/me").status_code == 401


# Two-step sign-in


def test_codes_follow_the_standard() -> None:
    # The examples in RFC 6238, appendix B, cut to six digits.
    secret = b"12345678901234567890"
    for moment, code in ((59, "287082"), (1111111109, "081804"), (20000000000, "353130")):
        assert two_step.code_at(secret, moment // 30) == code


class Phone:
    """An authenticator app whose clock can be moved."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self.now = time.time()
        self.secret = b""
        monkeypatch.setattr(two_step.time, "time", lambda: self.now)

    def code(self) -> str:
        """A code that wasn't used yet."""
        self.now += 30
        return two_step.code_at(self.secret, int(self.now) // 30)


@pytest.fixture
def phone(admin_client: TestClient, monkeypatch: pytest.MonkeyPatch) -> Phone:
    phone = Phone(monkeypatch)
    assert admin_client.post("/auth/two-step/start", json={"password": "wrong"}).status_code == 400
    setup = admin_client.post("/auth/two-step/start", json={"password": ADMIN_PASSWORD}).json()
    phone.secret = base64.b32decode(setup["secret"])
    assert f"secret={setup['secret']}" in setup["uri"]
    return phone


def turn_on(client: TestClient, phone: Phone) -> list[str]:
    assert client.get("/auth/me").json()["two_step_enabled"] is False
    codes = client.post("/auth/two-step/confirm", json={"code": phone.code()}).json()["codes"]
    assert client.get("/auth/me").json()["two_step_enabled"] is True
    return codes


def test_two_step_sign_in(admin_client: TestClient, phone: Phone) -> None:
    # Not on before the first right code.
    assert admin_client.post("/auth/two-step/confirm", json={"code": "12"}).status_code == 400
    assert "two_step_token" not in sign_in(admin_client).json()
    turn_on(admin_client, phone)

    token = sign_in(admin_client).json()["two_step_token"]
    assert admin_client.get("/auth/me").status_code == 401
    code = phone.code()

    def enter(code: str, token: str = token) -> int:
        body = {"token": token, "code": code}
        return admin_client.post("/auth/login/code", json=body).status_code

    assert enter("000000") == 400
    assert enter(code, token="nonsense") == 401
    assert enter(f"{code[:3]} {code[3:]}") == 200
    assert admin_client.get("/auth/me").status_code == 200
    # Someone who watched can't use the same code.
    admin_client.cookies.clear()
    assert enter(code) == 400
    # The token from the password step doesn't open the panel.
    admin_client.cookies.set("ho_admin_session", token)
    assert admin_client.get("/auth/me").status_code == 401


def test_recovery_codes_work_once(admin_client: TestClient, phone: Phone) -> None:
    codes = turn_on(admin_client, phone)
    assert len(set(codes)) == 8

    def enter(code: str) -> int:
        body = {"token": sign_in(admin_client).json()["two_step_token"], "code": code}
        return admin_client.post("/auth/login/code", json=body).status_code

    assert enter(codes[0].lower().replace("-", " ")) == 200
    assert enter(codes[0]) == 400
    assert enter(codes[1]) == 200


def test_guessing_codes_is_blocked(admin_client: TestClient, phone: Phone) -> None:
    turn_on(admin_client, phone)
    body = {"token": sign_in(admin_client).json()["two_step_token"], "code": "00000"}
    codes = [admin_client.post("/auth/login/code", json=body).status_code for _ in range(6)]
    assert codes == [400] * 5 + [429]
    body["code"] = phone.code()
    assert admin_client.post("/auth/login/code", json=body).status_code == 429


def test_turning_two_step_off(admin_client: TestClient, phone: Phone) -> None:
    turn_on(admin_client, phone)
    assert admin_client.post("/auth/two-step/start", json={"password": ADMIN_PASSWORD}).is_error
    assert admin_client.post("/auth/two-step/off", json={"password": "wrong"}).status_code == 400
    off = admin_client.post("/auth/two-step/off", json={"password": ADMIN_PASSWORD})
    assert off.status_code == 204
    assert sign_in(admin_client).json()["email"] == ADMIN_EMAIL


def test_the_command_line_lets_an_owner_back_in(admin_client: TestClient, phone: Phone) -> None:
    turn_on(admin_client, phone)

    async def reset() -> None:
        async with admin_client.runner.sessions() as session:
            assert not await create_or_update_admin(session, ADMIN_EMAIL, "Admin", PASSWORD)

    admin_client.portal.call(reset)
    assert sign_in(admin_client, password=PASSWORD).json()["role"] == "owner"


# The activity log


def test_every_change_has_its_wording() -> None:
    changes = {a for method, _, a in ROUTES if method not in activity.READ_METHODS}
    unlogged = activity.NOT_LOGGED | {"auth.logout"}
    assert changes - unlogged - set(activity.ACTIONS) == set()
    # And no wording for a route that is gone.
    assert set(activity.ACTIONS) <= {action for _, _, action in ROUTES}


def test_the_log_names_things_but_not_people(admin_client: TestClient) -> None:
    course = create_course(admin_client, "Digital Basics")
    student = sign_up(admin_client, name="Asha Rao")
    admin_client.post(f"/admin/courses/{course['id']}/students", json={"email": student["email"]})
    admin_client.post(f"/admin/students/{student['id']}/block")
    admin_client.delete(f"/admin/courses/{course['id']}")
    admin_client.delete(f"/admin/courses/{course['id']}")  # a 404 isn't logged
    admin_client.get("/admin/payments/export.csv")
    entries = log(admin_client)
    assert entries == [
        ("Downloaded the payments file", ""),
        ("Deleted a course", "Digital Basics"),
        ("Blocked a student", f"student no. {student['id']}"),
        ("Gave a student access to a course", "Digital Basics"),
        ("Added a course", ""),
        ("Signed in", ""),
    ]
    assert log(admin_client, "?area=courses&limit=1") == [("Deleted a course", "Digital Basics")]
    page = admin_client.get("/admin/activity?limit=2")
    assert page.headers["X-Total-Count"] == "6"
