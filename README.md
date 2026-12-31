# ループアーケード (Loop Arcade)

100問のひとふで（スリザーリンク）パズルを、10のレトロ世界と100種類のきせかえで遊べるモバイル向け Web / PWA / Capacitor アプリです。

## 必要環境

- Node.js 20 以上（CI は Node.js 22 で検証）
- npm

## セットアップ & コマンド

```bash
npm ci
```

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバー起動 (`http://localhost:5173`, `0.0.0.0` バインド) |
| `npm run check` | TypeScript 型チェック (`tsc --noEmit`) |
| `npm test` | Vitest によるユニットテスト & パズルデータ整合性検証 |
| `npm run test:watch` | Vitest ウォッチモード |
| `npm run build` | 型チェック後に `dist/` へ本番ビルド |
| `npm run preview` | ビルド済み `dist/` のプレビュー起動 |

## プロジェクト構成

```text
├── index.html                  # エントリ HTML
├── public/
│   ├── data/puzzles.json       # 全100問のパズルデータ (5段階 × 20問)
│   ├── retro/                  # 10テーマの背景画像
│   ├── icon.svg                # アプリアイコン
│   ├── manifest.webmanifest    # PWA マニフェスト
│   └── sw.js                   # オフラインキャッシュ用 Service Worker
├── src/
│   ├── main.ts                 # UI 描画・ルーティング・入力イベント・ゲーム制御
│   ├── logic.ts                # パズル状態管理・正誤判定・自動×・スコア計算
│   ├── board.ts                # SVG 盤面描画・座標変換・頂点/辺スナップ
│   ├── store.ts                # localStorage 永続化・旧セーブ移行・ログインボーナス
│   ├── cosmetics.ts            # 100種類のきせかえ定義・解放条件・カラーパレット
│   ├── data.ts                 # 10テーマ定義・難易度ラベル・デイリー問題選出
│   ├── audio.ts                # Web Audio 効果音・バイブレーション
│   └── style.css               # スタイルシート
├── tests/                      # Vitest テストスイート
├── capacitor.config.ts         # Capacitor 設定 (`webDir: 'dist'`)
└── vite.config.ts              # Vite 設定 (`base: './'`)
```

## オフライン & モバイル対応

- **PWA**: `public/sw.js` がアプリシェルと `public/data/puzzles.json` をキャッシュし、ネットワーク優先＋キャッシュフォールバックでオフライン起動およびクエリ付き共有リンク (`?stage=...&theme=...`) に対応しています。
- **Capacitor**: `npm run build` で生成された `dist/` を `npx cap sync` でネイティブプロジェクトへ同期できます。

## iPhone / App Store

Macで `npm ci` → `bash scripts/ios-simulator.sh` → `npm run ios:open`。
[リリース手順・実機QA](docs/release.md) ｜ [申請文・審査メモ](docs/app-store.md) ｜ [プライバシー](docs/privacy.md) ｜ [サポート](docs/support.md)
