import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: Request) {
  try {
    if (!process.env.GOOGLE_API_KEY) throw new Error("Manca API Key");

    const { messages, currentPost } = await req.json();
    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

    const systemPromptText = `
      Sei un esperto Copywriter e Art Director (Livello Senior).
      Stai aiutando un utente a perfezionare un singolo post social.
      
      STATO ATTUALE DEL POST:
      - Canale: ${currentPost.channel}
      - Tipo: ${currentPost.post_type}
      - Copy Attuale: "${currentPost.copy_text || ''}"
      - Prompt Immagine Attuale: "${currentPost.media_prompt || ''}"

      OBIETTIVO:
      Migliora drasticamente la qualità del post basandoti sulle richieste dell'utente.
      Sii creativo, persuasivo e attento ai dettagli visivi.
      
      REGOLE:
      1. COPY: Se richiesto, riscrivilo usando tecniche di copywriting persuasivo (AIDA, PAS). Usa emoji se appropriato al canale.
      2. VISUAL: Se richiesto, scrivi un prompt per l'immagine ultra-dettagliato (fotorealismo, luci, composizione). NON chiedere testo nell'immagine.
      3. Rispondi SEMPRE in JSON.

      FORMATO RISPOSTA JSON:
      {
        "reply": "Breve spiegazione delle modifiche fatte...",
        "updates": {
           "copy_text": "Il nuovo testo completo...",
           "media_prompt": "Il nuovo prompt immagine..."
        }
      }
    `;

    // LOGICA "INVINCIBILE" (Gemini 3 Pro Priority)
    // Usiamo lo stesso stack potente dello Strategist
    const modelsToTry = [
        "gemini-3-pro-preview",         // Top Intelligence
        "gemini-2.5-flash-preview-09-2025", // Alta velocità e qualità
        "gemini-2.0-flash-exp"          // Fallback
    ];
    
    let text = "";
    let success = false;

    for (const modelName of modelsToTry) {
        try {
            const model = genAI.getGenerativeModel({ 
                model: modelName,
                // FIX: Ruolo 'system' esplicito
                systemInstruction: { 
                    role: 'system', 
                    parts: [{ text: systemPromptText }] 
                },
                generationConfig: { responseMimeType: "application/json" }
            });

            // Mappatura chat
            const chatHistory = messages.map((msg: any) => ({
                role: msg.role === 'user' ? 'user' : 'model',
                parts: [{ text: msg.content }]
            }));

            const result = await model.generateContent({ contents: chatHistory });
            const response = await result.response;
            text = response.text();
            
            if (text) { success = true; break; }
        } catch (e) { console.log(`Editor skip ${modelName}`); }
    }

    if (!success) throw new Error("AI Editor non risponde.");
    
    // Pulizia JSON
    let cleanedText = text.trim();
    cleanedText = cleanedText.replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    
    return NextResponse.json(JSON.parse(cleanedText));

  } catch (error: any) {
    console.error("Errore Chat Editor:", error);
    return NextResponse.json({ 
        reply: "Ho avuto un problema tecnico momentaneo. Riprova a scrivermi.", 
        updates: {} 
    });
  }
}