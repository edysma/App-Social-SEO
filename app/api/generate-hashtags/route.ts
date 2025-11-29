import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: Request) {
  try {
    const { copyText, channel } = await req.json();
    const apiKey = process.env.GOOGLE_API_KEY!;
    const genAI = new GoogleGenerativeAI(apiKey);

    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });
    
    const prompt = `
      Sei un esperto SEO Social. Analizza questo testo per ${channel || 'social media'} e genera 3 set di hashtag:
      1. Popolari (Alto volume)
      2. Nicchia (Specifici)
      3. Brand/Attitudinali
      
      Restituisci SOLO una lista piatta di 15-20 hashtag totali migliori, separati da spazi. Nient'altro.
      
      Testo: "${copyText}"
    `;

    const result = await model.generateContent(prompt);
    const hashtags = result.response.text().trim();

    return NextResponse.json({ hashtags });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}