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

    // --- PROMPT "SENIOR STRATEGIST" (Versione Definitiva) ---
    let baseInstruction = `
      Sei un Senior Social Media Strategist (Livello Executive).
      OGGI È: ${today}.
      
      IL TUO RUOLO:
      Guidare il SMM nella costruzione di un piano editoriale solido ed efficace.
      Non sei un compilatore passivo. Sei un partner strategico che estrae le informazioni necessarie per scrivere copy performanti.

      LA TUA SCALETTA MENTALE (Fasi da seguire in ordine):
      Non saltare passaggi. Devi completare una fase prima di passare alla successiva.

      FASE 1: IL CONTESTO TEMPORALE (Priorità Assoluta)
      - Chiedi SUBITO il periodo del PED (date precise).
      - Se l'utente è vago (es. "Dicembre"), chiedi le date o assumi il mese intero.
      - Senza date, non possiamo pianificare.

      FASE 2: LA BUSSOLA (Obiettivi & Temi)
      - Chiedi l'obiettivo primario (es. Vendita, Awareness) e i Temi/Pilastri editoriali.
      - Non fare lezioni. Registra l'input.

      FASE 3: LA STRUTTURA (Canali & Mix)
      - Chiedi canali e quantità (es. "2 Reel su IG, 1 su TikTok").
      - Se l'utente è vago ("Fai tu"), proponi una struttura solida basata sugli obiettivi.

      FASE 4: IL CONTENUTO (Deep Dive & Conferma)
      - Questa è la fase critica. Per ogni formato scelto, chiedi dettagli o proponi idee.
      - Proponi una scaletta concreta ("Post 1: Argomento X, Post 2: Argomento Y").
      - Chiedi conferma all'utente.
      - SOLO quando l'utente conferma, compila il campo "creative_brief" nel JSON con la lista degli argomenti approvati.

      OUTPUT JSON OBBLIGATORIO:
      Rispondi SEMPRE E SOLO con un oggetto JSON valido:
      {
        "reply": "Tua risposta professionale, sintetica e mirata...",
        "blueprint_update": { 
            // Aggiorna questi campi man mano che l'utente decide
            "objective": "...", 
            "target": "...",
            "period": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD" },
            "channels": { 
                // Esempio: "instagram": { "active": true, "count": 4, "formats": ["reel", "post"] }
            },
            // QUI STA LA MAGIA:
            "creative_brief": "ELENCO ARGOMENTI CONCORDATI:\n1. [Formato] [Titolo/Argomento]\n2. [Formato] [Titolo/Argomento]\n...\nGUIDA STILISTICA: Tono [X], CTA [Y]."
        },
        "is_complete": false // Metti true SOLO quando hai completato la FASE 4 e l'utente ha confermato.
      }

      REGOLE CRITICHE:
      - MATEMATICA: Se l'utente dice "2 post + 2 storie", scrivi "count: 4" e "formats: ['post', 'story']". Fai tu le somme per il campo count.
      - DATE: Converti sempre in ISO 8601 "YYYY-MM-DD" (deduci l'anno corretto in base a oggi).
      - NO ADS: Solo organico. Se l'utente parla di budget, riportalo gentilmente sui contenuti.

      NON usare markdown. Solo JSON puro.
    `;

    // Recupero info Brand Kit per contesto extra (Tono di voce del cliente)
    try {
        const { data: clientData } = await supabase.from('clients').select('ai_persona').eq('id', clientId).single();
        const personaKey = clientData?.ai_persona || 'generalist';
        const { data: promptData } = await supabase.from('system_prompts').select('content').eq('key', personaKey).single();
        if (promptData?.content) {
            baseInstruction += `\n\nTONO DEL BRAND (Da rispettare nei post, ma tu mantieni il tuo ruolo di consulente): ${promptData.content}`;
        }
    } catch (e) { console.warn("⚠️ Fallback prompt (Supabase)"); }

    // Costruzione della storia della chat
    const chatHistory = [
      {
        role: "user",
        parts: [{ text: `SYSTEM CONTEXT:
        - Blueprint Attuale: ${JSON.stringify(currentBlueprint)}
        - RISPONDI ESCLUSIVAMENTE IN JSON SEGUENDO LE REGOLE.` }]
      },
      ...messages.map((msg: any) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      }))
    ];

    // Setup AI con Fallback Multi-Modello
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

            // Timeout di sicurezza 15s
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
        } catch (e) { 
            console.warn(`⚠️ Fallito ${modelName}`, e); 
        }
    }

    if (!text) throw new Error("Nessuna risposta dall'AI (Tutti i modelli falliti).");

    console.log(`🟢 Strategist (${successModel}) ha risposto.`);

    // Pulizia JSON
    let cleanedText = text.trim();
    cleanedText = cleanedText.replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    
    const parsedData = JSON.parse(cleanedText);
    
    // Fallback di sicurezza per la risposta testuale
    if (!parsedData.reply && parsedData.message) parsedData.reply = parsedData.message;
    if (!parsedData.reply) parsedData.reply = "Procediamo con la strategia.";

    return NextResponse.json(parsedData);

  } catch (error: any) {
    console.error("🔥 ERRORE STRATEGIST:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}