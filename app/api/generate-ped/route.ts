import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    if (!process.env.GOOGLE_API_KEY) {
      throw new Error("Manca la GOOGLE_API_KEY nel file .env.local");
    }

    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
    const { pedId } = await req.json();

    // A. Recupera dati dal DB
    const { data: ped, error: pedError } = await supabase
      .from("peds")
      .select(`*, clients (*, brand_kits (*))`)
      .eq("id", pedId)
      .single();

    if (pedError || !ped) throw new Error("PED non trovato");

    const clientName = ped.clients.name;
    const objective = ped.objectives?.[0] || "Crescita";
    const brandKit = ped.clients.brand_kits?.[0] || {};
    const tone = brandKit.tone_of_voice || "Professionale";
    
    // B. Prompt
    const prompt = `
      Agisci come Social Media Manager.
      Crea 5 post per il cliente "${clientName}".
      
      Dettagli:
      - Periodo: ${ped.start_date} - ${ped.end_date}
      - Obiettivo: ${objective}
      - Tono: ${tone}
      
      IMPORTANTE:
      Devi rispondere SOLO con un Array JSON valido.
      Non scrivere "Ecco i post", non usare markdown, non usare backtick.
      
      Esempio JSON:
      [
        {
          "scheduled_at": "YYYY-MM-DD",
          "channel": "Instagram", 
          "post_type": "Image",
          "copy_text": "Testo...",
          "media_prompt": "Descrizione..."
        }
      ]
    `;

    // C. Logica "Invincibile": Usiamo i modelli che TU possiedi (Gemini 2.5)
    // Basato sulla lista che hai fornito: "gemini-2.5-flash-preview-09-2025" è il più adatto.
    const modelsToTry = [
        "gemini-2.5-flash-preview-09-2025", 
        "gemini-2.0-flash-exp", 
        "gemini-2.5-flash"
    ];
    
    let text = "";
    let success = false;
    let lastError = "";

    for (const modelName of modelsToTry) {
        try {
            console.log(`Tentativo con modello: ${modelName}...`);
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(prompt);
            const response = await result.response;
            text = response.text();
            
            if (text) {
                success = true;
                console.log(`--> SUCCESSO con ${modelName}!`);
                break; 
            }
        } catch (e: any) {
            console.log(`--> Fallito con ${modelName}:`, e.message);
            lastError = e.message;
        }
    }

    if (!success) {
        throw new Error(`Tutti i modelli hanno fallito. Ultimo errore: ${lastError}`);
    }

    // D. Pulizia JSON
    console.log("Risposta grezza:", text.substring(0, 50) + "...");
    
    let cleanedText = text.trim();
    if (cleanedText.includes("```json")) {
       cleanedText = cleanedText.split("```json")[1].split("```")[0].trim();
    } else if (cleanedText.includes("```")) {
       cleanedText = cleanedText.split("```")[1].split("```")[0].trim();
    }

    let posts;
    try {
        posts = JSON.parse(cleanedText);
    } catch (e) {
        console.error("Errore parsing JSON:", cleanedText);
        posts = []; 
    }

    // E. Salva nel DB
    if (posts.length > 0) {
        const postsToSave = posts.map((post: any) => ({
        ped_id: pedId,
        channel: post.channel || "Instagram",
        post_type: post.post_type || "Image",
        scheduled_at: post.scheduled_at,
        copy_text: post.copy_text,
        media_prompt: post.media_prompt,
        status: 'draft'
        }));

        const { error: saveError } = await supabase
        .from("social_posts")
        .insert(postsToSave);

        if (saveError) throw saveError;
    }

    return NextResponse.json({ success: true, count: posts.length });

  } catch (error: any) {
    console.error("ERRORE API:", error);
    return NextResponse.json({ 
      error: error.message || "Errore sconosciuto",
      details: error.toString() 
    }, { status: 500 });
  }
}