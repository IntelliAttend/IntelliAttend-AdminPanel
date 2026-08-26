from PIL import Image
import sys

def remove_background(input_path, output_path):
    try:
        img = Image.open(input_path).convert("RGBA")
        datas = img.getdata()

        newData = []
        # Sample the top-left pixel as the background color
        bg_color = datas[0]
        
        threshold = 35
        for item in datas:
            # If pixel is close to background color, make it transparent
            if abs(item[0] - bg_color[0]) < threshold and abs(item[1] - bg_color[1]) < threshold and abs(item[2] - bg_color[2]) < threshold:
                newData.append((255, 255, 255, 0))
            else:
                newData.append(item)

        img.putdata(newData)
        img.save(output_path, "PNG")
        print(f"Successfully processed {input_path}")
    except Exception as e:
        print(f"Error processing {input_path}: {e}")

remove_background("src/assets/logo_square.png", "src/assets/logo_square.png")
remove_background("public/favicon.png", "public/favicon.png")
