from fastapi.testclient import TestClient

from tests.test_gallery import upload
from tests.test_site_images import media_file, put_image

URL = "/admin/site-images/home_hero_main"


def test_crop_on_upload_to_portrait(admin_client: TestClient) -> None:
    # 1200 x 800, keep the middle 40% of the width: 480 x 800.
    response = put_image(
        admin_client,
        "home_hero_main",
        size=(1200, 800),
        crop_x="0.3",
        crop_y="0",
        crop_width="0.4",
        crop_height="1",
    )
    assert response.status_code == 200, response.text
    image = response.json()["image"]
    assert (image["width"], image["height"]) == (480, 800)


def test_rotate_and_crop_current_image(admin_client: TestClient) -> None:
    first = put_image(admin_client, "home_hero_main", size=(1200, 800), alt_text="Kept").json()
    old_url = first["image"]["url"]

    response = admin_client.put(
        URL,
        data={
            "rotate": "90",
            "crop_x": "0",
            "crop_y": "0.5",
            "crop_width": "1",
            "crop_height": "0.5",
        },
    )
    assert response.status_code == 200, response.text
    image = response.json()["image"]
    # Turned to 800 x 1200, then the bottom half: 800 x 600.
    assert (image["width"], image["height"]) == (800, 600)
    assert image["alt_text"] == "Kept"
    assert not media_file(old_url).exists()
    assert media_file(image["url"]).is_file()


def test_crop_a_gallery_photo_copy(admin_client: TestClient) -> None:
    photo = upload(admin_client, size=(1200, 800))
    response = admin_client.put(
        URL,
        data={
            "gallery_photo_id": str(photo["id"]),
            "crop_x": "0",
            "crop_y": "0",
            "crop_width": "0.5",
            "crop_height": "0.5",
        },
    )
    assert response.status_code == 200, response.text
    image = response.json()["image"]
    assert (image["width"], image["height"]) == (600, 400)
    # The gallery photo itself is untouched.
    assert admin_client.get(f"/admin/gallery/photos/{photo['id']}").json()["width"] == 1200


def test_invalid_site_image_edits(admin_client: TestClient) -> None:
    # Nothing to turn yet.
    assert admin_client.put(URL, data={"rotate": "90"}).status_code == 422
    put_image(admin_client, "home_hero_main", size=(1200, 800))
    assert admin_client.put(URL, data={"rotate": "45"}).status_code == 422
    assert admin_client.put(URL, data={"crop_x": "0"}).status_code == 422
    tiny = {"crop_x": "0", "crop_y": "0", "crop_width": "0.01", "crop_height": "0.01"}
    assert admin_client.put(URL, data=tiny).status_code == 422
