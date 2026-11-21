"""HeysoRoutine 아이콘 생성: 세이지 그린 바탕 + 미색 동그라미 안의 체크 표시.

사용법 (Pillow 필요):  python scripts/make-icons.py assets/images
색이나 모양을 바꾸려면 아래 상수·좌표를 고치고 다시 실행한다.
"""
import sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
SAGE = (91, 138, 114, 255)       # #5B8A72 (primary light)
SAGE_LIGHT = (143, 179, 154, 255)  # #8FB39A (primary dark)
CREAM = (247, 245, 242, 255)     # #F7F5F2 (background light)
WHITE = (255, 255, 255, 255)
SS = 4  # 4배로 그린 뒤 줄여서 가장자리를 부드럽게 (안티에일리어싱)

def motif(size, scale, ring, check, bg=None):
    """size 정사각형 캔버스 가운데에, 지름 = size*scale 인 고리 + 체크를 그린다."""
    S = size * SS
    img = Image.new("RGBA", (S, S), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = S / 2
    r = S * scale / 2
    w = r * 0.16  # 선 굵기
    d.ellipse([c - r + w / 2, c - r + w / 2, c + r - w / 2, c + r - w / 2], outline=ring, width=int(w))
    # 체크: 고리 안쪽 기준 상대 좌표
    pts = [(c - r * 0.42, c + r * 0.02), (c - r * 0.10, c + r * 0.34), (c + r * 0.46, c - r * 0.30)]
    cw = w * 1.05
    # 굵은 선을 "작은 원을 촘촘히 찍어서" 그린다 → 끝과 꺾이는 곳이 모두 둥글게
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        n = int(max(abs(x2 - x1), abs(y2 - y1)))
        for i in range(n + 1):
            x = x1 + (x2 - x1) * i / n
            y = y1 + (y2 - y1) * i / n
            d.ellipse([x - cw / 2, y - cw / 2, x + cw / 2, y + cw / 2], fill=check)
    return img.resize((size, size), Image.LANCZOS)

# 1) 기본 아이콘 1024: 꽉 찬 배경, 투명 없음 (모서리는 OS 가 둥글게 자름)
motif(1024, 0.56, CREAM, CREAM, SAGE).convert("RGB").save(f"{OUT}/icon.png")  # 알파 채널 없이 (App Store 규칙)
# 2) Android 적응형 아이콘: 전경(투명) + 배경(단색). 안전 영역(가운데 약 61%) 안에 들어오게 지름 50%
motif(512, 0.50, CREAM, CREAM).save(f"{OUT}/android-icon-foreground.png")
Image.new("RGBA", (512, 512), SAGE).save(f"{OUT}/android-icon-background.png")
# 3) 테마 아이콘(Android 13+): 모양만 쓰이고 색은 시스템이 입힘
motif(512, 0.50, WHITE, WHITE).save(f"{OUT}/android-icon-monochrome.png")
# 4) 스플래시: 투명 배경 1024 (배경색은 app.json 에서). 라이트/다크 각각
motif(1024, 0.80, SAGE, SAGE).save(f"{OUT}/splash-icon.png")
motif(1024, 0.80, SAGE_LIGHT, SAGE_LIGHT).save(f"{OUT}/splash-icon-dark.png")
# 5) 알림 작은 아이콘(Android 상태 바): 흰색 + 투명만 사용해야 함
motif(96, 0.90, WHITE, WHITE).save(f"{OUT}/notification-icon.png")
# 6) 웹 파비콘
motif(48, 0.70, CREAM, CREAM, SAGE).save(f"{OUT}/favicon.png")
print("done")
