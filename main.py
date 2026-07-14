# main.py
import json
import os
from flask import Flask, render_template, request, Response, jsonify, send_from_directory
from flask_cors import CORS
from openai import OpenAI

# アダプターのインポート
import rag_adapter
import tool_adapter
import mcp_adapter
import config

app = Flask(__name__)
# CORS対応を追加し、別体開発（フロントエンドのみの別ポート起動など）をサポート
CORS(app)

app.config["JSON_AS_ASCII"] = False

# OpenAI互換API接続設定（config.pyよりロード）
AI_URL = config.AI_API_BASE_URL
AI_KEY = config.AI_API_KEY
AI_MODEL = config.AI_MODEL_NAME

client = OpenAI(
    base_url=AI_URL,
    api_key=AI_KEY
)

@app.after_request
def add_header(response):
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    return response

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/chat", methods=["POST"])
def chat():
    try:
        received_data = json.loads(request.data.decode("utf-8"))
        prompt = received_data.get("search_word", "")
        history = received_data.get("history", [])

        # 1. RAGおよびMCPリソースから追加コンテキスト（知識）を取得
        rag_context = rag_adapter.get_rag_context(prompt)
        mcp_context = mcp_adapter.get_mcp_resources(prompt)
        
        # 2. コンテキストを結合してシステムプロンプトを構築
        system_message = ""
        combined_context = ""
        if rag_context:
            combined_context += f"【RAG提供知識】\n{rag_context}\n"
        if mcp_context:
            combined_context += f"【MCPリソース知識】\n{mcp_context}\n"
            
        if combined_context:
            system_message += f"Use the following context as your learned knowledge, inside <context></context> XML tags.\n<context>\n{combined_context}</context>\n\n"
            
        custom_system_prompt = received_data.get("system_prompt", "")
        if custom_system_prompt:
            system_message += custom_system_prompt
        else:
            system_message += config.SYSTEM_PROMPT

        messages = [{"role": "system", "content": system_message}]
        for msg in history:
            if msg.get("role") in ["user", "assistant"] and msg.get("content"):
                messages.append({"role": msg["role"], "content": msg["content"]})
        messages.append({"role": "user", "content": prompt})

        # 3. 利用可能なツール定義リストを取得してマージ
        tools = tool_adapter.get_tools() + mcp_adapter.get_mcp_tools()

        # 4. ツール呼び出し（tool_calls）の解決ループ（マルチターン）
        # ※ ツール解決のターンは同期リクエストで行い、最終回答のみをストリームで生成します
        max_tool_loops = 5
        loop_count = 0
        
        while loop_count < max_tool_loops:
            kwargs = {}
            if tools:
                kwargs["tools"] = tools
                kwargs["tool_choice"] = "auto"
                
            # 一旦、ツール呼び出しが返るか判定するために同期リクエストを送信
            response = client.chat.completions.create(
                model=AI_MODEL,
                messages=messages,
                **kwargs
            )
            
            response_message = response.choices[0].message
            tool_calls = response_message.tool_calls
            
            if tool_calls:
                # LLMがツールの実行を要求した場合、メッセージを履歴に積む
                messages.append(response_message)
                
                # 各ツールの実行
                for tool_call in tool_calls:
                    function_name = tool_call.function.name
                    function_args = json.loads(tool_call.function.arguments)
                    
                    print(f"Tool execution requested: {function_name} with args {function_args}")
                    
                    # どのアダプターが提供しているツールかに応じて実行
                    local_tool_names = [t["function"]["name"] for t in tool_adapter.get_tools()]
                    if function_name in local_tool_names:
                        tool_result = tool_adapter.execute_tool(function_name, function_args)
                    else:
                        tool_result = mcp_adapter.execute_mcp_tool(function_name, function_args)
                        
                    # 実行結果（role: tool）をメッセージに格納
                    messages.append({
                        "tool_call_id": tool_call.id,
                        "role": "tool",
                        "name": function_name,
                        "content": tool_result
                    })
                
                loop_count += 1
                # ループを回して再度LLMに問い合わせ
                continue
            else:
                # ツール呼び出しがなくなったらループを終了
                break

        # 5. 最終的な結果をストリーミングで取得・返却する
        def generate():
            try:
                # 解決された会話コンテキストを用いてストリームを作成
                stream = client.chat.completions.create(
                    model=AI_MODEL,
                    messages=messages,
                    stream=True
                )
                
                for chunk in stream:
                    # ストリームのトークンを取得
                    content = chunk.choices[0].delta.content
                    if content:
                        yield f"data: {json.dumps({'content': content}, ensure_ascii=False)}\n\n"
            except GeneratorExit:
                # クライアントが切断または生成停止（Abort）した際のクリーンアップ
                print("Client disconnected, stopping stream generation.")
            except Exception as e:
                print(f"Error during streaming generation: {e}")
        
        return Response(generate(), mimetype="text/event-stream")
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route("/favicon.ico")
def favicon():
    return send_from_directory(os.path.join(app.root_path, "static/images"), "heart_plus.png")

if __name__ == "__main__":
    # 環境変数からデバッグモードを判定（指定がない場合は開発用にTrue）
    flask_debug = os.getenv("FLASK_DEBUG", "True").lower() in ("true", "1")
    app.run(host="0.0.0.0", port=8085, debug=flask_debug)
