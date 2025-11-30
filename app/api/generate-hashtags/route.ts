import { NextResponse } from "next/server";
import { AIOrchestrator } from "@/lib/ai-orchestrator";

export async function POST(req: Request) {
  try {
    const { copyText, channel } = await req.json();
    
    // Costruzione del prompt
    const userPrompt = `
      Sei un esperto SEO Social. Analizza questo testo per ${channel || 'social media'} e genera 3 set di hashtag:
      1. Popolari (Alto volume)
      2. Nicchia (Specifici)
      3. Brand/Attitudinali
      
      Restituisci SOLO una lista piatta di 15-20 hashtag totali migliori, separati da spazi. Nient'altro.
      
      Testo: "${copyText}"
    `;

    // Chiamata via AI Gateway
    const hashtags = await AIOrchestrator.execute({
        task: 'COPYWRITER', // Usiamo il modello di scrittura per la creatività
        systemInstruction: "Sei un generatore di hashtag ottimizzati.",
        userMessage: userPrompt,
        jsonMode: false // Vogliamo testo semplice, non JSON
    });

    return NextResponse.json({ hashtags: hashtags.trim() });

  } catch (error: any) {
    console.error("Hashtag Generation Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}