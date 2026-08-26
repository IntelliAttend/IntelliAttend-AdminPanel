from PIL import Image

def remove_all_grey(path):
    try:
        img = Image.open(path).convert("RGBA")
        datas = img.getdata()

        newData = []
        for item in datas:
            # item is (R, G, B, A)
            r, g, b, a = item
            
            # If the pixel is already transparent, keep it
            if a == 0:
                newData.append(item)
                continue
                
            # Detect light grey/white background
            # If R, G, B are all high (> 180) and they are relatively close to each other (greyish)
            if r > 180 and g > 180 and b > 180:
                # Calculate how "grey" it is by looking at the max difference between channels
                max_diff = max(abs(r-g), abs(r-b), abs(g-b))
                if max_diff < 40:  # It's a shade of grey/white
                    newData.append((255, 255, 255, 0)) # Make transparent
                    continue
            
            # Otherwise, it's part of the blue/green logo
            newData.append(item)

        img.putdata(newData)
        
        # Crop exactly to the non-transparent bounds
        bbox = img.getbbox()
        if bbox:
            img = img.crop(bbox)
            
        img.save(path, "PNG")
        print(f"Aggressively removed background from {path}. New size: {img.size}")
    except Exception as e:
        print(f"Error processing {path}: {e}")

remove_all_grey("src/assets/logo_square.png")
remove_all_grey("public/favicon.png")
