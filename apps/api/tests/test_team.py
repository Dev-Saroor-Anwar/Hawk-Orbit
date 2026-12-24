import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app.config import get_settings


def make_png(size: tuple[int, int] = (1600, 1200)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (75, 129, 201)).save(buffer, "PNG")
    return buffer.getvalue()


def create_member(client: TestClient, **fields: str) -> dict:
    data = {"name": "Ayesha Khan", "description": "Leads the classroom sessions."} | fields
    response = client.post("/admin/team", data=data)
    assert response.status_code == 201, response.text
    return response.json()


def test_admin_routes_require_login(client: TestClient) -> None:
    assert client.get("/admin/team").status_code == 401
    assert client.post("/admin/team", data={"name": "X"}).status_code == 401
    assert client.put("/admin/team/1", data={"name": "X"}).status_code == 401
    assert client.delete("/admin/team/1").status_code == 401


def test_create_without_position_or_photo(admin_client: TestClient) -> None:
    member = create_member(admin_client)
    assert member["name"] == "Ayesha Khan"
    assert member["position"] is None
    assert member["photo_url"] is None
    assert member["is_published"] is True


def test_blank_position_is_stored_as_none(admin_client: TestClient) -> None:
    member = create_member(admin_client, position="   ")
    assert member["position"] is None


def test_name_is_required(admin_client: TestClient) -> None:
    response = admin_client.post("/admin/team", data={"name": "   "})
    assert response.status_code == 422


def test_photo_is_resized_and_saved_as_webp(admin_client: TestClient) -> None:
    response = admin_client.post(
        "/admin/team",
        data={"name": "Ravi", "position": "Mentor"},
        files={"photo": ("ravi.png", make_png(), "image/png")},
    )
    assert response.status_code == 201, response.text
    photo_url = response.json()["photo_url"]
    assert photo_url.startswith("/media/team/") and photo_url.endswith(".webp")

    saved = get_settings().media_dir / photo_url.removeprefix("/media/")
    with Image.open(saved) as image:
        assert image.format == "WEBP"
        assert max(image.size) == 800

    assert admin_client.get(photo_url).status_code == 200


def test_non_image_upload_is_rejected(admin_client: TestClient) -> None:
    response = admin_client.post(
        "/admin/team",
        data={"name": "Ravi"},
        files={"photo": ("notes.txt", b"not an image", "text/plain")},
    )
    assert response.status_code == 400


def test_update_replaces_photo_and_removes_old_file(admin_client: TestClient) -> None:
    first = admin_client.post(
        "/admin/team",
        data={"name": "Sara"},
        files={"photo": ("a.png", make_png((400, 400)), "image/png")},
    ).json()
    old_file = get_settings().media_dir / first["photo_url"].removeprefix("/media/")
    assert old_file.exists()

    updated = admin_client.put(
        f"/admin/team/{first['id']}",
        data={"name": "Sara", "position": "Volunteer Lead", "description": "Organises events."},
        files={"photo": ("b.png", make_png((300, 300)), "image/png")},
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["position"] == "Volunteer Lead"
    assert body["photo_url"] != first["photo_url"]
    assert not old_file.exists()


def test_remove_photo(admin_client: TestClient) -> None:
    member = admin_client.post(
        "/admin/team",
        data={"name": "Sara"},
        files={"photo": ("a.png", make_png((400, 400)), "image/png")},
    ).json()
    response = admin_client.put(
        f"/admin/team/{member['id']}", data={"name": "Sara", "remove_photo": "true"}
    )
    assert response.json()["photo_url"] is None


def test_public_list_shows_only_published_in_order(admin_client: TestClient) -> None:
    create_member(admin_client, name="Second", sort_order="2")
    create_member(admin_client, name="First", sort_order="1")
    create_member(admin_client, name="Hidden", is_published="false")

    names = [member["name"] for member in admin_client.get("/team").json()]
    assert names == ["First", "Second"]
    assert len(admin_client.get("/admin/team").json()) == 3


def test_delete_removes_member_and_photo(admin_client: TestClient) -> None:
    member = admin_client.post(
        "/admin/team",
        data={"name": "Temp"},
        files={"photo": ("a.png", make_png((200, 200)), "image/png")},
    ).json()
    photo = Path(get_settings().media_dir) / member["photo_url"].removeprefix("/media/")

    assert admin_client.delete(f"/admin/team/{member['id']}").status_code == 204
    assert admin_client.get(f"/admin/team/{member['id']}").status_code == 404
    assert not photo.exists()


def test_missing_member_returns_404(admin_client: TestClient) -> None:
    assert admin_client.put("/admin/team/999", data={"name": "X"}).status_code == 404


def test_update_can_clear_position_and_keeps_photo(admin_client: TestClient) -> None:
    member = admin_client.post(
        "/admin/team",
        data={"name": "Omar", "position": "Mentor"},
        files={"photo": ("a.png", make_png((300, 300)), "image/png")},
    ).json()
    response = admin_client.put(
        f"/admin/team/{member['id']}", data={"name": "Omar", "position": ""}
    )
    assert response.status_code == 200
    assert response.json()["position"] is None
    assert response.json()["photo_url"] == member["photo_url"]
