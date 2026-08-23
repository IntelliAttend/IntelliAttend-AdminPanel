from PIL import Image

def clean_and_crop(path):
    img = Image.open(path).convert("RGBA")
    pixels = img.load()
    width, height = img.size

    # 1. Clear a 10-pixel border around the entire image
    # (This removes any lingering square border from the previous script)
    border = 15
    for x in range(width):
        for y in range(height):
            if x < border or x >= width - border or y < border or y >= height - border:
                pixels[x, y] = (0, 0, 0, 0)
    
    # 2. Get the new bounding box (only the actual logo pixels)
    bbox = img.getbbox()
    if bbox:
        # Crop to the actual logo contents
        img = img.crop(bbox)
        img.save(path, "PNG")
        print(f"Cleaned and cropped {path}. New size: {img.size}")
    else:
        print(f"Image {path} became completely transparent!")

clean_and_crop("src/assets/logo_square.png")
clean_and_crop("public/favicon.png")
