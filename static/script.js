// 古い Service Worker の登録を強制解除 (キャッシュ対策)
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(registrations) {
        for(let registration of registrations) {
            registration.unregister().then(function() {
                // 解除が成功したらページを強制リロード
                location.reload(true);
            });
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    // marked のカスタムコードブロックレンダラーの設定 (Gemini風の枠組み出力 + highlight.jsによる色付け)
    if (typeof marked !== 'undefined') {
        const renderer = new marked.Renderer();
        renderer.code = function(code, language) {
            const lang = language || 'code';
            let highlightedCode = '';
            
            // highlight.jsによるシンタックスハイライトの実行
            if (typeof hljs !== 'undefined') {
                try {
                    // 言語指定があり、かつhighlight.jsでサポートされている場合はその言語で。ない場合は自動判別
                    if (lang && hljs.getLanguage(lang)) {
                        highlightedCode = hljs.highlight(code, { language: lang }).value;
                    } else {
                        highlightedCode = hljs.highlightAuto(code).value;
                    }
                } catch (e) {
                    console.error("highlight.js error:", e);
                    highlightedCode = escapeHtml(code);
                }
            } else {
                highlightedCode = escapeHtml(code);
            }

            return `
                <div class="code-block-container">
                    <div class="code-block-header">
                        <span class="code-block-lang">${lang}</span>
                        <div class="code-block-actions">
                            <button class="code-block-btn" onclick="copyCodeText(this)" title="コピー">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                            </button>
                        </div>
                    </div>
                    <pre><code class="language-${lang} hljs">${highlightedCode}</code></pre>
                </div>
            `;
        };
        
        // HTMLエスケープユーティリティ
        function escapeHtml(text) {
            return text
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
        
        marked.use({ renderer });
    }

    // コードブロック用コピー用グローバル関数
    window.copyCodeText = function(btn) {
        const codeEl = btn.closest('.code-block-container').querySelector('code');
        const text = codeEl.innerText || codeEl.textContent;
        navigator.clipboard.writeText(text).then(() => {
            const originalIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
            const checkIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
            btn.innerHTML = checkIcon;
            btn.title = 'コピー完了';
            setTimeout(() => {
                btn.innerHTML = originalIcon;
                btn.title = 'コピー';
            }, 2000);
        });
    };

    const chatMessages = document.getElementById('chat-messages');
    const chatInput = document.getElementById('chat-input');
    const sendButton = document.getElementById('send-button');
    const welcomeScreen = document.querySelector('.welcome-screen');
    const toggleSidebarBtn = document.getElementById('toggle-sidebar');
    const appSidebar = document.getElementById('app-sidebar');

    // API接続先のベースURL設定 (空の場合は同じドメイン・ポートを使用。別体開発時は 'http://localhost:8085' 等に変更可能)
    const API_BASE_URL = '';

    // 会話セッションのデータストア
    const chatSessions = {
        'demo-1': {
            title: 'PythonでのJSON読み込み',
            messages: [
                { role: 'user', content: 'PythonでJSONファイルを読み込んで辞書オブジェクトに変換するコード例を教えてください。' },
                { role: 'assistant', content: 'PythonでJSONファイルを読み込むには、標準ライブラリの `json` モジュールを使用します。以下は基本的な実装コードです。\n\n```python\nimport json\n\n# JSONファイルを読み込む例\nwith open(\'data.json\', \'r\', encoding=\'utf-8\') as f:\n    data = json.load(f)\n\nprint(data)\n```\n\nこの方法を使用すると、JSONデータがPythonの辞書（dict）オブジェクトとして自動的にデコードされます。日本語が含まれている場合は、`encoding=\'utf-8\'` を明示的に指定することをお勧めします。' }
            ]
        },
        'demo-2': {
            title: 'ビジネス英語の挨拶',
            messages: [
                { role: 'user', content: 'ビジネスメールで使える、丁寧な自己紹介と最初の挨拶の英語フレーズをいくつか教えてください。' },
                { role: 'assistant', content: 'ビジネスメールの冒頭でよく使用される、丁寧な自己紹介と最初の挨拶の定番フレーズをご紹介します。\n\n1. **初めてメールを送る場合**:\n   - *I hope this email finds you well. My name is Taro Yamada from ABC Corporation.*\n     (お世話になっております。ABC会社の山田太郎と申します。)\n2. **以前面識がある場合**:\n   - *It was a pleasure meeting you at the conference last week.*\n     (先週の会議でお会いできて光栄でした。)\n3. **返信の挨拶**:\n   - *Thank you for your prompt reply.*\n     (迅速なご返信をいただきありがとうございます。)\n\n状況に応じて使い分けてみてください。' }
            ]
        }
    };

    let currentSessionId = 'new-session'; // 現在のセッションID
    let abortController = null; // AI生成中断用のコントローラー
    const sendIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4l17.45-7.48c.81-.35.81-1.49 0-1.84L3.4 3.6c-.66-.29-1.39.2-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.06-.87.49-.87.99l.01 4.61c0 .71.73 1.2 1.39.92z" /></svg>`;
    const stopIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2" ry="2"/></svg>`;

    // SVG Icons
    const userSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    const aiSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>`;

    // Auto-resize textarea
    function adjustTextareaHeight() {
        if(!chatInput) return;
        chatInput.style.height = 'auto';
        chatInput.style.height = Math.min(chatInput.scrollHeight, 200) + 'px';
        if(sendButton) {
            if (sendButton.classList.contains('generating')) {
                sendButton.disabled = false;
            } else {
                sendButton.disabled = chatInput.value.trim().length === 0;
            }
        }
    }

    if(chatInput) {
        chatInput.addEventListener('input', adjustTextareaHeight);
    }

    function createMessageElement(text, role) {
        const isUser = role === 'user';
        
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${isUser ? 'user' : 'assistant'}`;

        const innerDiv = document.createElement('div');
        innerDiv.className = 'message-inner';

        const avatarDiv = document.createElement('div');
        avatarDiv.className = `avatar ${isUser ? 'user-avatar user-gradient' : 'ai-avatar'}`;
        avatarDiv.innerHTML = isUser ? userSvg : aiSvg;

        const contentContainer = document.createElement('div');
        contentContainer.className = 'content-container';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'content';
        
        if (text) {
            const paragraphs = text.split('\n').filter(p => p.trim() !== '');
            paragraphs.forEach(pText => {
                const p = document.createElement('p');
                p.textContent = pText;
                contentDiv.appendChild(p);
            });
        }

        // Copy Button
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'message-actions';
        const copyBtn = document.createElement('button');
        copyBtn.className = 'copy-btn';
        copyBtn.title = 'コピー';
        copyBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
        
        copyBtn.addEventListener('click', () => {
            const currentText = contentDiv.innerText || contentDiv.textContent;
            navigator.clipboard.writeText(currentText).then(() => {
                const originalHtml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
                copyBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
                copyBtn.title = 'コピーしました';
                setTimeout(() => {
                    copyBtn.innerHTML = originalHtml;
                    copyBtn.title = 'コピー';
                }, 2000);
            });
        });

        actionsDiv.appendChild(copyBtn);
        contentContainer.appendChild(contentDiv);
        contentContainer.appendChild(actionsDiv);

        innerDiv.appendChild(avatarDiv);
        innerDiv.appendChild(contentContainer);
        messageDiv.appendChild(innerDiv);
        
        return { messageDiv, contentDiv, contentContainer };
    }

    function addMessage(text, role) {
        const mainContent = document.querySelector('.main-content');
        if (mainContent && mainContent.classList.contains('initial-state')) {
            mainContent.classList.remove('initial-state');
            
            // アニメーション後に完全に非表示にするための遅延処理
            if (welcomeScreen) {
                setTimeout(() => {
                    welcomeScreen.style.display = 'none';
                }, 400); // CSSのtransition時間(0.4s)に合わせる
            }
        }

        const elements = createMessageElement(text, role);
        if(chatMessages) {
            chatMessages.appendChild(elements.messageDiv);
            
            // ユーザーメッセージの10行折りたたみ判定 (DOM描画後に実測高さを測定)
            if (role === 'user') {
                const contentDiv = elements.contentDiv;
                const contentContainer = elements.contentContainer;
                requestAnimationFrame(() => {
                    // 約10行相当を超える高さを検知した場合
                    if (contentDiv.scrollHeight > 300) {
                        // コピーボタン等のテキスト化バグを防ぐため、contentContainerにアコーディオンスタイルをバインド
                        contentContainer.classList.add('collapsible-parent', 'collapsed');
                        
                        // グラデーションフェードカバーを作成
                        const fadeOverlay = document.createElement('div');
                        fadeOverlay.className = 'fade-overlay';
                        contentContainer.appendChild(fadeOverlay);
                        
                        // 展開ボタンを作成
                        const expandBtn = document.createElement('button');
                        expandBtn.className = 'expand-btn';
                        expandBtn.innerHTML = `もっと見る <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
                        
                        let isExpanded = false;
                        expandBtn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            isExpanded = !isExpanded;
                            
                            // ボタンを押した瞬間の、画面に対するメッセージ吹き出し(elements.messageDiv)の上端Y座標を保存
                            const initialRect = elements.messageDiv.getBoundingClientRect();
                            const initialTop = initialRect.top;
                            
                            if (isExpanded) {
                                contentContainer.classList.remove('collapsed');
                                expandBtn.innerHTML = `折りたたむ <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>`;
                            } else {
                                contentContainer.classList.add('collapsed');
                                expandBtn.innerHTML = `もっと見る <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
                            }
                            
                            // アコーディオンの高さ変化により、スクロールコンテナが勝手にガタつくのを完全に相殺する位置固定補正
                            if (chatMessages) {
                                requestAnimationFrame(() => {
                                    // 伸縮直後の要素のY座標を取得し、その差分（ズレ）だけ瞬時にスクロール位置を補正して「ガタつき」をゼロにする
                                    const currentRect = elements.messageDiv.getBoundingClientRect();
                                    const diff = currentRect.top - initialTop;
                                    chatMessages.scrollTop += diff;
                                    
                                    // その後、元の見やすい位置（上部24px余白）に向かって滑らかにスクロールで吸い付かせる
                                    setTimeout(() => {
                                        const updatedRect = elements.messageDiv.getBoundingClientRect();
                                        const containerRect = chatMessages.getBoundingClientRect();
                                        const targetScrollTop = chatMessages.scrollTop + (updatedRect.top - containerRect.top) - 24;
                                        
                                        chatMessages.scrollTo({
                                            top: targetScrollTop,
                                            behavior: 'smooth'
                                        });
                                    }, 50);
                                });
                            }
                        });
                        
                        contentContainer.appendChild(expandBtn);
                    }
                });
            }
        }
        return elements.contentDiv;
    }

    function streamMessage(text, role) {
        const contentDiv = addMessage('', role);
        let i = 0;
        const speed = 25; // 1文字あたりのミリ秒
        const chars = Array.from(text);
        
        const interval = setInterval(() => {
            if (i < chars.length) {
                contentDiv.innerHTML = text.substring(0, i + 1).replace(/\n/g, '<br>');
                i++;
                if(chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;
            } else {
                clearInterval(interval);
            }
        }, speed);
    }

    function resetSendButton() {
        if (sendButton) {
            sendButton.classList.remove('generating');
            sendButton.innerHTML = sendIconSvg;
            sendButton.title = 'メッセージを送信';
        }
        adjustTextareaHeight();
    }

    async function handleSend() {
        let isErrorOccurred = false;
        // 生成中にクリックされた場合は停止処理を行う
        if (sendButton && sendButton.classList.contains('generating')) {
            if (abortController) {
                abortController.abort();
            }
            return;
        }

        const text = chatInput.value.trim();
        if (text) {
            const userContentDiv = addMessage(text, 'user');
            chatInput.value = '';
            
            // 最新のユーザーメッセージを画面上部にスライドして固定
            const userMessageEl = userContentDiv.closest('.message');
            if (userMessageEl && chatMessages) {
                setTimeout(() => {
                    const targetScrollTop = userMessageEl.offsetTop - 80;
                    chatMessages.scrollTo({
                        top: targetScrollTop,
                        behavior: 'smooth'
                    });
                }, 50);
            }

            // 新規セッションの場合は自動的にIDを発行して履歴へ追加
            if (currentSessionId === 'new-session') {
                currentSessionId = 'session-' + Date.now();
                let title = text;
                if (title.length > 15) {
                    title = title.substring(0, 15) + '...';
                }
                chatSessions[currentSessionId] = {
                    title: title,
                    messages: []
                };
                addSidebarHistoryItem(currentSessionId, title);
            }

            // ユーザーの入力内容をセッションデータに追加
            chatSessions[currentSessionId].messages.push({ role: 'user', content: text });

            // 先に応答用の空メッセージを表示
            const contentDiv = addMessage('', 'assistant');
            
            // 初期の吹き出し内に Thinking... アニメーションを挿入
            contentDiv.innerHTML = `
                <div class="thinking-loader">
                    <span>T</span><span>h</span><span>i</span><span>n</span><span>k</span><span>i</span><span>n</span><span>g</span><span>.</span><span>.</span><span>.</span>
                </div>
            `;

            // 送信ボタンを「生成停止」に変更
            if (sendButton) {
                sendButton.classList.add('generating');
                sendButton.innerHTML = stopIconSvg;
                sendButton.title = '生成を停止';
                sendButton.disabled = false;
            }
            adjustTextareaHeight();

            abortController = new AbortController();
            let accumulatedText = '';

            try {
                const response = await fetch(`${API_BASE_URL}/chat`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        search_word: text,
                        history: chatSessions[currentSessionId].messages.slice(0, -1),
                        system_prompt: localStorage.getItem('settings_system_prompt') || ''
                    }),
                    signal: abortController.signal
                });

                if (response.ok) {
                    const reader = response.body.getReader();
                    const decoder = new TextDecoder('utf-8');
                    let buffer = '';
                    let isFirstChunk = true; // 最初の文字が届いたかを判定するフラグ

                    while (true) {
                        const { value, done } = await reader.read();
                        if (done) break;

                        buffer += decoder.decode(value, { stream: true });
                        const lines = buffer.split('\n');
                        buffer = lines.pop(); // 最後の不完全な行をバッファに残す

                        for (const line of lines) {
                            const trimmedLine = line.trim();
                            if (trimmedLine.startsWith('data: ')) {
                                try {
                                    const jsonStr = trimmedLine.slice(6).trim();
                                    if (jsonStr) {
                                        const parsed = JSON.parse(jsonStr);
                                        if (parsed.content) {
                                            // 最初の応答が届いた時点で Thinking... を消去する
                                            if (isFirstChunk) {
                                                contentDiv.innerHTML = '';
                                                isFirstChunk = false;
                                            }
                                            accumulatedText += parsed.content;
                                            if (typeof marked !== 'undefined') {
                                                try {
                                                    if (typeof marked.parse === 'function') {
                                                        contentDiv.innerHTML = marked.parse(accumulatedText);
                                                    } else if (typeof marked === 'function') {
                                                        contentDiv.innerHTML = marked(accumulatedText);
                                                    } else if (marked.marked && typeof marked.marked.parse === 'function') {
                                                        contentDiv.innerHTML = marked.marked.parse(accumulatedText);
                                                    } else {
                                                        contentDiv.innerHTML = accumulatedText.replace(/\n/g, '<br>');
                                                    }
                                                } catch (parseErr) {
                                                    console.error("Markdown parsing failed:", parseErr);
                                                    contentDiv.innerHTML = accumulatedText.replace(/\n/g, '<br>');
                                                }
                                            } else {
                                                contentDiv.innerHTML = accumulatedText.replace(/\n/g, '<br>');
                                            }
                                        } else if (parsed.error) {
                                            contentDiv.innerHTML = `エラーが発生しました: ${parsed.error}`;
                                        }
                                    }
                                } catch (e) {
                                    console.error("Error parsing stream chunk:", e);
                                }
                            }
                        }
                    }

                    // AIの応答内容をセッションデータに追加
                    chatSessions[currentSessionId].messages.push({ role: 'assistant', content: accumulatedText });

                } else {
                    isErrorOccurred = true;
                    let errorMsg = '';
                    try {
                        const errorData = await response.json();
                        errorMsg = errorData.message || '';
                    } catch (e) {}
                    
                    handleChatError(response.status, errorMsg, contentDiv, (completedText) => {
                        chatSessions[currentSessionId].messages.push({ role: 'assistant', content: completedText });
                        resetSendButton();
                    });
                }
            } catch (error) {
                if (error.name === 'AbortError') {
                    // ユーザーが手動で停止した場合
                    if (contentDiv.querySelector('.thinking-loader')) {
                        contentDiv.innerHTML = '生成を停止しました。';
                        accumulatedText = '生成を停止しました。';
                    } else {
                        // その時点までの回答をそのまま保存
                        accumulatedText = contentDiv.innerText.trim();
                    }
                    chatSessions[currentSessionId].messages.push({ role: 'assistant', content: accumulatedText || '生成を停止しました。' });
                } else {
                    console.error("Error fetching data:", error);
                    isErrorOccurred = true;
                    handleChatError(null, error.message || error.toString(), contentDiv, (completedText) => {
                        chatSessions[currentSessionId].messages.push({ role: 'assistant', content: completedText });
                        resetSendButton();
                    });
                }
            } finally {
                if (!isErrorOccurred) {
                    resetSendButton();
                }
                abortController = null;
            }
        }
    }

    if(sendButton) {
        sendButton.addEventListener('click', handleSend);
    }
    
    if(chatInput) {
        chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
            }
        });
        adjustTextareaHeight();
    }

    // Toggle Sidebar functionality
    if(toggleSidebarBtn && appSidebar) {
        toggleSidebarBtn.addEventListener('click', () => {
            appSidebar.classList.toggle('collapsed');
        });
    }

    // 「新しいチャット」ボタンの制御
    const newChatBtn = document.querySelector('.new-chat-btn');
    const mainContent = document.querySelector('.main-content');

    // エラーの種類に応じた分かりやすいメッセージとユーザー対処法を提示する関数 (通常の回答スタイルでタイピング表示)
    function handleChatError(responseStatus, errorMsg, element, onComplete) {
        let title = "通信エラーが発生しました。";
        let suggestion = "しばらく時間をおいてから再度お試しください。";
        
        const lowerMsg = (errorMsg || '').toLowerCase();
        
        if (lowerMsg.includes("connection error") || lowerMsg.includes("apiconnectionerror") || lowerMsg.includes("failed to establish a new connection")) {
            title = "AIサーバーへの接続に失敗しました。";
            suggestion = "専用のネットワーク（学内/社内VPNなど）やインターネット接続が正常に稼働しているかご確認ください。";
        } else if (lowerMsg.includes("authentication") || lowerMsg.includes("api key") || responseStatus === 401) {
            title = "認証エラーが発生しました。";
            suggestion = "APIキーや接続先URLの設定が正しいか、システムの管理担当者へご確認ください。";
        } else if (lowerMsg.includes("rate limit") || lowerMsg.includes("quota") || responseStatus === 429) {
            title = "アクセス上限に達しました。";
            suggestion = "利用枠の超過、または一時的にアクセスが集中しています。しばらく時間をおいてから再度お試しください。";
        } else if (responseStatus === 500) {
            title = "サーバー内部でエラーが発生しました。";
            suggestion = "アプリケーションサーバー側でエラーが起きています。ログを確認するか、システム担当者へご連絡ください。";
        } else if (responseStatus === null || responseStatus === undefined) {
            title = "サーバーと通信できませんでした。";
            suggestion = "ローカルサーバー（main.py）が起動しているか、またはお使いのデバイスの通信状況をご確認ください。";
        } else if (responseStatus) {
            title = `エラーが発生しました (ステータス: ${responseStatus})`;
            suggestion = errorMsg || "しばらく待ってからやり直してください。";
        }
        
        const fullText = `${title}\n${suggestion}`;
        element.innerHTML = ''; // Thinking... ローダー等を消去
        
        let index = 0;
        const chars = Array.from(fullText);
        
        const interval = setInterval(() => {
            if (index < chars.length) {
                // 通常のAI回答と同じプレーンな見た目で1文字ずつ追加（改行は<br>に置換）
                element.innerHTML = fullText.substring(0, index + 1).replace(/\n/g, '<br>');
                index++;
            } else {
                clearInterval(interval);
                // タイピング完了時のコールバックを実行
                if (onComplete) {
                    onComplete(fullText);
                }
            }
        }, 25); // 1文字あたり25msでストリーミング
    }

    function startNewChat() {
        const historyGroup = document.querySelector('.history-group');
        if (historyGroup) {
            historyGroup.querySelectorAll('.history-item').forEach(item => item.classList.remove('active'));
        }
        renderSession('new-session');
        if (window.innerWidth <= 768 && appSidebar) {
            appSidebar.classList.add('collapsed');
        }
    }

    // 会話セッション再描画
    function renderSession(sessionId) {
        currentSessionId = sessionId;

        // メッセージ領域をクリア
        if (chatMessages) {
            const messages = chatMessages.querySelectorAll('.message');
            messages.forEach(msg => msg.remove());
        }

        // 新規チャット時の状態復元
        if (sessionId === 'new-session') {
            if (welcomeScreen) welcomeScreen.style.display = 'flex';
            if (mainContent) mainContent.classList.add('initial-state');
            if (chatInput) {
                chatInput.value = '';
                adjustTextareaHeight();
            }
            return;
        }

        // 既存の会話復元時はウェルカムを隠す
        if (welcomeScreen) welcomeScreen.style.display = 'none';
        if (mainContent) mainContent.classList.remove('initial-state');

        const session = chatSessions[sessionId];
        if (session && session.messages) {
            session.messages.forEach(msg => {
                const contentDiv = addMessage('', msg.role);
                if (msg.role === 'assistant' && typeof marked !== 'undefined') {
                    contentDiv.innerHTML = marked.parse(msg.content);
                } else {
                    contentDiv.innerHTML = msg.content.replace(/\n/g, '<br>');
                }
            });
        }
        if (chatMessages) {
            setTimeout(() => {
                const messages = chatMessages.querySelectorAll('.message');
                if (messages.length > 0) {
                    const lastMessage = messages[messages.length - 1];
                    const targetScrollTop = lastMessage.offsetTop + lastMessage.offsetHeight - chatMessages.clientHeight + 40;
                    chatMessages.scrollTop = Math.max(0, targetScrollTop);
                } else {
                    chatMessages.scrollTop = 0;
                }
            }, 50);
        }
    }

    // 動的なサイドバー履歴追加
    function addSidebarHistoryItem(sessionId, title) {
        const historyGroup = document.querySelector('.history-group');
        if (historyGroup) {
            historyGroup.querySelectorAll('.history-item').forEach(item => item.classList.remove('active'));

            const newItem = document.createElement('div');
            newItem.className = 'history-item active';
            newItem.setAttribute('data-session-id', sessionId);
            newItem.innerHTML = `
                <span class="history-icon"></span>
                <span class="label">${title}</span>
            `;

            const heading = historyGroup.querySelector('h3');
            if (heading && heading.nextSibling) {
                historyGroup.insertBefore(newItem, heading.nextSibling);
            } else {
                historyGroup.appendChild(newItem);
            }

            newItem.addEventListener('click', () => {
                historyGroup.querySelectorAll('.history-item').forEach(item => item.classList.remove('active'));
                newItem.classList.add('active');
                renderSession(sessionId);
                if (window.innerWidth <= 768 && appSidebar) {
                    appSidebar.classList.add('collapsed');
                }
            });
        }
    }

    // 初期ロード時にデフォルトデモ履歴（demo-1, demo-2）へクリックイベントをバインド
    const historyGroup = document.querySelector('.history-group');
    if (historyGroup) {
        historyGroup.addEventListener('click', (e) => {
            const item = e.target.closest('.history-item');
            if (item) {
                const sessionId = item.getAttribute('data-session-id');
                if (sessionId && chatSessions[sessionId]) {
                    historyGroup.querySelectorAll('.history-item').forEach(el => el.classList.remove('active'));
                    item.classList.add('active');
                    renderSession(sessionId);
                    if (window.innerWidth <= 768 && appSidebar) {
                        appSidebar.classList.add('collapsed');
                    }
                }
            }
        });
    }

    if (newChatBtn) {
        newChatBtn.addEventListener('click', startNewChat);
    }

    // ユーザーメニューポップオーバーのトグル制御
    const userProfileTrigger = document.getElementById('user-profile-trigger');
    const userMenuPopover = document.getElementById('user-menu-popover');

    if (userProfileTrigger && userMenuPopover) {
        userProfileTrigger.addEventListener('click', (e) => {
            e.stopPropagation(); // documentへのイベント伝搬を止める
            
            const isShown = userMenuPopover.classList.contains('show');
            if (isShown) {
                userMenuPopover.classList.remove('show');
                setTimeout(() => {
                    userMenuPopover.style.display = 'none';
                }, 200);
            } else {
                userMenuPopover.style.display = 'flex';
                userMenuPopover.offsetHeight; // リフローを強制してアニメーションを適用
                userMenuPopover.classList.add('show');
            }
        });

        // ポップオーバーメニュー外がクリックされたら閉じる
        document.addEventListener('click', (e) => {
            if (!userMenuPopover.contains(e.target) && !userProfileTrigger.contains(e.target)) {
                if (userMenuPopover.classList.contains('show')) {
                    userMenuPopover.classList.remove('show');
                    setTimeout(() => {
                        userMenuPopover.style.display = 'none';
                    }, 200);
                }
            }
        });
    }

    // ==========================================
    // 設定モーダルの制御と設定のロード/保存処理
    // ==========================================
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const settingsTabBtns = document.querySelectorAll('.settings-tab-btn');
    const settingsPanels = document.querySelectorAll('.settings-panel');
    
    const saveProfileBtn = document.getElementById('save-profile-btn');
    const savePersonalizationBtn = document.getElementById('save-personalization-btn');
    const clearAllSessionsBtn = document.getElementById('clear-all-sessions-btn');
    
    const settingUsername = document.getElementById('setting-username');
    const settingTheme = document.getElementById('setting-theme');
    const settingFontSize = document.getElementById('setting-font-size');

    // 左下サイドバーの表示名・アバター
    const leftSidebarUserName = document.querySelector('#user-profile-trigger .profile-name');
    const leftSidebarAvatar = document.querySelector('#user-profile-trigger .profile-avatar');

    function openSettingsModal(defaultTab) {
        if (!settingsModal) return;
        
        // モバイル時は設定モーダルを開く際に背後のサイドバーを自動で閉じる
        if (window.innerWidth <= 768 && appSidebar) {
            appSidebar.classList.add('collapsed');
        }
        
        // ポップオーバーを閉じる
        if (userMenuPopover && userMenuPopover.classList.contains('show')) {
            userMenuPopover.classList.remove('show');
            setTimeout(() => {
                userMenuPopover.style.display = 'none';
            }, 200);
        }
        
        // モーダルをフェードイン
        settingsModal.style.display = 'flex';
        settingsModal.offsetHeight; // リフロー
        settingsModal.classList.add('open');
        
        // 指定されたタブを選択状態にする
        switchTab(defaultTab || 'profile');
    }

    function closeSettingsModal() {
        if (!settingsModal) return;
        settingsModal.classList.remove('open');
        setTimeout(() => {
            settingsModal.style.display = 'none';
            // モバイル詳細画面のスライド状態もクリアする
            const settingsContent = document.querySelector('.settings-content');
            if (settingsContent) {
                settingsContent.classList.remove('mobile-open');
            }
            // ヘッダータイトルと戻るアローを初期状態にリセット
            const modalTitle = document.getElementById('settings-modal-title');
            if (modalTitle) {
                modalTitle.textContent = '設定';
            }
            const modalBackBtn = document.getElementById('modal-back-btn');
            if (modalBackBtn) {
                modalBackBtn.classList.remove('show');
            }
        }, 250);
    }

    function switchTab(tabName) {
        settingsTabBtns.forEach(btn => {
            if (btn.getAttribute('data-tab') === tabName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        settingsPanels.forEach(panel => {
            if (panel.id === `panel-${tabName}`) {
                panel.classList.add('active');
            } else {
                panel.classList.remove('active');
            }
        });
    }

    if (closeSettingsBtn) {
        closeSettingsBtn.addEventListener('click', closeSettingsModal);
    }
    if (settingsModal) {
        settingsModal.addEventListener('click', (e) => {
            if (e.target === settingsModal) {
                closeSettingsModal();
            }
        });
    }

    settingsTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-tab');
            switchTab(tabName);
            
            // モバイル時は詳細画面をスライドインさせ、ヘッダータイトル・戻るボタンを更新
            const settingsContent = document.querySelector('.settings-content');
            const modalTitle = document.getElementById('settings-modal-title');
            const modalBackBtn = document.getElementById('modal-back-btn');
            
            if (window.innerWidth <= 768) {
                if (settingsContent) {
                    settingsContent.classList.add('mobile-open');
                }
                if (modalTitle) {
                    // SVGアイコンを除外した純粋なテキストのみを取得
                    modalTitle.textContent = btn.innerText.replace(/[\n\r]+/g, ' ').trim();
                }
                if (modalBackBtn) {
                    modalBackBtn.classList.add('show');
                }
            }
        });
    });

    // モバイル設定モーダルのヘッダー左端「戻る」ボタンのイベントハンドラ
    const modalBackBtn = document.getElementById('modal-back-btn');
    if (modalBackBtn) {
        modalBackBtn.addEventListener('click', () => {
            const settingsContent = document.querySelector('.settings-content');
            const modalTitle = document.getElementById('settings-modal-title');
            
            if (settingsContent) {
                settingsContent.classList.remove('mobile-open');
            }
            if (modalTitle) {
                modalTitle.textContent = '設定';
            }
            modalBackBtn.classList.remove('show');
        });
    }

    // ポップオーバーメニューの項目と設定モーダルの連動
    const popoverHeaderTrigger = document.getElementById('popover-header-trigger');
    if (popoverHeaderTrigger) {
        popoverHeaderTrigger.addEventListener('click', () => {
            openSettingsModal('profile');
        });
    }

    const popoverOtherTrigger = document.getElementById('popover-other-trigger');
    if (popoverOtherTrigger) {
        popoverOtherTrigger.addEventListener('click', () => {
            openSettingsModal('general');
        });
    }

    // 設定変更時の自動適用・自動保存 (オートセーブ・オートアプライ)
    function saveAndApplySettings() {
        const newName = settingUsername ? settingUsername.value.trim() : '';
        const selectedTheme = settingTheme ? settingTheme.value : 'light';
        const selectedFontSize = settingFontSize ? settingFontSize.value : 'medium';
        const settingSystemPrompt = document.getElementById('setting-system-prompt');
        const customSystemPrompt = settingSystemPrompt ? settingSystemPrompt.value.trim() : '';

        // ユーザー名の適用
        if (leftSidebarUserName) leftSidebarUserName.textContent = newName;
        
        const popoverUserName = document.querySelector('.user-menu-popover .user-name');
        if (popoverUserName) popoverUserName.textContent = newName;
        
        const avatarInitials = newName ? newName.substring(0, 2).toUpperCase() : 'AI';
        if (leftSidebarAvatar) leftSidebarAvatar.textContent = avatarInitials;
        
        const popoverAvatar = document.querySelector('.user-menu-popover .profile-avatar');
        if (popoverAvatar) popoverAvatar.textContent = avatarInitials;
        
        localStorage.setItem('settings_username', newName);

        // テーマの適用
        if (selectedTheme === 'dark') {
            document.body.classList.add('dark-theme');
        } else {
            document.body.classList.remove('dark-theme');
        }
        localStorage.setItem('settings_theme', selectedTheme);
        
        // フォントサイズの適用
        document.body.classList.remove('font-size-small', 'font-size-medium', 'font-size-large');
        document.body.classList.add(`font-size-${selectedFontSize}`);
        localStorage.setItem('settings_font_size', selectedFontSize);

        // システムプロンプトの適用
        localStorage.setItem('settings_system_prompt', customSystemPrompt);
    }

    // 各設定項目の変更イベントにバインド
    if (settingUsername) {
        settingUsername.addEventListener('input', saveAndApplySettings);
    }
    if (settingTheme) {
        settingTheme.addEventListener('change', saveAndApplySettings);
    }
    if (settingFontSize) {
        settingFontSize.addEventListener('change', saveAndApplySettings);
    }
    const settingSystemPromptEl = document.getElementById('setting-system-prompt');
    if (settingSystemPromptEl) {
        settingSystemPromptEl.addEventListener('input', saveAndApplySettings);
    }

    // 会話履歴のクリア
    if (clearAllSessionsBtn) {
        clearAllSessionsBtn.addEventListener('click', () => {
            if (confirm('本当にすべての会話履歴を削除しますか？\nこの操作は取り消せません。')) {
                localStorage.removeItem('chat_sessions');
                location.reload();
            }
        });
    }

    // 設定値のロード適用
    function loadSavedSettings() {
        let savedUsername = localStorage.getItem('settings_username');
        if (savedUsername === '小林健輔') {
            localStorage.setItem('settings_username', '');
            savedUsername = '';
        }
        const username = savedUsername !== null ? savedUsername : '';
        
        if (settingUsername) settingUsername.value = username;
        if (leftSidebarUserName) leftSidebarUserName.textContent = username;
        
        const popoverUserName = document.querySelector('.user-menu-popover .user-name');
        if (popoverUserName) popoverUserName.textContent = username;
        
        const initials = username ? username.substring(0, 2).toUpperCase() : 'AI';
        if (leftSidebarAvatar) leftSidebarAvatar.textContent = initials;
        
        const popoverAvatar = document.querySelector('.user-menu-popover .profile-avatar');
        if (popoverAvatar) popoverAvatar.textContent = initials;
        
        const savedTheme = localStorage.getItem('settings_theme') || 'light'; // デフォルトライトに変更
        if (settingTheme) settingTheme.value = savedTheme;
        if (savedTheme === 'dark') {
            document.body.classList.add('dark-theme');
        } else {
            document.body.classList.remove('dark-theme');
        }
        
        const savedFontSize = localStorage.getItem('settings_font_size') || 'medium';
        if (settingFontSize) settingFontSize.value = savedFontSize;
        document.body.classList.add(`font-size-${savedFontSize}`);
        
        const savedLang = localStorage.getItem('settings_lang') || 'ja';
        const settingLang = document.getElementById('setting-lang');
        if (settingLang) {
            settingLang.value = savedLang;
            settingLang.addEventListener('change', () => {
                localStorage.setItem('settings_lang', settingLang.value);
            });
        }

        const savedSystemPrompt = localStorage.getItem('settings_system_prompt') || '';
        const settingSystemPrompt = document.getElementById('setting-system-prompt');
        if (settingSystemPrompt) {
            settingSystemPrompt.value = savedSystemPrompt;
        }
    }
    
    loadSavedSettings();
    adjustTextareaHeight();

    // キーボードショートカットの登録
    document.addEventListener('keydown', (e) => {
        // 1. / キーで入力欄にフォーカス (他入力要素で入力中ではない場合のみ)
        if (e.key === '/' && document.activeElement !== chatInput) {
            const activeTag = document.activeElement.tagName;
            const isContentEditable = document.activeElement.isContentEditable;
            if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && !isContentEditable) {
                if (chatInput) {
                    e.preventDefault(); // / がテキストエリアに入力されてしまうのを防止
                    chatInput.focus();
                }
            }
        }

        // 2. Ctrl + Shift + O で新しいチャットを開く
        if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'o') {
            e.preventDefault();
            startNewChat();
        }

        // 3. Ctrl + B でサイドバーの開閉
        if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'b') {
            e.preventDefault();
            if (appSidebar) {
                appSidebar.classList.toggle('collapsed');
            }
        }
    });

    // モバイル用：サイドバー展開時に裏側のメインコンテンツをタップしたら閉じる
    const mobileMainContent = document.querySelector('.main-content');
    if (mobileMainContent && appSidebar) {
        mobileMainContent.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 && !appSidebar.classList.contains('collapsed')) {
                if (!e.target.closest('#toggle-sidebar')) {
                    appSidebar.classList.add('collapsed');
                }
            }
        });
    }

    // モバイル時のトグルボタン＆ロゴ（.nav-left）のスタッキングコンテキスト階層問題解決ロジック
    const navLeft = document.querySelector('.nav-left');
    const topNav = document.querySelector('.top-nav');
    const appContainer = document.querySelector('.app-container');

    function handleNavLeftPosition() {
        if (!navLeft || !topNav || !appContainer) return;
        
        if (window.innerWidth <= 768) {
            // モバイル時はスタッキングの壁を避けるため、.app-containerの直下に退避して最前面へ表示させる
            if (navLeft.parentElement !== appContainer) {
                appContainer.appendChild(navLeft);
            }
        } else {
            // PC表示時は元の .top-nav 内に戻す
            if (navLeft.parentElement !== topNav) {
                topNav.appendChild(navLeft);
            }
        }
    }

    // 初期ロード時と画面リサイズ時に位置判定を実行
    handleNavLeftPosition();
    window.addEventListener('resize', handleNavLeftPosition);
});
