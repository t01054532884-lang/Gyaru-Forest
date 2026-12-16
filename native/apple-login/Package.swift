// swift-tools-version: 5.9
// 갸루 빌리지 로컬 플러그인 — Apple 로그인 기본 창 (src/auth.js signInAppleNative)
// 이름은 Capacitor CLI 규칙(npm 이름 garu-apple-login → GaruAppleLogin)과 같아야 cap sync 가 CapApp-SPM 에 붙여 줌
import PackageDescription

let package = Package(
    name: "GaruAppleLogin",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "GaruAppleLogin", targets: ["GaruAppleLogin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0")
    ],
    targets: [
        .target(
            name: "GaruAppleLogin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm")
            ],
            path: "ios/Sources/GaruAppleLogin")
    ]
)
