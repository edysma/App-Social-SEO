import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  console.log("🔵 API STRATEGIST CHIAMATA");

  try {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) throw new Error("Manca GOOGLE_API_KEY");

    const { clientId, messages, currentBlueprint } = await req.json();
    
    const today = new Date().toLocaleDateString('it-IT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // AGGIUNTA REGOLA "SOLO ORGANICO"
    let baseInstruction = `
      Sei un AI Strategist esperto di Social Media Marketing.
      OGGI È: ${today}.
      
      IL TUO OBIETTIVO:
      Intervistare l'utente per compilare un "Blueprint" strategico.
      
      FORMATO RISPOSTA OBBLIGATORIO (JSON):
      Rispondi SEMPRE E SOLO con un oggetto JSON valido:
      {
        "reply": "Tua risposta colloquiale...",
        "blueprint_update": { ... }, 
        "is_complete": false 
      }

      REGOLE CRITICHE DI ELABORAZIONE:
      
      1. INTELLIGENZA TEMPORALE (DATE):
         - Oggi è ${today}.
         - Se l'utente dice una data senza anno, deduci l'anno corretto (es. se Dicembre è passato, è l'anno prossimo).
         - Converti SEMPRE in ISO 8601: "YYYY-MM-DD".
      
      2. MATEMATICA DEI CANALI (CONTEGGI):
         - Se l'utente specifica quantità per formati diversi (es. "2 post e 2 storie"), SOMMALI nel campo "count".
         - Inserisci i formati nell'array "formats".

      3. SOLO ORGANICO (VIETATO ADS):
         - Stiamo creando un Piano Editoriale per post organici.
         - NON chiedere MAI budget per sponsorizzate/ads.
         - NON proporre strategie a pagamento.
         - Se l'utente ne parla, riportalo gentilmente sui contenuti organici.

      NON usare markdown. Solo JSON puro.
    `;

    try {
        const { data: clientData } = await supabase.from('clients').select('ai_persona').eq('id', clientId).single();
        const personaKey = clientData?.ai_persona || 'generalist';
        const { data: promptData } = await supabase.from('system_prompts').select('content').eq('key', personaKey).single();
        if (promptData?.content) {
            baseInstruction += `\n\nTONO DI VOCE:\n${promptData.content}`;
        }
    } catch (e) { console.warn("⚠️ Fallback prompt"); }

    const chatHistory = [
      {
        role: "user",
        parts: [{ text: `SYSTEM CONTEXT:
        - Blueprint Attuale: ${JSON.stringify(currentBlueprint)}
        - RISPONDI ESCLUSIVAMENTE IN JSON.` }]
      },
      ...messages.map((msg: any) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      }))
    ];

    const modelsToTry = ["gemini-2.0-flash-exp", "gemini-1.5-pro-002", "gemini-1.5-flash-002"];
    const genAI = new GoogleGenerativeAI(apiKey);
    let text = "";
    let successModel = "";

    for (const modelName of modelsToTry) {
        try {
            console.log(`🤖 Tentativo con: ${modelName}...`);
            const model = genAI.getGenerativeModel({ 
                model: modelName,
                systemInstruction: { role: 'system', parts: [{ text: baseInstruction }] },
                generationConfig: { responseMimeType: "application/json" }
            });

            const result: any = await Promise.race([
                model.generateContent({ contents: chatHistory }),
                new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 15000))
            ]);

            const response = await result.response;
            text = response.text();
            if (text) { successModel = modelName; break; }
        } catch (e: any) { console.warn(`⚠️ Fallito ${modelName}: ${e.message}`); }
    }

    if (!text) throw new Error("Nessuna risposta dall'AI.");
    console.log(`🟢 Risposta ricevuta da ${successModel}`);

    let cleanedText = text.trim().replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    const parsedData = JSON.parse(cleanedText);
    
    if (!parsedData.reply && parsedData.message) parsedData.reply = parsedData.message;
    if (!parsedData.reply) parsedData.reply = "Piano aggiornato.";

    return NextResponse.json(parsedData);

  } catch (error: any) {
    console.error("🔥 ERRORE SERVER:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}