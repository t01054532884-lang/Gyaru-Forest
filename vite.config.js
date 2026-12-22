// 앱 최소 지원이 iOS 15.0 (ios/App 프로젝트 설정). Vite 기본값은 Safari 16.4 부터라, 그 아래 아이폰에서 문법 오류로 앱 전체가 안 열림.
// 정규식 뒤보기((?<=), (?<!)는 여기서 바꿔 주지 못하니 코드에 쓰지 않기.
export default { build: { target: ['safari15', 'ios15', 'chrome87'] } };
