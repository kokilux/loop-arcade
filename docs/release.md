# iPhone版リリース手順

1. MacでXcode 26以上とiOS 26以上のSDK、Node 22.12以上を用意。リポジトリのルートで npm ci → bash scripts/ios-simulator.sh → npm run ios:open。署名不要のシミュレータビルドと実機署名は別。Swift Package Managerを使用。ios/App/App/public は生成物なのでWeb変更後は npm run ios:sync。
2. Xcodeの App ターゲット → Signing & Capabilities で自分のTeamを選択。自動署名を有効にし、Bundle IDをApple Developerと一致させる。変更時はcapacitor.config.ts、project.pbxprojの両構成、scripts/check-ios.mjs、scripts/capture.sh、申請シートも更新。iPhone縦向き、iOS 16以上。
3. 下のチェックを実施。大画面iPhoneシミュレータを1台起動し bash scripts/capture.sh を実行。案内に従い実際にプレイし、盤面→コンボ→テーマ→きせかえ→クリアを撮影。例：1320×2868の縦画像。個人情報・デバッグ表示を除き最新の仕様で寸法確認。画面の引き伸ばしや存在しない機能の合成はしない。
4. Developer Programの契約・識別子を確認しApp Store Connectで新規iOSアプリを作成。実機向けにProduct → Archive → Validate App。OrganizerでPrivacy Reportを確認。Distribute App → App Store Connect → Upload。再アップロード時はビルド番号を増やす。
5. TestFlight内部テスト後、[申請シート](app-store.md)の項目、公開URL、画像、価格、配信国、ビルドを登録。手動リリースを指定して審査へ。承認後に公開操作。

## 実機QA（未実施の項目はチェックしない）
- [ ] 新規インストール直後に機内モードで起動し、5難度・10背景を表示。小型端末とDynamic Island端末で上下の操作が欠けない。
- [ ] 正解、折り返し、左右上下の顔の向き、誤線×、ハート3→0、再挑戦、ヒント消費、クリア直前のミスから復帰を確認。
- [ ] バックグラウンド・着信・強制終了後に盤面と残りライフが戻り、休止時間を加算しない。新しい問題を開始すると保存対象が切り替わる。
- [ ] 初クリア報酬・再クリア・日替わり・着せ替えの重複付与がない。音・振動・動きの軽減と共有キャンセルを確認。共有URLを別端末で開く。
- [ ] 記録から規約とサポートへ移動して戻る。公開リンクを未ログインで検証。実機の通信記録・依存SDK・ライセンスを確認。

[Apple提出要件](https://developer.apple.com/support/upcoming-requirements/) · [審査](https://developer.apple.com/app-store/review/guidelines/) · [画像寸法](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) · [プライバシー](https://developer.apple.com/app-store/app-privacy-details/)
