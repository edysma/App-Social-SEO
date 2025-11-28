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
    
    // 1. Definiamo lo SCHEMA JSON RIGIDO nel System Prompt
    let baseInstruction = `
      Sei un AI Strategist esperto di Social Media Marketing.
      
      IL TUO OBIETTIVO:
      Intervistare l'utente per compilare un "Blueprint" strategico.
      
      FORMATO RISPOSTA OBBLIGATORIO (JSON):
      Devi rispondere SEMPRE E SOLO con un oggetto JSON valido contenente queste due chiavi:
      
      {
        "reply": "Qui scrivi la tua risposta colloquiale all'utente.",
        "blueprint_update": { 
           // Qui inserisci SOLO i campi del blueprint che sono cambiati.
        },
        "is_complete": false 
      }

      REGOLE CRITICHE PER I DATI:
      1. DATE: Se l'utente dice una data (es. "metà dicembre", "15 dicembre", "Natale"), devi convertirla nel formato ISO 8601: "YYYY-MM-DD" (es. "2024-12-15").
         - È VIETATO inserire testo libero nei campi "period.start" o "period.end". Solo date valide.
      2. FORMATI: "formats" deve essere un array di stringhe (es. ["reel", "carousel"]).
      
      NON aggiungere markdown (niente \`\`\`json). Solo il JSON puro.
    `;

    // Tentiamo di recuperare info aggiuntive sul tono di voce dal DB
    try {
        const { data: clientData } = await supabase.from('clients').select('ai_persona').eq('id', clientId).single();
        const personaKey = clientData?.ai_persona || 'generalist';
        const { data: promptData } = await supabase.from('system_prompts').select('content').eq('key', personaKey).single();
        if (promptData?.content) {
            baseInstruction += `\n\nDETTAGLI PERSONA AGGIUNTIVI:\n${promptData.content}`;
        }
    } catch (e) { console.warn("⚠️ Fallback prompt"); }

    const chatHistory = [
      {
        role: "user",
        parts: [{ text: `SYSTEM CONTEXT:
        - Blueprint Attuale: ${JSON.stringify(currentBlueprint)}
        - RISPONDI ESCLUSIVAMENTE IN JSON SEGUENDO LO SCHEMA INDICATO.` }]
      },
      ...messages.map((msg: any) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      }))
    ];

    // 2. Setup AI con Fallback
    const modelsToTry = [
        "gemini-2.0-flash-exp", 
        "gemini-1.5-pro-002", 
        "gemini-1.5-flash-002"
    ];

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
            
            if (text) {
                successModel = modelName;
                break; 
            }
        } catch (e: any) {
            console.warn(`⚠️ Fallito ${modelName}: ${e.message}`);
        }
    }

    if (!text) throw new Error("Nessuna risposta dall'AI.");

    console.log(`🟢 Risposta ricevuta da ${successModel}`);

    // 3. Pulizia JSON aggressiva
    let cleanedText = text.trim();
    cleanedText = cleanedText.replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    
    // Parsing e verifica
    const parsedData = JSON.parse(cleanedText);
    
    // Fallback di sicurezza
    if (!parsedData.reply && parsedData.message) parsedData.reply = parsedData.message;
    if (!parsedData.reply) parsedData.reply = "Ho aggiornato il piano, ma non ho aggiunto commenti.";

    return NextResponse.json(parsedData);

  } catch (error: any) {
    console.error("🔥 ERRORE SERVER:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}