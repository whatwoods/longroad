"""对现有高程图重新选择无损 PNG 滤波器，保持像素和通道格式。"""
from pathlib import Path
import oxipng

root=Path(__file__).resolve().parents[2]/"public/data"
for i in range(16):
    path=root/f"detail-{i}.png"
    previous=path.read_bytes()
    result=oxipng.optimize_from_memory(previous,level=2,color_type_reduction=False,
                bit_depth_reduction=False,palette_reduction=False,grayscale_reduction=False)
    if len(result)<len(previous):
        path.write_bytes(result)
        print(path.name,len(previous)-len(result))
