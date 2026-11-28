#!/bin/bash
# AI로 만든 3D 모델(GLB)을 휴대폰에서 빨리 열리도록 줄여서 models/ 폴더에 넣는다.
# 사용법: bash tools/add_model.sh <받은 파일.glb> <팀_포지션>
#   예)  bash tools/add_model.sh ~/Downloads/jhin.glb t1_adc
# 팀: t1, geng · 포지션: top, jungle, mid, adc, support
# 하는 일: 면 수 줄이기(모양은 거의 그대로) · 질감 이미지를 1024px WebP로 · meshopt 압축
set -e
IN="$1"; KEY="$2"
if [ -z "$IN" ] || [ -z "$KEY" ]; then sed -n 2,6p "$0"; exit 1; fi
[[ "$KEY" =~ ^(t1|geng)_(top|jungle|mid|adc|support)$ ]] || { echo "팀_포지션이 잘못됐어요: $KEY"; exit 1; }
cd "$(dirname "$0")/.."
mkdir -p models
npx -y @gltf-transform/cli@4 optimize "$IN" "models/$KEY.glb" \
  --compress meshopt --texture-compress webp --texture-size 1024 \
  --simplify true --simplify-ratio 0.5 --simplify-error 0.001
ls -lh "models/$KEY.glb"
echo "다음: js/config.js 의 MODELS 에 아래 줄을 넣으세요"
echo "  $KEY: { file: 'models/$KEY.glb', rotY: 0, height: 2.0 },"
