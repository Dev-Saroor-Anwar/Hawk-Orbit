from fastapi.testclient import TestClient

from tests.test_gallery import make_jpeg, media_file, upload


def edit(client: TestClient, photo_id: int, files=None, **fields):
    data = {k: str(v) for k, v in fields.items()}
    return client.put(f"/admin/gallery/photos/{photo_id}/image", data=data, files=files)


def test_edit_image_requires_login(client: TestClient) -> None:
    assert client.put("/admin/gallery/photos/1/image", data={"rotate": "90"}).status_code == 401


def test_rotate_swaps_size_and_replaces_files(admin_client: TestClient) -> None:
    photo = upload(admin_client, size=(1200, 800), caption="Kept caption")
    response = edit(admin_client, photo["id"], rotate=90)
    assert response.status_code == 200, response.text
    turned = response.json()
    assert (turned["width"], turned["height"]) == (800, 1200)
    assert turned["caption"] == "Kept caption"
    assert turned["image_url"] != photo["image_url"]
    assert media_file(turned["image_url"]).is_file()
    assert media_file(turned["thumb_url"]).is_file()
    assert not media_file(photo["image_url"]).exists()
    assert not media_file(photo["thumb_url"]).exists()


def test_crop_uses_fractions_after_rotation(admin_client: TestClient) -> None:
    photo = upload(admin_client, size=(1200, 800))
    # Turned to 800 x 1200, then keep the left half and the top quarter.
    response = edit(
        admin_client, photo["id"], rotate=270, crop_x=0, crop_y=0, crop_width=0.5, crop_height=0.25
    )
    assert response.status_code == 200, response.text
    assert (response.json()["width"], response.json()["height"]) == (400, 300)


def test_replace_image_keeps_details_and_album(admin_client: TestClient) -> None:
    album = admin_client.post("/admin/gallery/albums", data={"title": "Day 1"}).json()
    photo = upload(admin_client, size=(1200, 800), caption="Same", album_id=album["id"])
    files = {"photo": ("new.jpg", make_jpeg((600, 900)), "image/jpeg")}
    response = edit(admin_client, photo["id"], files=files)
    assert response.status_code == 200, response.text
    replaced = response.json()
    assert (replaced["width"], replaced["height"]) == (600, 900)
    assert replaced["caption"] == "Same"
    assert replaced["album"]["id"] == album["id"]


def test_invalid_edits_are_refused(admin_client: TestClient) -> None:
    photo = upload(admin_client, size=(1200, 800))
    pid = photo["id"]
    assert edit(admin_client, pid).status_code == 422  # nothing to do
    assert edit(admin_client, pid, rotate=45).status_code == 422
    assert edit(admin_client, pid, crop_x=0, crop_y=0).status_code == 422  # partial crop
    outside = edit(admin_client, pid, crop_x=0.6, crop_y=0, crop_width=0.6, crop_height=1)
    assert outside.status_code == 422
    tiny = edit(admin_client, pid, crop_x=0, crop_y=0, crop_width=0.05, crop_height=0.05)
    assert tiny.status_code == 422
    assert edit(admin_client, 9999, rotate=90).status_code == 404
    # A refused edit leaves the photo as it was.
    assert media_file(photo["image_url"]).is_file()
