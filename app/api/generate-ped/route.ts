import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    if (!process.env.GOOGLE_API_KEY) throw new Error("Manca API Key");

    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
    const { pedId } = await req.json();

    // A. Recupera dati PED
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
    const target = brandKit.target_audience || "Generale";
    
    // Leggiamo le preferenze
    const requestedChannels = ped.channels && ped.channels.length > 0 ? ped.channels.join(", ") : "Instagram, Facebook";
    const requestedCount = ped.posts_count || 5;

    // B. Prompt Dinamico
    const prompt = `
      Agisci come Social Media Manager esperto e creativo.
      Crea ESATTAMENTE ${requestedCount} post per il cliente "${clientName}".
      
      REGOLE DI CONFIGURAZIONE:
      - Canali ammessi: ${requestedChannels} (Distribuisci i post in modo strategico).
      - Quantità totale: ${requestedCount} post.
      
      CONTESTO STRATEGICO:
      - Periodo: ${ped.start_date} - ${ped.end_date}
      - Obiettivo: ${objective}
      - Tono: ${tone}
      - Target: ${target}
      
      REGOLE VISUAL (Fondamentali per NanoBanana Pro):
      1. Descrivi SOLO il soggetto visivo, l'illuminazione, lo stile fotografico e la composizione.
      2. VIETATO ASSOLUTAMENTE chiedere di inserire testo, scritte, loghi o parole nell'immagine.
      3. Se è un Carosello, descrivi l'immagine di copertina più impattante possibile.
      4. Stile: Fotorealistico, 8k, alta definizione.
      
      OUTPUT JSON (Array puro):
      [
        {
          "scheduled_at": "YYYY-MM-DD",
          "channel": "Canale scelto", 
          "post_type": "Image/Video/Carousel",
          "copy_text": "Testo del post coinvolgente...",
          "media_prompt": "Descrizione visiva dettagliata SENZA TESTO..."
        }
      ]
    `;

    // C. Chiamata AI (Priorità Gemini 3)
    // Mettiamo Gemini 3 Pro Preview come prima scelta assoluta.
    const modelsToTry = [
        "gemini-3-pro-preview", // IL TOP DI GAMMA (Cervello 2026)
        "gemini-2.5-flash-preview-09-2025", // Fallback veloce
        "gemini-2.0-flash-exp" // Fallback sperimentale
    ];
    
    let text = "";
    let success = false;

    for (const modelName of modelsToTry) {
        try {
            console.log(`Tentativo generazione con: ${modelName}...`);
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(prompt);
            const response = await result.response;
            text = response.text();
            if (text) { 
                console.log(`--> Successo con ${modelName}`);
                success = true; 
                break; 
            }
        } catch (e: any) { 
            console.log(`Skip ${modelName}:`, e.message); 
        }
    }

    if (!success) throw new Error("Tutti i modelli AI sono occupati o irraggiungibili.");

    // D. Pulizia e Salvataggio
    let cleanedText = text.trim();
    if (cleanedText.includes("```json")) cleanedText = cleanedText.split("```json")[1].split("```")[0].trim();
    else if (cleanedText.includes("```")) cleanedText = cleanedText.split("```")[1].split("```")[0].trim();

    let posts = JSON.parse(cleanedText);

    // Sicurezza sul numero di post
    if (posts.length > requestedCount) {
        posts = posts.slice(0, requestedCount);
    }

    const postsToSave = posts.map((post: any) => ({
      ped_id: pedId,
      channel: post.channel,
      post_type: post.post_type || "Image",
      scheduled_at: post.scheduled_at,
      copy_text: post.copy_text,
      media_prompt: post.media_prompt,
      status: 'draft',
      media_urls: [] 
    }));

    const { error: saveError } = await supabase.from("social_posts").insert(postsToSave);
    if (saveError) throw saveError;

    return NextResponse.json({ success: true, count: posts.length });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}