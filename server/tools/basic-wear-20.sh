#!/bin/sh
# 👕 기본 옷 9종 다시 그림 (GPT 요청서 20번, 12/14 납품) → public/doll 같은 이름에 덮어씀. 저장소 맨 위에서:
#   NODE_PATH=server/node_modules sh server/tools/basic-wear-20.sh C:/Users/t0105/garu-app/docs/art-ref/basic-wear-20/raw
set -e
R=${1:-../garu-app/docs/art-ref/basic-wear-20/raw}
X="node server/tools/winter-wear.mjs --frame base"
$X --kind top --src $R/top/edit-wear-top-basic_tee.png --name top-basic-tee
$X --kind top --src $R/top/edit-wear-top-heart_tee.png --name top-heart-tee
$X --kind top --src $R/top/edit-wear-top-nana_crop.png --name top-nana-crop
$X --kind bottom --src $R/bottom/edit-wear-bottom-basic_skirt.png --name bottom-basic-skirt
$X --kind bottom --src $R/bottom/edit-wear-bottom-heart_pleats.png --name bottom-heart-pleats
$X --kind bottom --src $R/bottom/edit-wear-bottom-nana_shorts.png --name bottom-nana-shorts
$X --kind shoes --src $R/shoes/edit-wear-shoes-basic_boots.png --name shoes-basic-boots
$X --kind shoes --src $R/shoes/edit-wear-shoes-heart_platform.png --name shoes-heart-platform
$X --kind shoes --src $R/shoes/edit-wear-shoes-nana_legwarmer.png --name shoes-nana-legwarmer
node server/tools/legwarmer-sole.mjs
echo DONE
