import { GoogleGenerativeAI } from "@google/generative-ai";

// いただいた鍵を使って、GoogleのAI（Gemini）を呼び出します
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// 画面側（フロントエンド）から「文章を作って！」と注文が来たときに動く裏側のキッチン（API）
export async function POST(req) {
  try {
    // ユーザーが入力した「トピック・SNSの種類・気分」を受け取る
    const { topic, platform, tone } = await req.json();

    // 最新のGeminiモデル（フラッシュ＝軽くて速いタイプ）を指定
    // temperature（温度）を上げることで、型にはまらない予想外で個性的なアイデアを出しやすくします
    const model = genAI.getGenerativeModel({ 
      model: "gemini-1.5-flash",
      generationConfig: { temperature: 0.95 }
    });

    // AIシェフへの具体的で厳しい指示書（プロンプト）
    const prompt = `あなたはプロのSNSマーケターであり、敏腕コピーライターです。
以下の「テーマ」「プラットフォーム」「トーン・雰囲気」に合わせて、SNSへの投稿文章を【1パターンのみ】作成してください。
毎回同じような固定テンプレートにならないように、なるべく予想外の切り口や個性的な語彙を使って工夫してください。

- テーマ: ${topic}
- プラットフォーム: ${platform}
- トーン・雰囲気: ${tone}

【作成における厳格なルール】
1. 指定されたSNSのアルゴリズムに最も適した文字数、改行のバランス、絵文字の量にすること。
2. ハッシュタグも適切なものをいくつか文章の最後に含めること。
3. ユーザーがそのままコピーして使えるように、「はい、作成しました」や「以下が投稿案です」などの余計な挨拶や説明は絶対に書かないこと。
4. 非常に人間らしく、自然な表現であること。`;

    // AIシェフに作ってもらう
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // 出来上がった文章を画面側に返す
    return new Response(JSON.stringify({ text }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Gemini API Error:", error);
    return new Response(JSON.stringify({ error: "AIの呼び出し中にエラーが発生しました。" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
