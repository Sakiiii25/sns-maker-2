"use client";

import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false); // trueなら「登録モード」、falseなら「ログインモード」

  const handleAuth = async (e) => {
    e.preventDefault(); // ボタンを押した時に画面がリロードされるのを防ぐ
    setLoading(true);
    
    if (isSignUp) {
      // 会員登録の処理
      const { error } = await supabase.auth.signUp({ 
        email, 
        password,
      });
      if (error) {
        alert("エラーが発生しました: " + error.message);
      } else {
        alert('ご登録ありがとうございます！確認メールをご確認ください。');
      }
    } else {
      // ログインの処理
      const { error } = await supabase.auth.signInWithPassword({ 
        email, 
        password 
      });
      if (error) {
        alert("ログインに失敗しました: " + error.message);
      }
    }
    setLoading(false);
  };

  return (
    <>
      <div className="bg-shape shape1"></div>
      <div className="bg-shape shape2"></div>
      
      <div className="container glass-panel" style={{maxWidth: '400px', margin: '10vh auto'}}>
        <header>
          <h1>{isSignUp ? 'アカウント登録' : 'ログイン'}</h1>
          <p>SNS文章生成メーカーを始めましょう☆</p>
        </header>
        
        <form onSubmit={handleAuth} style={{display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '20px'}}>
          <div className="form-group">
            <label>メールアドレス</label>
            <input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required 
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd' }}
            />
          </div>
          <div className="form-group">
            <label>パスワード (6文字以上)</label>
            <input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required 
              minLength={6} 
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd' }}
            />
          </div>
          
          <button type="submit" disabled={loading} className="magic-btn" style={{marginTop: '10px'}}>
            {loading ? '処理中...' : (isSignUp ? '登録する' : 'ログイン')}
          </button>
        </form>
        
        <div style={{textAlign: 'center', marginTop: '20px'}}>
          <button 
            className="secondary-btn" 
            onClick={() => setIsSignUp(!isSignUp)} 
            style={{border: 'none', background: 'transparent', textDecoration: 'underline'}}
          >
            {isSignUp ? 'すでにアカウントをお持ちの方はこちら' : '初めての方はこちら（無料登録）'}
          </button>
        </div>
      </div>
    </>
  );
}
