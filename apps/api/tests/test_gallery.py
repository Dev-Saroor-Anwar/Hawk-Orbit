import io

from fastapi.testclient import TestClient
from PIL import Image

from app.config import get_settings


def make_jpeg(size: tuple[int, int] = (3000, 2000)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (3, 54, 122)).save(buffer, "JPEG")
    return buffer.getvalue()


def media_file(url: str):
    return get_settings().media_dir / url.removeprefix("/media/")


def create_category(client: TestClient, name: str = "Classroom Sessions", **fields: str) -> dict:
    response = client.post("/admin/gallery/categories", data={"name": name} | fields)
    assert response.status_code == 201, response.text
    return response.json()


def upload(client: TestClient, size: tuple[int, int] = (3000, 2000), **fields) -> dict:
    data = {k: str(v) for k, v in fields.items()}
    response = client.post(
        "/admin/gallery/photos",
        data=data,
        files={"photo": ("photo.jpg", make_jpeg(size), "image/jpeg")},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_admin_gallery_requires_login(client: TestClient) -> None:
    assert client.get("/admin/gallery/photos").status_code == 401
    assert client.get("/admin/gallery/categories").status_code == 401
    assert client.post("/admin/gallery/categories", data={"name": "X"}).status_code == 401
    assert client.delete("/admin/gallery/photos/1").status_code == 401


def test_category_slug_and_duplicate_names(admin_client: TestClient) -> None:
    category = create_category(admin_client, "Workshops & Activities")
    assert category["slug"] == "workshops-and-activities"

    duplicate = admin_client.post(
        "/admin/gallery/categories", data={"name": "workshops & activities"}
    )
    assert duplicate.status_code == 422

    renamed = admin_client.put(
        f"/admin/gallery/categories/{category['id']}", data={"name": "Hands-on Workshops"}
    )
    assert renamed.json()["slug"] == "hands-on-workshops"


def test_upload_makes_full_size_and_thumbnail(admin_client: TestClient) -> None:
    category = create_category(admin_client)
    photo = upload(
        admin_client,
        category_id=category["id"],
        caption="First session",
        programme="Founding Batch 2026",
        taken_on="2026-03-14",
    )

    assert (photo["width"], photo["height"]) == (2000, 1333)
    assert (photo["thumb_width"], photo["thumb_height"]) == (640, 427)
    assert photo["category"]["slug"] == "classroom-sessions"
    assert photo["taken_on"] == "2026-03-14"
    assert photo["programme"] == "Founding Batch 2026"

    for url in (photo["image_url"], photo["thumb_url"]):
        assert url.endswith(".webp")
        with Image.open(media_file(url)) as image:
            assert image.format == "WEBP"


def test_upload_rejects_unknown_category_and_bad_files(admin_client: TestClient) -> None:
    response = admin_client.post(
        "/admin/gallery/photos",
        data={"category_id": "999"},
        files={"photo": ("photo.jpg", make_jpeg((100, 100)), "image/jpeg")},
    )
    assert response.status_code == 404

    response = admin_client.post(
        "/admin/gallery/photos", files={"photo": ("notes.txt", b"hello", "text/plain")}
    )
    assert response.status_code == 400


def test_public_lists_only_published_and_filters(admin_client: TestClient) -> None:
    classroom = create_category(admin_client, "Classroom Sessions")
    events = create_category(admin_client, "Events & Celebrations")
    create_category(admin_client, "Empty Category")

    upload(admin_client, (400, 300), category_id=classroom["id"], caption="A", is_featured="true")
    upload(admin_client, (400, 300), category_id=events["id"], caption="B")
    upload(
        admin_client, (400, 300), category_id=events["id"], caption="Hidden", is_published="false"
    )

    captions = {p["caption"] for p in admin_client.get("/gallery/photos").json()}
    assert captions == {"A", "B"}

    events_only = admin_client.get(
        "/gallery/photos", params={"category": "events-and-celebrations"}
    )
    assert [p["caption"] for p in events_only.json()] == ["B"]

    featured = admin_client.get("/gallery/photos", params={"featured": "true"})
    assert [p["caption"] for p in featured.json()] == ["A"]

    public_categories = {
        c["slug"]: c["photo_count"] for c in admin_client.get("/gallery/categories").json()
    }
    assert public_categories == {"classroom-sessions": 1, "events-and-celebrations": 1}

    admin_categories = {
        c["slug"]: c["photo_count"] for c in admin_client.get("/admin/gallery/categories").json()
    }
    assert admin_categories["events-and-celebrations"] == 2
    assert admin_categories["empty-category"] == 0


def test_photos_are_ordered_by_date_newest_first(admin_client: TestClient) -> None:
    upload(admin_client, (200, 200), caption="Old", taken_on="2026-01-10")
    upload(admin_client, (200, 200), caption="Undated")
    upload(admin_client, (200, 200), caption="New", taken_on="2026-04-02")
    captions = [p["caption"] for p in admin_client.get("/gallery/photos").json()]
    assert captions == ["New", "Old", "Undated"]


def test_update_photo_details(admin_client: TestClient) -> None:
    category = create_category(admin_client)
    photo = upload(admin_client, (300, 300))
    response = admin_client.put(
        f"/admin/gallery/photos/{photo['id']}",
        data={
            "category_id": str(category["id"]),
            "caption": "Students presenting",
            "alt_text": "Two students at the front of a classroom",
            "taken_on": "2026-02-01",
            "is_featured": "true",
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["caption"] == "Students presenting"
    assert body["category"]["id"] == category["id"]
    assert body["is_featured"] is True
    assert body["image_url"] == photo["image_url"]

    cleared = admin_client.put(f"/admin/gallery/photos/{photo['id']}", data={"caption": "x"})
    assert cleared.json()["category"] is None
    assert cleared.json()["taken_on"] is None


def test_delete_photo_removes_files(admin_client: TestClient) -> None:
    photo = upload(admin_client, (300, 300))
    files = [media_file(photo["image_url"]), media_file(photo["thumb_url"])]
    assert all(f.exists() for f in files)

    assert admin_client.delete(f"/admin/gallery/photos/{photo['id']}").status_code == 204
    assert admin_client.get(f"/admin/gallery/photos/{photo['id']}").status_code == 404
    assert not any(f.exists() for f in files)


def test_deleting_category_keeps_its_photos(admin_client: TestClient) -> None:
    category = create_category(admin_client)
    photo = upload(admin_client, (300, 300), category_id=category["id"])

    assert admin_client.delete(f"/admin/gallery/categories/{category['id']}").status_code == 204
    kept = admin_client.get(f"/admin/gallery/photos/{photo['id']}")
    assert kept.status_code == 200
    assert kept.json()["category"] is None
