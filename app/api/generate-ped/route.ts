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

    // A. Recupera dati PED e BRAND KIT ESTESO
    const { data: ped, error: pedError } = await supabase
      .from("peds")
      .select(`*, clients (*, brand_kits (*))`)
      .eq("id", pedId)
      .single();

    if (pedError || !ped) throw new Error("PED non trovato");

    const clientName = ped.clients.name;
    const objective = ped.objectives?.[0] || "Crescita";
    
    // ESTIARA I NUOVI DATI DEL BRAND KIT
    const brandKit = ped.clients.brand_kits?.[0] || {};
    const tone = brandKit.tone_of_voice || "Professionale";
    const target = brandKit.target_audience || "Generale";
    
    const visualStyle = brandKit.visual_style || "Fotorealistico, alta definizione, luce naturale";
    const productInfo = brandKit.product_info || "Nessuna info specifica";
    
    // Formattiamo le regole negative
    const negativeRules = brandKit.negative_rules && brandKit.negative_rules.length > 0 
        ? `VIETATO USARE: ${brandKit.negative_rules.join(", ")}` 
        : "";
    
    // Formattiamo i golden samples
    const goldenSamples = brandKit.golden_samples && brandKit.golden_samples.length > 0
        ? `ISPIRATI A QUESTI ESEMPI DI STILE (Imita la struttura e il tono, non copiare il contenuto):\n"${brandKit.golden_samples.join('"\n"')}"`
        : "";

    // Preferenze PED
    const requestedChannels = ped.channels && ped.channels.length > 0 ? ped.channels.join(", ") : "Instagram, Facebook";
    const requestedCount = ped.posts_count || 5;

    // B. Prompt Dinamico & Potenziato
    const prompt = `
      Agisci come Social Media Manager esperto.
      Crea ESATTAMENTE ${requestedCount} post per il cliente "${clientName}".
      
      1. CONFIGURAZIONE:
      - Canali: ${requestedChannels}
      - Quantità: ${requestedCount} post
      
      2. STRATEGIA:
      - Obiettivo: ${objective}
      - Target: ${target}
      - Tono di Voce: ${tone}
      
      3. CONOSCENZA DEL BRAND (Usa queste info!):
      - Info Prodotti/Servizi: ${productInfo}
      - ${negativeRules}
      
      4. STILE DI SCRITTURA (Golden Samples):
      ${goldenSamples}
      
      5. REGOLE VISUAL (Per generatore immagini):
      - Stile richiesto: ${visualStyle}
      - Descrivi SOLO il soggetto visivo, luci, composizione.
      - Prompt immagine sempre in INGLESE.
      - VIETATO inserire testo/loghi nel prompt immagine.
      
      OUTPUT JSON (Array puro):
      [
        {
          "scheduled_at": "YYYY-MM-DD",
          "channel": "Canale", 
          "post_type": "Image/Video/Carousel",
          "copy_text": "Testo del post...",
          "media_prompt": "Descrizione visiva in INGLESE..."
        }
      ]
    `;

    // C. Chiamata AI
    const modelsToTry = [
        "gemini-3-pro-preview", 
        "gemini-2.5-flash-preview-09-2025", 
        "gemini-2.0-flash-exp"
    ];
    
    let text = "";
    let success = false;

    for (const modelName of modelsToTry) {
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(prompt);
            const response = await result.response;
            text = response.text();
            if (text) { success = true; break; }
        } catch (e: any) { console.log(`Skip ${modelName}:`, e.message); }
    }

    if (!success) throw new Error("Tutti i modelli AI sono occupati.");

    // D. Pulizia
    let cleanedText = text.trim();
    if (cleanedText.includes("```json")) cleanedText = cleanedText.split("```json")[1].split("```")[0].trim();
    else if (cleanedText.includes("```")) cleanedText = cleanedText.split("```")[1].split("```")[0].trim();

    let posts = JSON.parse(cleanedText);

    if (posts.length > requestedCount) posts = posts.slice(0, requestedCount);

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