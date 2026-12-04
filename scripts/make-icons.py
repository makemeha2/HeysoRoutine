"""띄엄 아이콘 생성: 세이지 그린 바탕 + 띄엄띄엄 놓인 흰 점 세 개.

사용법 (Pillow 필요):  python scripts/make-icons.py assets/images
색이나 모양을 바꾸려면 아래 상수·좌표를 고치고 다시 실행한다.
"""
import sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
SAGE = (91, 138, 114, 255)       # #5B8A72 (primary light)
SAGE_LIGHT = (143, 179, 154, 255)  # #8FB39A (primary dark)
WHITE = (255, 255, 255, 255)
SS = 4  # 4배로 그린 뒤 줄여서 가장자리를 부드럽게 (안티에일리어싱)

# 120x120 시안 기준 좌표: 점 두 개는 가까이 있고 마지막 하나만 "띄엄" 떨어져 있다
DOT_X = (-30, -10, 30)  # 가운데에서 떨어진 거리
DOT_R = 8
MOTIF_W = 76            # 왼쪽 점의 왼끝 ~ 오른쪽 점의 오른끝

def motif(size, scale, color, bg=None):
    """size 정사각형 캔버스 가운데에, 전체 너비 = size*scale 인 점 세 개를 그린다."""
    S = size * SS
    img = Image.new("RGBA", (S, S), bg or (*color[:3], 0))
    d = ImageDraw.Draw(img)
    c = S / 2
    u = S * scale / MOTIF_W  # 시안의 1칸이 몇 픽셀인지
    r = DOT_R * u
    for dx in DOT_X:
        x = c + dx * u
        d.ellipse([x - r, c - r, x + r, c + r], fill=color)
    return img.resize((size, size), Image.LANCZOS)

# 1) 기본 아이콘 1024: 꽉 찬 배경, 투명 없음 (모서리는 OS 가 둥글게 자름)
motif(1024, 0.63, WHITE, SAGE).convert("RGB").save(f"{OUT}/icon.png")  # 알파 채널 없이 (App Store 규칙)
# 2) Android 적응형 아이콘: 전경(투명) + 배경(단색). 안전 영역(가운데 약 61%) 안에 들어오게 너비 42%
motif(512, 0.42, WHITE).save(f"{OUT}/android-icon-foreground.png")
Image.new("RGBA", (512, 512), SAGE).save(f"{OUT}/android-icon-background.png")
# 3) 테마 아이콘(Android 13+): 모양만 쓰이고 색은 시스템이 입힘
motif(512, 0.42, WHITE).save(f"{OUT}/android-icon-monochrome.png")
# 4) 스플래시: 투명 배경 1024 (배경색은 app.json 에서). 라이트/다크 각각
motif(1024, 0.80, SAGE).save(f"{OUT}/splash-icon.png")
motif(1024, 0.80, SAGE_LIGHT).save(f"{OUT}/splash-icon-dark.png")
# 5) 알림 작은 아이콘(Android 상태 바): 흰색 + 투명만 사용해야 함
motif(96, 0.92, WHITE).save(f"{OUT}/notification-icon.png")
# 6) 웹 파비콘
motif(48, 0.76, WHITE, SAGE).save(f"{OUT}/favicon.png")
print("done")
