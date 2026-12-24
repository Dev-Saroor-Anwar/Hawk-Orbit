from fastapi.testclient import TestClient

from tests.test_gallery import make_jpeg, upload


def create_album(client: TestClient, title: str = "Day 1", **fields) -> dict:
    data = {"title": title} | {k: str(v) for k, v in fields.items()}
    response = client.post("/admin/gallery/albums", data=data)
    assert response.status_code == 201, response.text
    return response.json()


def test_album_admin_requires_login(client: TestClient) -> None:
    assert client.get("/admin/gallery/albums").status_code == 401
    assert client.post("/admin/gallery/albums", data={"title": "Day 1"}).status_code == 401
    assert client.delete("/admin/gallery/albums/1").status_code == 401


def test_create_album_with_description_and_date(admin_client: TestClient) -> None:
    album = create_album(
        admin_client,
        "Day 1",
        description="  Orientation and first class.  ",
        event_date="2026-06-01",
    )
    assert album["slug"] == "day-1"
    assert album["description"] == "Orientation and first class."
    assert album["event_date"] == "2026-06-01"
    assert album["photo_count"] == 0
    assert album["cover"] is None
    assert album["photos"] == []

    # Same title again gets its own address.
    assert create_album(admin_client, "Day 1")["slug"] == "day-1-2"
    assert admin_client.post("/admin/gallery/albums", data={"title": "  "}).status_code == 422


def test_upload_into_album_and_add_existing_photos(admin_client: TestClient) -> None:
    album = create_album(admin_client)
    uploaded = upload(admin_client, album_id=album["id"])
    assert uploaded["album"] == {"id": album["id"], "title": "Day 1", "slug": "day-1"}

    loose = [upload(admin_client), upload(admin_client)]
    response = admin_client.post(
        f"/admin/gallery/albums/{album['id']}/photos",
        data={"photo_ids": [str(p["id"]) for p in loose]},
    )
    assert response.status_code == 200, response.text
    detail = response.json()
    assert detail["photo_count"] == 3
    # Album order is upload order, and the first photo is the cover until one is chosen.
    assert [p["id"] for p in detail["photos"]] == [uploaded["id"], loose[0]["id"], loose[1]["id"]]
    assert detail["cover"]["id"] == uploaded["id"]

    missing = admin_client.post(
        f"/admin/gallery/albums/{album['id']}/photos", data={"photo_ids": ["9999"]}
    )
    assert missing.status_code == 404
    assert upload_status(admin_client, album_id=9999) == 404


def upload_status(client: TestClient, **fields) -> int:
    response = client.post(
        "/admin/gallery/photos",
        data={k: str(v) for k, v in fields.items()},
        files={"photo": ("photo.jpg", make_jpeg((400, 300)), "image/jpeg")},
    )
    return response.status_code


def test_cover_photo_must_be_in_album(admin_client: TestClient) -> None:
    album = create_album(admin_client)
    first = upload(admin_client, album_id=album["id"])
    second = upload(admin_client, album_id=album["id"])
    outside = upload(admin_client)

    url = f"/admin/gallery/albums/{album['id']}"
    chosen = admin_client.put(url, data={"title": "Day 1", "cover_photo_id": str(second["id"])})
    assert chosen.json()["cover"]["id"] == second["id"]

    bad = admin_client.put(url, data={"title": "Day 1", "cover_photo_id": str(outside["id"])})
    assert bad.status_code == 422

    # Removing the cover photo from the album falls back to the first photo.
    removed = admin_client.delete(f"{url}/photos/{second['id']}")
    assert removed.status_code == 200
    assert removed.json()["cover_photo_id"] is None
    assert removed.json()["cover"]["id"] == first["id"]
    assert admin_client.get(f"/admin/gallery/photos/{second['id']}").json()["album"] is None


def test_public_albums_hide_hidden_and_empty(admin_client: TestClient) -> None:
    day1 = create_album(admin_client, "Day 1", event_date="2026-06-01")
    day2 = create_album(admin_client, "Day 2", event_date="2026-06-02")
    create_album(admin_client, "Empty")
    hidden = create_album(admin_client, "Hidden", is_published="false")
    upload(admin_client, album_id=day1["id"])
    upload(admin_client, album_id=day1["id"], is_published="false")
    upload(admin_client, album_id=day2["id"])
    upload(admin_client, album_id=hidden["id"])

    albums = admin_client.get("/gallery/albums").json()
    assert [a["title"] for a in albums] == ["Day 2", "Day 1"]
    assert albums[1]["photo_count"] == 1

    detail = admin_client.get("/gallery/albums/day-1").json()
    assert detail["title"] == "Day 1"
    assert len(detail["photos"]) == 1
    assert admin_client.get("/gallery/albums/hidden").status_code == 404
    assert admin_client.get("/gallery/albums/nope").status_code == 404

    # The admin list shows every album with every photo counted.
    admin_counts = {
        a["title"]: a["photo_count"] for a in admin_client.get("/admin/gallery/albums").json()
    }
    assert admin_counts == {"Day 1": 2, "Day 2": 1, "Empty": 0, "Hidden": 1}


def test_delete_album_keeps_photos(admin_client: TestClient) -> None:
    album = create_album(admin_client)
    photo = upload(admin_client, album_id=album["id"])
    assert admin_client.delete(f"/admin/gallery/albums/{album['id']}").status_code == 204
    assert admin_client.get(f"/admin/gallery/albums/{album['id']}").status_code == 404
    kept = admin_client.get(f"/admin/gallery/photos/{photo['id']}")
    assert kept.status_code == 200
    assert kept.json()["album"] is None


def test_updating_photo_keeps_or_clears_album(admin_client: TestClient) -> None:
    album = create_album(admin_client)
    photo = upload(admin_client, album_id=album["id"])
    url = f"/admin/gallery/photos/{photo['id']}"
    kept = admin_client.put(url, data={"caption": "New", "album_id": str(album["id"])})
    assert kept.json()["album"]["id"] == album["id"]
    cleared = admin_client.put(url, data={"caption": "New"})
    assert cleared.json()["album"] is None
