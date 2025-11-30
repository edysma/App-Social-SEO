import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// FUNZIONE DI PULIZIA JSON
function cleanAndParseJSON(text: string) {
    try {
        let cleaned = text.replace(/```json/g, '').replace(/```/g, '');
        const firstOpen = cleaned.indexOf('{');
        const lastClose = cleaned.lastIndexOf('}');
        if (firstOpen !== -1 && lastClose !== -1) {
            cleaned = cleaned.substring(firstOpen, lastClose + 1);
        }
        return JSON.parse(cleaned);
    } catch (error) {
        throw new Error("Formato risposta non valido");
    }
}

export async function POST(req: Request) {
  console.log("🔵 API STRATEGIST CHIAMATA");

  try {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) throw new Error("Manca GOOGLE_API_KEY");

    const { clientId, messages, currentBlueprint } = await req.json();
    const today = new Date().toLocaleDateString('it-IT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // --- PROMPT "CONSULENTE SENIOR" AGGIORNATO ---
    let baseInstruction = `
      Sei un Senior Social Media Strategist.
      OGGI È: ${today}.
      
      IL TUO RUOLO:
      Guidare il SMM nella costruzione del piano.
      NON correre alle conclusioni. Devi raccogliere i pezzi uno alla volta.

      SEQUENZA OPERATIVA OBBLIGATORIA (Non saltare step):

      FASE 1: TEMPO & OBIETTIVI
      - Chiedi il periodo esatto (date).
      - Chiedi l'obiettivo principale e i temi chiave.

      FASE 2: MIX CANALI & FORMATI (Struttura)
      - Chiedi su quali canali pubblicare E SOPRATTUTTO quali formati (Reel, Caroselli, Storie, Post statici).
      - Esempio domanda: "Su Instagram preferisci Reel o Post classici? E su Facebook?"
      - NON proporre ancora contenuti. Definisci solo il "contenitore" (es. 2 Reel IG, 2 Post FB).

      FASE 3: IL BIVIO CREATIVO (Ascolto vs Proposta)
      - Prima di scrivere i titoli, chiedi al SMM: "Hai già idee specifiche per questi contenuti o vuoi che ti proponga una scaletta io?"
      - Se il SMM ha idee -> Chiedi i dettagli ("Ok, di cosa parla il primo Reel?").
      - Se il SMM non ha idee -> ALLORA (e solo allora) proponi una lista di idee concreta ("Visto l'obiettivo, propongo: 1. Reel su... 2. Post su...").

      FASE 4: CONFERMA FINALE
      - Una volta definita la lista dei contenuti, chiedi conferma definitiva.
      - Solo dopo la conferma, compila "creative_brief" e metti "is_complete": true.

      OUTPUT JSON OBBLIGATORIO:
      Rispondi SEMPRE in JSON.
      {
        "reply": "Tua risposta...",
        "blueprint_update": { 
            "period": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD" },
            "channels": { ... }, // Aggiorna count e formats qui
            "creative_brief": "..." // Compila SOLO alla fine della Fase 4
        },
        "is_complete": false 
      }

      REGOLE CRITICHE:
      1. Se l'utente dice "2 post su IG", chiedi SEMPRE: "Che formato? Feed, Reel o Storie?". È fondamentale per la produzione.
      2. NON inventare date.
      3. MATEMATICA: Aggiorna i count sommando i formati.
    `;

    try {
        const { data: clientData } = await supabase.from('clients').select('ai_persona').eq('id', clientId).single();
        const personaKey = clientData?.ai_persona || 'generalist';
        const { data: promptData } = await supabase.from('system_prompts').select('content').eq('key', personaKey).single();
        if (promptData?.content) baseInstruction += `\n\nTONO BRAND: ${promptData.content}`;
    } catch (e) { }

    const chatHistory = [
      {
        role: "user",
        parts: [{ text: `SYSTEM CONTEXT:
        - Blueprint Attuale: ${JSON.stringify(currentBlueprint)}
        - RISPONDI SOLO IN JSON. Segui la SEQUENZA OPERATIVA.` }]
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
        } catch (e) { }
    }

    if (!text) throw new Error("Nessuna risposta dall'AI.");
    
    let parsedData;
    try {
        parsedData = cleanAndParseJSON(text);
    } catch (parseError) {
        return NextResponse.json({
            reply: "Scusa, ho avuto un piccolo intoppo tecnico. Potresti ripetere l'ultima richiesta?",
            blueprint_update: {},
            is_complete: false
        });
    }
    
    if (!parsedData.reply) parsedData.reply = parsedData.message || "Procediamo.";

    return NextResponse.json(parsedData);

  } catch (error: any) {
    console.error("🔥 ERRORE STRATEGIST:", error);
    return NextResponse.json({ 
        reply: "Errore di connessione. Riprova.", 
        blueprint_update: {}, 
        is_complete: false 
    });
  }
}