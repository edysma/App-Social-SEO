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
    // Riceviamo ANCHE il creativeBrief
    const { pedId, channelBreakdown, creativeBrief } = await req.json();

    const { data: ped, error: pedError } = await supabase
      .from("peds")
      .select(`*, clients (*, brand_kits (*))`)
      .eq("id", pedId)
      .single();

    if (pedError || !ped) throw new Error("PED non trovato");

    const clientName = ped.clients.name;
    const brandKit = ped.clients.brand_kits?.[0] || {};
    const visualStyle = brandKit.visual_style || "Fotorealistico";
    
    // Date
    const startDate = new Date(ped.start_date);
    const endDate = new Date(ped.end_date);

    // COSTRUZIONE PROMPT BASATO SUL BREAKDOWN
    let requestDetails = "";
    let totalPostsCalculated = 0;

    if (channelBreakdown) {
        Object.entries(channelBreakdown).forEach(([channel, data]: any) => {
            if (data.active && data.count > 0) {
                const formats = data.formats && data.formats.length > 0 ? data.formats.join("/") : "Feed";
                requestDetails += `- ${data.count} post per ${channel} (Formati preferiti: ${formats})\n`;
                totalPostsCalculated += data.count;
            }
        });
    } else {
        requestDetails = `- Genera ${ped.posts_count || 5} post distribuiti sui canali attivi.`;
        totalPostsCalculated = ped.posts_count || 5;
    }

    // --- IL TOCCO MAGICO: Iniezione Brief ---
    let briefSection = "";
    if (creativeBrief) {
        briefSection = `
        ⚠️ TASSATIVO - SEGUI QUESTA SCALETTA CONCORDATA:
        ${creativeBrief}
        
        (Usa questi argomenti esatti per i post. Non inventarne altri se la scaletta copre tutto il numero richiesto).
        `;
    } else {
        briefSection = `Strategia: ${ped.objectives?.[0] || "Crescita"}`;
    }

    const prompt = `
      Agisci come Senior Copywriter per "${clientName}".
      
      RICHIESTA:
      Genera ${totalPostsCalculated} post.
      
      STRUTTURA CANALI:
      ${requestDetails}
      
      ${briefSection}
      
      BRAND VOICE: ${brandKit.tone_of_voice || "Professionale"}
      
      OUTPUT JSON (Array):
      [
        {
          "channel": "...", "post_type": "...", 
          "copy_text": "...", "media_prompt": "Descrizione visiva (Inglese) in stile ${visualStyle}..."
        }
      ]
      
      NO date nel JSON.
    `;

    // ... (Resto del codice: chiamata AI e salvataggio, identico a prima)
    
    // ... [Inserisci qui il blocco try/catch della chiamata AI e il salvataggio DB standard]
    // (Per brevità non lo ripeto tutto se non serve, è uguale alla versione precedente ma con il prompt aggiornato)
    
    // REINSERISCO IL BLOCCO CODICE COMPLETO PER SICUREZZA
    const modelsToTry = ["gemini-2.0-flash-exp", "gemini-1.5-pro-002", "gemini-1.5-flash-002"];
    let text = "";
    let successModel = "";
    
    for (const modelName of modelsToTry) {
        try {
            const model = genAI.getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: "application/json" } });
            const result = await model.generateContent(prompt);
            text = result.response.text();
            if (text) { successModel = modelName; break; }
        } catch (e) { }
    }

    if (!text) throw new Error("AI non disponibile.");

    let cleanedText = text.trim().replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    let postsContent = JSON.parse(cleanedText);

    // Distribuzione Date
    const totalDuration = endDate.getTime() - startDate.getTime();
    const interval = postsContent.length > 1 ? totalDuration / (postsContent.length - 1) : 0;

    const postsToSave = postsContent.map((post: any, index: number) => {
        const postTime = startDate.getTime() + (interval * index);
        const postDate = new Date(postTime);
        postDate.setHours(10, 0, 0, 0);

        return {
            ped_id: pedId,
            channel: post.channel,
            post_type: post.post_type || "Image",
            scheduled_at: postDate.toISOString(),
            copy_text: post.copy_text,
            media_prompt: post.media_prompt,
            status: 'draft',
            media_urls: [] 
        };
    });

    const { error: saveError } = await supabase.from("social_posts").insert(postsToSave);
    if (saveError) throw saveError;

    return NextResponse.json({ success: true, count: postsToSave.length, model: successModel });

  } catch (error: any) {
    console.error("ERRORE GENERAZIONE PED:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}