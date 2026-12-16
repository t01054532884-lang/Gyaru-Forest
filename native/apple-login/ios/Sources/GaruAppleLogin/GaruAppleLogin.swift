import Foundation
import Capacitor
import AuthenticationServices

// 🍎 앱 안 기본 Apple 로그인 창 (Face ID) → identityToken 을 JS 로 돌려줌
// JS: registerPlugin('GaruAppleLogin').authorize({ nonce }) → { identityToken, authorizationCode, user }
// 사용자가 닫으면 reject(code: "cancel")
@objc(GaruAppleLoginPlugin)
public class GaruAppleLoginPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public let identifier = "GaruAppleLoginPlugin"
    public let jsName = "GaruAppleLogin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authorize", returnType: CAPPluginReturnPromise)
    ]
    private var pending: CAPPluginCall?

    @objc func authorize(_ call: CAPPluginCall) {
        if pending != nil {
            call.reject("이미 로그인 창이 열려 있어요", "busy")
            return
        }
        pending = call
        let request = ASAuthorizationAppleIDProvider().createRequest()
        request.requestedScopes = [] // 이름·이메일은 받지 않음 (기획 43 5-2와 같은 기준: 최소 정보)
        request.nonce = call.getString("nonce")
        DispatchQueue.main.async {
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        return self.bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = pending else { return }
        pending = nil
        guard let cred = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = cred.identityToken,
              let token = String(data: tokenData, encoding: .utf8) else {
            call.reject("Apple 토큰을 받지 못했어요", "no_token")
            return
        }
        var result: [String: Any] = ["identityToken": token, "user": cred.user]
        if let codeData = cred.authorizationCode, let code = String(data: codeData, encoding: .utf8) {
            result["authorizationCode"] = code // 계정 삭제 때 Apple 토큰 해지(revoke)에 필요할 수 있음 (기획 43 2-4)
        }
        call.resolve(result)
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = pending else { return }
        pending = nil
        if let e = error as? ASAuthorizationError, e.code == .canceled {
            call.reject("cancel", "cancel")
        } else {
            call.reject(error.localizedDescription, "error")
        }
    }
}
