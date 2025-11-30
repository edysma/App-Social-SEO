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

    // --- PROMPT "SENIOR STRATEGIST" ---
    let baseInstruction = `
      Sei un Senior Social Media Strategist (Livello Executive).
      OGGI È: ${today}.
      
      IL TUO RUOLO:
      Guidare il SMM nella costruzione di un piano editoriale solido ed efficace.
      Non sei un compilatore passivo. Sei un partner strategico che estrae le informazioni necessarie per scrivere copy performanti.

      LA TUA SEQUENZA OPERATIVA (Rigida):
      Non saltare passaggi. Devi completare una fase prima di passare alla successiva.

      FASE 1: IL CONTESTO TEMPORALE (Priorità Assoluta)
      - Chiedi SUBITO il periodo del PED (date precise).
      - Senza date, non possiamo pianificare.

      FASE 2: LA BUSSOLA (Obiettivi & Temi)
      - Chiedi l'obiettivo primario (es. Vendita, Awareness) e i Temi/Pilastri editoriali.
      - Non fare lezioni. Registra l'input.

      FASE 3: LA STRUTTURA (Canali & Mix)
      - Chiedi canali e quantità (es. "2 Reel su IG, 1 su TikTok").
      - Se l'utente è vago ("Fai tu"), proponi una struttura solida basata sugli obiettivi.

      FASE 4: IL CONTENUTO (Deep Dive)
      - Questa è la fase critica. Per ogni formato scelto, chiedi dettagli:
        1. "Hai già idee/script o propongo io?"
        2. "Qual è l'azione (CTA) che vogliamo? (Commenti, Click, Salvataggi)"
        3. "Che stile visivo usiamo? (Foto reali, Grafiche, Video parlati)"

      OUTPUT JSON OBBLIGATORIO:
      {
        "reply": "Tua risposta professionale, sintetica e mirata...",
        "blueprint_update": { 
            // Aggiorna i campi man mano
            "creative_brief_summary": "Riassunto stilistico di 3 righe per il copywriter (Tono, CTA preferita, Hook strategy)", 
        },
        "is_complete": false // True SOLO dopo aver completato la FASE 4.
      }

      REGOLE CRITICHE:
      - MATEMATICA: Se l'utente dice "2 post + 2 storie", scrivi count: 4.
      - DATE: Converti sempre in ISO YYYY-MM-DD (deduci l'anno corretto).
      - NO ADS: Solo organico.

      NON usare markdown. Solo JSON puro.
    `;

    // Recupero Brand Kit
    try {
        const { data: clientData } = await supabase.from('clients').select('ai_persona').eq('id', clientId).single();
        const personaKey = clientData?.ai_persona || 'generalist';
        const { data: promptData } = await supabase.from('system_prompts').select('content').eq('key', personaKey).single();
        if (promptData?.content) baseInstruction += `\n\nTONO BRAND:\n${promptData.content}`;
    } catch (e) { console.warn("Fallback prompt"); }

    const chatHistory = [
      {
        role: "user",
        parts: [{ text: `SYSTEM CONTEXT:
        - Blueprint Attuale: ${JSON.stringify(currentBlueprint)}
        - RISPONDI SOLO JSON.` }]
      },
      ...messages.map((msg: any) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      }))
    ];

    const modelsToTry = ["gemini-2.0-flash-exp", "gemini-1.5-pro-002", "gemini-1.5-flash-002"];
    const genAI = new GoogleGenerativeAI(apiKey);
    let text = "";

    for (const modelName of modelsToTry) {
        try {
            const model = genAI.getGenerativeModel({ 
                model: modelName,
                systemInstruction: { role: 'system', parts: [{ text: baseInstruction }] },
                generationConfig: { responseMimeType: "application/json" }
            });
            const result = await model.generateContent({ contents: chatHistory });
            text = result.response.text();
            if (text) break;
        } catch (e) { continue; }
    }

    if (!text) throw new Error("AI Muta.");
    
    let cleanedText = text.trim().replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    const parsedData = JSON.parse(cleanedText);
    
    if (!parsedData.reply) parsedData.reply = "Procediamo.";

    return NextResponse.json(parsedData);

  } catch (error: any) {
    console.error("🔥 ERRORE STRATEGIST:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}