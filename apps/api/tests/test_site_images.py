import io

from fastapi.testclient import TestClient
from PIL import Image

from app.config import get_settings


def make_png(size: tuple[int, int] = (2600, 1800)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (75, 129, 201)).save(buffer, "PNG")
    return buffer.getvalue()


def media_file(url: str):
    return get_settings().media_dir / url.removeprefix("/media/")


def put_image(client: TestClient, key: str, size=(2600, 1800), **data: str):
    return client.put(
        f"/admin/site-images/{key}",
        data=data,
        files={"photo": ("hero.png", make_png(size), "image/png")},
    )


def test_admin_routes_require_login(client: TestClient) -> None:
    assert client.get("/admin/site-images").status_code == 401
    assert client.put("/admin/site-images/home_hero_main").status_code == 401
    assert client.delete("/admin/site-images/home_hero_main").status_code == 401


def test_lists_every_slot_empty_at_first(admin_client: TestClient) -> None:
    slots = admin_client.get("/admin/site-images").json()
    keys = [slot["key"] for slot in slots]
    assert "home_hero_main" in keys and "home_batch_bottom" in keys
    assert all(slot["image"] is None for slot in slots)
    assert admin_client.get("/site-images").json() == {}


def test_upload_sets_image_and_resizes(admin_client: TestClient) -> None:
    response = put_image(admin_client, "home_hero_main", alt_text="Students in a classroom")
    assert response.status_code == 200, response.text
    image = response.json()["image"]
    assert (image["width"], image["height"]) == (2000, 1385)
    assert image["alt_text"] == "Students in a classroom"

    public = admin_client.get("/site-images").json()
    assert public["home_hero_main"]["url"] == image["url"]
    assert media_file(image["url"]).exists()


def test_replacing_removes_old_file(admin_client: TestClient) -> None:
    first = put_image(admin_client, "home_hero_top", size=(500, 500)).json()["image"]
    second = put_image(admin_client, "home_hero_top", size=(400, 400)).json()["image"]
    assert first["url"] != second["url"]
    assert not media_file(first["url"]).exists()
    assert media_file(second["url"]).exists()


def test_alt_text_only_update_keeps_image(admin_client: TestClient) -> None:
    first = put_image(admin_client, "home_batch_main", size=(300, 400)).json()["image"]
    response = admin_client.put("/admin/site-images/home_batch_main", data={"alt_text": "New alt"})
    assert response.json()["image"]["url"] == first["url"]
    assert response.json()["image"]["alt_text"] == "New alt"


def test_alt_text_without_image_is_rejected(admin_client: TestClient) -> None:
    response = admin_client.put("/admin/site-images/home_batch_top", data={"alt_text": "x"})
    assert response.status_code == 422


def test_unknown_slot_returns_404(admin_client: TestClient) -> None:
    assert put_image(admin_client, "not_a_slot").status_code == 404


def test_copy_from_gallery_photo(admin_client: TestClient) -> None:
    photo = admin_client.post(
        "/admin/gallery/photos",
        data={"caption": "Certificate day"},
        files={"photo": ("p.png", make_png((800, 600)), "image/png")},
    ).json()

    response = admin_client.put(
        "/admin/site-images/home_batch_top", data={"gallery_photo_id": str(photo["id"])}
    )
    assert response.status_code == 200, response.text
    image = response.json()["image"]
    assert (image["width"], image["height"]) == (800, 600)
    assert image["alt_text"] == "Certificate day"
    assert image["url"] != photo["image_url"]

    # Deleting the gallery photo doesn't break the homepage image.
    admin_client.delete(f"/admin/gallery/photos/{photo['id']}")
    assert media_file(image["url"]).exists()


def test_clear_image(admin_client: TestClient) -> None:
    image = put_image(admin_client, "home_hero_bottom", size=(300, 300)).json()["image"]
    assert admin_client.delete("/admin/site-images/home_hero_bottom").status_code == 204
    assert "home_hero_bottom" not in admin_client.get("/site-images").json()
    assert not media_file(image["url"]).exists()
