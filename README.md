# Chat-UI (Version 3) - プレミアムAIチャットアプリケーション

Flask（Python）バックエンドと、Vanilla HTML/CSS/JS で構成された、非常に高速で美しいモダンAIチャットUIアプリケーションです。

---

## 📁 ディレクトリ構成

```text
ChatApp_V3/
├── main.py                # アプリケーションのメインエントリーポイント (Flaskサーバー)
├── config.py              # アプリケーションの動作・接続設定
├── config.py.template     # config.py の配布用テンプレート
├── tool_adapter.py        # LLMから呼び出すカスタムツールの定義・実行処理
├── rag_adapter.py         # RAG（追加コンテキスト）接続用のアダプター
├── mcp_adapter.py         # Model Context Protocol (MCP) サーバー接続用のアダプター
├── templates/
│   └── index.html         # チャット画面のメインHTMLテンプレート
└── static/
    ├── dracula.min.css    # コードブロック用のシンタックスハイライト（Draculaテーマ）
    ├── highlight.min.js   # コード解析・ハイライト用ライブラリ
    ├── marked.min.js      # マークダウンパース用ライブラリ
    ├── style.css          # チャット画面のメインスタイルシート
    ├── script.js          # チャット画面のインタラクティブ制御ロジック
    └── images/
        └── heart_plus.png # ファビコン等のアセット画像
```

---

## 🚀 クイックスタート

### 1. 依存ライブラリのインストール
以下のコマンドで、必要なライブラリをインストールします。

```bash
pip install flask flask-cors openai
```

### 2. サーバーの起動
以下のコマンドを実行して、ローカルサーバーを起動します。

```bash
python main.py
```
* **起動URL**: [http://127.0.0.1:8085](http://127.0.0.1:8085) にブラウザでアクセスします。

---

## ⚙️ 環境設定とセキュリティ（環境変数による制御）

本アプリケーションは、機密情報（APIキー等）の露出防止や、本番公開時の安全性を高めるため、環境変数による制御に対応しています。

| 環境変数名 | 役割・用途 | デフォルト値 |
| :--- | :--- | :--- |
| `AI_API_KEY` | API認証用アクセスキー (Gemini API等) | `config.py` 内のデフォルトキー |
| `AI_API_BASE_URL` | OpenAI互換APIのエンドポイントURL | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| `FLASK_DEBUG` | Flaskのデバッグモード (`True` または `False`) | `True` (開発用) |

### 🛠️ 推奨される本番運用設定
本番環境や公開用サーバーで稼働させる場合は、以下の環境変数を設定してサーバーを起動することを強く推奨します。

```bash
# Windows (PowerShell) の例
$env:FLASK_DEBUG="False"
$env:AI_API_KEY="お客様の本番用APIキー"
python main.py
```
> [!IMPORTANT]
> `FLASK_DEBUG` を `"False"` に設定することで、エラー発生時にブラウザ上に任意のPythonコードを実行可能なインタラクティブシェル（デバッガ）が露出する致命的な脆弱性を完全に防ぐことができます。

---

## 💡 主要な仕組みとアーキテクチャ

### 1. CORS (クロスオリジン共有) の設計と対策
現在、開発および動作確認の利便性のために、`main.py` 内で以下のように CORS を全開放（すべてのドメイン・ポートからの通信を許可）しています。

```python
# main.py 内の定義
CORS(app)
```

**🔒 本番環境でのCORS制限（セキュリティ推奨事項）**  
本番環境で運用する際は、不正な外部ドメインからのリクエストを防ぐために、以下のように特定のフロントエンドオリジンのみにアクセスを制限することを推奨します。

```python
# main.py でCORSを特定ドメインに絞る例
CORS(app, resources={r"/chat": {"origins": ["http://yourdomain.com", "http://127.0.0.1:8085"]}})
```

### 2. Function Calling (カスタムツール連携)
[tool_adapter.py](file:///c:/Users/kkoba/Documents/works/daily_works/workspace/r2v_added_ai_agent/ChatApp_V3/tool_adapter.py) 内で記述されたスキーマとロジックに基づき、LLMが必要に応じて自律的に外部処理を呼び出す仕組みです。
- 例として「加算（`add`）」や「現在時刻取得（`load_today`）」が登録されています。
- 各ツールは、引数が不足していたり不正なデータ型が渡されたりしてもサーバーがクラッシュしないよう、エラー捕捉（`try-except` ガード節）が施されています。

### 3. メッセージアコーディオン（もっと見るトグル）
ユーザーの送信したメッセージが長文（約10行、実測 `300px` 以上）になった場合、自動的に高さを制限（アコーディオン化）します。
- **美学設計**: 吹き出し（背景グレー部分）の底部に背景と調和したグラデーションフェードをかけ、その上に「もっと見る ⇄ 折りたたむ」のトグルボタンを表示します。
- **ガタつき防止スクロール**: 展開・折りたたみ時に、メッセージの頭が画面からズレてガタつかないよう、クリック前後の座標の差分をピクセル単位でリアルタイム補正し、上部に `24px` の余裕を持たせた位置へ滑らかに自動追従スクロールします。
- **テキスト分離対策**: アコーディオン用のUI要素は、本文を表すDOMツリーの外側（`contentContainer`）に完全に分離してバインドされているため、メッセージのコピー時や再描画時に「折りたたむ」等の操作用文字が平文テキストとして混入するバグを100%防止しています。

### 4. シンタックスハイライト (Draculaテーマ)
マークダウンパーサー `marked.js` と `highlight.js` を連携させてコードハイライトを行います。
- 本アプリでは、最も視認性が高く美しいと定評のある **`Dracula (ドラキュラ)`** テーマをベースにしたカスタムCSS（[static/dracula.min.css](file:///c:/Users/kkoba/Documents/works/daily_works/workspace/r2v_added_ai_agent/ChatApp_V3/static/dracula.min.css)）を採用しています。
- キーワード（ピンク）、クラス・関数名（水色）、文字列（黄緑）、コメント（斜体グレー）など、コードブロック背景色と一体化した高いコントラストを保証します。
- `style.css` 内の `!important` 競合ルールが排除されているため、テーマ独自の配色が常に美しく再現されます。

### 5. 強力なブラウザキャッシュ対策
HTMLやJS、CSSの変更がブラウザキャッシュによって無視されるのを防ぐため、`templates/index.html` 内の静的ファイルリンクには `?v=x.y.z` のバージョンパラメータ（キャッシュバスター）が付与されています。
ソースコードのレイアウトやスタイルを変更した際は、HTML側のパラメータ（例: `?v=1.3.7`）を引き上げることで、クライアント側に即座に変更を強制反映させることができます。
