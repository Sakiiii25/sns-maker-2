"use client";

import { useState, useRef, useEffect } from 'react';
import { templates } from './templates';
import { supabase } from '@/lib/supabaseClient';
import Auth from '@/components/Auth';

export default function Home() {
  const [session, setSession] = useState(null); // ログイン状態を記録する変数

  const [view, setView] = useState('input'); // 'input', 'result', 'preview'
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState('twitter');
  const [tone, setTone] = useState('corporate');
  const [loading, setLoading] = useState(false);
  const [generatedText, setGeneratedText] = useState('ここに文章が出ます');
  
  const [imageSrc, setImageSrc] = useState(null); 
  const [filter, setFilter] = useState('normal');
  const canvasRef = useRef(null);
  
  const [history, setHistory] = useState([]);
  const [copyBtnText, setCopyBtnText] = useState('📄 文章だけコピー');
  const [draftBtnText, setDraftBtnText] = useState('📱 スマホに文章と画像を保存しておく');

  // Supabaseのログイン状態を監視する魔法の仕組み
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('snsMakerHistory') || '[]');
    setHistory(saved);
  }, []);

  // --- 画像関連 ---
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImageSrc(ev.target.result);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (view === 'result' && imageSrc && canvasRef.current) {
      drawImageOnCanvas();
    }
  }, [view, imageSrc, filter]);

  const drawImageOnCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !imageSrc) return;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      const canvasSize = 800;
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      const minSide = Math.min(img.width, img.height);
      const startX = (img.width - minSide) / 2;
      const startY = (img.height - minSide) / 2;

      ctx.clearRect(0, 0, canvasSize, canvasSize);

      if (filter === 'slr') {
        ctx.filter = 'contrast(1.1) saturate(1.2)';
      } else if (filter === 'purikura') {
        ctx.filter = 'brightness(1.2) contrast(0.9) saturate(1.3) sepia(0.2) hue-rotate(-10deg)';
      } else {
        ctx.filter = 'none';
      }

      ctx.drawImage(img, startX, startY, minSide, minSide, 0, 0, canvasSize, canvasSize);

      if (filter === 'slr') {
        const gradient = ctx.createRadialGradient(
          canvasSize/2, canvasSize/2, canvasSize * 0.3,
          canvasSize/2, canvasSize/2, canvasSize * 0.8
        );
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, 'rgba(0,0,0,0.4)');
        ctx.filter = 'none';
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvasSize, canvasSize);
      }
      ctx.filter = 'none';
    };
    img.src = imageSrc;
  };

  // --- 履歴関連 ---
  const saveToHistory = (text) => {
    if (!text || text === "ここに文章が出ます") return;
    const now = new Date();
    const dateStr = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()} ${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    let thumbData = null;
    if (imageSrc && canvasRef.current) {
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 150;
      thumbCanvas.height = 150;
      const tCtx = thumbCanvas.getContext('2d');
      tCtx.drawImage(canvasRef.current, 0, 0, thumbCanvas.width, thumbCanvas.height);
      thumbData = thumbCanvas.toDataURL('image/jpeg', 0.5);
    }

    const newItem = { id: Date.now(), text, image: thumbData, date: dateStr };
    
    setHistory(prev => {
      let updated = [newItem, ...prev];
      if (updated.length > 10) updated = updated.slice(0, 10);
      localStorage.setItem('snsMakerHistory', JSON.stringify(updated));
      return updated;
    });
  };

  const clearHistory = () => {
    if (confirm('履歴をすべて消去しますか？')) {
      localStorage.removeItem('snsMakerHistory');
      setHistory([]);
    }
  };

  // --- アクション ---
  const callAI = async () => {
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, platform, tone })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      return data.text;
    } catch (err) {
      console.error(err);
      alert("ごめんなさい！AIの呼び出しに失敗しました💦 (" + err.message + ")");
      return null;
    }
  };

  const handleGenerate = async () => {
    if (!topic.trim()) {
      alert("「どんなことを投稿したいですか？」を入力してね！");
      return;
    }
    setLoading(true);
    const text = await callAI();
    if (text) {
      setGeneratedText(text);
      setView('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setLoading(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedText).then(() => {
      setCopyBtnText("コピーできました！ ✅");
      setTimeout(() => setCopyBtnText("📄 文章だけコピー"), 2000);
    });
  };

  const handleRemake = async () => {
    saveToHistory(generatedText);
    setLoading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const text = await callAI();
    if (text) {
      setGeneratedText(text);
    }
    setLoading(false);
  };

  const handleDownload = () => {
    if (!imageSrc || !canvasRef.current) return;
    const link = document.createElement('a');
    link.download = 'sns_maker_image.jpg';
    link.href = canvasRef.current.toDataURL('image/jpeg', 0.9);
    link.click();
    saveToHistory(generatedText);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        const shareData = { title: 'SNS Makerからの投稿', text: generatedText };
        if (imageSrc && canvasRef.current) {
          canvasRef.current.toBlob(async (blob) => {
            const file = new File([blob], 'sns_image.jpg', { type: 'image/jpeg' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
              shareData.files = [file];
            }
            await navigator.share(shareData);
            saveToHistory(generatedText);
          }, 'image/jpeg', 0.9);
        } else {
          await navigator.share(shareData);
          saveToHistory(generatedText);
        }
      } catch (err) {
        console.log('シェア失敗:', err);
      }
    } else {
      alert("お使いのブラウザは共有機能に対応していません。コピーをご利用ください。");
    }
  };

  // もしログインしていなければ、受付画面（Auth）を表示する
  if (!session) {
    return <Auth />;
  }

  // ログインしている場合は、いつもの画面を表示する
  return (
    <>
      <div className="bg-shape shape1"></div>
      <div className="bg-shape shape2"></div>

      <div className="container glass-panel">
        <header style={{ position: 'relative' }}>
          <button 
            onClick={() => supabase.auth.signOut()} 
            style={{ position: 'absolute', right: 0, top: 0, background: 'transparent', border: 'none', textDecoration: 'underline', cursor: 'pointer', color: '#888', fontSize: '12px' }}
          >
            ログアウト
          </button>
          <h1>SNS文章生成メーカー</h1>
          <p>SNSにぴったりな文章を生成します☆</p>
        </header>

        <main>
          {view === 'input' && (
            <>
              <section className="input-section">
                <div className="form-group">
                  <label htmlFor="topic">どんな内容を書きますか？</label>
                  <div className="input-with-icon">
                    <input type="text" id="topic" value={topic} onChange={e => setTopic(e.target.value)} placeholder="例：コンサートの感想" autoComplete="off" />
                    <label htmlFor="image-upload" className="inline-upload-btn" style={imageSrc ? {color: '#4A90E2', background: '#e6f2ff'} : {}}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle>
                      </svg>
                      <input type="file" id="image-upload" accept="image/*" className="hidden-input" onChange={handleImageUpload} />
                    </label>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="platform">どのSNSですか？</label>
                    <select id="platform" value={platform} onChange={e => setPlatform(e.target.value)}>
                      <option value="twitter">X（Twitter）</option>
                      <option value="instagram">Instagram</option>
                      <option value="facebook">Facebook</option>
                      <option value="tiktok">TikTok</option>
                      <option value="youtube">YouTube</option>
                      <option value="business">ビジネス用（その他）</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="tone">どんな雰囲気にしますか？</label>
                    <select id="tone" value={tone} onChange={e => setTone(e.target.value)}>
                      <option value="corporate">企業向け</option>
                      <option value="oshikatsu">推し活向け</option>
                      <option value="ai">AI風</option>
                      <option value="modest">控えめに</option>
                    </select>
                  </div>
                </div>

                <button onClick={handleGenerate} disabled={loading} className="magic-btn">
                  <span className="btn-text">{loading ? '生成中です...' : '生成する'}</span>
                  {loading && <span className="loader"></span>}
                </button>
              </section>

              <section className="history-section">
                <div className="history-header">
                  <h3>📝 過去の作成履歴</h3>
                  <button onClick={clearHistory} className="clear-btn">すべて消去</button>
                </div>
                <div className="history-list">
                  {history.length === 0 ? (
                    <p className="no-history">まだ履歴はありません</p>
                  ) : (
                    history.map(item => (
                      <div key={item.id} className="history-item" onClick={() => {
                        setGeneratedText(item.text);
                        setImageSrc(null);
                        setView('result');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}>
                        {item.image ? (
                          <img src={item.image} alt="履歴の写真" className="history-image" />
                        ) : (
                          <div className="history-image" style={{display:'flex', alignItems:'center', justifyContent:'center', color:'#ccc', fontSize:'10px'}}>No Image</div>
                        )}
                        <div>
                          <span className="history-date">{item.date}</span>
                          <p className="history-text">{item.text}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </>
          )}

          {view === 'result' && (
            <section className="result-section">
              <div className="result-card">
                <h3>書く予定のワード 📜</h3>
                <p className="generated-text">{generatedText}</p>
                <div className="button-group" style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                  <button onClick={handleCopy} className="secondary-btn" style={{ flex: 1, marginTop: 0, padding: '10px' }}>{copyBtnText}</button>
                  <button onClick={handleRemake} className="secondary-btn" style={{ flex: 1, marginTop: 0, padding: '10px' }}>🔄 別の文章に変える</button>
                </div>
              </div>

              <div className="result-card">
                <h3>画像を作る</h3>
                <p className="caption-note" style={{ textAlign: 'left', marginTop: 0, marginBottom: '10px' }}>スマホやPCの写真を選んで、オシャレに加工しよう！</p>
                
                {!imageSrc ? (
                  <div className="upload-container">
                    <label htmlFor="image-upload-result" className="upload-btn-large">
                      <span className="upload-icon">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#4A90E2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle>
                        </svg>
                      </span>
                      <span className="upload-text">ここをクリックして写真を選ぶ</span>
                      <input type="file" id="image-upload-result" accept="image/*" className="hidden-input" onChange={handleImageUpload} />
                    </label>
                  </div>
                ) : (
                  <div className="editor-container">
                    <div className="canvas-wrapper">
                      <canvas id="image-canvas" ref={canvasRef}></canvas>
                    </div>
                    <p className="filter-label">フィルターを選ぶ✨</p>
                    <div className="filter-buttons">
                      <button className={`filter-btn ${filter === 'normal' ? 'active' : ''}`} onClick={() => setFilter('normal')}>ノーマル</button>
                      <button className={`filter-btn ${filter === 'slr' ? 'active' : ''}`} onClick={() => setFilter('slr')}>一眼レフ風</button>
                      <button className={`filter-btn ${filter === 'purikura' ? 'active' : ''}`} onClick={() => setFilter('purikura')}>プリクラ風</button>
                    </div>
                    <button onClick={handleDownload} className="secondary-btn download-btn">画像を保存する 💾</button>
                  </div>
                )}
              </div>

              <p className="caption-note" style={{ marginTop: '30px', marginBottom: '5px', textAlign: 'center', fontWeight: 'bold', color: '#333' }}>👇 内容が決まったらプレビューへ進もう！ 👇</p>
              <button onClick={() => { setView('preview'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="primary-btn magic-btn" style={{ width: '100%', fontSize: '18px', padding: '18px' }}>🚀 この内容で投稿を確認する</button>
              <button onClick={() => { saveToHistory(generatedText); setView('input'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="secondary-btn" style={{ width: '100%', marginTop: '20px', border: 'none', background: 'transparent', textDecoration: 'underline', color: '#999' }}>🔙 入力画面に戻る</button>
            </section>
          )}

          {view === 'preview' && (
            <section className="glass-panel">
              <h2>投稿のプレビュー 👀</h2>
              <p className="section-description">選んだSNSのイメージで確認できます。<br/>※デザインは簡易表示です</p>

              <div className="smartphone-frame">
                <div className="smartphone-speaker"></div>
                <div className={`post-preview-card layout-${platform === 'twitter' ? 'twitter' : platform === 'instagram' ? 'instagram' : 'twitter'}`}>
                  <div className="preview-header">
                    <div className="preview-avatar"></div>
                    <div className="preview-user-info">
                      <span className="preview-name">あなたのお名前</span>
                      <span className="preview-id">@your_account_id</span>
                    </div>
                  </div>
                  <div className="preview-content">
                    <p className="preview-text">{generatedText}</p>
                    {imageSrc && (
                      <div className="preview-image-container">
                        <img src={canvasRef.current ? canvasRef.current.toDataURL('image/jpeg', 0.9) : ''} alt="プレビュー画像" />
                      </div>
                    )}
                  </div>
                  <div className="preview-action-icons">
                    <span>💬</span><span>🔄</span><span>❤️</span>
                  </div>
                </div>
              </div>

              <p className="caption-note" style={{ marginTop: '30px', marginBottom: '10px', fontWeight: 'bold' }}>👇 問題なければ保存・送信へ進もう！</p>

              <div className="button-group" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                <button onClick={() => {
                  navigator.clipboard.writeText(generatedText);
                  handleDownload();
                  setDraftBtnText("✅ コピー＆保存しました！");
                  setTimeout(() => setDraftBtnText("📱 スマホに文章と画像を保存しておく"), 3000);
                }} className="secondary-btn" style={{ width: '100%', margin: 0, backgroundColor: '#f8f9fa' }}>{draftBtnText}</button>
                <button onClick={handleShare} className="primary-btn magic-btn" style={{ width: '100%', margin: 0 }}>📤 別のアプリを開いて送る</button>
                <button onClick={() => { setView('result'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="secondary-btn" style={{ width: '100%', margin: 0, marginTop: '10px', border: 'none', background: 'transparent', textDecoration: 'underline', color: '#999' }}>🔙 やっぱり文章や画像を直す</button>
              </div>
            </section>
          )}

        </main>
      </div>
    </>
  );
}
