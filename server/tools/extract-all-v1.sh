#!/bin/sh
# 🎎 편집본 v1 전부 추출 (관리자팀 7e03d39). 저장소 맨 위에서: sh server/tools/extract-all-v1.sh
set -e
B=docs/art-ref/nana-base-blank-v1.png
E=docs/art-ref/edits-v1
X="node server/tools/extract-layer.mjs --base $B"
rm -f public/doll/*.png public/doll/*.json
$X --name body --kind body
node server/tools/extract-layer.mjs --base $E/B2-base-back.png --name body_back --kind body
$X --edit $E/H1-hair-longwave.png --name hair_long --kind hair
$X --edit $E/H2-hair-bob.png --name hair_bob --kind hair
$X --edit $E/H3-hair-twin-noribbon.png --name hair_twin --kind hair
$X --edit $E/H4-hair-buns.png --name hair_bun --kind hair
for f in top-nana-crop top-basic-tee top-heart-tee bottom-nana-shorts bottom-basic-skirt bottom-heart-pleats shoes-nana-legwarmer shoes-basic-boots shoes-heart-platform; do
  $X --edit $E/$f.png --name $f --kind item
done
node server/tools/split-mask.mjs --name shoes-nana-legwarmer --below 1360  # 레그워머(위, 크림) / 통굽 부츠(아래, 갈색) 색 따로
$X --edit $E/E1-eyes-basic.png --name eyes_basic --kind eyes
$X --edit $E/E2-eyes-smile.png --name eyes_smile --kind eyes
$X --edit $E/E3-eyes-wink.png --name eyes_wink --kind eyes
$X --edit $E/A1-ribbons.png --name acc_ribbons --kind fixed
$X --edit $E/A2-bear-bag.png --name hand_bear_bag --kind fixed
echo DONE
