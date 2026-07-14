# tool_adapter.py

def get_tools() -> list:
    """
    LLMに公開するツールの定義（OpenAI互換のJSONスキーマ）リストを返します。
    """
    return [
        {
            "type": "function",
            "function": {
                "name": "add",
                "description": "2つの数値を加算（足し算）します。",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "a": {
                            "type": "number",
                            "description": "最初の数値"
                        },
                        "b": {
                            "type": "number",
                            "description": "2番目の数値"
                        }
                    },
                    "required": ["a", "b"]
                }
            }
        },
        {
            "type": "function",
            "function": {
                "name": "load_today",
                "description": "現在の日時（西暦年、月、日、時間）を取得します。",
                "parameters": {
                    "type": "object",
                    "properties": {}
                }
            }
        }
    ]

def execute_tool(name: str, arguments: dict) -> str:
    """
    LLMから呼び出しが要求されたツールを実行します。
    """
    import datetime
    if name == "add":
        try:
            a = arguments.get("a")
            b = arguments.get("b")
            if a is None or b is None:
                return '{"error": "引数aまたはbが不足しています。"}'
            result = float(a) + float(b)
            # 整数値として割り切れる場合は整数に変換してスマートに表示
            if result.is_integer():
                result = int(result)
            return f'{{"result": {result}}}'
        except (TypeError, ValueError) as e:
            return f'{{"error": "引数が無効な数値型です: {str(e)}"}}'
    elif name == "load_today":
        time_now = datetime.datetime.now()
        return f'{{"result": "現在，(西暦){time_now.year}年{time_now.month}月{time_now.day}日，およそ{time_now.hour}時です．"}}'
    return f"Error: Tool '{name}' is not registered."
